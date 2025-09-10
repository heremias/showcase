import { json } from "@remix-run/node";
import { useLoaderData } from "@remix-run/react";
import { useRef } from "react";
import { ProductViewer } from "../components/ProductViewer"; // Assuming viewer is in app/components

/**
 * The loader function runs on the server to fetch data for this route.
 * In a real app, you'd use `params.productId` to get specific product
 * data from your database.
 */
export async function loader({ params }) {
  console.log("Fetching public data for product:", params.productId);
  const MOCK_PRODUCT_DATA = {
    width: 2,
    height: 1.5,
    depth: 0.01,
    textureUrl: '/textures/product_texture.jpg',
    normalUrl: '/textures/product_normal.jpg',
  };
  return json(MOCK_PRODUCT_DATA);
}

export default function PublicProductRoute() {
  const product = useLoaderData();
  const viewerRef = useRef();

  const handleExport = () => {
    // Call the exportGLB method on the ProductViewer component
    if (viewerRef.current) {
      viewerRef.current.exportGLB();
    }
  };

  return (
    <>
      <div style={{ position: 'absolute', top: 20, left: 20, zIndex: 1 }}>
        <button onClick={handleExport} style={{ padding: '10px 15px', cursor: 'pointer' }}>Export as .glb</button>
      </div>
      <div style={{ height: '100vh', width: '100vw', background: '#f4f4f4' }}>
        <ProductViewer ref={viewerRef} {...product} />
      </div>
    </>
  );
}
