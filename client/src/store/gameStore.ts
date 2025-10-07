import { create } from 'zustand';
import type { GameObject, PlacedObject } from '../types/index';
import { io, Socket } from 'socket.io-client';
import { API_URL } from '../types/index';

interface GameState {
  // Game objects library
  gameObjects: GameObject[];
  placedObjects: PlacedObject[];

  // UI state
  isDrawerOpen: boolean;
  selectedGridPos: { x: number; y: number } | null;
  selectedPlacedObject: PlacedObject | null;
  isCreateModalOpen: boolean;

  // Socket
  socket: Socket | null;

  // Actions
  setDrawerOpen: (open: boolean) => void;
  setSelectedGridPos: (pos: { x: number; y: number } | null) => void;
  setSelectedPlacedObject: (obj: PlacedObject | null) => void;
  setCreateModalOpen: (open: boolean) => void;

  // Data actions
  fetchGameObjects: (page?: number, search?: string) => Promise<void>;
  fetchPlacedObjects: () => Promise<void>;
  createGameObject: (name: string, model?: string, inputReference?: string) => Promise<void>;
  deleteGameObject: (id: string) => Promise<void>;
  placeObject: (objectId: string, gridX: number, gridY: number) => Promise<void>;
  updatePlacedObject: (id: string, data: Partial<PlacedObject>) => Promise<void>;
  deletePlacedObject: (id: string) => Promise<void>;
  copyPlacedObject: (id: string) => Promise<void>;

  // Socket actions
  initializeSocket: () => void;
}

export const useGameStore = create<GameState>((set, get) => ({
  gameObjects: [],
  placedObjects: [],
  isDrawerOpen: false,
  selectedGridPos: null,
  selectedPlacedObject: null,
  isCreateModalOpen: false,
  socket: null,

  setDrawerOpen: (open) => set({ isDrawerOpen: open }),
  setSelectedGridPos: (pos) => {
    set({ selectedGridPos: pos });
    if (pos) {
      set({ isDrawerOpen: true });
    }
  },
  setSelectedPlacedObject: (obj) => set({ selectedPlacedObject: obj }),
  setCreateModalOpen: (open) => set({ isCreateModalOpen: open }),

  fetchGameObjects: async (page = 1, search = '') => {
    try {
      const response = await fetch(
        `${API_URL}/api/objects?page=${page}&limit=75&search=${search}`
      );
      const data = await response.json();
      set({ gameObjects: data.objects });
    } catch (error) {
      console.error('Failed to fetch game objects:', error);
    }
  },

  fetchPlacedObjects: async () => {
    try {
      const response = await fetch(`${API_URL}/api/placed-objects`);
      const data = await response.json();
      set({ placedObjects: data });
    } catch (error) {
      console.error('Failed to fetch placed objects:', error);
    }
  },

  createGameObject: async (name, model, inputReference) => {
    try {
      console.log('🎨 Creating new object:', { name, model, inputReference: inputReference ? 'provided' : 'none' });
      const response = await fetch(`${API_URL}/api/objects`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, model, inputReference }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const newObject = await response.json();
      console.log('✅ Object created:', newObject);

      // Add to list
      set((state) => ({
        gameObjects: [newObject, ...state.gameObjects],
      }));

      // If there's a selected grid position, place it immediately
      const { selectedGridPos } = get();
      if (selectedGridPos) {
        console.log('📍 Placing object at grid position:', selectedGridPos);
        await get().placeObject(newObject._id, selectedGridPos.x, selectedGridPos.y);
      }
    } catch (error) {
      console.error('❌ Failed to create game object:', error);
    }
  },

  deleteGameObject: async (id) => {
    try {
      await fetch(`${API_URL}/api/objects/${id}`, {
        method: 'DELETE',
      });

      set((state) => ({
        gameObjects: state.gameObjects.filter((obj) => obj._id !== id),
      }));
    } catch (error) {
      console.error('Failed to delete game object:', error);
    }
  },

  placeObject: async (objectId, gridX, gridY) => {
    try {
      const response = await fetch(`${API_URL}/api/placed-objects`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ objectId, gridX, gridY, gridWidth: 3, gridHeight: 3 }),
      });
      const placedObject = await response.json();

      set((state) => ({
        placedObjects: [...state.placedObjects, placedObject],
        selectedGridPos: null,
        isDrawerOpen: false,
      }));
    } catch (error) {
      console.error('Failed to place object:', error);
    }
  },

  updatePlacedObject: async (id, data) => {
    try {
      const response = await fetch(`${API_URL}/api/placed-objects/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const updated = await response.json();

      set((state) => ({
        placedObjects: state.placedObjects.map((obj) =>
          obj._id === id ? updated : obj
        ),
      }));
    } catch (error) {
      console.error('Failed to update placed object:', error);
    }
  },

  deletePlacedObject: async (id) => {
    try {
      await fetch(`${API_URL}/api/placed-objects/${id}`, {
        method: 'DELETE',
      });

      set((state) => ({
        placedObjects: state.placedObjects.filter((obj) => obj._id !== id),
        selectedPlacedObject: null,
      }));
    } catch (error) {
      console.error('Failed to delete placed object:', error);
    }
  },

  copyPlacedObject: async (id) => {
    try {
      const response = await fetch(`${API_URL}/api/placed-objects/${id}/copy`, {
        method: 'POST',
      });
      const copied = await response.json();

      set((state) => ({
        placedObjects: [...state.placedObjects, copied],
      }));
    } catch (error) {
      console.error('Failed to copy placed object:', error);
    }
  },

  initializeSocket: () => {
    const socket = io(API_URL);

    socket.on('connect', () => {
      console.log('🔌 Socket connected to server');
    });

    socket.on('disconnect', () => {
      console.log('🔌 Socket disconnected from server');
    });

    socket.on('object:updated', (gameObject: GameObject) => {
      console.log('🔄 Object updated via socket:', gameObject);
      set((state) => ({
        gameObjects: state.gameObjects.map((obj) =>
          obj._id === gameObject._id ? gameObject : obj
        ),
      }));
    });

    socket.on('object:progress', ({ objectId, progress }: { objectId: string; progress: number }) => {
      console.log(`⏳ Object ${objectId} progress: ${progress}%`);
    });

    set({ socket });
  },
}));
