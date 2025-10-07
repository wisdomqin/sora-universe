import React, { useState, useEffect } from 'react';
import { API_URL } from '../types/index';
import type { BattleRecord } from '../types/index';

const BattleLog: React.FC = () => {
  const [battles, setBattles] = useState<BattleRecord[]>([]);
  const [isOpen, setIsOpen] = useState(true);

  // 获取战斗历史
  const fetchBattles = async () => {
    try {
      const response = await fetch(`${API_URL}/api/battles?limit=20`);
      const data = await response.json();
      setBattles(data);
    } catch (error) {
      console.error('Failed to fetch battle records:', error);
    }
  };

  useEffect(() => {
    fetchBattles();

    // 定时刷新
    const interval = setInterval(fetchBattles, 5000);
    return () => clearInterval(interval);
  }, []);

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="fixed left-4 top-4 zelda-btn text-xs px-3 py-2 z-50"
      >
        📜 PK记录
      </button>
    );
  }

  return (
    <div className="fixed left-0 top-0 h-full w-80 zelda-panel shadow-2xl z-40 overflow-hidden flex flex-col">
      {/* Header */}
      <div className="p-4 border-b-4 border-zelda-brown flex items-center justify-between">
        <h2 className="text-sm font-bold text-zelda-dark">⚔️ PK 战斗记录</h2>
        <button
          onClick={() => setIsOpen(false)}
          className="zelda-btn text-xs px-3 py-2"
        >
          X
        </button>
      </div>

      {/* Battle List */}
      <div className="flex-1 overflow-y-auto p-4">
        {battles.length === 0 ? (
          <div className="text-center text-zelda-dark mt-8">
            <p className="text-xs">暂无战斗记录</p>
            <p className="text-xs mt-2">等待动物相遇...</p>
          </div>
        ) : (
          <div className="space-y-3">
            {battles.map((battle) => (
              <div
                key={battle._id}
                className="zelda-card p-3 border-2 border-zelda-green"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-green-600">🏆 {battle.winnerName}</span>
                  <span className="text-xs text-gray-500">VS</span>
                  <span className="text-xs text-gray-400 line-through">💀 {battle.loserName}</span>
                </div>
                <div className="text-xs text-zelda-dark mt-2 p-2 bg-yellow-50 rounded">
                  💬 {battle.reason}
                </div>
                <div className="text-xs text-gray-400 mt-2">
                  {new Date(battle.createdAt).toLocaleString('zh-CN', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default BattleLog;
