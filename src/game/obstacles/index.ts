import { Bodies, Body, World } from "matter-js";

export type ObstacleKind =
  | "crumbling-bridge"
  | "loop"
  | "smasher"
  | "oil-slick"
  | "wind-tunnel"
  | "debris-pile"
  | "barrier";

export interface RaceObstacle {
  id: string;
  body: Body;
  kind: ObstacleKind;
  effect: "static-collision" | "low-traction" | "impulse-zone" | "breakable";
}

export interface ObstacleConfig {
  id: string;
  kind: ObstacleKind;
  x: number;
  y: number;
  width: number;
  height: number;
  angle?: number;
}

const DEFAULT_OBSTACLES: ObstacleConfig[] = [
  { id: "crumbling-bridge-1", kind: "crumbling-bridge", x: 500, y: 430, width: 280, height: 22, angle: -0.12 },
  { id: "loop-entry-1", kind: "loop", x: 860, y: 380, width: 220, height: 24, angle: 0.32 },
  { id: "smasher-platform-1", kind: "smasher", x: 1160, y: 470, width: 200, height: 26, angle: 0.08 },
  { id: "oil-slick-1", kind: "oil-slick", x: 1420, y: 560, width: 180, height: 12 },
  { id: "wind-tunnel-1", kind: "wind-tunnel", x: 1680, y: 360, width: 220, height: 18, angle: -0.18 },
  { id: "debris-pile-1", kind: "debris-pile", x: 1960, y: 520, width: 150, height: 44, angle: 0.05 },
];

export function createRaceObstacles(world: World, configs: ObstacleConfig[] = DEFAULT_OBSTACLES): RaceObstacle[] {
  return configs.map((config) => createObstacle(world, config));
}

export function createObstacle(world: World, config: ObstacleConfig): RaceObstacle {
  const body = Bodies.rectangle(config.x, config.y, config.width, config.height, {
    isStatic: true,
    angle: config.angle ?? 0,
    label: config.id,
    friction: getObstacleFriction(config.kind),
    restitution: getObstacleRestitution(config.kind),
  });
  const obstacle = {
    id: config.id,
    body,
    kind: config.kind,
    effect: getObstacleEffect(config.kind),
  };

  World.add(world, body);
  return obstacle;
}

export function createFixedObstacle(world: World, x: number, y: number, width: number, height: number, label: string) {
  const body = Bodies.rectangle(x, y, width, height, {
    isStatic: true,
    label,
    friction: 0.9,
    restitution: 0.05,
  });

  World.add(world, body);
  return body;
}

function getObstacleFriction(kind: ObstacleKind) {
  switch (kind) {
    case "oil-slick":
      return 0.05;
    case "wind-tunnel":
      return 0.35;
    case "debris-pile":
      return 1.1;
    default:
      return 0.82;
  }
}

function getObstacleRestitution(kind: ObstacleKind) {
  switch (kind) {
    case "debris-pile":
      return 0.02;
    case "smasher":
      return 0.22;
    case "wind-tunnel":
      return 0.35;
    default:
      return 0.1;
  }
}

function getObstacleEffect(kind: ObstacleKind): RaceObstacle["effect"] {
  switch (kind) {
    case "crumbling-bridge":
      return "breakable";
    case "oil-slick":
      return "low-traction";
    case "wind-tunnel":
      return "impulse-zone";
    default:
      return "static-collision";
  }
}
