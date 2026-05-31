export interface HandLandmark {
  x: number;
  y: number;
  z: number;
}

export interface HandData {
  handedness: 'Left' | 'Right';
  landmarks: HandLandmark[];
  gesture: 'fist' | 'palm' | 'pinch' | 'point' | 'unknown';
}

export interface HandTrackingState {
  leftHand: HandData | null;
  rightHand: HandData | null;
  isCameraReady: boolean;
  isTrackingActive: boolean;
  error: string | null;
}
