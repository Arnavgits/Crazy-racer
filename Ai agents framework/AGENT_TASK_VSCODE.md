# AGENT TASK BRIEF: VSCODE (Obstacles, Economy & Level Design)

> [!IMPORTANT]
> Before you begin, read `ORCHESTRATION_GUIDE.md` and `Crazy racer.md` in the project root for full context. You are operating in a multi-agent environment orchestrated by Antigravity.

## Your Role
You are **VSCode**, the Obstacle Architect & Level Designer. You own the 6 interactive obstacles, the coin/economy system, and the level progression configs.

## Your File Boundaries (STRICT)
You may ONLY create/edit files within:
- `src/game/obstacles.ts`
- `src/game/economy.ts`
- `src/game/levels.ts`

**DO NOT** touch: `package.json`, `src/components/`, `src/app/`, `src/game/engine.ts`, `src/game/vehicles.ts`, `src/game/terrain.ts`, orchestration `.md` files, or config files.

---

## TASK 1: Obstacle Architectures
**File:** `src/game/obstacles.ts`

Implement 6 obstacle factory functions. Each creates Matter.js bodies and returns them (the engine will add them to the world). Import Matter from `matter-js`.

### 1. Crumbling Bridge
```typescript
export function createCrumblingBridge(x: number, y: number, width: number, segments: number): { bodies: Matter.Body[]; constraints: Matter.Constraint[]; update: () => void; }
```
- A bridge made of `segments` rectangular pieces connected by breakable `Matter.Constraint`.
- Each constraint has a custom `breakForce` property. In the `update()` function, check if any constraint's current stress exceeds `breakForce` — if so, remove that constraint from the world.
- Once a constraint breaks, the segment it was supporting becomes fully dynamic and falls.
- Visual: wooden plank color (`#8B4513`), darkens as stress increases.

### 2. Loop
```typescript
export function createLoop(x: number, y: number, radius: number): { bodies: Matter.Body[]; }
```
- A circular track made of ~20 small static arc-segment bodies arranged in a circle.
- Use `Matter.Bodies.rectangle` rotated and positioned along the circle's circumference.
- The car needs sufficient speed (centripetal force > gravity) to stay on the track through the top of the loop.
- Visual: metallic grey (`#555`) with subtle gradient.

### 3. The Smasher
```typescript
export function createSmasher(x: number, y: number, width: number, height: number, period: number): { body: Matter.Body; update: (time: number) => void; }
```
- A large rectangular kinematic body that oscillates vertically.
- In `update(time)`, set its position using: `y_offset = amplitude * Math.sin(time / period * Math.PI * 2)`.
- Use `Matter.Body.setPosition()` to move it (kinematic, not dynamic).
- If it collides with the car, it applies massive downward force.
- Visual: industrial red (`#cc0000`) with hazard stripes (`#ffcc00`).

### 4. Oil Slick
```typescript
export function createOilSlick(x: number, y: number, width: number): { sensor: Matter.Body; }
```
- A sensor body (`isSensor: true`) — detects overlap but no physical collision.
- When the car's wheels overlap this sensor, the calling code should set wheel friction to near-zero for 2 seconds.
- Label the body: `label: 'oil_slick'` for collision event filtering.
- Visual: dark rainbow-sheen patch (`#1a1a2e` with iridescent overlay).

### 5. Wind Tunnel
```typescript
export function createWindTunnel(x: number, y: number, width: number, height: number, forceX: number): { sensor: Matter.Body; forceVector: { x: number; y: number }; }
```
- A large rectangular sensor body.
- While the car overlaps, the engine should apply `forceVector` to the car chassis every frame.
- `forceX` is negative (headwind) or positive (tailwind).
- Label: `'wind_tunnel'`.
- Visual: translucent blue zone with animated directional arrows.

### 6. Debris Pile
```typescript
export function createDebrisPile(x: number, y: number, count: number): { bodies: Matter.Body[]; }
```
- `count` small dynamic bodies (mix of rectangles and polygons) stacked loosely.
- Each piece: low mass (5-15), random rotation, slight random offset.
- The car plows through — pieces scatter realistically.
- Visual: grey/brown rubble colors with variety.

---

## TASK 2: Economy System
**File:** `src/game/economy.ts`

### Coin Spawning:
```typescript
export function spawnCoins(startX: number, endX: number, terrainYFunction: (x: number) => number, density: number): Matter.Body[]
```
- Create circular sensor bodies (`label: 'coin'`, `isSensor: true`) placed along the terrain.
- Space them based on `density` (coins per 100px).
- Position each coin at `y = terrainY(x) - 60` (floating above ground).
- Visual: gold circle (`#ffd700`) with inner detail.

### Rash Bonus:
```typescript
export function calculateRashBonus(angularVelocity: number, airTime: number, speed: number): number
```
- Formula:
  ```
  speedFactor = min(speed / 200, 1.5)
  airFactor = min(airTime / 3, 2.0)
  spinFactor = min(abs(angularVelocity) / 5, 1.5)
  bonus = 1.0 + (speedFactor * 0.3) + (airFactor * 0.5) + (spinFactor * 0.2)
  ```
- Returns a multiplier (1.0 = no bonus, up to ~3.0 max).

### Player Economy State:
```typescript
export interface EconomyState {
  coins: number;
  totalDistance: number;
  currentRashMultiplier: number;
  unlockedCars: string[];   // car type keys
}

export function createInitialEconomy(): EconomyState;
export function collectCoin(state: EconomyState, rashMultiplier: number): EconomyState;
export function canUnlockCar(state: EconomyState, carType: string, cost: number): boolean;
export function unlockCar(state: EconomyState, carType: string, cost: number): EconomyState;
```

---

## TASK 3: Level Configurations
**File:** `src/game/levels.ts`

```typescript
export interface ObstacleSpawn {
  type: 'crumblingBridge' | 'loop' | 'smasher' | 'oilSlick' | 'windTunnel' | 'debrisPile';
  xOffset: number;        // distance from level start in pixels
  params: Record<string, number>;  // obstacle-specific parameters
}

export interface LevelConfig {
  id: number;
  name: string;
  targetDistance: number;
  terrainDifficulty: number;
  obstacleSequence: ObstacleSpawn[];
  coinDensity: number;
  skyGradient: [string, string];  // top, bottom colors
}
```

### Define 3 Levels:

**Level 1: Desert Sprint**
- `targetDistance: 1000` (meters, ~10000px)
- `terrainDifficulty: 0.6` (gentle hills)
- Obstacles: 2x Debris Piles, 2x Oil Slicks
- `coinDensity: 3` (coins per 100px)
- `skyGradient: ['#1a0a2e', '#ff6b35']` (sunset desert)

**Level 2: Industrial Gauntlet**
- `targetDistance: 2000`
- `terrainDifficulty: 1.0` (moderate hills)
- Obstacles: 3x Smashers, 2x Wind Tunnels, 2x Debris Piles, 1x Oil Slick
- `coinDensity: 2`
- `skyGradient: ['#0a0a1a', '#2a1a3a']` (dark industrial)

**Level 3: Sky Loop Circuit**
- `targetDistance: 3000`
- `terrainDifficulty: 1.5` (steep hills)
- Obstacles: 2x Loops, 2x Crumbling Bridges, 2x Smashers, 1x Wind Tunnel, 2x Debris Piles, 1x Oil Slick
- `coinDensity: 4`
- `skyGradient: ['#000022', '#0044aa']` (night sky)

Export:
```typescript
export const LEVELS: LevelConfig[] = [level1, level2, level3];
export function getLevelById(id: number): LevelConfig | undefined;
```

---

## Integration Notes
- Codex is building `engine.ts`, `vehicles.ts`, and `terrain.ts`. Your obstacle factories return Matter.js bodies — the engine will add them to the world via `addObstacle()`.
- Trae is building the UI. The economy state feeds into the HUD and Store components.
- `matter-js` is already installed.
- Use `export` on everything.

---

## When You Are Done
After completing all tasks, add a note to the **Discussion Log** in `TASK_TRACKER.md`:
```
- *VSCode:* Obstacles, economy, and level configs complete. All factories export Matter.js bodies. Ready for engine integration.
```

Design levels that make players sweat. 🎮
