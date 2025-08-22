import React, { useState, useEffect } from 'react';
import './CubeEditor.css';

function CubeEditor({ cube, onSave, onClose }) {
  // The editor manages its own local copy of the cube's data.
  const [localCube, setLocalCube] = useState(cube);

  // If the cube prop changes (e.g., user selects "edit" on a different cube),
  // we update the local state to reflect the new cube's data.
  useEffect(() => {
    setLocalCube(cube);
  }, [cube]);

  const handleDimensionChange = (dim, value) => {
    const parsedValue = parseFloat(value) || 0;
    setLocalCube(prev => ({
      ...prev,
      dimensions: { ...prev.dimensions, [dim]: parsedValue },
    }));
  };

  const handleNameChange = (e) => {
    setLocalCube(prev => ({ ...prev, name: e.target.value }));
  };

  const handleMapChange = (mapType, e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const url = event.target.result; // This will be a data: URL
        setLocalCube(prev => ({
          ...prev,
          maps: { ...prev.maps, [mapType]: url },
        }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSaveChanges = () => {
    onSave(localCube);
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()}>
        <h2>{cube.id.startsWith('cube_') ? 'Add New Cube' : 'Edit Cube'}</h2>
        <div className="form-group">
          <label>Name:</label>
          <input type="text" value={localCube.name} onChange={handleNameChange} />
        </div>
        <div className="form-group">
          <label>Width:</label>
          <input type="number" step="0.01" value={localCube.dimensions.width} onChange={e => handleDimensionChange('width', e.target.value)} />
        </div>
        <div className="form-group">
          <label>Height:</label>
          <input type="number" step="0.01" value={localCube.dimensions.height} onChange={e => handleDimensionChange('height', e.target.value)} />
        </div>
        <div className="form-group">
          <label>Length:</label>
          <input type="number" step="0.01" value={localCube.dimensions.depth} onChange={e => handleDimensionChange('depth', e.target.value)} />
        </div>
        <div className="form-group"><label>Texture Map:</label><input type="file" accept="image/*" onChange={e => handleMapChange('textureMapUrl', e)} /></div>
        <div className="form-group"><label>Normal Map:</label><input type="file" accept="image/*" onChange={e => handleMapChange('normalMapUrl', e)} /></div>
        <button onClick={handleSaveChanges}>Save</button>
        <button onClick={onClose} style={{ marginTop: '10px', backgroundColor: '#555' }}>Close</button>
      </div>
    </div>
  );
}

export default CubeEditor;
