'use client';

import { createContext, useState, useRef, useEffect, useCallback, type ReactNode } from 'react';
import { type HandTrackingState, type HandData } from './types';
import type { Hands, NormalizedLandmark, Results } from '@mediapipe/hands';

interface HandTrackingContextType extends HandTrackingState {
  startTracking: () => Promise<void>;
  stopTracking: () => void;
  videoRef: React.RefObject<HTMLVideoElement | null>;
}

export const HandTrackingContext = createContext<HandTrackingContextType | null>(null);

interface HandTrackingProviderProps {
  children: ReactNode;
}

export function HandTrackingProvider({ children }: HandTrackingProviderProps) {
  const [state, setState] = useState<HandTrackingState>({
    leftHand: null,
    rightHand: null,
    isCameraReady: false,
    isTrackingActive: false,
    error: null,
  });

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const handsRef = useRef<Hands | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  const calculateGesture = useCallback((landmarks: NormalizedLandmark[]): 'fist' | 'palm' | 'pinch' | 'point' | 'unknown' => {
    const fingerTips = [8, 12, 16, 20];
    const fingerPips = [6, 10, 14, 18];
    const thumbTip = 4;
    const indexTip = 8;
    const thumbIp = 3;

    let extendedFingers = 0;

    for (let i = 0; i < fingerTips.length; i++) {
      if (landmarks[fingerTips[i]].y < landmarks[fingerPips[i]].y) {
        extendedFingers++;
      }
    }

    if (extendedFingers === 0) {
      return 'fist';
    }
    if (extendedFingers === 4 && landmarks[thumbTip].x > landmarks[thumbIp].x) {
      return 'palm';
    }

    const distance = Math.sqrt(
      Math.pow(landmarks[thumbTip].x - landmarks[indexTip].x, 2) +
      Math.pow(landmarks[thumbTip].y - landmarks[indexTip].y, 2)
    );
    if (distance < 0.05) {
      return 'pinch';
    }

    return 'unknown';
  }, []);

  const onResults = useCallback((results: Results) => {
    const newState: Partial<HandTrackingState> = {
      leftHand: null,
      rightHand: null,
    };

    if (results.multiHandLandmarks && results.multiHandedness) {
      results.multiHandLandmarks.forEach((landmarks, index) => {
        const handedness = results.multiHandedness[index].label;
        const gesture = calculateGesture(landmarks);

        const handData: HandData = {
          handedness,
          landmarks: landmarks.map((l) => ({ x: l.x, y: l.y, z: l.z })),
          gesture,
        };

        if (handedness === 'Left') {
          newState.leftHand = handData;
        } else if (handedness === 'Right') {
          newState.rightHand = handData;
        }
      });
    }

    setState(prev => ({ ...prev, ...newState }));
  }, [calculateGesture]);

  const startTracking = useCallback(async () => {
    try {
      setState(prev => ({ ...prev, error: null }));

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 1280, height: 720 },
      });
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setState(prev => ({ ...prev, isCameraReady: true }));
      }

      const { Hands } = await import('@mediapipe/hands');
      const hands = new Hands({
        locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
      });

      hands.setOptions({
        maxNumHands: 2,
        modelComplexity: 1,
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });

      hands.onResults(onResults);
      handsRef.current = hands;

      const canvasElement = document.createElement('canvas');
      canvasRef.current = canvasElement;
      const canvasCtx = canvasElement.getContext('2d');

      const sendToMediaPipe = async () => {
        if (!videoRef.current || !canvasCtx) return;
        canvasElement.width = videoRef.current.videoWidth;
        canvasElement.height = videoRef.current.videoHeight;
        canvasCtx.drawImage(videoRef.current, 0, 0, canvasElement.width, canvasElement.height);
        await hands.send({ image: canvasElement });
        animationFrameRef.current = requestAnimationFrame(sendToMediaPipe);
      };

      setState(prev => ({ ...prev, isTrackingActive: true }));
      sendToMediaPipe();
    } catch (err) {
      console.error('Error starting hand tracking:', err);
      setState(prev => ({ ...prev, error: (err as Error).message }));
    }
  }, [onResults]);

  const stopTracking = useCallback(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    void handsRef.current?.close();
    handsRef.current = null;
    setState(prev => ({
      ...prev,
      isCameraReady: false,
      isTrackingActive: false,
      leftHand: null,
      rightHand: null,
    }));
  }, []);

  useEffect(() => {
    return () => {
      stopTracking();
    };
  }, [stopTracking]);

  return (
    <HandTrackingContext.Provider
      value={{
        ...state,
        startTracking,
        stopTracking,
        videoRef,
      }}
    >
      {children}
      <video
        ref={videoRef}
        style={{ display: 'none' }}
        playsInline
        muted
      />
    </HandTrackingContext.Provider>
  );
}
