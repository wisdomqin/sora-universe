import express from 'express';
import { db } from '../db/jsonDb.js';
import { addVideoJob } from '../workers/videoWorker.js';

const router = express.Router();

// Create a new game object
router.post('/objects', async (req, res) => {
  try {
    const { name, model, inputReference } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Name/prompt is required' });
    }

    // Create object in database
    const gameObject = db.gameObjects.create({
      name,
      status: 'pending',
    });

    // Add to processing queue
    await addVideoJob({
      objectId: gameObject._id!.toString(),
      prompt: name,
      model,
      inputReference,
    });

    res.json(gameObject);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get all game objects (for drawer)
router.get('/objects', async (req, res) => {
  try {
    const { page = 1, limit = 75, search = '' } = req.query;

    const query = search
      ? { name: { $regex: search, $options: 'i' } }
      : {};

    const objects = db.gameObjects.find(query)
      .sort({ createdAt: -1 })
      .skip((Number(page) - 1) * Number(limit))
      .limit(Number(limit));

    const total = db.gameObjects.countDocuments(query);

    res.json({
      objects,
      total,
      page: Number(page),
      totalPages: Math.ceil(total / Number(limit)),
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get single object
router.get('/objects/:id', async (req, res) => {
  try {
    const object = db.gameObjects.findById(req.params.id);
    if (!object) {
      return res.status(404).json({ error: 'Object not found' });
    }
    res.json(object);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Delete game object
router.delete('/objects/:id', async (req, res) => {
  try {
    const object = db.gameObjects.findByIdAndDelete(req.params.id);
    if (!object) {
      return res.status(404).json({ error: 'Object not found' });
    }
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Place object on grid
router.post('/placed-objects', async (req, res) => {
  try {
    const { objectId, gridX, gridY, gridWidth = 3, gridHeight = 3 } = req.body;

    // Get highest z-index
    const maxZIndex = db.placedObjects.findOne().sort({ zIndex: -1 });
    const zIndex = maxZIndex ? maxZIndex.zIndex + 1 : 0;

    const placedObject = db.placedObjects.create({
      objectId,
      gridX,
      gridY,
      gridWidth,
      gridHeight,
      zIndex,
    });

    res.json(placedObject);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get all placed objects
router.get('/placed-objects', async (req, res) => {
  try {
    const placedObjects = db.placedObjects.find().sort({ zIndex: 1 });
    res.json(placedObjects);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Update placed object (for resize/move)
router.patch('/placed-objects/:id', async (req, res) => {
  try {
    // Only include fields that are provided in the request
    const updates: any = {};
    if (req.body.gridX !== undefined) updates.gridX = req.body.gridX;
    if (req.body.gridY !== undefined) updates.gridY = req.body.gridY;
    if (req.body.gridWidth !== undefined) updates.gridWidth = req.body.gridWidth;
    if (req.body.gridHeight !== undefined) updates.gridHeight = req.body.gridHeight;

    const placedObject = db.placedObjects.findByIdAndUpdate(
      req.params.id,
      updates,
      { new: true }
    );

    if (!placedObject) {
      return res.status(404).json({ error: 'Placed object not found' });
    }

    res.json(placedObject);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Delete placed object
router.delete('/placed-objects/:id', async (req, res) => {
  try {
    db.placedObjects.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Copy placed object
router.post('/placed-objects/:id/copy', async (req, res) => {
  try {
    const original = db.placedObjects.findById(req.params.id);
    if (!original) {
      return res.status(404).json({ error: 'Placed object not found' });
    }

    const maxZIndex = db.placedObjects.findOne().sort({ zIndex: -1 });
    const zIndex = maxZIndex ? maxZIndex.zIndex + 1 : 0;

    // Place copy slightly offset from original (allow overlap)
    const width = original.gridWidth || 3;
    const newX = original.gridX + 1;
    const newY = original.gridY + 1;

    const copied = db.placedObjects.create({
      objectId: original.objectId,
      gridX: newX,
      gridY: newY,
      gridWidth: original.gridWidth,
      gridHeight: original.gridHeight,
      zIndex,
    });

    res.json(copied);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Retry failed object
router.post('/objects/:id/retry', async (req, res) => {
  try {
    const object = db.gameObjects.findById(req.params.id);
    if (!object) {
      return res.status(404).json({ error: 'Object not found' });
    }

    if (object.status !== 'failed') {
      return res.status(400).json({ error: 'Object is not in failed state' });
    }

    // Reset status
    db.gameObjects.findByIdAndUpdate(req.params.id, {
      status: 'pending',
      error: undefined,
    });

    // Re-add to queue
    await addVideoJob({
      objectId: req.params.id,
      prompt: object.name,
      model: req.body.model,
      inputReference: req.body.inputReference,
    });

    const updatedObject = db.gameObjects.findById(req.params.id);
    res.json(updatedObject);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get battle records
router.get('/battles', async (req, res) => {
  try {
    const { limit = 50 } = req.query;
    const records = db.battleRecords.find().sort({ createdAt: -1 }).limit(Number(limit));
    res.json(records);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
