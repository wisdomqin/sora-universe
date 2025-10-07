import { useEffect } from 'react';
import GameCanvas from './components/GameCanvas';
import ObjectDrawer from './components/ObjectDrawer';
import CreateObjectModal from './components/CreateObjectModal';
import ObjectControls from './components/ObjectControls';
import BattleLog from './components/BattleLog';
import { useGameStore } from './store/gameStore';

function App() {
  const { initializeSocket, fetchGameObjects, fetchPlacedObjects } = useGameStore();

  useEffect(() => {
    // Initialize on mount
    initializeSocket();
    fetchGameObjects();
    fetchPlacedObjects();
  }, []);

  return (
    <div className="w-screen h-screen overflow-hidden relative">
      {/* Battle Log (left side) */}
      <BattleLog />

      {/* Main Canvas */}
      <GameCanvas />

      {/* Object Drawer (right side) */}
      <ObjectDrawer />

      {/* Create Object Modal */}
      <CreateObjectModal />

      {/* Object Controls (bottom center) */}
      <ObjectControls />
    </div>
  );
}

export default App;
