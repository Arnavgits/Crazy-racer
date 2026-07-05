'use client';

import { useState, useRef, useEffect } from 'react';
import type { Hands, NormalizedLandmark, Results } from '@mediapipe/hands';
import { classifyGestures } from './gestureClassifier';

interface Hand {
  handedness: 'Left' | 'Right';
  landmarks: Landmark[];
}

interface Landmark {
  x: number;
  y: number;
  z: number;
}

export function HandTrackingTest() {
  const [isTracking, setIsTracking] = useState(false);
  const [gestures, setGestures] = useState({ gas: 0, brake: false, jump: false, smash: false });
  const [error, setError] = useState<string | null>(null);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handsRef = useRef<Hands | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationIdRef = useRef<number | null>(null);

  const onResults = (results: Results) => {
    if (results.multiHandLandmarks && results.multiHandedness) {
      const hands: Hand[] = results.multiHandLandmarks.map((landmarks, index) => ({
        handedness: results.multiHandedness[index].label as 'Left' | 'Right',
        landmarks: landmarks.map((l: NormalizedLandmark) => ({ x: l.x, y: l.y, z: l.z })),
      }));

      const classifiedGestures = classifyGestures(hands);
      setGestures(classifiedGestures);
    }
  };

  const startTracking = async () => {
    try {
      setError(null);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      streamRef.current = stream;

      if (videoRef.current && canvasRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();

        const { Hands } = await import('@mediapipe/hands');
        const hands = new Hands({
          locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
        });

        hands.setOptions({
          maxNumHands: 2,
          modelComplexity: 1,
          minDetectionConfidence: 0.5,
          minTrackingConfidence: 0.3,
        });

        hands.onResults(onResults);
        handsRef.current = hands;

        const ctx = canvasRef.current.getContext('2d');
        if (ctx) {
          const processFrame = async () => {
            if (videoRef.current && ctx) {
              canvasRef.current!.width = videoRef.current.videoWidth || 1280;
              canvasRef.current!.height = videoRef.current.videoHeight || 720;
              ctx.drawImage(videoRef.current, 0, 0, canvasRef.current!.width, canvasRef.current!.height);
              await hands.send({ image: canvasRef.current! });
            }
            animationIdRef.current = requestAnimationFrame(processFrame);
          };
          processFrame();
        }

        setIsTracking(true);
      }
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const stopTracking = () => {
    if (animationIdRef.current) cancelAnimationFrame(animationIdRef.current);
    if (streamRef.current) streamRef.current.getTracks().forEach(track => track.stop());
    if (handsRef.current) handsRef.current.close();
    setIsTracking(false);
    setGestures({ gas: 0, brake: false, jump: false, smash: false });
  };

  return (
    <div className="fixed inset-0 bg-zinc-950 flex flex-col items-center justify-center">
      <div className="space-y-4 text-center">
        <h1 className="text-3xl font-bold text-cyan-400">Hand Tracking Test</h1>
        
        <button
          onClick={isTracking ? stopTracking : startTracking}
          className={`px-6 py-3 rounded-lg font-bold transition ${
            isTracking
              ? 'bg-red-600 hover:bg-red-700 text-white'
              : 'bg-cyan-500 hover:bg-cyan-600 text-black'
          }`}
        >
          {isTracking ? 'Stop Tracking' : 'Start Tracking'}
        </button>

        {error && <p className="text-red-400 text-lg">{error}</p>}

        <div className="bg-zinc-900 p-6 rounded-lg space-y-2 text-left">
          <p className="text-cyan-300">
            <span className="font-bold">Gas (Open Palm):</span>{' '}
            <span className="text-yellow-300">{(gestures.gas * 100).toFixed(0)}%</span>
          </p>
          <p className="text-cyan-300">
            <span className="font-bold">Brake (All Fingers Extended):</span>{' '}
            <span className={gestures.brake ? 'text-green-300' : 'text-red-300'}>
              {gestures.brake ? '✓ YES' : '✗ NO'}
            </span>
          </p>
          <p className="text-cyan-300">
            <span className="font-bold">Jump (Pinch):</span>{' '}
            <span className={gestures.jump ? 'text-green-300' : 'text-red-300'}>
              {gestures.jump ? '✓ YES' : '✗ NO'}
            </span>
          </p>
          <p className="text-cyan-300">
            <span className="font-bold">Smash (Point Down):</span>{' '}
            <span className={gestures.smash ? 'text-green-300' : 'text-red-300'}>
              {gestures.smash ? '✓ YES' : '✗ NO'}
            </span>
          </p>
        </div>

        <p className="text-zinc-400 max-w-md">
          {isTracking ? 'Show hand gestures to camera...' : 'Click start to enable camera'}
        </p>
      </div>

      <canvas
        ref={canvasRef}
        className="absolute inset-0 opacity-20"
        style={{ pointerEvents: 'none' }}
      />
      <video
        ref={videoRef}
        className="absolute inset-0 opacity-0"
        playsInline
        muted
      />
    </div>
  );
}
