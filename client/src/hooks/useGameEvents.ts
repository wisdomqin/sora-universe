import { useEffect, useState } from 'react';
import { useGameStore } from '../store/gameStore';

interface BattleAnimation {
  placedId1: string;
  placedId2: string;
  timestamp: number;
}

export function useGameEvents() {
  const { socket, placedObjects, fetchPlacedObjects } = useGameStore();
  const [battleAnimations, setBattleAnimations] = useState<BattleAnimation[]>([]);

  useEffect(() => {
    if (!socket) return;

    // 监听动物移动
    socket.on('animal:moved', (data: { placedId: string; gridX: number; gridY: number }) => {
      console.log('🐾 Animal moved:', data);
      // 重新获取对象列表以更新位置
      fetchPlacedObjects();
    });

    // 监听战斗开始
    socket.on('battle:start', (data: { animal1Id: string; animal2Id: string; animal1Name: string; animal2Name: string }) => {
      console.log('⚔️ Battle started:', data);
      // 添加战斗动画
      setBattleAnimations((prev) => [
        ...prev,
        { placedId1: data.animal1Id, placedId2: data.animal2Id, timestamp: Date.now() },
      ]);
    });

    // 监听战斗结束
    socket.on('battle:end', (data: {
      winnerId: string;
      winnerName: string;
      loserId: string;
      loserName: string;
      reason: string;
      newWins: number;
    }) => {
      console.log('🏆 Battle ended:', data);

      // 移除战斗动画
      setBattleAnimations((prev) => prev.filter((anim) =>
        anim.placedId1 !== data.winnerId && anim.placedId1 !== data.loserId &&
        anim.placedId2 !== data.winnerId && anim.placedId2 !== data.loserId
      ));

      // 重新获取对象列表（失败者已被删除）
      setTimeout(() => {
        fetchPlacedObjects();
      }, 500);
    });

    return () => {
      socket.off('animal:moved');
      socket.off('battle:start');
      socket.off('battle:end');
    };
  }, [socket, fetchPlacedObjects]);

  // 清理过期的战斗动画（超过5秒）
  useEffect(() => {
    const interval = setInterval(() => {
      setBattleAnimations((prev) =>
        prev.filter((anim) => Date.now() - anim.timestamp < 5000)
      );
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  return { battleAnimations };
}
