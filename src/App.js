import React, { Suspense, useMemo, useState, useRef, useCallback, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { useGLTF, useTexture, OrbitControls, Environment } from '@react-three/drei';
import { EffectComposer, DepthOfField } from '@react-three/postprocessing';
import './App.css';
import { MeshStandardMaterial } from 'three';
import MaterialEditor from './MaterialEditor';

/**
 * A component that loads and displays a GLTF model from a URL.
 * It applies a given material to all meshes within the model.
 */
function GltfModel({ url, material }) {
  const { scene } = useGLTF(url);
  // We clone the scene so that we can safely modify materials without
  // affecting the original cached model.
  const sceneCopy = useMemo(() => scene.clone(), [scene]);

  // Apply the selected material to all meshes in the loaded model.
  useEffect(() => {
    sceneCopy.traverse(child => {
      if (child.isMesh) {
        child.material = material;
      }
    });
  }, [sceneCopy, material]);

  // The primitive component renders a raw three.js object.
  // We also scale it down to fit the scene.
  return <primitive object={sceneCopy} scale={0.05} />;
}

/**
 * Component to load and display the 3D model.
 * It loads the GLB file and a normal map, then applies them to the model's material.
 */
function Model({ selectedMaterialId, isPlaying, materials, normalMapUrl, selectedGeometry, ...props }) {
  // Load the GLB model and get access to its individual nodes (meshes).
  const { nodes } = useGLTF('/cufftestgold2.glb');
  const groupRef = useRef();

  // Load the normal map texture and configure its rotation.
  // The second argument to useTexture is a callback that runs once the texture loads.
  const normalMap = useTexture(normalMapUrl, (texture) => {
    texture.rotation = Math.PI / 2; // 90 degrees in radians
    texture.center.set(0.5, 0.5); // Rotate around the center of the texture
  });

  // Create a map of memoized Three.js materials from the materials prop.
  // This is efficient as it only re-creates materials when their properties change.
  const threeMaterials = useMemo(() => {
    const map = {};
    materials.forEach(mat => {
      map[mat.id] = new MeshStandardMaterial({
        ...mat.props,
        normalMap: normalMap,
      });
    });
    return map;
  }, [materials, normalMap]);

  // Animate the whole group to make the cuff and sphere rotate together.
  useFrame((state, delta) => {
    if (isPlaying && groupRef.current) {
      groupRef.current.rotation.y += delta * 0.4;
    }
  });

  // A component to render the currently selected geometry (sphere, cube, cylinder, or uploaded model).
  const SwappableGeometry = () => {
    const material = threeMaterials[selectedMaterialId];
    if (!material) return null;

    switch (selectedGeometry.id) {
      case 'sphere':
        return <mesh material={material}><sphereGeometry args={[0.05, 32, 32]} /></mesh>;
      case 'cube':
        return <mesh material={material}><boxGeometry args={[0.08, 0.08, 0.08]} /></mesh>;
      case 'cylinder':
        return <mesh material={material}><cylinderGeometry args={[0.05, 0.05, 0.1, 32]} /></mesh>;
      default:
        // If it's not a primitive, it must be a GLTF model.
        if (selectedGeometry.type === 'gltf') {
          // Suspense is needed here because useGLTF in GltfModel is async.
          return (
            <Suspense fallback={null}>
              <GltfModel url={selectedGeometry.url} material={material} />
            </Suspense>
          );
        }
        return null;
    }
  };

  // By rendering the meshes declaratively, we can easily control their materials
  // and animate them independently of the camera.
  return (
    <group ref={groupRef} {...props} dispose={null}>
      {/* The cuff model, with the gold material applied permanently. */}
      {nodes['Bed_Cuff.003'] && (
        <mesh
          geometry={nodes['Bed_Cuff.003'].geometry}
          material={threeMaterials.gold}
        />
      )}
      {/* The plane from the original GLB file. */}
      {nodes.Plane && (
        <mesh geometry={nodes.Plane.geometry} material={nodes.Plane.material} />
      )}
      <group position={[0, 0.15, 0]}>
        <SwappableGeometry />
      </group>
    </group>
  );
}

export default function App() {
  const [isPlaying, setIsPlaying] = useState(true);
  const [isDofEnabled, setIsDofEnabled] = useState(false);
  const [editingMaterialId, setEditingMaterialId] = useState(null);

  const [normalMaps, setNormalMaps] = useState([
    { id: 'default', name: 'Default Cuff Normal', url: '/cufftestgold2_img0.jpg' },
  ]);
  const [selectedNormalMapId, setSelectedNormalMapId] = useState('default');

  const [geometries, setGeometries] = useState([
    { id: 'sphere', name: 'Sphere', type: 'primitive' },
    { id: 'cube', name: 'Cube', type: 'primitive' },
    { id: 'cylinder', name: 'Cylinder', type: 'primitive' },
  ]);
  const [selectedGeometryId, setSelectedGeometryId] = useState('sphere');
  const createdBlobUrls = useRef([]);

  // Use an array of objects for materials to make them easier to manage and edit.
  const [materials, setMaterials] = useState([
    { id: 'gold', name: 'Gold', props: { color: '#FFD700', metalness: 0.9, roughness: 0.15, envMapIntensity: 1.0 } },
    { id: 'glossBlack', name: 'Gloss Black', props: { color: '#111111', metalness: 0.8, roughness: 0.2, envMapIntensity: 1.0 } },
    { id: 'matteRed', name: 'Matte Red', props: { color: '#8B0000', metalness: 0.1, roughness: 0.9 } },
  ]);
  const [selectedMaterialId, setSelectedMaterialId] = useState('gold');

  const handleAddNewNormalMap = (e) => {
    const file = e.target.files[0];
    if (file) {
      const newId = `normal_${Date.now()}`;
      const url = URL.createObjectURL(file);
      createdBlobUrls.current.push(url); // Keep track for cleanup
      const newNormal = {
        id: newId,
        name: file.name.replace(/\.[^/.]+$/, '') || `New Normal ${normalMaps.length}`,
        url: url,
      };
      setNormalMaps(prev => [...prev, newNormal]);
      setSelectedNormalMapId(newId);
    }
    // Reset file input to allow uploading the same file again
    if (e.target) e.target.value = null;
  };

  const handleModelUpload = (e) => {
    const file = e.target.files[0];
    if (file && (file.name.endsWith('.glb') || file.name.endsWith('.gltf'))) {
      const newId = `gltf_${Date.now()}`;
      const url = URL.createObjectURL(file);
      createdBlobUrls.current.push(url); // Keep track for cleanup
      const newGeometry = {
        id: newId,
        name: file.name.replace(/\.[^/.]+$/, ''),
        type: 'gltf',
        url: url,
      };
      setGeometries(prev => [...prev, newGeometry]);
      setSelectedGeometryId(newId);
    }
    if (e.target) e.target.value = null;
  };

  // Effect to revoke the object URL when the component unmounts or the URL changes, to prevent memory leaks.
  useEffect(() => {
    // This will run when the component unmounts
    return () => {
      createdBlobUrls.current.forEach(url => URL.revokeObjectURL(url));
    };
  }, []);

  const handleAddNewMaterial = () => {
    const newId = `material_${Date.now()}`;
    const newMaterial = {
      id: newId,
      name: `New Material ${materials.length}`,
      props: { color: '#cccccc', metalness: 0.5, roughness: 0.5, envMapIntensity: 1.0 }
    };
    setMaterials(prev => [...prev, newMaterial]);
    setSelectedMaterialId(newId);
    setEditingMaterialId(newId); // Open modal for the new material
  };

  const handleUpdateMaterial = useCallback((updatedMaterial) => {
    setMaterials(prevMaterials =>
      prevMaterials.map(mat =>
        mat.id === updatedMaterial.id ? updatedMaterial : mat
      )
    );
  }, []);

  const editingMaterial = useMemo(
    () => materials.find(m => m.id === editingMaterialId),
    [materials, editingMaterialId]
  );

  const selectedNormalMap = useMemo(
    () => normalMaps.find(nm => nm.id === selectedNormalMapId) || normalMaps[0],
    [normalMaps, selectedNormalMapId]
  );

  const selectedGeometry = useMemo(
    () => geometries.find(g => g.id === selectedGeometryId) || geometries[0],
    [geometries, selectedGeometryId]
  );

  return (
    <div className="App">
      <div className="controls">
        <button onClick={() => setIsPlaying(true)}>Play</button>
        <button onClick={() => setIsPlaying(false)}>Pause</button>
        <button onClick={() => setIsDofEnabled(!isDofEnabled)}>
          {`Depth of Field: ${isDofEnabled ? 'On' : 'Off'}`}
        </button>
        <select value={selectedMaterialId} onChange={(e) => setSelectedMaterialId(e.target.value)}>
          {materials.map(mat => (
            <option key={mat.id} value={mat.id}>{mat.name}</option>
          ))}
        </select>
        <button onClick={() => setEditingMaterialId(selectedMaterialId)}>Edit Material</button>
        <button onClick={handleAddNewMaterial} className="add-btn" title="Add new material" style={{ width: '100%' }}>
          + Add Material
        </button>
        <select value={selectedGeometryId} onChange={(e) => setSelectedGeometryId(e.target.value)}>
          {geometries.map(geo => (
            <option key={geo.id} value={geo.id}>{geo.name}</option>
          ))}
        </select>
        <label htmlFor="model-upload" className="file-upload-label add-btn">
          + Add Model
          <input id="model-upload" type="file" accept=".glb,.gltf" onChange={handleModelUpload} style={{ display: 'none' }} />
        </label>

        <hr />
        <select value={selectedNormalMapId} onChange={(e) => setSelectedNormalMapId(e.target.value)}>
          {normalMaps.map(nm => (
            <option key={nm.id} value={nm.id}>{nm.name}</option>
          ))}
        </select>
        <label htmlFor="normal-map-upload" className="file-upload-label add-btn">
          + Add Normal
          <input id="normal-map-upload" type="file" accept="image/*" onChange={handleAddNewNormalMap} style={{ display: 'none' }} />
        </label>
      </div>
      {editingMaterial && (
        <MaterialEditor
          material={editingMaterial}
          onUpdate={handleUpdateMaterial}
          onClose={() => setEditingMaterialId(null)}
        />
      )}
      <Canvas
        gl={{ antialias: true }} 
        camera={{ position: [0, 0, 0.4], fov: 45, near: 0.01, far: 100 }}
      >
        {/* Three-point lighting setup for a studio look */}
        <ambientLight intensity={0.1} />
        {/* Key light */}
        <directionalLight color="white" position={[5, 5, 5]} intensity={1.0} />
        {/* Fill light */}
        <directionalLight color="white" position={[-5, 5, -5]} intensity={0.5} />
        {/* Rim light */}
        <spotLight position={[0, -3, -5]} intensity={2.5} angle={Math.PI / 8} penumbra={0.5} />

        <Suspense fallback={null}>
          <Model
            selectedMaterialId={selectedMaterialId}
            isPlaying={isPlaying}
            materials={materials}
            normalMapUrl={selectedNormalMap.url}
            selectedGeometry={selectedGeometry}
            // Adjust scale and position as needed based on your model's size
            scale={1} 
            position={[0, 0, 0]} 
          />
          {/* 
            The Environment component from drei adds realistic image-based lighting and reflections.
            This is crucial for making metallic surfaces like gold look real.
            Try different presets like "city", "dawn", "sunset", "apartment", etc.
          */}
          <Environment preset="sunset" />
        </Suspense>

        {/* OrbitControls allow you to rotate, pan, and zoom the camera */}
        <OrbitControls
          autoRotateSpeed={0.5}
          minDistance={0.2}
          maxDistance={1.0}
          target={[0, 0, 0]} // Point the camera at the center of the model
        />

        {/* 
          Post-processing effects for a more photorealistic look.
          The EffectComposer wraps effects, and DepthOfField simulates a real camera lens.
        */}
        <EffectComposer>
          {isDofEnabled && (
            <DepthOfField
              // The focusDistance is the distance from the camera to the focal plane in world units.
              // Setting this to match the OrbitControls' minDistance ensures the model is
              // sharp when fully zoomed in.
              focusDistance={0.2}
              // The focalLength simulates the camera's aperture. A smaller value results
              // in a larger depth of field (less blur). I've reduced this for a more
              // subtle effect where more of the cuff is in focus.
              focalLength={0.05}
              // The bokehScale increases the size of the blur highlights (the "circles").
              // This value is good for a cinematic look.
              bokehScale={5}
              height={480} // Lower resolution for better performance
            />
          )}
        </EffectComposer>
      </Canvas>
    </div>
  );
}
