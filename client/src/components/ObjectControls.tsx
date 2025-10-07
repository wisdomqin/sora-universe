import React from 'react';
import { useGameStore } from '../store/gameStore';

const ObjectControls: React.FC = () => {
  const {
    selectedPlacedObject,
    gameObjects,
    deletePlacedObject,
    copyPlacedObject,
    setSelectedPlacedObject,
  } = useGameStore();

  if (!selectedPlacedObject) return null;

  // 查找对应的游戏对象以获取名字
  const gameObject = gameObjects.find((obj) => obj._id === selectedPlacedObject.objectId);
  const objectName = gameObject?.name || 'Unknown';

  const handleDelete = async () => {
    if (window.confirm(`Delete "${objectName}"?`)) {
      await deletePlacedObject(selectedPlacedObject._id);
    }
  };

  const handleCopy = async () => {
    await copyPlacedObject(selectedPlacedObject._id);
    setSelectedPlacedObject(null);
  };

  return (
    <div className="fixed bottom-8 left-1/2 transform -translate-x-1/2 zelda-panel p-4 flex items-center gap-4 z-30">
      <span className="text-sm font-bold text-zelda-dark px-2">
        {objectName}
      </span>
      <button onClick={handleCopy} className="zelda-btn">
        Copy
      </button>
      <button onClick={handleDelete} className="zelda-btn bg-red-600">
        Delete
      </button>
    </div>
  );
};

export default ObjectControls;
