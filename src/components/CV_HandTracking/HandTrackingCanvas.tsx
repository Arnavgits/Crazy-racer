'use client';

import { useEffect, useRef } from 'react';
import { useHandTracking } from './useHandTracking';
import type { HandData, HandLandmark } from './types';

interface HandTrackingCanvasProps {
  width?: number;
  height?: number;
  className?: string;
}

const CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [0, 9], [9, 10], [10, 11], [11, 12],
  [0, 13], [13, 14], [14, 15], [15, 16],
  [0, 17], [17, 18], [18, 19], [19, 20],
  [5, 9], [9, 13], [13, 17],
];

export function HandTrackingCanvas({ width = 1280, height = 720, className }: HandTrackingCanvasProps) {
  const { leftHand, rightHand, videoRef } = useHandTracking();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (videoRef.current) {
      ctx.save();
      ctx.scale(-1, 1);
      ctx.drawImage(videoRef.current, -canvas.width, 0, canvas.width, canvas.height);
      ctx.restore();
    }

    const drawHand = (hand: HandData | null, color: string) => {
      if (!hand) return;

      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      CONNECTIONS.forEach(([start, end]) => {
        ctx.beginPath();
        ctx.moveTo(
          hand.landmarks[start].x * canvas.width,
          hand.landmarks[start].y * canvas.height);
        ctx.lineTo(
          hand.landmarks[end].x * canvas.width,
          hand.landmarks[end].y * canvas.height);
        ctx.stroke();
      });

      ctx.fillStyle = color;
      hand.landmarks.forEach((lm: HandLandmark) => {
        ctx.beginPath();
        ctx.arc(lm.x * canvas.width, lm.y * canvas.height, 6, 0, 2 * Math.PI);
        ctx.fill();
      });
    };

    drawHand(leftHand, '#00ff88');
    drawHand(rightHand, '#ff00aa');
  }, [leftHand, rightHand, videoRef]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className={className}
      style={{
        transform: 'scaleX(-1)' }}
    />
  );
}
