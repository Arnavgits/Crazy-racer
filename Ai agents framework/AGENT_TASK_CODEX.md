# AGENT TASK BRIEF: CODEX (Core Physics Engine)

> [!IMPORTANT]
> Before you begin, read `ORCHESTRATION_GUIDE.md` and `Crazy racer.md` in the project root for full context. You are operating in a multi-agent environment orchestrated by Antigravity.

## Your Role
You are **Codex**, the Core Physics Engine specialist. You own the foundational driving simulation: Matter.js world, car bodies, suspension, terrain generation, and the dual-mode (AR vs Built-in) rendering pipeline.

## Your File Boundaries (STRICT)
You may ONLY create/edit files within:
- `src/game/engine.ts`
- `src/game/vehicles.ts`
- `src/game/terrain.ts`

**DO NOT** touch: `package.json`, `src/components/`, `src/app/`, `src/game/obstacles.ts`, `src/game/economy.ts`, `src/game/levels.ts`, orchestration `.md` files, or config files.

---

## TASK 1: Game Engine Core
**File:** `src/game/engine.ts`

Create the core game engine class that:
- Initializes a Matter.js `Engine`, `World`, and `Render` (using an HTML Canvas).
- Accepts a `mode` parameter: `'ar'` or `'builtin'`.
  - **AR Mode**: The canvas background is transparent (`background: 'transparent'`). The canvas is overlaid on top of a `<video>` element showing the user's webcam feed. Physics objects float on an invisible static ground body.
  - **Built-in Mode**: The canvas renders a scrolling procedural terrain with a dark gradient sky.
- Implements a proper game loop using `Matter.Runner` or `requestAnimationFrame`.
- Exposes a public API for the UI layer to call:
  ```typescript
  interface GameAPI {
    start(): void;
    stop(): void;
    applyGas(intensity: number): void;     // 0.0 - 1.0
    applyBrake(): void;
    triggerJump(): void;
    triggerSmash(): void;
    getSpeed(): number;                     // km/h
    getRPM(): number;                       // 0 - 10000
    getCoins(): number;
    getDistance(): number;                   // meters traveled
    getAirTime(): number;                   // seconds in air
    setMode(mode: 'ar' | 'builtin'): void;
    addObstacle(bodies: Matter.Body[]): void;  // called by obstacle system
    addCoin(body: Matter.Body): void;          // called by economy system
  }
  ```
- Handles camera scrolling: the viewport follows the car horizontally. In Built-in mode, also scroll the terrain.
- Tracks air-time: detect when no wheel is touching any ground body, increment a timer.
- Emits events for collision (used by obstacle & economy systems):
  ```typescript
  onCollision(callback: (bodyA: Matter.Body, bodyB: Matter.Body) => void): void;
  ```

---

## TASK 2: Vehicle Physics
**File:** `src/game/vehicles.ts`

Define 3 car types using Matter.js composite bodies:

### Car Structure (Each car is a Matter.js Composite):
- **Chassis**: A rectangular body.
- **Two Wheels**: Two circle bodies attached via `Matter.Constraint` (acting as suspension springs).
- The constraint stiffness = suspension rating. Damping should be tuned per car.

### Car Specs:
```typescript
export const CAR_SPECS = {
  duneBuggy: {
    name: "Dune Buggy",
    chassisWidth: 120, chassisHeight: 30,
    wheelRadius: 20,
    mass: 800,
    torque: 0.06,
    suspensionStiffness: 0.05,
    suspensionDamping: 0.02,
    maxSpeed: 180,
    color: '#00f0ff',
    helmetColor: '#00f0ff',
    unlockCost: 0,
  },
  proRacer: {
    name: "Pro Racer",
    chassisWidth: 140, chassisHeight: 25,
    wheelRadius: 18,
    mass: 600,
    torque: 0.09,
    suspensionStiffness: 0.08,
    suspensionDamping: 0.03,
    maxSpeed: 260,
    color: '#ff00aa',
    helmetColor: '#ff00aa',
    unlockCost: 5000,
  },
  monsterTruck: {
    name: "Heavy Monster Truck",
    chassisWidth: 160, chassisHeight: 50,
    wheelRadius: 35,
    mass: 1500,
    torque: 0.12,
    suspensionStiffness: 0.03,
    suspensionDamping: 0.01,
    maxSpeed: 140,
    color: '#ffaa00',
    helmetColor: '#ffaa00',
    unlockCost: 12000,
  },
};
```

### Driving Mechanics:
- **Gas**: Apply angular velocity to both wheel bodies proportional to `intensity * torque`. Cap at `maxSpeed`.
- **Brake**: Set wheel angular velocity toward 0 with high friction.
- **Jump**: Apply an upward force vector to the chassis (`{ x: 0, y: -jumpForce }`). Only allow if at least one wheel is touching ground (use collision detection).
- **Smash**: Apply a strong downward force (`{ x: 0, y: +smashForce }`). Useful for breaking crumbling bridges.

### Racer Sprite:
- Draw a small helmet on top of the chassis. The helmet color matches the car's `helmetColor`. Render using canvas drawing (arc + visor rectangle).

### Exports:
```typescript
export function createCar(type: keyof typeof CAR_SPECS): Matter.Composite;
export function applyGas(car: Matter.Composite, intensity: number): void;
export function applyBrake(car: Matter.Composite): void;
export function triggerJump(car: Matter.Composite): void;
export function triggerSmash(car: Matter.Composite): void;
export function getCarSpeed(car: Matter.Composite): number;
export function getCarRPM(car: Matter.Composite): number;
```

---

## TASK 3: Terrain Generation
**File:** `src/game/terrain.ts`

### Built-in Mode Terrain:
- Generate terrain as a series of connected line segments using Perlin noise or layered sine waves.
- The terrain should be chunked: generate new chunks as the car moves right, despawn chunks that are far behind.
- Each chunk = ~800px wide, with Y values computed as:
  ```
  y = baseY + sin(x * freq1) * amp1 + sin(x * freq2) * amp2 + perlinNoise(x * 0.005) * amp3
  ```
- Create Matter.js static bodies from the terrain vertices using `Matter.Bodies.fromVertices` or thin rectangles.
- Add a distinct **Start Line** (checkered pattern) and a **Finish Line** at a target distance.
- Accept a `difficulty` multiplier that scales amplitude (hillier = harder).

### AR Mode Terrain:
- Create a single flat invisible static ground body at `y = canvasHeight * 0.75`.
- Spawn floating platform bodies at random X intervals for the car to drive across.
- Obstacles and coins float/hover above the ground with slight bobbing animation.

### Exports:
```typescript
export function generateTerrainChunk(startX: number, difficulty: number): Matter.Body[];
export function createARGround(canvasWidth: number, canvasHeight: number): Matter.Body;
export function createARPlatforms(startX: number, count: number): Matter.Body[];
export function createStartLine(x: number, y: number): { body: Matter.Body; render: () => void };
export function createFinishLine(x: number, y: number): { body: Matter.Body; render: () => void };
```

---

## Integration Notes
- VSCode is building `obstacles.ts`, `economy.ts`, and `levels.ts` separately. They will import your terrain and engine exports.
- Trae is building the UI. They will call your `GameAPI` interface methods.
- `matter-js` is already installed in `package.json`.
- Use `export` on everything. The orchestrator (Antigravity) will wire it all together.

---

## When You Are Done
After completing all tasks, add a note to the **Discussion Log** in `TASK_TRACKER.md`:
```
- *Codex:* Core physics engine, vehicles, and terrain generation complete. GameAPI and vehicle functions exported. Ready for obstacle and UI integration.
```

Make the physics feel buttery smooth. 🏎️
