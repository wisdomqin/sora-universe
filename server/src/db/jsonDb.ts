import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DB_PATH = path.resolve(__dirname, '../../data/db.json');

interface DB {
  gameObjects: any[];
  placedObjects: any[];
  battleRecords: any[];
}

// Ensure data directory exists
const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// Initialize DB if it doesn't exist
if (!fs.existsSync(DB_PATH)) {
  fs.writeFileSync(DB_PATH, JSON.stringify({ gameObjects: [], placedObjects: [], battleRecords: [] }, null, 2));
} else {
  // Migrate existing DB to add battleRecords if missing
  const db = readDB();
  if (!db.battleRecords) {
    db.battleRecords = [];
    writeDB(db);
  }
}

function readDB(): DB {
  const data = fs.readFileSync(DB_PATH, 'utf-8');
  return JSON.parse(data);
}

function writeDB(db: DB) {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
}

export const db = {
  gameObjects: {
    find: (filter: any = {}) => {
      const db = readDB();
      let results = db.gameObjects;

      if (filter.name && filter.name.$regex) {
        const regex = new RegExp(filter.name.$regex, filter.name.$options || '');
        results = results.filter(obj => regex.test(obj.name));
      }

      return {
        sort: () => ({ skip: () => ({ limit: () => results }) }),
        skip: () => ({ limit: () => results }),
        limit: () => results,
      };
    },

    create: (data: any) => {
      const db = readDB();
      const newObj = { ...data, _id: Date.now().toString(), createdAt: new Date().toISOString() };
      db.gameObjects.push(newObj);
      writeDB(db);
      return newObj;
    },

    findById: (id: string) => {
      const db = readDB();
      return db.gameObjects.find(obj => obj._id === id);
    },

    findByIdAndUpdate: (id: string, update: any) => {
      const db = readDB();
      const index = db.gameObjects.findIndex(obj => obj._id === id);
      if (index !== -1) {
        db.gameObjects[index] = { ...db.gameObjects[index], ...update };
        writeDB(db);
        return db.gameObjects[index];
      }
      return null;
    },

    countDocuments: (filter: any = {}) => {
      const db = readDB();
      return db.gameObjects.length;
    },

    findByIdAndDelete: (id: string) => {
      const db = readDB();
      const index = db.gameObjects.findIndex(obj => obj._id === id);
      if (index !== -1) {
        const deleted = db.gameObjects.splice(index, 1)[0];
        writeDB(db);
        return deleted;
      }
      return null;
    },
  },

  placedObjects: {
    find: (filter: any = {}) => {
      const db = readDB();
      const results = db.placedObjects;

      // 返回带有 sort 方法的普通数组
      const arr: any = results.slice(); // 复制数组
      arr.sort = function(sortObj?: any) {
        if (sortObj && sortObj.zIndex) {
          return arr.slice().sort((a: any, b: any) => a.zIndex - b.zIndex);
        }
        return arr;
      };

      return arr;
    },

    create: (data: any) => {
      const db = readDB();
      const newObj = { ...data, _id: Date.now().toString(), createdAt: new Date().toISOString() };
      db.placedObjects.push(newObj);
      writeDB(db);
      return newObj;
    },

    findById: (id: string) => {
      const db = readDB();
      return db.placedObjects.find(obj => obj._id === id);
    },

    findByIdAndUpdate: (id: string, update: any, options: any = {}) => {
      const db = readDB();
      const index = db.placedObjects.findIndex(obj => obj._id === id);
      if (index !== -1) {
        db.placedObjects[index] = { ...db.placedObjects[index], ...update };
        writeDB(db);
        return db.placedObjects[index];
      }
      return null;
    },

    findByIdAndDelete: (id: string) => {
      const db = readDB();
      const index = db.placedObjects.findIndex(obj => obj._id === id);
      if (index !== -1) {
        const deleted = db.placedObjects.splice(index, 1)[0];
        writeDB(db);
        return deleted;
      }
      return null;
    },

    findOne: () => {
      const db = readDB();
      return {
        sort: (sortObj: any) => {
          if (sortObj.zIndex === -1) {
            return db.placedObjects.sort((a, b) => b.zIndex - a.zIndex)[0] || null;
          }
          return db.placedObjects[0] || null;
        },
      };
    },
  },

  battleRecords: {
    find: () => {
      const db = readDB();
      const results = db.battleRecords;

      // 返回带有 sort 和 limit 方法的数组
      const arr: any = results.slice();

      arr.sort = function(sortObj?: any) {
        if (sortObj && sortObj.createdAt === -1) {
          const sorted = arr.slice().sort((a: any, b: any) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
          // 给排序后的数组也添加 limit 方法
          sorted.limit = function(n: number) {
            return sorted.slice(0, n);
          };
          return sorted;
        }
        return arr;
      };

      arr.limit = function(n: number) {
        return arr.slice(0, n);
      };

      return arr;
    },

    create: (data: any) => {
      const db = readDB();
      const newObj = { ...data, _id: Date.now().toString(), createdAt: new Date().toISOString() };
      db.battleRecords.push(newObj);
      writeDB(db);
      return newObj;
    },
  },
};
