export type VehicleType = 'Dune Buggy' | 'Pro Racer' | 'Monster Truck';

export interface GameState {
  isPlaying: boolean;
  vehicle: VehicleType;
  speed: number;
  rpm: number;
  coins: number;
  score: number;
  distance: number;
  rashBonus: number;
}

export interface HandGestureState {
  gas: number;
  brake: boolean;
  jump: boolean;
  smash: boolean;
}
