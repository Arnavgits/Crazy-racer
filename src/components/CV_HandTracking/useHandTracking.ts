import { useContext } from 'react';
import { HandTrackingContext } from './HandTrackingProvider';

export function useHandTracking() {
  const context = useContext(HandTrackingContext);
  if (!context) {
    throw new Error('useHandTracking must be used within a HandTrackingProvider');
  }
  return context;
}
