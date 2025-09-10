import React, { useState, useEffect } from 'react';
import { ProductViewer } from '../components/ProductViewer';

// In a real app, you'd get this from an API, maybe using the URL params
const MOCK_PRODUCT_DATA = {
  width: 2,
  height: 2,
  depth: 2,
  textureUrl: '/textures/product_texture.jpg',
  normalUrl: '/textures/product_normal.jpg',
};

export function ProductPage() {
  // For this example, we'll just use mock data.
  // In a real app, you might fetch this data based on a product ID from the URL.
  const [product, setProduct] = useState(MOCK_PRODUCT_DATA);

  return (
    <div style={{ height: '100vh', width: '100vw' }}>
      <ProductViewer {...product} />
    </div>
  );
}

