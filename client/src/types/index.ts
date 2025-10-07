export interface GameObject {
  _id: string;
  name: string;
  gifUrl: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  videoId?: string;
  createdAt: string;
  error?: string;
  isAnimal?: boolean;  // 是否是动物
}

export interface PlacedObject {
  _id: string;
  objectId: string;
  gridX: number;
  gridY: number;
  gridWidth: number;
  gridHeight: number;
  zIndex: number;
  createdAt: string;
  wins?: number;  // 获胜次数
}

export interface BattleRecord {
  _id: string;
  winnerId: string;
  winnerName: string;
  loserId: string;
  loserName: string;
  reason: string;
  createdAt: string;
}

export const GRID_SIZE = 64; // pixels
export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';
