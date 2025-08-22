import React, { Suspense, useMemo, useState, useRef, useCallback, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { useTexture, OrbitControls, Environment } from '@react-three/drei';
import './App.css';
import { MeshStandardMaterial, NoColorSpace, SRGBColorSpace, ACESFilmicToneMapping } from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import CubeEditor from './CubeEditor';
import { loadCubes, saveCubes } from './db.js';

/**
 * Component to load and display the 3D model.
 * It now renders a cube based on the properties of the `cube` prop.
 */
const Model = React.forwardRef(({ isPlaying, cube, ...props }, ref) => {
  const { dimensions, maps } = cube;

  // A fallback 1x1 transparent texture to prevent errors when no map is selected.
  const fallbackMap = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

  // useTexture can take an array of URLs and will suspend until they are loaded.
  const [textureMap, normalMap] = useTexture([
    maps.textureMapUrl || fallbackMap,
    maps.normalMapUrl || fallbackMap,
  ]);

  // Set color spaces for the loaded textures to ensure correct rendering.
  useEffect(() => {
    // Color textures (like albedo/diffuse) should be in sRGB color space.
    // The renderer will automatically convert them to linear space for lighting calculations.
    if (textureMap && maps.textureMapUrl) {
      textureMap.colorSpace = SRGBColorSpace;
    }
    // Normal maps should be in a linear color space (NoColorSpace) as they do not represent color.
    if (normalMap && maps.normalMapUrl) {
      normalMap.colorSpace = NoColorSpace;
    }
  }, [textureMap, normalMap, maps]);

  // Create two materials: one for the front face with textures, and one for the other sides.
  // This is efficient as it only re-creates materials when their properties change.
  const materials = useMemo(() => {
    // A basic material for the sides, back, top, and bottom.
    const sideMaterial = new MeshStandardMaterial({
      color: '#cccccc', // A neutral default color for other faces
      metalness: 0,
      roughness: 1,
    });

    // The main material for the front face, which will have the textures.
    const frontMaterial = new MeshStandardMaterial({
      // If a texture is present, set color to white to show it accurately.
      // Otherwise, use a neutral default color.
      color: maps.textureMapUrl ? '#ffffff' : '#cccccc',
      metalness: 0,
      roughness: 1,
    });

    // Conditionally apply maps only if their URLs exist.
    if (maps.textureMapUrl) frontMaterial.map = textureMap;
    if (maps.normalMapUrl) frontMaterial.normalMap = normalMap;

    // The order of materials in the array corresponds to the faces of the BoxGeometry:
    // [right, left, top, bottom, front, back]
    return [
      sideMaterial,
      sideMaterial,
      sideMaterial,
      sideMaterial,
      frontMaterial, // The front face
      sideMaterial,
    ];
  }, [maps, textureMap, normalMap]);

  // Animate the cube rotation.
  useFrame((state, delta) => {
    if (isPlaying && ref && ref.current) {
      ref.current.rotation.y += delta * 0.4;
    }
  });

  // By rendering the meshes declaratively, we can easily control their materials
  // and animate them independently of the camera.
  return (
    <group ref={ref} {...props} dispose={null}>
      <group position={[0, 0, 0]}>
        <mesh material={materials}>
          <boxGeometry args={[dimensions.width, dimensions.height, dimensions.depth]} />
        </mesh>
      </group>
    </group>
  );
});

export default function App() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [cubes, setCubes] = useState([]);
  const [selectedCubeId, setSelectedCubeId] = useState('default-cube');
  const [editingCube, setEditingCube] = useState(null);
  const modelRef = useRef();
  const [isLoading, setIsLoading] = useState(true);

  // Load cubes from IndexedDB on initial render
  useEffect(() => {
    const getCubes = async () => {
      let savedCubes;
      try {
        savedCubes = await loadCubes();
      } catch (error) {
        console.error("Failed to load cubes from IndexedDB", error);
      }

      if (!savedCubes || savedCubes.length === 0) {
        savedCubes = [{ id: 'default-cube', name: 'Default Cube', dimensions: { width: 0.08, height: 0.08, depth: 0.08 }, maps: { textureMapUrl: null, normalMapUrl: null } }];
      }
      setCubes(savedCubes);
      setIsLoading(false);
    };
    getCubes();
  }, []);

  // Persist the cubes state to IndexedDB whenever it changes.
  useEffect(() => {
    if (!isLoading) {
      saveCubes(cubes).catch(err => console.error("Failed to save cubes:", err));
    }
  }, [cubes, isLoading]);

  const handleSaveCube = useCallback((savedCube) => {
    setCubes(prevCubes => {
      const newCubes = [...prevCubes];
      const index = newCubes.findIndex(c => c.id === savedCube.id);

      if (index > -1) { // Editing an existing cube
        newCubes[index] = savedCube;
      } else { // Adding a new cube
        newCubes.push(savedCube);
      }
      return newCubes;
    });

    setEditingCube(null);
  }, []);

  const handleAddNewCube = () => {
    const newCube = {
      id: `cube_${Date.now()}`,
      name: 'New Cube',
      dimensions: { width: 0.1, height: 0.1, depth: 0.1 },
      maps: { textureMapUrl: null, normalMapUrl: null },
    };
    setEditingCube(newCube);
  };

  const handleExport = async () => {
    if (!modelRef.current) {
      console.error("Model ref is not ready for export.");
      return;
    }

    const exporter = new GLTFExporter();
    const options = {
      binary: true, // Export as a .glb file
    };

    try {
      // The exporter needs a scene or an object. We pass the model's group.
      const result = await exporter.parseAsync(modelRef.current, options);
      const blob = new Blob([result], { type: 'application/octet-stream' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      // Use the selected cube's name for the file, with a fallback.
      link.download = `${selectedCube.name.replace(/\s+/g, '_') || 'cube'}.glb`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(link.href); // Clean up the blob URL
    } catch (error) {
      console.error("An error occurred during GLB export:", error);
    }
  };

  const selectedCube = useMemo(
    () => cubes.find(c => c.id === selectedCubeId) || (cubes.length > 0 ? cubes[0] : null),
    [cubes, selectedCubeId]
  );

  return (
    <div className="App">
      <div className="controls">
        <button onClick={() => setIsPlaying(true)}>Play</button>
        <button onClick={() => setIsPlaying(false)}>Pause</button>
        <hr />
        <label>Select Cube:</label>
        <select value={selectedCubeId} onChange={e => setSelectedCubeId(e.target.value)} disabled={isLoading}>
          {cubes.map(cube => (
            <option key={cube.id} value={cube.id}>{cube.name}</option>
          ))}
        </select>
        <button onClick={handleAddNewCube}>Add New Cube</button>
        <button onClick={() => setEditingCube(selectedCube)} disabled={!selectedCube}>
          Edit Selected Cube
        </button>
        <button onClick={handleExport} disabled={!selectedCube}>Export as GLB</button>
      </div>

      {editingCube && (
        <CubeEditor
          cube={editingCube}
          onSave={handleSaveCube}
          onClose={() => setEditingCube(null)}
        />
      )}

      <Canvas
        gl={{
          antialias: true,
          outputColorSpace: SRGBColorSpace,
          toneMapping: ACESFilmicToneMapping,
        }}
        camera={{ position: [0, 0, 0.4], fov: 45, near: 0.01, far: 100 }}
      >
        {/* A single, strong, white point light to illuminate the cube without tinting it. */}
        {/* The power is increased significantly to make it the primary light source. */}
        {/* The position is brought closer to provide more direct light. */}
        {/* A key light to create highlights and shadows, making the texture pop. */}
        {/* A soft, ambient light to prevent shadows from being pure black. */}
        <ambientLight intensity={0.5} />
        {/* A strong, directional light to act as the main "key" light, creating highlights and shadows. */}
        <directionalLight position={[2, 2, 5]} intensity={0.5} />
        <spotLight position={[2, 2, 5]} angle={15} penumbra={1} intensity={1} castShadow />

        <Suspense fallback={null}>
          {selectedCube && (
            <Model
              ref={modelRef}
              isPlaying={isPlaying}
              cube={selectedCube}
              scale={1} 
              position={[0, 0, 0]} 
            />
          )}
        </Suspense>

        <OrbitControls
          autoRotateSpeed={0.5}
          minDistance={0.2}
          maxDistance={1.0}
          target={[0, 0, 0]}
        />
      </Canvas>
    </div>
  );
}
