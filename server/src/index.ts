import express from 'express';
import cors from 'cors';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { config } from './config/index.js';
import { initializeSocket } from './socket/index.js';
import objectsRouter from './routes/objects.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serve static files (GIFs)
app.use('/gifs', express.static(path.join(__dirname, '../public/gifs')));

// Routes
app.use('/api', objectsRouter);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Initialize Socket.IO
const io = initializeSocket(server);

// Initialize Game Engine
import { initGameEngine, stopGameEngine } from './services/gameEngine.js';
initGameEngine(io);

// Start server (using JSON file DB)
console.log('✅ Using JSON file database');
server.listen(config.server.port, () => {
  console.log(`🚀 Server running on http://localhost:${config.server.port}`);
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully');
  stopGameEngine();
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});
