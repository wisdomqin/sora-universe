import React, { useState, useEffect } from 'react';
import { useGameStore } from '../store/gameStore';
import { API_URL } from '../types/index';

const ObjectDrawer: React.FC = () => {
  const {
    isDrawerOpen,
    setDrawerOpen,
    gameObjects,
    fetchGameObjects,
    setCreateModalOpen,
    selectedGridPos,
    placeObject,
    deleteGameObject,
  } = useGameStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    fetchGameObjects(page, searchQuery);
  }, [page, searchQuery]);

  // Refresh data when drawer is opened
  useEffect(() => {
    if (isDrawerOpen) {
      console.log('📂 Drawer opened, refreshing objects...');
      fetchGameObjects(page, searchQuery);
    }
  }, [isDrawerOpen]);

  const handleObjectClick = async (objectId: string) => {
    if (selectedGridPos) {
      await placeObject(objectId, selectedGridPos.x, selectedGridPos.y);
    }
  };

  const handleCreateNew = () => {
    setCreateModalOpen(true);
  };

  const handleDelete = async (e: React.MouseEvent, objectId: string, objectName: string) => {
    e.stopPropagation(); // Prevent object click event
    if (window.confirm(`Delete "${objectName}"? This will remove it from your library.`)) {
      await deleteGameObject(objectId);
    }
  };

  // Don't unmount when closed, just hide with CSS to preserve video state
  // if (!isDrawerOpen) return null;

  // Filter completed and failed objects for display and sort by newest first
  const displayObjects = gameObjects
    .filter((obj) => obj.status === 'completed' || obj.status === 'failed')
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  // Categorize objects
  const animals = displayObjects.filter((obj) => obj.isAnimal === true);
  const nonAnimals = displayObjects.filter((obj) => obj.isAnimal !== true);

  const itemsPerRow = 5;
  const rowsPerPage = 15;
  const itemsPerPage = itemsPerRow * rowsPerPage;

  const paginatedObjects = displayObjects.slice(
    (page - 1) * itemsPerPage,
    page * itemsPerPage
  );

  const totalPages = Math.ceil(displayObjects.length / itemsPerPage);

  return (
    <div className={`fixed right-0 top-0 h-full w-96 zelda-panel shadow-2xl z-40 overflow-hidden flex flex-col transition-transform duration-300 ${
      isDrawerOpen ? 'translate-x-0' : 'translate-x-full'
    }`}>
      {/* Header */}
      <div className="p-4 border-b-4 border-zelda-brown flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={handleCreateNew}
            className="zelda-btn text-lg font-bold px-5 py-3"
            title="Create new object"
          >
            + New
          </button>
          <h2 className="text-sm text-zelda-dark">Objects</h2>
        </div>
        <button
          onClick={() => setDrawerOpen(false)}
          className="zelda-btn text-xs px-3 py-2"
        >
          X
        </button>
      </div>

      {/* Search */}
      <div className="p-4 border-b-4 border-zelda-brown">
        <input
          type="text"
          placeholder="Search objects..."
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setPage(1);
          }}
          className="zelda-input w-full"
        />
      </div>

      {/* Object Grid */}
      <div className="flex-1 overflow-y-auto p-4">
        {/* Animals Section */}
        {animals.length > 0 && (
          <div className="mb-6">
            <h3 className="text-sm font-bold text-zelda-dark mb-3 flex items-center gap-2">
              <span>🐾 动物</span>
              <span className="text-xs text-gray-500">({animals.length})</span>
            </h3>
            <div className="grid grid-cols-5 gap-2">
              {animals.map((obj) => (
                <div
                  key={obj._id}
                  onClick={() => obj.status === 'completed' ? handleObjectClick(obj._id) : null}
                  className={`aspect-square border-2 ${
                    obj.status === 'failed'
                      ? 'border-red-500 bg-red-100'
                      : 'border-zelda-green cursor-pointer hover:border-zelda-gold'
                  } transition-all group relative overflow-hidden`}
                  title={obj.status === 'failed' ? `Failed: ${obj.error || 'Unknown error'}` : obj.name}
                >
                  {obj.status === 'completed' && obj.gifUrl && (
                    <video
                      key={`${obj._id}-${obj.gifUrl}`}
                      src={`${API_URL}${obj.gifUrl}`}
                      autoPlay
                      loop
                      muted
                      playsInline
                      className="w-full h-full object-cover"
                      onError={(e) => console.error('Video load error:', obj.name, e)}
                      onLoadedData={() => console.log('Video loaded:', obj.name)}
                    />
                  )}
                  {obj.status === 'failed' && (
                    <div className="w-full h-full flex flex-col items-center justify-center p-2">
                      <div className="text-2xl mb-1">❌</div>
                      <div className="text-xs text-red-700 text-center font-bold">Failed</div>
                      {obj.error && (
                        <div className="text-[10px] text-red-600 text-center mt-1 line-clamp-2">
                          {obj.error}
                        </div>
                      )}
                    </div>
                  )}
                  {/* Delete button - appears on hover */}
                  <button
                    onClick={(e) => handleDelete(e, obj._id, obj.name)}
                    className="absolute top-1 right-1 bg-red-600 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-700 z-10"
                    title="Delete object"
                  >
                    ×
                  </button>
                  {/* Tooltip on hover */}
                  <div className="absolute bottom-0 left-0 right-0 bg-black bg-opacity-75 text-white text-xs p-1 opacity-0 group-hover:opacity-100 transition-opacity overflow-hidden text-ellipsis whitespace-nowrap">
                    {obj.name}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Non-Animals Section */}
        {nonAnimals.length > 0 && (
          <div>
            <h3 className="text-sm font-bold text-zelda-dark mb-3 flex items-center gap-2">
              <span>📦 物体</span>
              <span className="text-xs text-gray-500">({nonAnimals.length})</span>
            </h3>
            <div className="grid grid-cols-5 gap-2">
              {nonAnimals.map((obj) => (
                <div
                  key={obj._id}
                  onClick={() => obj.status === 'completed' ? handleObjectClick(obj._id) : null}
                  className={`aspect-square border-2 ${
                    obj.status === 'failed'
                      ? 'border-red-500 bg-red-100'
                      : 'border-zelda-green cursor-pointer hover:border-zelda-gold'
                  } transition-all group relative overflow-hidden`}
                  title={obj.status === 'failed' ? `Failed: ${obj.error || 'Unknown error'}` : obj.name}
                >
                  {obj.status === 'completed' && obj.gifUrl && (
                    <video
                      key={`${obj._id}-${obj.gifUrl}`}
                      src={`${API_URL}${obj.gifUrl}`}
                      autoPlay
                      loop
                      muted
                      playsInline
                      className="w-full h-full object-cover"
                      onError={(e) => console.error('Video load error:', obj.name, e)}
                      onLoadedData={() => console.log('Video loaded:', obj.name)}
                    />
                  )}
                  {obj.status === 'failed' && (
                    <div className="w-full h-full flex flex-col items-center justify-center p-2">
                      <div className="text-2xl mb-1">❌</div>
                      <div className="text-xs text-red-700 text-center font-bold">Failed</div>
                      {obj.error && (
                        <div className="text-[10px] text-red-600 text-center mt-1 line-clamp-2">
                          {obj.error}
                        </div>
                      )}
                    </div>
                  )}
                  {/* Delete button - appears on hover */}
                  <button
                    onClick={(e) => handleDelete(e, obj._id, obj.name)}
                    className="absolute top-1 right-1 bg-red-600 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-700 z-10"
                    title="Delete object"
                  >
                    ×
                  </button>
                  {/* Tooltip on hover */}
                  <div className="absolute bottom-0 left-0 right-0 bg-black bg-opacity-75 text-white text-xs p-1 opacity-0 group-hover:opacity-100 transition-opacity overflow-hidden text-ellipsis whitespace-nowrap">
                    {obj.name}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {displayObjects.length === 0 && (
          <div className="text-center text-zelda-dark mt-8">
            <p className="text-xs">No objects yet.</p>
            <p className="text-xs mt-2">Click + to create one!</p>
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="p-4 border-t-4 border-zelda-brown flex justify-between items-center">
          <button
            onClick={() => setPage(Math.max(1, page - 1))}
            disabled={page === 1}
            className="zelda-btn text-xs px-3 py-2 disabled:opacity-50"
          >
            Prev
          </button>
          <span className="text-xs text-zelda-dark">
            Page {page} / {totalPages}
          </span>
          <button
            onClick={() => setPage(Math.min(totalPages, page + 1))}
            disabled={page === totalPages}
            className="zelda-btn text-xs px-3 py-2 disabled:opacity-50"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
};

export default ObjectDrawer;
