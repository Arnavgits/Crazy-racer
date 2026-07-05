import { HandGestureState } from '@/components/UI/types';

const FINGER_TIPS = [8, 12, 16, 20]; // Index, Middle, Ring, Pinky (no thumb tip here)
const MCP_JOINTS = [5, 9, 13, 17]; // Corresponding MCP joints
const THUMB_TIP = 4;
const INDEX_TIP = 8;
const WRIST = 0;
const PINCH_THRESHOLD = 0.05; // Normalized units

interface Landmark {
  x: number;
  y: number;
  z: number;
}

interface Hand {
  handedness: 'Left' | 'Right';
  landmarks: Landmark[];
}

function distance(a: Landmark, b: Landmark): number {
  return Math.sqrt(Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2) + Math.pow(a.z - b.z, 2));
}

function classifySingleHand(hand: Hand) {
  const { landmarks } = hand;
  
  // Check fist curl strength
  let curlSum = 0;
  let extendedCount = 0;
  
  for (let i = 0; i < FINGER_TIPS.length; i++) {
    const tip = landmarks[FINGER_TIPS[i]];
    const mcp = landmarks[MCP_JOINTS[i]];
    if (tip.y > mcp.y) {
      curlSum += (tip.y - mcp.y);
    } else {
      extendedCount++;
    }
  }
  
  // Thumb check for open palm
  const thumbTip = landmarks[THUMB_TIP];
  const thumbMcp = landmarks[2];
  const thumbExtended = thumbTip.x > thumbMcp.x;
  
  const gas = Math.min(curlSum * 5, 1.0);
  const brake = extendedCount === 4 && thumbExtended;
  
  // Pinch check
  const pinchDist = distance(thumbTip, landmarks[INDEX_TIP]);
  const jump = pinchDist < PINCH_THRESHOLD;
  
  // Point down check (smash)
  const wristY = landmarks[WRIST].y;
  const indexTipY = landmarks[INDEX_TIP].y;
  const otherTips = FINGER_TIPS.slice(1).map(i => landmarks[i].y);
  const otherTipsCurled = otherTips.every(y => y > landmarks[9].y); // Middle finger MCP
  const smash = indexTipY > wristY + 0.1 && otherTipsCurled && !brake;
  
  return { gas, brake, jump, smash };
}

export function classifyGestures(hands: Hand[]): HandGestureState {
  const state: HandGestureState = {
    gas: 0,
    brake: false,
    jump: false,
    smash: false,
  };
  
  // Left and right hand roles
  for (const hand of hands) {
    const handResult = classifySingleHand(hand);
    
    // Hand 1 (Drive Controls): Left
    // Hand 2 (Unique Ability): Right
    if (hand.handedness === 'Left') {
      state.gas = handResult.gas;
      state.brake = handResult.brake;
    } else {
      state.jump = handResult.jump;
      state.smash = handResult.smash;
    }
  }
  
  return state;
}
