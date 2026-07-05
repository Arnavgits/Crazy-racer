'use client';

import { useState, useEffect, useRef } from 'react';
import { HandTrackingTest } from '@/components/CV_HandTracking/HandTrackingTest';
import { HandTracker, useHandTracker } from '@/components/CV_HandTracking/HandTracker';
import { GameEngine, type GameAPI } from '@/game/engine';
import type { VehicleType as EngineVehicleType } from '@/game/vehicles';

type VehicleType = "Dune Buggy" | "Pro Racer" | "Monster Truck";

interface GameState {
  isPlaying: boolean;
  vehicle: VehicleType;
  speed: number;
  rpm: number;
  coins: number;
  score: number;
  distance: number;
  rashBonus: number;
}

const DEFAULT_VEHICLE: VehicleType = "Dune Buggy";

function GameContent() {
  const [testMode, setTestMode] = useState<'game' | 'handtracking'>('game');
  const { gestures, isTracking, startTracking, stopTracking } = useHandTracker();
  const gameContainerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameAPI | null>(null);
  const controlsRef = useRef({ gas: false, brake: false, jump: false, smash: false });
  const isTrackingRef = useRef(isTracking);
  const gesturesRef = useRef(gestures);
  const [gameState, setGameState] = useState<GameState>({
    isPlaying: true,
    vehicle: DEFAULT_VEHICLE,
    speed: 0,
    rpm: 1000,
    coins: 2000,
    score: 0,
    distance: 0,
    rashBonus: 1,
  });

  // Update refs when state changes
  useEffect(() => {
    isTrackingRef.current = isTracking;
    gesturesRef.current = gestures;
  }, [isTracking, gestures]);

  const handleStartGame = () => {
    setGameState((prev) => ({ ...prev, isPlaying: true }));
  };

  const handleStopGame = () => {
    setGameState((prev) => ({ ...prev, isPlaying: false, speed: 0, rpm: 1000 }));
  };

  useEffect(() => {
    if (!gameState.isPlaying) return;

    const container = gameContainerRef.current;
    if (!container) return;

    container.replaceChildren();
    const engine = new GameEngine({
      container,
      vehicleType: toEngineVehicle(gameState.vehicle),
      width: container.clientWidth || window.innerWidth,
      height: container.clientHeight || window.innerHeight,
      difficulty: 0.75,
      targetDistanceMeters: 1000,
    });
    engine.start();
    engineRef.current = engine;

    let animationId: number;

    const gameLoop = () => {
      const engine = engineRef.current;
      if (!engine) return;
      
      const pressed = controlsRef.current;
      const currentIsTracking = isTrackingRef.current;
      const currentGestures = gesturesRef.current;
      
      // Combine keyboard and hand gesture inputs
      // Hand gestures take priority if active
      const gasIntensity = currentIsTracking && currentGestures.gas > 0 ? currentGestures.gas : (pressed.gas ? 0.85 : 0);
      const brake = currentIsTracking ? currentGestures.brake : pressed.brake;
      const jump = currentIsTracking ? currentGestures.jump : pressed.jump;
      const smash = currentIsTracking ? currentGestures.smash : pressed.smash;

      if (gasIntensity > 0) engine.applyGas(gasIntensity);
      if (brake) engine.applyBrake();
      if (jump) engine.triggerJump();
      if (smash) engine.triggerSmash();

      setGameState((prev) => ({
        ...prev,
        speed: engine.getSpeed(),
        rpm: engine.getRPM(),
        rashBonus: Math.max(1, 1 + engine.getAirTime() * 0.4),
        distance: engine.getDistance(),
        score: prev.score + engine.getSpeed() * 0.016,
        coins: prev.coins,
      }));

      animationId = requestAnimationFrame(gameLoop);
    };

    animationId = requestAnimationFrame(gameLoop);
    return () => {
      cancelAnimationFrame(animationId);
      engine.stop();
      container.replaceChildren();
      if (engineRef.current === engine) {
        engineRef.current = null;
      }
    };
  }, [gameState.isPlaying, gameState.vehicle]); // Removed isTracking and gestures!

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.code === 'ArrowRight' || event.code === 'KeyD') controlsRef.current.gas = true;
      if (event.code === 'ArrowDown' || event.code === 'KeyS') controlsRef.current.brake = true;
      if (event.code === 'Space') controlsRef.current.jump = true;
      if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') controlsRef.current.smash = true;
    };
    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'ArrowRight' || event.code === 'KeyD') controlsRef.current.gas = false;
      if (event.code === 'ArrowDown' || event.code === 'KeyS') controlsRef.current.brake = false;
      if (event.code === 'Space') controlsRef.current.jump = false;
      if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') controlsRef.current.smash = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  if (testMode === 'handtracking') {
    return <HandTrackingTest />;
  }

  return (
    <div className="fixed inset-0 bg-zinc-950">
      <div
        ref={gameContainerRef}
        id="game-container"
        className="absolute inset-0"
        style={{ backgroundColor: '#0a0e27', zIndex: 3 }}
      />

      <button
        onClick={handleStopGame}
        className="absolute bottom-6 right-6 px-6 py-3 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-xl font-semibold transition-colors z-50 pointer-events-auto"
      >
        Exit Game
      </button>

      <button
        onClick={() => setTestMode(testMode === 'game' ? 'handtracking' : 'game')}
        className="absolute bottom-6 right-32 px-6 py-3 bg-purple-800 hover:bg-purple-700 text-purple-200 rounded-xl font-semibold transition-colors z-50 pointer-events-auto"
      >
        {testMode === 'game' ? 'Test Hand Tracking' : 'Back to Game'}
      </button>

      {testMode === 'game' && (
        <>
          <button
            onClick={isTracking ? stopTracking : startTracking}
            className={`absolute top-6 right-6 px-6 py-3 rounded-xl font-semibold transition-colors z-50 pointer-events-auto ${
              isTracking
                ? 'bg-red-600 hover:bg-red-700 text-white'
                : 'bg-green-600 hover:bg-green-700 text-white'
            }`}
          >
            {isTracking ? 'Stop Hand Tracking' : 'Start Hand Tracking'}
          </button>
        </>
      )}
    </div>
  );
}

function GameButton({ label, onDown, onUp }: { label: string; onDown: () => void; onUp: () => void }) {
  return (
    <button
      onPointerDown={onDown}
      onPointerUp={onUp}
      onPointerLeave={onUp}
      className="rounded-xl border border-cyan-400/40 bg-zinc-950/80 px-5 py-3 text-sm font-bold text-cyan-200 shadow-[0_0_18px_rgba(0,240,255,0.18)] transition hover:bg-cyan-400 hover:text-black"
    >
      {label}
    </button>
  );
}

function toEngineVehicle(vehicle: VehicleType): EngineVehicleType {
  if (vehicle === 'Pro Racer') return 'proRacer';
  if (vehicle === 'Monster Truck') return 'monsterTruck';
  return 'duneBuggy';
}

function AppContent() {
  return (
    <HandTracker>
      <GameContent />
    </HandTracker>
  );
}

export default function Home() {
  return <AppContent />;
}
