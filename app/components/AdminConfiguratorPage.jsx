import React, { useState } from 'react';
import { ProductViewer } from '../components/ProductViewer';

// The initial state for the configurator
const INITIAL_PRODUCT_STATE = {
  width: 2,
  height: 2,
  depth: 2,
  textureUrl: '/textures/product_texture.jpg',
  normalUrl: '/textures/product_normal.jpg',
};

export function AdminConfiguratorPage() {
  const [product, setProduct] = useState(INITIAL_PRODUCT_STATE);

  const handleDimensionChange = (e) => {
    const { name, value } = e.target;
    setProduct(prev => ({ ...prev, [name]: Number(value) }));
  };

  const handleSaveChanges = () => {
    // In a real app, you would send the `product` state to your API to save it.
    console.log('Saving product data:', product);
    alert('Changes saved to the console!');
  };

  return (
    <div style={{ display: 'flex', height: '100vh' }}>
      <div style={{ flex: 1, padding: '20px', background: '#222', color: 'white', overflowY: 'auto' }}>
        <h2>Product Configurator</h2>
        <label>Width: <input type="range" name="width" min="1" max="5" step="0.1" value={product.width} onChange={handleDimensionChange} /></label>
        <br />
        <label>Height: <input type="range" name="height" min="1" max="5" step="0.1" value={product.height} onChange={handleDimensionChange} /></label>
        <br />
        <label>Depth: <input type="range" name="depth" min="1" max="5" step="0.1" value={product.depth} onChange={handleDimensionChange} /></label>
        <br />
        {/* Add inputs for textureUrl and normalUrl here */}
        <button onClick={handleSaveChanges} style={{ marginTop: '20px' }}>Save Changes</button>
      </div>
      <div style={{ flex: 3 }}>
        <ProductViewer {...product} />
      </div>
    </div>
  );
}

