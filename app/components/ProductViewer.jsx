import React, { forwardRef, useImperativeHandle, Suspense, useEffect } from 'react';
import { Canvas, useThree, useLoader } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter';
import * as THREE from 'three';

/**
 * Resizes a THREE.Texture to a new maximum size while maintaining aspect ratio.
 * This is a powerful optimization to reduce the size of the exported GLB file.
 * @param {THREE.Texture} texture The texture to resize.
 * @param {number} maxSize The maximum width or height of the new texture.
 * @returns {THREE.CanvasTexture} The new, resized texture.
 */
const resizeTexture = (texture, maxSize) => {
  const image = texture.image;
  if (!image) return texture;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  let { width, height } = image;

  if (width > maxSize || height > maxSize) {
    if (width > height) {
      height = Math.round(height * (maxSize / width));
      width = maxSize;
    } else {
      width = Math.round(width * (maxSize / height));
      height = maxSize;
    }
  }

  canvas.width = width;
  canvas.height = height;
  ctx.drawImage(image, 0, 0, width, height);

  const newTexture = new THREE.CanvasTexture(canvas);
  newTexture.flipY = texture.flipY; // Preserve flipY setting for GLTF
  newTexture.colorSpace = texture.colorSpace; // Preserve color space
  return newTexture;
};

/**
 * An Error Boundary component that catches errors during texture loading.
 * If an error occurs (e.g., file not found), it renders a fallback component.
 */
class TextureErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error) {
    console.error("A texture failed to load, rendering fallback:", error);
    return { hasError: true };
  }

  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}
/**
 * A helper component that doesn't render anything.
 * Its only job is to expose an export function via a ref.
 * It needs to be a child of <Canvas> to access the scene.
 */
const Exporter = forwardRef((props, ref) => {
  const { scene } = useThree();

  const saveFile = (blob, filename) => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(link.href);
  };

  // Expose the exportGLB function via the ref
  useImperativeHandle(ref, () => ({
    exportGLB(options = {}) {
      const { optimize = false, maxTextureSize = 1024 } = options;
      const exporter = new GLTFExporter();

      const exportOptions = { binary: true };
      const filename = optimize ? 'product-optimized.glb' : 'product.glb';

      if (!optimize) {
        // Standard export without any modifications
        exporter.parse(scene, (result) => {
          const blob = new Blob([result], { type: 'application/octet-stream' });
          saveFile(blob, filename);
        }, (error) => {
          console.error('An error occurred during GLTF export:', error);
        }, exportOptions);
        return;
      }

      // --- Optimized Export ---
      const originalMaterials = new Map();

      // 1. Traverse the scene and swap materials with downscaled textures
      scene.traverse((node) => {
        if (!node.isMesh || !node.material) return;

        originalMaterials.set(node, node.material); // Save original material(s)

        const materials = Array.isArray(node.material) ? node.material : [node.material];
        const newMaterials = materials.map(material => {
          if (!material.map && !material.normalMap) return material;

          const newMaterial = material.clone();
          if (newMaterial.map?.isTexture) {
            newMaterial.map = resizeTexture(newMaterial.map, maxTextureSize);
          }
          if (newMaterial.normalMap?.isTexture) {
            newMaterial.normalMap = resizeTexture(newMaterial.normalMap, maxTextureSize);
          }
          return newMaterial;
        });

        node.material = newMaterials.length === 1 ? newMaterials[0] : newMaterials;
      });

      // 2. Export the scene with temporary, smaller materials
      exporter.parse(
        scene,
        (result) => {
          const blob = new Blob([result], { type: 'application/octet-stream' });
          saveFile(blob, filename);
          // 3. Restore original materials after export
          originalMaterials.forEach((material, node) => { node.material = material; });
        },
        (error) => {
          console.error('An error occurred during GLTF export:', error);
          // 3. Restore original materials even on error
          originalMaterials.forEach((material, node) => { node.material = material; });
        },
        exportOptions
      );
    }
  }));

  return null;
});
Exporter.displayName = 'Exporter';

/**
 * The component that renders the actual 3D model.
 */
function ProductModel({ width, height, depth, textureUrl, normalUrl, forceNoTextures = false, errorMessage = null }) {
  // We use `useLoader` directly to gain access to the loader instance
  // and set `crossOrigin` to 'anonymous'. This is crucial for loading
  // textures from a different domain (like Shopify's CDN) without
  // running into CORS issues, which would prevent the texture from
  // being included in the exported GLB.
  // If `forceNoTextures` is true (i.e., we are in a fallback state), we don't attempt to load textures.
  const [texture, normalMap] = forceNoTextures
    ? [null, null]
    : useLoader(THREE.TextureLoader, [textureUrl, normalUrl], (loader) => {
        loader.setCrossOrigin('anonymous');
      });

  // The GLTF spec requires different color spaces for different texture types.
  // We use useEffect to set this property once the texture has loaded.
  useEffect(() => {
    if (texture) {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.needsUpdate = true;
    }
    if (normalMap) {
      normalMap.colorSpace = THREE.NoColorSpace;
      // Signal to three.js that the texture has been updated.
      normalMap.needsUpdate = true;
    }
  }, [texture, normalMap]);

  return (
    <mesh>
      <boxGeometry args={[width, height, depth]} />
      {/* We use an array of materials to target specific faces of the box. */}
      {/* The order is: right, left, top, bottom, front, back */}
      <meshStandardMaterial attach="material-0" color="#cccccc" /> {/* right */}
      <meshStandardMaterial attach="material-1" color="#cccccc" /> {/* left */}
      <meshStandardMaterial attach="material-2" color="#cccccc" /> {/* top */}
      <meshStandardMaterial attach="material-3" color="#cccccc" /> {/* bottom */}
      <meshStandardMaterial attach="material-4" map={texture} normalMap={normalMap} /> {/* front */}
      <meshStandardMaterial attach="material-5" color="#cccccc" /> {/* back */}
      {errorMessage && (
        <Text
          position={[0, 0, depth / 2 + 0.01]} // Position slightly in front of the box
          fontSize={0.1}
          color="red"
          anchorX="center"
          anchorY="middle"
          maxWidth={width * 0.9} // Ensure text fits within the box width
        >
          {`Error loading texture: ${errorMessage}`}
        </Text>
      )}
    </mesh>
  );
}

/**
 * The main viewer component that sets up the R3F Canvas,
 * controls, lighting, and the model itself.
 */
export const ProductViewer = forwardRef(({ width, height, depth, textureUrl, normalUrl }, ref) => {
  return (
    <Canvas camera={{ position: [3, 3, 3], fov: 50 }}>
      <ambientLight intensity={Math.PI / 2} />
      <spotLight position={[10, 10, 10]} angle={0.15} penumbra={1} decay={0} intensity={Math.PI} />
      <pointLight position={[-10, -10, -10]} decay={0} intensity={Math.PI} />
      <Suspense fallback={null}>
        <TextureErrorBoundary
          fallback={
            <ProductModel
              width={width}
              height={height}
              depth={depth}
              forceNoTextures={true}
              // errorMessage will be passed by the ErrorBoundary
            />
          }
        >
          <ProductModel
            width={width}
            height={height}
            depth={depth}
            textureUrl={textureUrl}
            normalUrl={normalUrl}
          />
        </TextureErrorBoundary>
      </Suspense>
      <OrbitControls />
      <Exporter ref={ref} />
    </Canvas>
  );
});
ProductViewer.displayName = 'ProductViewer';