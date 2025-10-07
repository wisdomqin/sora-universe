import React, { useRef, useEffect, useState } from 'react';
import { Stage, Layer, Rect, Image as KonvaImage, Group, Text, Line, Circle } from 'react-konva';
import { useGameStore } from '../store/gameStore';
import { GRID_SIZE, API_URL } from '../types/index';
import { useGameEvents } from '../hooks/useGameEvents';
import Konva from 'konva';

const GameCanvas: React.FC = () => {
  const stageRef = useRef<Konva.Stage>(null);
  const layerRef = useRef<Konva.Layer>(null);
  const [stageSize, setStageSize] = useState({ width: window.innerWidth, height: window.innerHeight });
  const [stagePos, setStagePos] = useState({ x: 0, y: 0 });
  const [stageScale, setStageScale] = useState(1);
  const [videos, setVideos] = useState<Map<string, HTMLVideoElement>>(new Map());
  const [hoveredGridPos, setHoveredGridPos] = useState<{ x: number; y: number } | null>(null);
  const [hoveredObject, setHoveredObject] = useState<string | null>(null);
  const [draggedObject, setDraggedObject] = useState<{ id: string; originalX: number; originalY: number } | null>(null);
  const [objectProgress, setObjectProgress] = useState<Map<string, number>>(new Map());
  const [fakeProgress, setFakeProgress] = useState<Map<string, number>>(new Map());
  const [progressTimers, setProgressTimers] = useState<Map<string, NodeJS.Timeout>>(new Map());
  const [resizingObject, setResizingObject] = useState<{ id: string; originalWidth: number; originalHeight: number } | null>(null);

  // 使用游戏事件 hook
  const { battleAnimations } = useGameEvents();

  const {
    placedObjects,
    gameObjects,
    setSelectedGridPos,
    setSelectedPlacedObject,
    selectedPlacedObject,
    updatePlacedObject,
    copyPlacedObject,
    deletePlacedObject,
    socket,
  } = useGameStore();

  useEffect(() => {
    const handleResize = () => {
      setStageSize({ width: window.innerWidth, height: window.innerHeight });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Check if we're in an input field
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
        return;
      }

      if (!selectedPlacedObject) return;

      // Copy: Ctrl+C or Cmd+C
      if ((e.ctrlKey || e.metaKey) && e.key === 'c') {
        e.preventDefault();
        console.log('📋 Copying object:', selectedPlacedObject._id);
        copyPlacedObject(selectedPlacedObject._id);
      }

      // Delete: Delete or Backspace
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        console.log('🗑️ Deleting object:', selectedPlacedObject._id);
        deletePlacedObject(selectedPlacedObject._id);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedPlacedObject, copyPlacedObject, deletePlacedObject]);

  // Listen to socket progress updates
  useEffect(() => {
    if (!socket) return;

    const handleProgress = ({ objectId, progress }: { objectId: string; progress: number }) => {
      setObjectProgress((prev) => new Map(prev).set(objectId, progress));

      // Clear fake progress timer when real progress arrives
      setProgressTimers((prev) => {
        const timer = prev.get(objectId);
        if (timer) {
          clearInterval(timer);
          const newTimers = new Map(prev);
          newTimers.delete(objectId);
          return newTimers;
        }
        return prev;
      });

      // Clear fake progress
      setFakeProgress((prev) => {
        const newMap = new Map(prev);
        newMap.delete(objectId);
        return newMap;
      });
    };

    socket.on('object:progress', handleProgress);

    return () => {
      socket.off('object:progress', handleProgress);
    };
  }, [socket]);

  // Start fake progress for stuck objects at 30%
  useEffect(() => {
    placedObjects.forEach((placedObj) => {
      const gameObj = gameObjects.find((obj) => obj._id === placedObj.objectId);
      if (!gameObj || gameObj.status !== 'processing') return;

      const realProgress = objectProgress.get(placedObj.objectId) || 0;

      // If stuck at 30% and no fake progress timer exists
      if (realProgress === 30 && !progressTimers.has(placedObj.objectId)) {
        // Start fake progress from 30% to 80% over 120 seconds
        const startTime = Date.now();
        const timer = setInterval(() => {
          const elapsed = Date.now() - startTime;
          const progress = 30 + (elapsed / 120000) * 50; // 30% to 80% over 120 seconds

          if (progress >= 80) {
            clearInterval(timer);
            setFakeProgress((prev) => {
              const newMap = new Map(prev);
              newMap.set(placedObj.objectId, 80);
              return newMap;
            });
            setProgressTimers((prev) => {
              const newTimers = new Map(prev);
              newTimers.delete(placedObj.objectId);
              return newTimers;
            });
          } else {
            setFakeProgress((prev) => new Map(prev).set(placedObj.objectId, progress));
          }
        }, 1000); // Update every second

        setProgressTimers((prev) => new Map(prev).set(placedObj.objectId, timer));
      }
    });
  }, [placedObjects, gameObjects, objectProgress]);

  // Cleanup timers for completed/failed objects
  useEffect(() => {
    const timersToClean: string[] = [];
    progressTimers.forEach((timer, objectId) => {
      const gameObj = gameObjects.find((obj) => obj._id === objectId);
      if (!gameObj || gameObj.status === 'completed' || gameObj.status === 'failed') {
        clearInterval(timer);
        timersToClean.push(objectId);
      }
    });

    if (timersToClean.length > 0) {
      setProgressTimers((prev) => {
        const newTimers = new Map(prev);
        timersToClean.forEach(id => newTimers.delete(id));
        return newTimers;
      });
    }
  }, [gameObjects, progressTimers]);

  // Load videos for game objects
  useEffect(() => {
    const newVideos = new Map<string, HTMLVideoElement>();

    placedObjects.forEach((placedObj) => {
      const gameObj = gameObjects.find((obj) => obj._id === placedObj.objectId);
      if (gameObj && gameObj.status === 'completed' && gameObj.gifUrl) {
        if (!newVideos.has(gameObj._id)) {
          const video = document.createElement('video');
          video.src = `${API_URL}${gameObj.gifUrl}`;
          video.loop = true;
          video.muted = true;
          video.autoplay = true;
          video.playsInline = true;
          video.onloadeddata = () => {
            video.play().catch(e => console.error('Video play error:', e));
            setVideos((prev) => new Map(prev).set(gameObj._id, video));
          };
          newVideos.set(gameObj._id, video);
        }
      }
    });
  }, [placedObjects, gameObjects]);

  // Animation loop to update video frames
  useEffect(() => {
    if (videos.size === 0) return;

    const anim = new Konva.Animation(() => {
      // This will trigger a redraw on each animation frame
    }, layerRef.current);

    anim.start();

    return () => {
      anim.stop();
    };
  }, [videos]);

  const handleStageClick = (e: Konva.KonvaEventObject<MouseEvent>) => {
    // If clicked on empty space
    if (e.target === e.target.getStage()) {
      const stage = e.target;
      const pointerPos = stage.getPointerPosition();

      if (pointerPos) {
        const scale = stage.scaleX();
        // Convert to grid coordinates
        const gridX = Math.floor((pointerPos.x - stagePos.x) / scale / GRID_SIZE);
        const gridY = Math.floor((pointerPos.y - stagePos.y) / scale / GRID_SIZE);

        setSelectedGridPos({ x: gridX, y: gridY });
        setSelectedPlacedObject(null);
      }
    }
  };

  const handleObjectClick = (placedObj: typeof placedObjects[0]) => {
    setSelectedPlacedObject(placedObj);
  };

  const handleWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();

    const stage = e.target.getStage();
    if (!stage) return;

    const oldScale = stage.scaleX();
    const pointer = stage.getPointerPosition();
    if (!pointer) return;

    const mousePointTo = {
      x: (pointer.x - stage.x()) / oldScale,
      y: (pointer.y - stage.y()) / oldScale,
    };

    // Calculate new scale (limit between 0.1 and 5)
    const scaleBy = 1.1;
    const newScale = e.evt.deltaY > 0 ? oldScale / scaleBy : oldScale * scaleBy;
    const clampedScale = Math.max(0.1, Math.min(5, newScale));

    setStageScale(clampedScale);

    const newPos = {
      x: pointer.x - mousePointTo.x * clampedScale,
      y: pointer.y - mousePointTo.y * clampedScale,
    };

    setStagePos(newPos);
  };

  const handleStageMouseMove = (e: Konva.KonvaEventObject<MouseEvent>) => {
    const stage = e.target.getStage();
    if (!stage) return;

    const pointerPos = stage.getPointerPosition();
    if (!pointerPos) return;

    const scale = stage.scaleX();

    // Convert to grid coordinates
    const gridX = Math.floor((pointerPos.x - stagePos.x) / scale / GRID_SIZE);
    const gridY = Math.floor((pointerPos.y - stagePos.y) / scale / GRID_SIZE);

    // Check if hovering over any placed object
    let foundObject = false;
    for (const placedObj of placedObjects) {
      const objWidth = placedObj.gridWidth || 3;
      const objHeight = placedObj.gridHeight || 3;
      if (
        gridX >= placedObj.gridX &&
        gridX < placedObj.gridX + objWidth &&
        gridY >= placedObj.gridY &&
        gridY < placedObj.gridY + objHeight
      ) {
        setHoveredObject(placedObj._id);
        setHoveredGridPos(null);
        foundObject = true;
        break;
      }
    }

    if (!foundObject) {
      setHoveredObject(null);
      setHoveredGridPos({ x: gridX, y: gridY });
    }
  };

  const checkCollision = (
    gridX: number,
    gridY: number,
    gridWidth: number,
    gridHeight: number,
    excludeId?: string
  ): boolean => {
    for (const placedObj of placedObjects) {
      if (excludeId && placedObj._id === excludeId) continue;

      const objWidth = placedObj.gridWidth || 3;
      const objHeight = placedObj.gridHeight || 3;

      // Check if rectangles overlap
      if (
        gridX < placedObj.gridX + objWidth &&
        gridX + gridWidth > placedObj.gridX &&
        gridY < placedObj.gridY + objHeight &&
        gridY + gridHeight > placedObj.gridY
      ) {
        return true; // Collision detected
      }
    }
    return false; // No collision
  };

  const handleObjectDragEnd = (e: Konva.KonvaEventObject<DragEvent>, placedObj: typeof placedObjects[0]) => {
    const newX = e.target.x();
    const newY = e.target.y();

    // Convert to grid coordinates
    const newGridX = Math.round(newX / GRID_SIZE);
    const newGridY = Math.round(newY / GRID_SIZE);

    // Update position (allow overlap)
    e.target.position({
      x: newGridX * GRID_SIZE,
      y: newGridY * GRID_SIZE,
    });

    // Update in backend
    updatePlacedObject(placedObj._id, {
      gridX: newGridX,
      gridY: newGridY,
    });

    setDraggedObject(null);
  };

  const handleObjectDragStart = (placedObj: typeof placedObjects[0]) => {
    setDraggedObject({
      id: placedObj._id,
      originalX: placedObj.gridX * GRID_SIZE,
      originalY: placedObj.gridY * GRID_SIZE,
    });
  };

  const handleResizeStart = (placedObj: typeof placedObjects[0]) => {
    const objWidth = placedObj.gridWidth || 3;
    const objHeight = placedObj.gridHeight || 3;
    setResizingObject({
      id: placedObj._id,
      originalWidth: objWidth,
      originalHeight: objHeight,
    });
  };

  const handleResizeDrag = (e: Konva.KonvaEventObject<DragEvent>, placedObj: typeof placedObjects[0]) => {
    const stage = e.target.getStage();
    if (!stage) return;

    const scale = stage.scaleX();
    const handlePos = e.target.position();

    // Convert handle position to grid coordinates (max 31x31 ~= 1000 grids)
    const newWidth = Math.max(1, Math.min(31, Math.round((handlePos.x - placedObj.gridX * GRID_SIZE) / GRID_SIZE)));
    const newHeight = Math.max(1, Math.min(31, Math.round((handlePos.y - placedObj.gridY * GRID_SIZE) / GRID_SIZE)));

    // Snap handle to grid
    e.target.position({
      x: (placedObj.gridX + newWidth) * GRID_SIZE,
      y: (placedObj.gridY + newHeight) * GRID_SIZE,
    });
  };

  const handleResizeEnd = (e: Konva.KonvaEventObject<DragEvent>, placedObj: typeof placedObjects[0]) => {
    const handlePos = e.target.position();

    // Calculate new size in grid units (max 31x31 ~= 1000 grids)
    const newWidth = Math.max(1, Math.min(31, Math.round((handlePos.x - placedObj.gridX * GRID_SIZE) / GRID_SIZE)));
    const newHeight = Math.max(1, Math.min(31, Math.round((handlePos.y - placedObj.gridY * GRID_SIZE) / GRID_SIZE)));

    // Update size in backend (allow overlap)
    updatePlacedObject(placedObj._id, {
      gridWidth: newWidth,
      gridHeight: newHeight,
    });

    setResizingObject(null);
  };

  // Draw grid
  const renderGrid = () => {
    const gridElements = [];
    const visibleCols = Math.ceil(stageSize.width / stageScale / GRID_SIZE) + 2;
    const visibleRows = Math.ceil(stageSize.height / stageScale / GRID_SIZE) + 2;

    const startCol = Math.floor(-stagePos.x / stageScale / GRID_SIZE);
    const startRow = Math.floor(-stagePos.y / stageScale / GRID_SIZE);

    for (let i = 0; i < visibleCols; i++) {
      for (let j = 0; j < visibleRows; j++) {
        const x = (startCol + i) * GRID_SIZE;
        const y = (startRow + j) * GRID_SIZE;
        const gridX = startCol + i;
        const gridY = startRow + j;

        const isHovered = hoveredGridPos && hoveredGridPos.x === gridX && hoveredGridPos.y === gridY;

        gridElements.push(
          <Rect
            key={`grid-${gridX}-${gridY}`}
            x={x}
            y={y}
            width={GRID_SIZE}
            height={GRID_SIZE}
            stroke="#E0E0E0"
            strokeWidth={1}
            opacity={0.8}
            listening={false}
          />
        );

        // Show plus icon on hover for empty cells
        if (isHovered) {
          const plusSize = GRID_SIZE * 0.5;
          const centerX = x + GRID_SIZE / 2;
          const centerY = y + GRID_SIZE / 2;
          const lineWidth = plusSize * 0.15;

          gridElements.push(
            <Group key={`hover-${gridX}-${gridY}`}>
              <Line
                points={[
                  centerX - plusSize / 2,
                  centerY,
                  centerX + plusSize / 2,
                  centerY,
                ]}
                stroke="#4A90E2"
                strokeWidth={lineWidth}
                listening={false}
              />
              <Line
                points={[
                  centerX,
                  centerY - plusSize / 2,
                  centerX,
                  centerY + plusSize / 2,
                ]}
                stroke="#4A90E2"
                strokeWidth={lineWidth}
                listening={false}
              />
            </Group>
          );
        }
      }
    }

    return gridElements;
  };

  // Render placed objects
  const renderPlacedObjects = () => {
    return placedObjects
      .sort((a, b) => a.zIndex - b.zIndex)
      .map((placedObj) => {
        const gameObj = gameObjects.find((obj) => obj._id === placedObj.objectId);
        const video = videos.get(placedObj.objectId);

        const x = placedObj.gridX * GRID_SIZE;
        const y = placedObj.gridY * GRID_SIZE;
        const width = (placedObj.gridWidth || 3) * GRID_SIZE;
        const height = (placedObj.gridHeight || 3) * GRID_SIZE;

        const isHovered = hoveredObject === placedObj._id;
        const isSelected = selectedPlacedObject?._id === placedObj._id;

        // Show placeholder for pending/processing/failed objects
        if (!gameObj || gameObj.status !== 'completed' || !video) {
          const realProgress = objectProgress.get(placedObj.objectId) || 0;
          const simulatedProgress = fakeProgress.get(placedObj.objectId);
          const progress = simulatedProgress !== undefined ? simulatedProgress : realProgress;
          const showProgress = gameObj && (gameObj.status === 'pending' || gameObj.status === 'processing');
          const isFailed = gameObj?.status === 'failed';
          const isAnimal = gameObj?.isAnimal === true;

          return (
            <Group key={placedObj._id}>
              <Rect
                x={x}
                y={y}
                width={width}
                height={height}
                fill={isFailed ? "#E74C3C" : "#F4D03F"}
                stroke={isHovered ? '#4A90E2' : '#8B4513'}
                strokeWidth={4}
                opacity={0.6}
                onClick={() => handleObjectClick(placedObj)}
                draggable={!isAnimal}
                onDragStart={(e) => {
                  e.cancelBubble = true;
                  handleObjectDragStart(placedObj);
                }}
                onDragEnd={(e) => {
                  e.cancelBubble = true;
                  handleObjectDragEnd(e, placedObj);
                }}
              />
              {isFailed && (
                <>
                  <Text
                    x={x}
                    y={y + height / 2 - 20}
                    width={width}
                    text="❌ Failed"
                    fontSize={16}
                    fontStyle="bold"
                    fill="#FFF"
                    align="center"
                  />
                  {gameObj.error && (
                    <Text
                      x={x + 5}
                      y={y + height / 2 + 5}
                      width={width - 10}
                      text={gameObj.error}
                      fontSize={10}
                      fill="#FFF"
                      align="center"
                      wrap="word"
                    />
                  )}
                </>
              )}
              {showProgress && !isFailed && (
                <Text
                  x={x}
                  y={y + height / 2 - 10}
                  width={width}
                  text={progress === 0 ? 'Waiting in line' : `${Math.round(progress)}%`}
                  fontSize={16}
                  fontStyle="bold"
                  fill="#333"
                  align="center"
                  listening={false}
                />
              )}
              {isHovered && renderObjectBorder(placedObj)}
              {isSelected && renderResizeHandle(placedObj)}
            </Group>
          );
        }

        // Check if this object is in battle
        const isBattling = battleAnimations.some(
          (anim) => anim.placedId1 === placedObj._id || anim.placedId2 === placedObj._id
        );
        const isAnimal = gameObj?.isAnimal === true;
        const isDraggable = !isAnimal;

        // Debug log
        if (isSelected) {
          console.log(`Object: ${gameObj.name}, isAnimal: ${isAnimal}, draggable: ${isDraggable}`);
        }

        return (
          <Group key={placedObj._id}>
            <KonvaImage
              x={x}
              y={y}
              width={width}
              height={height}
              image={video}
              onClick={() => handleObjectClick(placedObj)}
              onTap={() => handleObjectClick(placedObj)}
              draggable={isDraggable}
              onDragStart={(e) => {
                e.cancelBubble = true;
                handleObjectDragStart(placedObj);
              }}
              onDragEnd={(e) => {
                e.cancelBubble = true;
                handleObjectDragEnd(e, placedObj);
              }}
              stroke={isSelected ? '#F4D03F' : undefined}
              strokeWidth={isSelected ? 4 : 0}
            />

            {/* Battle animation - red pulsing circle */}
            {isBattling && (
              <Circle
                x={x + width / 2}
                y={y + height / 2}
                radius={Math.max(width, height) / 2 + 10}
                stroke="red"
                strokeWidth={4}
                listening={false}
                opacity={0.7}
              />
            )}

            {/* Win count badge */}
            {placedObj.wins && placedObj.wins > 0 && (
              <Group>
                <Circle
                  x={x + width - 15}
                  y={y + 15}
                  radius={12}
                  fill="red"
                  listening={false}
                />
                <Text
                  x={x + width - 15 - 10}
                  y={y + 15 - 8}
                  width={20}
                  text={placedObj.wins.toString()}
                  fontSize={14}
                  fontStyle="bold"
                  fill="white"
                  align="center"
                  listening={false}
                />
              </Group>
            )}

            {isHovered && renderObjectBorder(placedObj)}
            {isSelected && renderResizeHandle(placedObj)}
          </Group>
        );
      });
  };

  // Render border for hovered objects
  const renderObjectBorder = (placedObj: typeof placedObjects[0]) => {
    const elements = [];
    const objWidth = placedObj.gridWidth || 3;
    const objHeight = placedObj.gridHeight || 3;
    for (let i = 0; i < objWidth; i++) {
      for (let j = 0; j < objHeight; j++) {
        const cellX = (placedObj.gridX + i) * GRID_SIZE;
        const cellY = (placedObj.gridY + j) * GRID_SIZE;

        elements.push(
          <Rect
            key={`border-${placedObj._id}-${i}-${j}`}
            x={cellX}
            y={cellY}
            width={GRID_SIZE}
            height={GRID_SIZE}
            stroke="#4A90E2"
            strokeWidth={3}
            listening={false}
          />
        );
      }
    }
    return elements;
  };

  // Render resize handle for selected object
  const renderResizeHandle = (placedObj: typeof placedObjects[0]) => {
    const objWidth = placedObj.gridWidth || 3;
    const objHeight = placedObj.gridHeight || 3;
    const handleSize = 12;
    const handleX = (placedObj.gridX + objWidth) * GRID_SIZE;
    const handleY = (placedObj.gridY + objHeight) * GRID_SIZE;

    return (
      <Rect
        key={`resize-${placedObj._id}`}
        x={handleX - handleSize / 2}
        y={handleY - handleSize / 2}
        width={handleSize}
        height={handleSize}
        fill="#F4D03F"
        stroke="#333"
        strokeWidth={2}
        draggable={true}
        onDragStart={(e) => {
          e.cancelBubble = true;
          handleResizeStart(placedObj);
        }}
        onDragMove={(e) => {
          e.cancelBubble = true;
          handleResizeDrag(e, placedObj);
        }}
        onDragEnd={(e) => {
          e.cancelBubble = true;
          handleResizeEnd(e, placedObj);
        }}
        onMouseEnter={(e) => {
          const stage = e.target.getStage();
          if (stage) {
            stage.container().style.cursor = 'nwse-resize';
          }
        }}
        onMouseLeave={(e) => {
          const stage = e.target.getStage();
          if (stage) {
            stage.container().style.cursor = 'default';
          }
        }}
      />
    );
  };

  return (
    <div className="absolute inset-0 bg-white">
      <Stage
        ref={stageRef}
        width={stageSize.width}
        height={stageSize.height}
        draggable
        x={stagePos.x}
        y={stagePos.y}
        scaleX={stageScale}
        scaleY={stageScale}
        onWheel={handleWheel}
        onDragEnd={(e) => {
          setStagePos({ x: e.target.x(), y: e.target.y() });
        }}
        onClick={handleStageClick}
        onTap={handleStageClick}
        onMouseMove={handleStageMouseMove}
      >
        <Layer ref={layerRef}>
          {renderGrid()}
          {renderPlacedObjects()}
        </Layer>
      </Stage>
    </div>
  );
};

export default GameCanvas;
