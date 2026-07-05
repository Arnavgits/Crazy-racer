'use client';

import { useEffect, useState, useRef } from 'react';
import type { Hands, NormalizedLandmark, Results } from '@mediapipe/hands';
import { classifyGestures } from './gestureClassifier';
import type { HandGestureState } from '@/components/UI/types';

interface Hand {
  handedness: 'Left' | 'Right';
  landmarks: Landmark[];
}

interface Landmark {
  x: number;
  y: number;
  z: number;
}

export function useHandGestures() {
  const [gestures, setGestures] = useState<HandGestureState>({
    gas: 0,
    brake: false,
    jump: false,
    smash: false,
  });
  const [isActive, setIsActive] = useState(false);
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
    } else {
      // No hands detected - reset gestures
      setGestures({ gas: 0, brake: false, jump: false, smash: false });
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
            if (videoRef.current && ctx && handsRef.current) {
              canvasRef.current!.width = videoRef.current.videoWidth || 1280;
              canvasRef.current!.height = videoRef.current.videoHeight || 720;
              ctx.drawImage(videoRef.current, 0, 0, canvasRef.current!.width, canvasRef.current!.height);
              await handsRef.current.send({ image: canvasRef.current! });
            }
            animationIdRef.current = requestAnimationFrame(processFrame);
          };
          processFrame();
        }

        setIsActive(true);
      }
    } catch (err) {
      setError((err as Error).message);
      setIsActive(false);
    }
  };

  const stopTracking = () => {
    if (animationIdRef.current) cancelAnimationFrame(animationIdRef.current);
    if (streamRef.current) streamRef.current.getTracks().forEach(track => track.stop());
    if (handsRef.current) handsRef.current.close();
    setIsActive(false);
    setGestures({ gas: 0, brake: false, jump: false, smash: false });
  };

  useEffect(() => {
    return () => {
      stopTracking();
    };
  }, []);

  return {
    gestures,
    isActive,
    error,
    startTracking,
    stopTracking,
    videoRef,
    canvasRef,
  };
}
