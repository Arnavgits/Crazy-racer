import * as Matter from "matter-js";
import type { Body, Composite, Constraint, Vector, World } from "matter-js";

type BodyOptions = Record<string, unknown>;

export type VehicleType = "duneBuggy" | "proRacer" | "monsterTruck";

export interface VehicleSpec {
  name: string;
  chassisWidth: number;
  chassisHeight: number;
  wheelRadius: number;
  mass: number;
  torque: number;
  suspensionStiffness: number;
  suspensionDamping: number;
  maxSpeed: number;
  color: string;
  helmetColor: string;
  unlockCost: number;
}

export type WheelBody = Body & {
  friction: number;
  frictionStatic: number;
};

export interface RaceVehicle {
  type: VehicleType;
  chassis: Body;
  frontWheel: WheelBody;
  rearWheel: WheelBody;
  suspension: Constraint[];
  spec: VehicleSpec;
  composite: Composite;
  groundContacts: Set<number>;
}

interface CarRuntimeParts extends RaceVehicle {
  groundContacts: Set<number>;
}

interface MatterRuntime {
  Bodies: typeof Matter.Bodies;
  Body: typeof Matter.Body & {
    translate(body: Body, translation: Vector): void;
  };
  Composite: {
    create(options?: { label?: string }): Composite;
    add(composite: Composite, object: Body | Constraint | Array<Body | Constraint>): Composite;
    allBodies(composite: Composite): Body[];
  };
  Constraint: typeof Matter.Constraint;
  World: {
    add(world: World, object: Body | Constraint | Composite | Array<Body | Constraint | Composite>): void;
  };
}

export const CAR_SPECS: Record<VehicleType, VehicleSpec> = {
  duneBuggy: {
    name: "Dune Buggy",
    chassisWidth: 130,
    chassisHeight: 35,
    wheelRadius: 22,
    mass: 700,
    torque: 0.35,
    suspensionStiffness: 0.08,
    suspensionDamping: 0.4,
    maxSpeed: 200,
    color: "#00f0ff",
    helmetColor: "#00d4ff",
    unlockCost: 0,
  },
  proRacer: {
    name: "Pro Racer",
    chassisWidth: 150,
    chassisHeight: 28,
    wheelRadius: 20,
    mass: 550,
    torque: 0.4,
    suspensionStiffness: 0.12,
    suspensionDamping: 0.35,
    maxSpeed: 280,
    color: "#ff00aa",
    helmetColor: "#ff44bb",
    unlockCost: 5000,
  },
  monsterTruck: {
    name: "Heavy Monster Truck",
    chassisWidth: 170,
    chassisHeight: 55,
    wheelRadius: 40,
    mass: 1200,
    torque: 0.45,
    suspensionStiffness: 0.06,
    suspensionDamping: 0.45,
    maxSpeed: 160,
    color: "#ffaa00",
    helmetColor: "#ffcc33",
    unlockCost: 12000,
  },
};

const matter = Matter as unknown as MatterRuntime;
const carParts = new WeakMap<Composite, CarRuntimeParts>();
const chassisToCar = new WeakMap<Body, Composite>();
const wheelToCar = new WeakMap<Body, Composite>();
const PX_PER_METER = 9.5;
const JUMP_FORCE = 0.15;
const SMASH_FORCE = 0.25;

export function createCar(type: keyof typeof CAR_SPECS): Composite {
  const spec = CAR_SPECS[type];
  const composite = matter.Composite.create({ label: `${type}-car` });
  const chassis = Matter.Bodies.rectangle(0, 0, spec.chassisWidth, spec.chassisHeight, bodyOptions({
    label: `${type}-chassis`,
    friction: 0.85,
    frictionAir: 0.012,
    restitution: 0.06,
    render: {
      fillStyle: spec.color,
      strokeStyle: "#080b12",
      lineWidth: 4,
    },
  }));
  const wheelOffsetX = spec.chassisWidth * 0.38;
  const wheelOffsetY = spec.chassisHeight * 0.75;
  const rearWheel = createWheel(`${type}-rear-wheel`, -wheelOffsetX, wheelOffsetY, spec);
  const frontWheel = createWheel(`${type}-front-wheel`, wheelOffsetX, wheelOffsetY, spec);
  const suspension = [
    createSuspension(chassis, rearWheel, { x: -wheelOffsetX, y: wheelOffsetY * 0.55 }, spec),
    createSuspension(chassis, frontWheel, { x: wheelOffsetX, y: wheelOffsetY * 0.55 }, spec),
  ];

  Matter.Body.setMass(chassis, spec.mass);
  Matter.Body.setMass(rearWheel, Math.max(30, spec.mass * 0.08));
  Matter.Body.setMass(frontWheel, Math.max(30, spec.mass * 0.08));
  matter.Composite.add(composite, [chassis, rearWheel, frontWheel, ...suspension]);

  const parts = {
    type,
    chassis,
    frontWheel,
    rearWheel,
    suspension,
    spec,
    composite,
    groundContacts: new Set<number>(),
  };

  carParts.set(composite, parts);
  chassisToCar.set(chassis, composite);
  wheelToCar.set(frontWheel, composite);
  wheelToCar.set(rearWheel, composite);

  return composite;
}

export function createRaceVehicle(world: World, type: VehicleType = "duneBuggy", position = { x: 220, y: 420 }): RaceVehicle {
  const car = createCar(type);
  matter.Body.translate(getCarParts(car).chassis, position);
  matter.Body.translate(getCarParts(car).frontWheel, position);
  matter.Body.translate(getCarParts(car).rearWheel, position);
  matter.World.add(world, car);
  return getCarParts(car);
}

export function applyGas(car: Composite, intensity: number): void {
  const parts = getCarParts(car);
  const throttle = clamp(intensity, 0, 1);
  if (throttle <= 0 || getCarSpeed(car) >= parts.spec.maxSpeed) {
    return;
  }

  const maxAngularVelocity = kmhToPixelsPerSecond(parts.spec.maxSpeed) / parts.spec.wheelRadius;
  const targetAngularVelocity = maxAngularVelocity * throttle;
  const wheelImpulse = parts.spec.torque * throttle;
  Matter.Body.setAngularVelocity(parts.rearWheel, approach(parts.rearWheel.angularVelocity, targetAngularVelocity, wheelImpulse));
  Matter.Body.setAngularVelocity(parts.frontWheel, approach(parts.frontWheel.angularVelocity, targetAngularVelocity, wheelImpulse));
  Matter.Body.applyForce(parts.chassis, parts.chassis.position, rotateVector({ x: wheelImpulse * 0.02, y: 0 }, parts.chassis.angle));
}

export function applyBrake(car: Composite): void {
  const parts = getCarParts(car);
  brakeWheel(parts.rearWheel, 0.7);
  brakeWheel(parts.frontWheel, 0.7);
}

export function triggerJump(car: Composite): void {
  const parts = getCarParts(car);
  if (parts.groundContacts.size === 0) {
    return;
  }

  Matter.Body.applyForce(parts.chassis, parts.chassis.position, { x: 0, y: -JUMP_FORCE });
  parts.groundContacts.clear();
}

export function triggerSmash(car: Composite): void {
  const parts = getCarParts(car);
  Matter.Body.applyForce(parts.chassis, parts.chassis.position, { x: 0, y: SMASH_FORCE });
}

export function getCarSpeed(car: Composite): number {
  const velocity = getCarParts(car).chassis.velocity;
  const pixelsPerSecond = Math.hypot(velocity.x, velocity.y) * 60;
  return Math.round((pixelsPerSecond / PX_PER_METER) * 3.6);
}

export function getCarRPM(car: Composite): number {
  const parts = getCarParts(car);
  const wheelSpin = Math.max(Math.abs(parts.frontWheel.angularVelocity), Math.abs(parts.rearWheel.angularVelocity));
  return Math.min(10000, Math.round(wheelSpin * 1200));
}

export function getVehicleSpeed(vehicle: RaceVehicle): number {
  return getCarSpeed(vehicle.composite);
}

export function getVehicleRPM(vehicle: RaceVehicle): number {
  return getCarRPM(vehicle.composite);
}

export function getCarParts(car: Composite): RaceVehicle {
  const parts = carParts.get(car);
  if (!parts) {
    throw new Error("Unknown car composite. Create cars with createCar().");
  }
  return parts;
}

export function getCarFromBody(body: Body): Composite | undefined {
  return chassisToCar.get(body) ?? wheelToCar.get(body);
}

export function isCarWheel(body: Body): boolean {
  return wheelToCar.has(body);
}

export function setCarGroundContact(car: Composite, groundBody: Body, isTouching: boolean): void {
  const parts = carParts.get(car);
  if (!parts) {
    return;
  }

  if (isTouching) {
    parts.groundContacts.add(groundBody.id);
  } else {
    parts.groundContacts.delete(groundBody.id);
  }
}

export function setCarPosition(car: Composite, position: Vector): void {
  const parts = getCarParts(car);
  const delta = {
    x: position.x - parts.chassis.position.x,
    y: position.y - parts.chassis.position.y,
  };

  matter.Composite.allBodies(car).forEach((body) => matter.Body.translate(body, delta));
}

export function isVehicleGrounded(vehicle: RaceVehicle): boolean {
  return getCarParts(vehicle.composite).groundContacts.size > 0;
}

export function drawHelmet(context: CanvasRenderingContext2D, carOrVehicle: Composite | RaceVehicle): void {
  const parts = "composite" in carOrVehicle ? carOrVehicle : getCarParts(carOrVehicle);
  const radius = Math.min(parts.spec.chassisHeight * 0.55, 15);
  const helmetY = -parts.spec.chassisHeight * 0.75;

  context.save();
  context.translate(parts.chassis.position.x, parts.chassis.position.y);
  context.rotate(parts.chassis.angle);
  context.fillStyle = parts.spec.helmetColor;
  context.beginPath();
  context.arc(0, helmetY, radius, Math.PI, Math.PI * 2);
  context.fill();
  context.fillStyle = "#05060a";
  context.fillRect(-radius * 0.7, helmetY - radius * 0.1, radius * 1.4, radius * 0.45);
  context.restore();
}

function createWheel(label: string, x: number, y: number, spec: VehicleSpec): WheelBody {
  return Matter.Bodies.circle(x, y, spec.wheelRadius, bodyOptions({
    label,
    friction: 0.95,
    frictionStatic: 1.0,
    frictionAir: 0.002,
    restitution: 0.04,
    render: {
      fillStyle: "#171923",
      strokeStyle: spec.color,
      lineWidth: 4,
    },
  })) as WheelBody;
}

function createSuspension(chassis: Body, wheel: Body, pointA: Vector, spec: VehicleSpec): Constraint {
  return Matter.Constraint.create({
    bodyA: chassis,
    pointA,
    bodyB: wheel,
    stiffness: spec.suspensionStiffness,
    damping: spec.suspensionDamping,
    length: spec.wheelRadius + spec.chassisHeight * 0.52,
    label: `${wheel.label}-suspension`,
    render: {
      strokeStyle: spec.color,
      lineWidth: 3,
    },
  });
}

function brakeWheel(wheel: Body, strength: number): void {
  Matter.Body.setAngularVelocity(wheel, wheel.angularVelocity * (1 - strength));
  Matter.Body.setVelocity(wheel, {
    x: wheel.velocity.x * (1 - strength * 0.45),
    y: wheel.velocity.y,
  });
}

function rotateVector(vector: Vector, angle: number): Vector {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return {
    x: vector.x * cos - vector.y * sin,
    y: vector.x * sin + vector.y * cos,
  };
}

function kmhToPixelsPerSecond(speed: number): number {
  return (speed / 3.6) * PX_PER_METER;
}

function approach(current: number, target: number, amount: number): number {
  if (current < target) {
    return Math.min(target, current + amount);
  }
  return Math.max(target, current - amount);
}

function bodyOptions(options: Record<string, unknown>): BodyOptions {
  return options as unknown as BodyOptions;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
