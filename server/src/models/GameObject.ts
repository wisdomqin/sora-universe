import mongoose from 'mongoose';

export interface IGameObject {
  _id?: string;
  name: string; // User's prompt
  gifUrl: string; // Path to GIF file
  status: 'pending' | 'processing' | 'completed' | 'failed';
  videoId?: string; // Sora video ID
  createdAt: Date;
  error?: string;
}

export interface IPlacedObject {
  _id?: string;
  objectId: string; // Reference to GameObject
  gridX: number;
  gridY: number;
  gridWidth: number; // 1-10
  gridHeight: number; // 1-10
  zIndex: number;
  createdAt: Date;
}

const GameObjectSchema = new mongoose.Schema<IGameObject>({
  name: { type: String, required: true },
  gifUrl: { type: String, default: '' },
  status: { type: String, enum: ['pending', 'processing', 'completed', 'failed'], default: 'pending' },
  videoId: { type: String },
  error: { type: String },
  createdAt: { type: Date, default: Date.now }
});

const PlacedObjectSchema = new mongoose.Schema<IPlacedObject>({
  objectId: { type: String, required: true },
  gridX: { type: Number, required: true },
  gridY: { type: Number, required: true },
  gridWidth: { type: Number, required: true, min: 1, max: 10 },
  gridHeight: { type: Number, required: true, min: 1, max: 10 },
  zIndex: { type: Number, required: true },
  createdAt: { type: Date, default: Date.now }
});

export const GameObject = mongoose.model<IGameObject>('GameObject', GameObjectSchema);
export const PlacedObject = mongoose.model<IPlacedObject>('PlacedObject', PlacedObjectSchema);
