import { Server } from 'socket.io';
import { Server as HTTPServer } from 'http';
import { db } from '../db/jsonDb.js';
import { videoQueue } from '../workers/videoWorker.js';

export const initializeSocket = (server: HTTPServer) => {
  const io = new Server(server, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
  });

  io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);

    socket.on('disconnect', () => {
      console.log('Client disconnected:', socket.id);
    });
  });

  // Listen to video processing events
  videoQueue.on('completed', async (job) => {
    const { objectId } = job.data;
    const gameObject = db.gameObjects.findById(objectId);

    io.emit('object:updated', gameObject);
  });

  videoQueue.on('failed', async (job, err) => {
    const { objectId } = job.data;
    const gameObject = db.gameObjects.findById(objectId);

    io.emit('object:updated', gameObject);
  });

  videoQueue.on('progress', async (job, progress) => {
    const { objectId } = job.data;

    io.emit('object:progress', {
      objectId,
      progress,
    });
  });

  return io;
};

export const emitPlacedObjectUpdate = (io: Server, event: string, data: any) => {
  io.emit(event, data);
};
