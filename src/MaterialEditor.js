import React from 'react';
import './MaterialEditor.css';

function MaterialEditor({ material, onUpdate, onClose }) {
  if (!material) return null;

  const handleNameUpdate = (e) => {
    onUpdate({ ...material, name: e.target.value });
  };

  const handlePropUpdate = (prop, value) => {
    const newProps = { ...material.props, [prop]: value };
    onUpdate({ ...material, props: newProps });
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <h2>Edit Material</h2>
        <div className="form-group">
          <label htmlFor="name">Name</label>
          <input
            type="text"
            id="name"
            value={material.name}
            onChange={handleNameUpdate}
            className="material-name-input"
          />
        </div>
        <div className="form-group">
          <label htmlFor="color">Color</label>
          <input
            type="color"
            id="color"
            value={material.props.color}
            onChange={(e) => handlePropUpdate('color', e.target.value)}
          />
        </div>
        <div className="form-group">
          <label htmlFor="metalness">Metalness: {Number(material.props.metalness).toFixed(2)}</label>
          <input
            type="range"
            id="metalness"
            min="0"
            max="1"
            step="0.01"
            value={material.props.metalness}
            onChange={(e) => handlePropUpdate('metalness', parseFloat(e.target.value))}
          />
        </div>
        <div className="form-group">
          <label htmlFor="roughness">Roughness: {Number(material.props.roughness).toFixed(2)}</label>
          <input
            type="range"
            id="roughness"
            min="0"
            max="1"
            step="0.01"
            value={material.props.roughness}
            onChange={(e) => handlePropUpdate('roughness', parseFloat(e.target.value))}
          />
        </div>
        <button onClick={onClose}>Close</button>
      </div>
    </div>
  );
}

export default MaterialEditor;