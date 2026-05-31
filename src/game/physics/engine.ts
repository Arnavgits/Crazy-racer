import { Bodies, Body, Composite, Constraint, Engine, Runner, World } from "matter-js";

export type RaceMode = "built-in" | "ar";

export type VehicleType = "dune-buggy" | "pro-racer" | "monster-truck";

export interface PhysicsEngineState {
  engine: Engine;
  runner: Runner;
  world: World;
  mode: RaceMode;
  width: number;
  height: number;
  boundaries: Body[];
  terrain: TerrainSegment[];
  isRunning: boolean;
}

export interface PhysicsConfig {
  gravity?: {
    x: number;
    y: number;
  };
  width?: number;
  height?: number;
  mode?: RaceMode;
  autoStart?: boolean;
}

export interface TerrainSegment {
  id: string;
  body: Body;
  kind: "boundary" | "hill" | "ar-floor" | "ar-anchor";
}

export interface VehicleDefinition {
  type: VehicleType;
  label: string;
  chassis: {
    width: number;
    height: number;
    mass: number;
  };
  wheel: {
    radius: number;
    mass: number;
  };
  suspension: {
    stiffness: number;
    damping: number;
    travel: number;
  };
  traction: number;
  motorForce: number;
  brakeForce: number;
  jumpForce: number;
}

export interface RaceVehicle {
  type: VehicleType;
  definition: VehicleDefinition;
  chassis: Body;
  frontWheel: Body;
  rearWheel: Body;
  suspension: Constraint[];
}

export interface VehicleControlInput {
  throttle?: number;
  brake?: number;
  steer?: number;
  jump?: boolean;
  smash?: boolean;
}

export interface BuiltInTerrainConfig {
  startX?: number;
  endX?: number;
  baseY?: number;
  amplitude?: number;
  wavelength?: number;
  segmentWidth?: number;
  thickness?: number;
}

export interface ArTerrainConfig {
  floorY?: number;
  width?: number;
  thickness?: number;
  anchorCount?: number;
}

export const VEHICLE_PRESETS: Record<VehicleType, VehicleDefinition> = {
  "dune-buggy": {
    type: "dune-buggy",
    label: "Dune Buggy",
    chassis: { width: 132, height: 40, mass: 120 },
    wheel: { radius: 24, mass: 22 },
    suspension: { stiffness: 0.58, damping: 0.18, travel: 36 },
    traction: 0.82,
    motorForce: 0.0068,
    brakeForce: 0.055,
    jumpForce: 0.045,
  },
  "pro-racer": {
    type: "pro-racer",
    label: "Pro Racer",
    chassis: { width: 148, height: 30, mass: 98 },
    wheel: { radius: 20, mass: 16 },
    suspension: { stiffness: 0.72, damping: 0.28, travel: 24 },
    traction: 0.94,
    motorForce: 0.0082,
    brakeForce: 0.072,
    jumpForce: 0.034,
  },
  "monster-truck": {
    type: "monster-truck",
    label: "Heavy Monster Truck",
    chassis: { width: 166, height: 56, mass: 190 },
    wheel: { radius: 34, mass: 38 },
    suspension: { stiffness: 0.48, damping: 0.22, travel: 46 },
    traction: 0.9,
    motorForce: 0.0095,
    brakeForce: 0.066,
    jumpForce: 0.052,
  },
};

const DEFAULT_FIXED_TIMESTEP = 1000 / 60;

export function createPhysicsEngine(config: PhysicsConfig = {}): PhysicsEngineState {
  const {
    gravity = { x: 0, y: 1 },
    width = 1024,
    height = 768,
    mode = "built-in",
    autoStart = false,
  } = config;

  const engine = Engine.create({
    gravity: {
      x: gravity.x,
      y: gravity.y,
    },
  });

  const world = engine.world;
  world.gravity.scale = 0.001;

  const boundaries = addBoundaryWalls(world, width, height);
  const terrain =
    mode === "ar" ? createArOverlayTerrain(world, { width, floorY: height - 112 }) : createBuiltInTerrain(world);

  const runner = Runner.create();
  if (autoStart) {
    Runner.run(runner, engine);
  }

  return { engine, runner, world, mode, width, height, boundaries, terrain, isRunning: autoStart };
}

export function stepPhysicsEngine(state: PhysicsEngineState, deltaMs = DEFAULT_FIXED_TIMESTEP) {
  Engine.update(state.engine, deltaMs);
}

export function startPhysicsEngine(state: PhysicsEngineState) {
  if (state.isRunning) {
    return;
  }

  Runner.run(state.runner, state.engine);
  state.isRunning = true;
}

export function stopPhysicsEngine(state: PhysicsEngineState) {
  if (!state.isRunning) {
    return;
  }

  Runner.stop(state.runner);
  state.isRunning = false;
}

export function addBoundaryWalls(world: World, width: number, height: number, thickness = 64) {
  const halfThickness = thickness / 2;
  const walls = [
    Bodies.rectangle(width / 2, -halfThickness, width, thickness, { isStatic: true, label: "ceiling" }),
    Bodies.rectangle(width / 2, height + halfThickness, width, thickness, { isStatic: true, label: "floor" }),
    Bodies.rectangle(-halfThickness, height / 2, thickness, height, { isStatic: true, label: "left-wall" }),
    Bodies.rectangle(width + halfThickness, height / 2, thickness, height, { isStatic: true, label: "right-wall" }),
  ];

  World.add(world, walls);
  return walls;
}

export function createBuiltInTerrain(world: World, config: BuiltInTerrainConfig = {}): TerrainSegment[] {
  const {
    startX = -128,
    endX = 4096,
    baseY = 620,
    amplitude = 72,
    wavelength = 520,
    segmentWidth = 96,
    thickness = 72,
  } = config;

  const segments: TerrainSegment[] = [];
  let previousX = startX;
  let previousY = sampleHillY(startX, baseY, amplitude, wavelength);

  for (let x = startX + segmentWidth; x <= endX; x += segmentWidth) {
    const y = sampleHillY(x, baseY, amplitude, wavelength);
    const midX = (previousX + x) / 2;
    const midY = (previousY + y) / 2;
    const length = Math.hypot(x - previousX, y - previousY) + 2;
    const angle = Math.atan2(y - previousY, x - previousX);
    const id = `hill-${segments.length}`;
    const body = Bodies.rectangle(midX, midY, length, thickness, {
      isStatic: true,
      angle,
      label: id,
      friction: 0.95,
      restitution: 0.02,
    });

    World.add(world, body);
    segments.push({ id, body, kind: "hill" });
    previousX = x;
    previousY = y;
  }

  return segments;
}

export function createArOverlayTerrain(world: World, config: ArTerrainConfig = {}): TerrainSegment[] {
  const { floorY = 650, width = 1024, thickness = 80, anchorCount = 3 } = config;
  const segments: TerrainSegment[] = [];
  const floor = Bodies.rectangle(width / 2, floorY, width + 256, thickness, {
    isStatic: true,
    label: "ar-invisible-floor",
    friction: 1,
    restitution: 0,
    render: { visible: false },
  });

  World.add(world, floor);
  segments.push({ id: "ar-invisible-floor", body: floor, kind: "ar-floor" });

  for (let index = 0; index < anchorCount; index += 1) {
    const anchorX = 220 + index * 260;
    const anchorY = floorY - 120 - Math.sin(index * 1.7) * 42;
    const id = `ar-anchor-${index}`;
    const body = Bodies.rectangle(anchorX, anchorY, 96, 18, {
      isStatic: true,
      label: id,
      friction: 0.78,
      restitution: 0.18,
      render: { opacity: 0.45 },
    });

    World.add(world, body);
    segments.push({ id, body, kind: "ar-anchor" });
  }

  return segments;
}

export function createRaceVehicle(
  world: World,
  type: VehicleType = "dune-buggy",
  position = { x: 220, y: 420 },
): RaceVehicle {
  const definition = VEHICLE_PRESETS[type];
  const wheelOffsetX = definition.chassis.width * 0.34;
  const wheelOffsetY = definition.chassis.height * 0.56 + definition.suspension.travel * 0.3;
  const chassis = Bodies.rectangle(position.x, position.y, definition.chassis.width, definition.chassis.height, {
    label: `${type}-chassis`,
    friction: 0.55,
    frictionAir: 0.018,
    restitution: 0.06,
  });
  const rearWheel = createWheel(`${type}-rear-wheel`, position.x - wheelOffsetX, position.y + wheelOffsetY, definition);
  const frontWheel = createWheel(`${type}-front-wheel`, position.x + wheelOffsetX, position.y + wheelOffsetY, definition);

  Body.setMass(chassis, definition.chassis.mass);
  Body.setMass(rearWheel, definition.wheel.mass);
  Body.setMass(frontWheel, definition.wheel.mass);

  const suspension = [
    createSuspension(chassis, rearWheel, { x: -wheelOffsetX, y: wheelOffsetY * 0.35 }, definition),
    createSuspension(chassis, frontWheel, { x: wheelOffsetX, y: wheelOffsetY * 0.35 }, definition),
  ];

  World.add(world, [chassis, rearWheel, frontWheel, ...suspension]);

  return { type, definition, chassis, frontWheel, rearWheel, suspension };
}

export function applyVehicleControls(vehicle: RaceVehicle, input: VehicleControlInput, deltaMs = DEFAULT_FIXED_TIMESTEP) {
  const throttle = clamp(input.throttle ?? 0, -1, 1);
  const brake = clamp(input.brake ?? 0, 0, 1);
  const steer = clamp(input.steer ?? 0, -1, 1);
  const timeScale = deltaMs / DEFAULT_FIXED_TIMESTEP;
  const heading = vehicle.chassis.angle;
  const driveForce = vehicle.definition.motorForce * throttle * vehicle.definition.traction * timeScale;
  const force = {
    x: Math.cos(heading) * driveForce,
    y: Math.sin(heading) * driveForce,
  };

  Body.applyForce(vehicle.rearWheel, vehicle.rearWheel.position, force);
  Body.applyForce(vehicle.frontWheel, vehicle.frontWheel.position, force);

  if (brake > 0) {
    applyWheelBrake(vehicle.rearWheel, vehicle.definition.brakeForce * brake);
    applyWheelBrake(vehicle.frontWheel, vehicle.definition.brakeForce * brake);
  }

  if (steer !== 0) {
    Body.setAngularVelocity(vehicle.chassis, vehicle.chassis.angularVelocity + steer * 0.018 * timeScale);
  }

  if (input.jump) {
    Body.applyForce(vehicle.chassis, vehicle.chassis.position, { x: 0, y: -vehicle.definition.jumpForce * timeScale });
  }

  if (input.smash) {
    Body.applyForce(vehicle.chassis, vehicle.chassis.position, { x: 0, y: vehicle.definition.jumpForce * 1.4 * timeScale });
  }
}

export function resetPhysicsWorld(world: World) {
  Composite.clear(world, false, true);
}

export function disposePhysicsEngine(state: PhysicsEngineState) {
  stopPhysicsEngine(state);
  Composite.clear(state.world, false, true);
  Engine.clear(state.engine);
}

function sampleHillY(x: number, baseY: number, amplitude: number, wavelength: number) {
  return (
    baseY +
    Math.sin((x / wavelength) * Math.PI * 2) * amplitude +
    Math.sin((x / (wavelength * 0.43)) * Math.PI * 2) * amplitude * 0.28
  );
}

function createWheel(label: string, x: number, y: number, definition: VehicleDefinition) {
  return Bodies.circle(x, y, definition.wheel.radius, {
    label,
    friction: definition.traction,
    frictionStatic: definition.traction * 1.1,
    frictionAir: 0.012,
    restitution: 0.08,
  });
}

function createSuspension(chassis: Body, wheel: Body, pointA: { x: number; y: number }, definition: VehicleDefinition) {
  return Constraint.create({
    bodyA: chassis,
    pointA,
    bodyB: wheel,
    stiffness: definition.suspension.stiffness,
    damping: definition.suspension.damping,
    length: definition.suspension.travel,
    label: `${wheel.label}-suspension`,
  });
}

function applyWheelBrake(wheel: Body, brakeForce: number) {
  Body.setVelocity(wheel, {
    x: wheel.velocity.x * (1 - brakeForce),
    y: wheel.velocity.y,
  });
  Body.setAngularVelocity(wheel, wheel.angularVelocity * (1 - brakeForce * 1.6));
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
