import * as Matter from "matter-js";
import type { Body, Vector, World } from "matter-js";

type BodyOptions = Record<string, unknown>;

export interface TerrainState {
  groundBodies: Body[];
  startLine: Body;
  finishLine: Body;
  floatingPlatforms: FloatingPlatform[];
  chunks: TerrainChunk[];
}

export interface TerrainChunk {
  startX: number;
  endX: number;
  bodies: Body[];
}

export interface FloatingPlatform {
  body: Body;
  baseY: number;
  amplitude: number;
  period: number;
  phase: number;
}

export interface TrackMarker {
  body: Body;
  render: (context?: CanvasRenderingContext2D, cameraX?: number) => void;
}

interface MatterRuntime {
  Body: typeof Matter.Body & {
    setPosition(body: Body, position: Vector): void;
  };
  World: {
    add(world: World, object: Body | Body[]): void;
    remove(world: World, object: Body | Body[]): void;
  };
}

const matter = Matter as unknown as MatterRuntime;
const CHUNK_WIDTH = 800;
const SEGMENT_WIDTH = 80;
const TERRAIN_THICKNESS = 58;
const BASE_Y = 650;
const NOISE_SEED = 1337;

export function generateTerrainChunk(startX: number, difficulty: number): Body[] {
  const bodies: Body[] = [];
  const amplitude = 58 * Math.max(0.35, difficulty);
  const endX = startX + CHUNK_WIDTH;
  let previousX = startX;
  let previousY = sampleTerrainY(previousX, difficulty);

  for (let x = startX + SEGMENT_WIDTH; x <= endX; x += SEGMENT_WIDTH) {
    const nextY = sampleTerrainY(x, difficulty);
    const midX = (previousX + x) / 2;
    const midY = (previousY + nextY) / 2 + TERRAIN_THICKNESS * 0.28;
    const length = Math.hypot(x - previousX, nextY - previousY) + 8;
    const angle = Math.atan2(nextY - previousY, x - previousX);
    const body = Matter.Bodies.rectangle(midX, midY, length, TERRAIN_THICKNESS, bodyOptions({
      isStatic: true,
      angle,
      label: `terrain_chunk_${Math.round(startX)}_${Math.round(midX)}`,
      friction: 0.96,
      restitution: 0.025,
      render: {
        fillStyle: terrainColor(amplitude, nextY),
        strokeStyle: "#7d8495",
        lineWidth: 3,
      },
    }));

    bodies.push(body);
    previousX = x;
    previousY = nextY;
  }

  return bodies;
}

export function createARGround(canvasWidth: number, canvasHeight: number): Body {
  return Matter.Bodies.rectangle(canvasWidth / 2, canvasHeight * 0.75, canvasWidth * 3, 92, bodyOptions({
    isStatic: true,
    label: "ar_ground",
    friction: 1,
    restitution: 0,
    render: {
      visible: false,
    },
  }));
}

export function createARPlatforms(startX: number, count: number): Body[] {
  const platforms: Body[] = [];

  for (let index = 0; index < count; index += 1) {
    const x = startX + 280 + index * (260 + pseudoRandom(index) * 160);
    const y = 470 + Math.sin(index * 1.4) * 70;
    const body = Matter.Bodies.rectangle(x, y, 160 + pseudoRandom(index + 20) * 80, 24, bodyOptions({
      isStatic: true,
      label: `ar_platform_${index}`,
      friction: 0.84,
      restitution: 0.12,
      render: {
        fillStyle: "rgba(0, 240, 255, 0.42)",
        strokeStyle: "#00f0ff",
        lineWidth: 2,
      },
    }));

    platforms.push(body);
  }

  return platforms;
}

export function createStartLine(x: number, y: number): TrackMarker {
  const body = Matter.Bodies.rectangle(x, y - 92, 18, 184, bodyOptions({
    isStatic: true,
    isSensor: true,
    label: "start_line",
    render: { visible: false },
  }));

  return {
    body,
    render(context) {
      if (!context) {
        return;
      }
      drawCheckeredMarker(context, x, y - 184, 18, 184, "#ffffff", "#111111");
    },
  };
}

export function createFinishLine(x: number, y: number): TrackMarker {
  const body = Matter.Bodies.rectangle(x, y - 100, 20, 200, bodyOptions({
    isStatic: true,
    isSensor: true,
    label: "finish_line",
    render: { visible: false },
  }));

  return {
    body,
    render(context) {
      if (!context) {
        return;
      }
      drawCheckeredMarker(context, x, y - 200, 20, 200, "#ff00aa", "#ffffff");
    },
  };
}

export function generateBuiltInTerrain(world: World, difficulty = 1, targetDistanceMeters = 1000): TerrainState {
  const targetPixels = targetDistanceMeters * 10;
  const chunks: TerrainChunk[] = [];
  const groundBodies: Body[] = [];

  for (let startX = -CHUNK_WIDTH; startX <= CHUNK_WIDTH * 3; startX += CHUNK_WIDTH) {
    const bodies = generateTerrainChunk(startX, difficulty);
    matter.World.add(world, bodies);
    chunks.push({ startX, endX: startX + CHUNK_WIDTH, bodies });
    groundBodies.push(...bodies);
  }

  const startLine = createStartLine(120, sampleTerrainY(120, difficulty));
  const finishLine = createFinishLine(targetPixels, sampleTerrainY(targetPixels, difficulty));
  matter.World.add(world, [startLine.body, finishLine.body]);

  return {
    groundBodies,
    startLine: startLine.body,
    finishLine: finishLine.body,
    floatingPlatforms: [],
    chunks,
  };
}

export function createArOverlayTerrain(world: World, width = 1024, height = 768): TerrainState {
  const ground = createARGround(width, height);
  const platformBodies = createARPlatforms(180, 6);
  const floatingPlatforms = platformBodies.map((body, index) => ({
    body,
    baseY: body.position.y,
    amplitude: 14 + index * 2,
    period: 1800 + index * 240,
    phase: index * 0.73,
  }));
  const startLine = createStartLine(120, height * 0.75);
  const finishLine = createFinishLine(width * 2.4, height * 0.75);

  matter.World.add(world, [ground, ...platformBodies, startLine.body, finishLine.body]);

  return {
    groundBodies: [ground, ...platformBodies],
    startLine: startLine.body,
    finishLine: finishLine.body,
    floatingPlatforms,
    chunks: [],
  };
}

export function ensureTerrainAhead(world: World, state: TerrainState, carX: number, difficulty: number): void {
  if (state.chunks.length === 0) {
    return;
  }

  const farthestChunk = state.chunks.reduce((max, chunk) => Math.max(max, chunk.endX), Number.NEGATIVE_INFINITY);
  if (carX + CHUNK_WIDTH * 2 > farthestChunk) {
    const startX = farthestChunk;
    const bodies = generateTerrainChunk(startX, difficulty);
    matter.World.add(world, bodies);
    state.chunks.push({ startX, endX: startX + CHUNK_WIDTH, bodies });
    state.groundBodies.push(...bodies);
  }

  const keepAfterX = carX - CHUNK_WIDTH * 2;
  const removedChunks = state.chunks.filter((chunk) => chunk.endX < keepAfterX);
  if (removedChunks.length === 0) {
    return;
  }

  removedChunks.forEach((chunk) => {
    matter.World.remove(world, chunk.bodies);
    state.groundBodies = state.groundBodies.filter((body) => !chunk.bodies.includes(body));
  });
  state.chunks = state.chunks.filter((chunk) => chunk.endX >= keepAfterX);
}

export function updateFloatingPlatforms(platforms: FloatingPlatform[], time: number): void {
  platforms.forEach((platform) => {
    const y = platform.baseY + Math.sin(time / platform.period + platform.phase) * platform.amplitude;
    matter.Body.setPosition(platform.body, { x: platform.body.position.x, y });
  });
}

export function sampleTerrainY(x: number, difficulty: number): number {
  const amp1 = 42 * difficulty;
  const amp2 = 24 * difficulty;
  const amp3 = 46 * difficulty;
  const freq1 = 0.0075;
  const freq2 = 0.021;

  return BASE_Y + Math.sin(x * freq1) * amp1 + Math.sin(x * freq2) * amp2 + valueNoise(x * 0.005) * amp3;
}

function drawCheckeredMarker(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  primary: string,
  secondary: string,
): void {
  const rows = 10;
  const cellHeight = height / rows;

  context.save();
  for (let row = 0; row < rows; row += 1) {
    context.fillStyle = row % 2 === 0 ? primary : secondary;
    context.fillRect(x - width / 2, y + row * cellHeight, width, cellHeight);
  }
  context.strokeStyle = primary;
  context.lineWidth = 2;
  context.strokeRect(x - width / 2, y, width, height);
  context.restore();
}

function terrainColor(amplitude: number, y: number): string {
  const lift = Math.max(0, Math.min(1, (BASE_Y - y + amplitude) / (amplitude * 2)));
  const shade = Math.round(44 + lift * 34);
  return `rgb(${shade}, ${shade + 6}, ${shade + 16})`;
}

function valueNoise(x: number): number {
  const i = Math.floor(x);
  const fraction = x - i;
  const a = pseudoRandom(i) * 2 - 1;
  const b = pseudoRandom(i + 1) * 2 - 1;
  const smooth = fraction * fraction * (3 - 2 * fraction);
  return a + (b - a) * smooth;
}

function pseudoRandom(x: number): number {
  const raw = Math.sin(x * 127.1 + NOISE_SEED) * 43758.5453123;
  return raw - Math.floor(raw);
}

function bodyOptions(options: Record<string, unknown>): BodyOptions {
  return options as unknown as BodyOptions;
}
