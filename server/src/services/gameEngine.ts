import { db } from '../db/jsonDb.js';
import { decideBattle } from './aiService.js';
import { Server as SocketServer } from 'socket.io';
import fs from 'fs';
import path from 'path';
import yaml from 'js-yaml';

interface Config {
  game: {
    animalMoveInterval: number;
    animalMoveSpeed: number;
    battleCheckInterval: number;
  };
}

// 加载配置
const configPath = path.join(process.cwd(), '..', 'config.yaml');
const config = yaml.load(fs.readFileSync(configPath, 'utf8')) as Config;

let io: SocketServer | null = null;
let moveInterval: NodeJS.Timeout | null = null;
let battleInterval: NodeJS.Timeout | null = null;
let ongoingBattles: Set<string> = new Set(); // 跟踪正在进行的战斗，防止重复

/**
 * 初始化游戏引擎
 */
export function initGameEngine(socketIO: SocketServer) {
  io = socketIO;
  console.log('🎮 Initializing game engine...');

  // 启动动物移动循环
  startAnimalMovement();

  // 启动战斗检测循环
  startBattleDetection();

  console.log('✅ Game engine started!');
}

/**
 * 停止游戏引擎
 */
export function stopGameEngine() {
  if (moveInterval) {
    clearInterval(moveInterval);
    moveInterval = null;
  }
  if (battleInterval) {
    clearInterval(battleInterval);
    battleInterval = null;
  }
  console.log('🛑 Game engine stopped');
}

/**
 * 启动动物移动循环
 */
function startAnimalMovement() {
  if (moveInterval) clearInterval(moveInterval);

  moveInterval = setInterval(() => {
    try {
      moveAnimals();
    } catch (error) {
      console.error('❌ Error in animal movement:', error);
    }
  }, config.game.animalMoveInterval);
}

/**
 * 移动所有动物
 */
function moveAnimals() {
  const placedObjects = db.placedObjects.find();

  for (const placed of placedObjects) {
    const gameObj = db.gameObjects.findById(placed.objectId);

    // 只移动动物
    if (gameObj && gameObj.isAnimal && gameObj.status === 'completed') {
      // 随机移动方向
      const directions = [
        { x: config.game.animalMoveSpeed, y: 0 },    // 右
        { x: -config.game.animalMoveSpeed, y: 0 },   // 左
        { x: 0, y: config.game.animalMoveSpeed },    // 下
        { x: 0, y: -config.game.animalMoveSpeed },   // 上
      ];

      const direction = directions[Math.floor(Math.random() * directions.length)];
      const newX = placed.gridX + direction.x;
      const newY = placed.gridY + direction.y;

      // 更新位置
      db.placedObjects.findByIdAndUpdate(placed._id, {
        gridX: newX,
        gridY: newY,
      });

      // 通过 Socket 通知前端
      if (io) {
        io.emit('animal:moved', {
          placedId: placed._id,
          gridX: newX,
          gridY: newY,
        });
      }
    }
  }
}

/**
 * 启动战斗检测循环
 */
function startBattleDetection() {
  if (battleInterval) clearInterval(battleInterval);

  battleInterval = setInterval(() => {
    try {
      checkBattles();
    } catch (error) {
      console.error('❌ Error in battle detection:', error);
    }
  }, config.game.battleCheckInterval);
}

/**
 * 检测并处理战斗
 */
async function checkBattles() {
  try {
    const placedObjects = db.placedObjects.find();
    const animals: Array<typeof placedObjects[0] & { gameObj: ReturnType<typeof db.gameObjects.findById> }> = [];

    // 筛选出所有动物
    for (const placed of placedObjects) {
      const gameObj = db.gameObjects.findById(placed.objectId);
      if (gameObj && gameObj.isAnimal && gameObj.status === 'completed') {
        animals.push({ ...placed, gameObj });
      }
    }

    // 检测碰撞
    for (let i = 0; i < animals.length; i++) {
      for (let j = i + 1; j < animals.length; j++) {
        const animal1 = animals[i];
        const animal2 = animals[j];

        // 创建战斗ID（按字母顺序排序，确保唯一性）
        const battleKey = [animal1._id, animal2._id].sort().join('-');

        // 检查是否已经在战斗中
        if (ongoingBattles.has(battleKey)) {
          continue; // 跳过正在进行的战斗
        }

        // 检查是否相邻或重叠
        if (isOverlapping(animal1, animal2)) {
          console.log(`⚔️ Battle detected: ${animal1.gameObj!.name} vs ${animal2.gameObj!.name}`);
          ongoingBattles.add(battleKey); // 标记战斗开始
          await handleBattle(animal1, animal2);
          ongoingBattles.delete(battleKey); // 战斗结束，移除标记
          return; // 一次只处理一场战斗
        }
      }
    }
  } catch (error) {
    console.error('❌ Error in checkBattles:', error);
  }
}

/**
 * 检查两个对象是否相邻或重叠（边缘距离为0就触发战斗）
 */
function isOverlapping(obj1: any, obj2: any): boolean {
  const obj1Width = obj1.gridWidth || 3;
  const obj1Height = obj1.gridHeight || 3;
  const obj2Width = obj2.gridWidth || 3;
  const obj2Height = obj2.gridHeight || 3;

  // 改为 < 而不是 <=，这样边缘接触（距离为0）就会返回true
  return !(
    obj1.gridX + obj1Width < obj2.gridX ||
    obj2.gridX + obj2Width < obj1.gridX ||
    obj1.gridY + obj1Height < obj2.gridY ||
    obj2.gridY + obj2Height < obj1.gridY
  );
}

/**
 * 处理战斗
 */
async function handleBattle(animal1: any, animal2: any) {
  try {
    // 通知前端战斗开始
    if (io) {
      io.emit('battle:start', {
        animal1Id: animal1._id,
        animal2Id: animal2._id,
        animal1Name: animal1.gameObj!.name,
        animal2Name: animal2.gameObj!.name,
      });
    }

    // 让 AI 决定胜负
    const { winnerId, reason } = await decideBattle(
      animal1.gameObj!.name,
      animal2.gameObj!.name
    );

    const winner = winnerId === 1 ? animal1 : animal2;
    const loser = winnerId === 1 ? animal2 : animal1;

    console.log(`🏆 Winner: ${winner.gameObj!.name}, Reason: ${reason}`);

    // 更新获胜次数
    const currentWins = winner.wins || 0;
    db.placedObjects.findByIdAndUpdate(winner._id, {
      wins: currentWins + 1,
    });

    // 删除失败者
    db.placedObjects.findByIdAndDelete(loser._id);

    // 记录战斗历史
    const battleRecord = db.battleRecords.create({
      winnerId: winner._id,
      winnerName: winner.gameObj!.name,
      loserId: loser._id,
      loserName: loser.gameObj!.name,
      reason,
    });

    // 通知前端战斗结果
    if (io) {
      io.emit('battle:end', {
        winnerId: winner._id,
        winnerName: winner.gameObj!.name,
        loserId: loser._id,
        loserName: loser.gameObj!.name,
        reason,
        newWins: currentWins + 1,
        battleRecord,
      });
    }
  } catch (error) {
    console.error('❌ Error handling battle:', error);
  }
}
