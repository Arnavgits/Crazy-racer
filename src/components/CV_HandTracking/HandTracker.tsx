'use client';

import { createContext, useContext, useState, useRef, useEffect, type ReactNode } from 'react';
import { HandGestureState } from '@/components/UI/types';
import { classifyGestures } from './gestureClassifier';
import type { Hands, NormalizedLandmark, Results } from '@mediapipe/hands';

interface HandTrackerContextType {
  gestures: HandGestureState;
  isTracking: boolean;
  startTracking: () => Promise<void>;
  stopTracking: () => void;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
}

const HandTrackerContext = createContext<HandTrackerContextType | null>(null);

const CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [0, 9], [9, 10], [10, 11], [11, 12],
  [0, 13], [13, 14], [14, 15], [15, 16],
  [0, 17], [17, 18], [18, 19], [19, 20],
  [5, 9], [9, 13], [13, 17],
];

interface HandTrackerProps {
  children: ReactNode;
}

export function HandTracker({ children }: HandTrackerProps) {
  const [gestures, setGestures] = useState<HandGestureState>({
    gas: 0,
    brake: false,
    jump: false,
    smash: false,
  });
  const [isTracking, setIsTracking] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  // Visible canvas (small, for UI)
  const visibleCanvasRef = useRef<HTMLCanvasElement>(null);
  // Hidden offscreen canvas (full size, for MediaPipe)
  const offscreenCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const handsRef = useRef<Hands | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationIdRef = useRef<number | null>(null);

  const drawSkeleton = (ctx: CanvasRenderingContext2D, landmarks: NormalizedLandmark[], color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    CONNECTIONS.forEach(([startIdx, endIdx]) => {
      ctx.beginPath();
      ctx.moveTo(landmarks[startIdx].x * ctx.canvas.width, landmarks[startIdx].y * ctx.canvas.height);
      ctx.lineTo(landmarks[endIdx].x * ctx.canvas.width, landmarks[endIdx].y * ctx.canvas.height);
      ctx.stroke();
    });

    // Draw joints
    ctx.fillStyle = color;
    landmarks.forEach((lm) => {
      ctx.beginPath();
      ctx.arc(lm.x * ctx.canvas.width, lm.y * ctx.canvas.height, 5, 0, 2 * Math.PI);
      ctx.fill();
    });
  };

  const startTracking = async () => {
    try {
      // Request camera with fallback dimensions
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'user',
        },
      });
      streamRef.current = stream;

      if (!videoRef.current || !visibleCanvasRef.current) {
        console.error('Video or canvas ref not available');
        return;
      }

      videoRef.current.srcObject = stream;
      
      // Wait for video to be ready
      await new Promise<void>((resolve) => {
        const onLoadedMetadata = () => {
          videoRef.current?.removeEventListener('loadedmetadata', onLoadedMetadata);
          // Set canvas dimensions to match actual video dimensions
          if (videoRef.current) {
            const w = videoRef.current.videoWidth || 1280;
            const h = videoRef.current.videoHeight || 720;
            
            // Initialize offscreen canvas
            if (!offscreenCanvasRef.current) {
              offscreenCanvasRef.current = document.createElement('canvas');
            }
            offscreenCanvasRef.current.width = w;
            offscreenCanvasRef.current.height = h;
            
            // Visible canvas can stay small
            if (visibleCanvasRef.current) {
              visibleCanvasRef.current.width = w;
              visibleCanvasRef.current.height = h;
            }
          }
          resolve();
        };
        videoRef.current?.addEventListener('loadedmetadata', onLoadedMetadata);
        videoRef.current?.play().catch((err) => {
          console.error('Play error:', err);
        });
      });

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

      hands.onResults((results: Results) => {
        // First, handle offscreen canvas (for MediaPipe, though we don't need to draw there)
        const offCtx = offscreenCanvasRef.current?.getContext('2d');
        
        // Now, draw to visible canvas
        const ctx = visibleCanvasRef.current?.getContext('2d');
        if (!ctx || !visibleCanvasRef.current || !videoRef.current) return;

        const w = visibleCanvasRef.current.width;
        const h = visibleCanvasRef.current.height;

        // Draw video frame mirrored
        ctx.save();
        ctx.scale(-1, 1);
        ctx.drawImage(videoRef.current, -w, 0, w, h);
        ctx.restore();

        // Draw hand skeletons
        if (results.multiHandLandmarks) {
          results.multiHandLandmarks.forEach((landmarks, idx) => {
            drawSkeleton(ctx, landmarks, idx === 0 ? '#00f0ff' : '#ff00aa');
          });
        }

        // Update gestures
        const processedHands = (results.multiHandLandmarks || []).map((lm, i) => ({
          handedness: results.multiHandedness?.[i]?.label ?? 'Unknown',
          landmarks: lm,
        }));
        const newGestures = classifyGestures(processedHands);
        setGestures(newGestures);
      });

      handsRef.current = hands;
      setIsTracking(true);

      // Process frames
      const processFrame = async () => {
        if (!videoRef.current || !offscreenCanvasRef.current || !handsRef.current) return;
        
        const offCtx = offscreenCanvasRef.current.getContext('2d');
        if (offCtx) {
          offCtx.drawImage(videoRef.current, 0, 0, offscreenCanvasRef.current.width, offscreenCanvasRef.current.height);
        }
        
        try {
          await handsRef.current.send({ image: offscreenCanvasRef.current });
        } catch (err) {
          console.error('MediaPipe send error:', err);
        }
        
        animationIdRef.current = requestAnimationFrame(processFrame);
      };

      processFrame();
    } catch (err) {
      console.error('Hand tracking failed:', err);
      setIsTracking(false);
      if (err instanceof DOMException && err.name === 'NotAllowedError') {
        setGestures({ gas: 0, brake: false, jump: false, smash: false });
      }
    }
  };

  const stopTracking = () => {
    if (animationIdRef.current) cancelAnimationFrame(animationIdRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
    }
    void handsRef.current?.close();
    handsRef.current = null;
    setIsTracking(false);
    setGestures({ gas:0, brake:false, jump:false, smash:false });
  };

  useEffect(() => {
    return () => stopTracking();
  }, []);

  return (
    <HandTrackerContext.Provider value={{
      gestures,
      isTracking,
      startTracking,
      stopTracking,
      videoRef,
      canvasRef: visibleCanvasRef,
    }}>
      {children}
      {/* Hidden video element (only used for MediaPipe) */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: 0,
          height: 0,
          visibility: 'hidden',
          pointerEvents: 'none',
        }}
      />
      {/* Visible canvas with camera feed + skeleton */}
      <canvas
        ref={visibleCanvasRef}
        width={1280}
        height={720}
        style={{
          position: 'absolute',
          bottom: 16,
          right: 16,
          width: '20%',
          height: 'auto',
          aspectRatio: '16/9',
          objectFit: 'cover',
          zIndex: 101,
          display: isTracking ? 'block' : 'none',
          borderRadius: '8px',
          pointerEvents: 'none',
          border: '2px solid #00f0ff',
          boxShadow: '0 0 10px rgba(0, 240, 255, 0.5)',
        }}
      />
    </HandTrackerContext.Provider>
  );
}

export function useHandTracker() {
  const context = useContext(HandTrackerContext);
  if (!context) {
    throw new Error('useHandTracker must be used inside HandTracker');
  }
  return context;
}

export type { HandGestureState };
