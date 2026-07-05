import * as Matter from "matter-js";
import type { Body, Composite, Engine, Runner, World } from "matter-js";
import {
  applyBrake as applyCarBrake,
  applyGas as applyCarGas,
  createCar,
  drawHelmet,
  getCarFromBody,
  getCarParts,
  getCarRPM,
  getCarSpeed,
  isCarWheel,
  setCarGroundContact,
  setCarPosition,
  triggerJump as triggerCarJump,
  triggerSmash as triggerCarSmash,
  type VehicleType,
} from "./vehicles";
import {
  ensureTerrainAhead,
  generateBuiltInTerrain,
  type TerrainState,
} from "./terrain";

export interface GameAPI {
  start(): void;
  stop(): void;
  applyGas(intensity: number): void;
  applyBrake(): void;
  triggerJump(): void;
  triggerSmash(): void;
  getSpeed(): number;
  getRPM(): number;
  getCoins(): number;
  getDistance(): number;
  getAirTime(): number;
  addObstacle(bodies: Body[]): void;
  addCoin(body: Body): void;
  onCollision(callback: (bodyA: Body, bodyB: Body) => void): void;s
}

export interface GameEngineOptions {
  container: HTMLElement;
  width?: number;
  height?: number;
  vehicleType?: VehicleType;
  difficulty?: number;
  targetDistanceMeters?: number;
}

interface Bounds {
  min: { x: number; y: number };
  max: { x: number; y: number };
}

interface RenderInstance {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
  engine: Engine;
  bounds: Bounds;
  options: {
    width: number;
    height: number;
    wireframes: boolean;
    background: string;
    hasBounds: boolean;
    showAngleIndicator?: boolean;
  };
}

interface CollisionPair {
  bodyA: Body;
  bodyB: Body;
}

interface CollisionEvent {
  pairs: CollisionPair[];
}

interface SensorBody extends Body {
  isSensor: boolean;
}

interface MatterRuntime {
  Body: typeof Matter.Body;
  Composite: {
    clear(composite: World, keepStatic: boolean, deep?: boolean): void;
    allBodies(composite: Composite): Body[];
  };
  Engine: typeof Matter.Engine;
  Events: {
    on(target: unknown, eventName: string, callback: (event: CollisionEvent) => void): void;
  };
  Render: {
    create(options: {
      element: HTMLElement;
      engine: Engine;
      options: RenderInstance["options"];
    }): RenderInstance;
    lookAt(render: RenderInstance, bounds: Bounds): void;
    run(render: RenderInstance): void;
    stop(render: RenderInstance): void;
  };
  Runner: typeof Matter.Runner;
  World: {
    add(world: World, object: Body | Composite | Array<Body | Composite>): void;
    remove(world: World, object: Body | Body[]): void;
  };
}

const matter = Matter as unknown as MatterRuntime;
const DEFAULT_WIDTH = 1024;
const DEFAULT_HEIGHT = 768;
const START_X = 180;
const PX_TO_METERS = 0.1;
const FIXED_DELTA_SECONDS = 1 / 60;

export class GameEngine implements GameAPI {
  private readonly container: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly collisionCallbacks: Array<(bodyA: Body, bodyB: Body) => void> = [];
  private readonly coinIds = new Set<number>();
  private readonly obstacleBodies = new Set<number>();
  private engine: Engine;
  private runner: Runner;
  private render: RenderInstance;
  private world: World;
  private car: Composite;
  private terrain!: TerrainState;
  private vehicleType: VehicleType;
  private width: number;
  private height: number;
  private difficulty: number;
  private targetDistanceMeters: number;
  private coins = 0;
  private distanceMeters = 0;
  private airTimeSeconds = 0;
  private isRunning = false;
  private debugCarEl: HTMLDivElement | null = null;

  constructor(options: GameEngineOptions) {
    this.container = options.container;
    this.vehicleType = options.vehicleType ?? "duneBuggy";
    this.width = (options.width && options.width > 0) ? options.width : window.innerWidth;
    this.height = (options.height && options.height > 0) ? options.height : window.innerHeight;
    this.difficulty = options.difficulty ?? 1;
    this.targetDistanceMeters = options.targetDistanceMeters ?? 1000;
    
    console.log('[DEBUG] GameEngine options:', {
      container: options.container,
      containerClientWidth: options.container.clientWidth,
      containerClientHeight: options.container.clientHeight,
      windowInnerWidth: window.innerWidth,
      windowInnerHeight: window.innerHeight,
      width: this.width,
      height: this.height,
    });

    this.engine = matter.Engine.create({ gravity: { x: 0, y: 1 } });
    this.engine.world.gravity.scale = 0.001;
    this.world = this.engine.world;
    this.runner = matter.Runner.create();
    this.render = this.createRender();
    this.canvas = this.render.canvas; // Use Render's canvas!
    this.applyCanvasBackdrop(); // Apply backdrop after canvas is set!
    this.car = createCar(this.vehicleType);

    // create a simple DOM fallback marker for the car so it's visible
    try {
      this.debugCarEl = document.createElement('div');
      this.debugCarEl.style.position = 'absolute';
      this.debugCarEl.style.width = '44px';
      this.debugCarEl.style.height = '22px';
      this.debugCarEl.style.background = 'linear-gradient(90deg,#ff5a5f,#ff0044)';
      this.debugCarEl.style.border = '2px solid #fff';
      this.debugCarEl.style.borderRadius = '6px';
      this.debugCarEl.style.zIndex = '1000';
      this.debugCarEl.style.pointerEvents = 'none';
      this.debugCarEl.style.transform = 'translate(-50%,-50%)';
      this.container.appendChild(this.debugCarEl);
    } catch (e) {
      this.debugCarEl = null;
    }

    console.log('[DEBUG] Render created, canvas:', this.canvas);
    this.initializeWorld();
    this.attachEvents();
  }

  public start(): void {
    if (this.isRunning) {
      return;
    }

    console.log('[DEBUG] Starting engine starting Render.run and Runner.run!');
    matter.Render.run(this.render);
    matter.Runner.run(this.runner, this.engine);
    this.isRunning = true;
  }

  public stop(): void {
    if (!this.isRunning) {
      return;
    }

    console.log('[DEBUG] Stopping Render.stop and Runner.stop!');
    matter.Runner.stop(this.runner);
    matter.Render.stop(this.render);
    this.isRunning = false;
  }

  public applyGas(intensity: number): void {
    applyCarGas(this.car, intensity);
  }

  public applyBrake(): void {
    applyCarBrake(this.car);
  }

  public triggerJump(): void {
    triggerCarJump(this.car);
  }

  public triggerSmash(): void {
    triggerCarSmash(this.car);
  }

  public getSpeed(): number {
    return getCarSpeed(this.car);
  }

  public getRPM(): number {
    return getCarRPM(this.car);
  }

  public getCoins(): number {
    return this.coins;
  }

  public getDistance(): number {
    return this.distanceMeters;
  }

  public getAirTime(): number {
    return this.airTimeSeconds;
  }


  public addObstacle(bodies: Body[]): void {
    bodies.forEach((body) => this.obstacleBodies.add(body.id));
    matter.World.add(this.world, bodies);
  }

  public addCoin(body: Body): void {
    body.label = body.label || "coin";
    this.coinIds.add(body.id);
    matter.World.add(this.world, body);
  }

  public onCollision(callback: (bodyA: Body, bodyB: Body) => void): void {
    this.collisionCallbacks.push(callback);
  }

  private createRender(): RenderInstance {
    const computedStyle = window.getComputedStyle(this.container);
    if (computedStyle.position === "static") {
      this.container.style.position = "relative";
    }
    this.container.style.overflow = "hidden";

    console.log("[DEBUG] Creating Matter.Render with element:", this.container);
    console.log("[DEBUG] Matter.Render available?", !!matter.Render);
    
    const render = matter.Render.create({
      element: this.container,
      engine: this.engine,
      options: {
        width: this.width,
        height: this.height,
        wireframes: false, // Disable wireframes, use solid colors!
        background: "#0a0e27",
        hasBounds: false, // Disable bounds to keep everything visible
        showAngleIndicator: false,
      },
    });

    // ensure canvas pixel size matches requested dimensions
    try {
      render.options.width = this.width;
      render.options.height = this.height;
      render.canvas.width = this.width;
      render.canvas.height = this.height;
      (render as any).bounds = { min: { x: 0, y: 0 }, max: { x: this.width, y: this.height } };
    } catch (e) {
      // ignore in non-browser contexts
    }
    console.log('[DEBUG] Render.canvas size', render.canvas.width, render.canvas.height, 'client', render.canvas.clientWidth, render.canvas.clientHeight);
    console.log('[DEBUG] Render.options', render.options);
    // Style the canvas that Matter.js created!
    render.canvas.style.position = "absolute";
    render.canvas.style.inset = "0";
    render.canvas.style.width = "100%";
    render.canvas.style.height = "100%";
    render.canvas.style.pointerEvents = "none";
    render.canvas.style.zIndex = "10";

    // draw a temporary visible marker at canvas center to confirm rendering
    try {
      const ctx = render.context;
      ctx.fillStyle = '#ff0044';
      ctx.fillRect(Math.max(0, (this.width / 2) - 50), Math.max(0, (this.height / 2) - 25), 100, 50);
      ctx.fillStyle = '#ffffff';
      ctx.font = '18px sans-serif';
      ctx.fillText('DEBUG', Math.max(0, (this.width / 2) - 30), Math.max(0, (this.height / 2) + 6));
    } catch (e) {
      // ignore when not in browser
    }

    console.log("[DEBUG] Created render instance:", render);
    return render;
  }

  private initializeWorld(): void {
    console.log("[DEBUG] Initializing world...");
    this.terrain = this.buildTerrain();
    console.log("[DEBUG] Terrain created:", this.terrain);
    
    this.car = createCar(this.vehicleType);
    console.log("[DEBUG] Car created via createCar():", this.car);
    const parts = getCarParts(this.car);
    console.log("[DEBUG] Car parts retrieved:", parts);
    console.log("[DEBUG] Car chassis position:", parts.chassis.position);
    console.log("[DEBUG] World bodies count:", matter.Composite.allBodies(this.world).length);
    console.log("[DEBUG] First 10 body positions:", matter.Composite.allBodies(this.world).slice(0,10).map(b=>({id:b.id,label:b.label, x: b.position?.x, y: b.position?.y})));
    try {
      // expose minimal debug info to the page for inspection
      (window as any).__engineDebug = {
        carChassis: parts.chassis.position,
        firstBodies: matter.Composite.allBodies(this.world).slice(0,10).map(b=>({id:b.id,label:b.label, x: b.position?.x, y: b.position?.y}))
      };
    } catch (e) {
      // ignore in non-browser contexts
    }
    
    setCarPosition(this.car, {
      x: START_X,
      y: this.height / 2, // Simple position near center
    });
    const updatedParts = getCarParts(this.car);
    console.log("[DEBUG] Car position set:", updatedParts.chassis.position);
    try {
      (window as any).__engineDebug = {
        ...((window as any).__engineDebug || {}),
        carChassis: updatedParts.chassis.position,
        carVisibleBounds: {
          x: 0,
          y: Math.max(0, updatedParts.chassis.position.y - this.height * 0.4),
          width: this.width,
          height: this.height,
        },
      };
    } catch (e) {
      // ignore in non-browser contexts
    }

    matter.World.add(this.world, this.car);
    console.log("[DEBUG] Car added to world. World bodies count:", matter.Composite.allBodies(this.world).length);
    console.log("[DEBUG] All world bodies:", matter.Composite.allBodies(this.world));
    
    this.distanceMeters = 0;
    this.airTimeSeconds = 0;
    // this.updateCamera(); // Disable camera for now
    console.log("[DEBUG] World initialized without camera update!");
  }

  private buildTerrain(): TerrainState {
    return generateBuiltInTerrain(this.world, this.difficulty, this.targetDistanceMeters);
  }

  private resetWorld(): void {
    matter.Composite.clear(this.world, false, true);
    this.runner = matter.Runner.create();
    this.render.engine = this.engine;
    this.coinIds.clear();
    this.obstacleBodies.clear();
    this.coins = 0;
    this.initializeWorld();
  }

  private attachEvents(): void {
    matter.Events.on(this.engine, "collisionStart", (event) => this.handleCollisionStart(event));
    matter.Events.on(this.engine, "collisionEnd", (event) => this.handleCollisionEnd(event));
    matter.Events.on(this.engine, "afterUpdate", () => this.update());
    matter.Events.on(this.render, "afterRender", () => {
      console.log("[DEBUG] afterRender called!");
      this.drawOverlayDetails();
    });
  }

  private handleCollisionStart(event: CollisionEvent): void {
    event.pairs.forEach(({ bodyA, bodyB }) => {
      this.updateWheelGroundContact(bodyA, bodyB, true);
      this.collectCoinIfNeeded(bodyA, bodyB);
      this.collisionCallbacks.forEach((callback) => callback(bodyA, bodyB));
    });
  }

  private handleCollisionEnd(event: CollisionEvent): void {
    event.pairs.forEach(({ bodyA, bodyB }) => {
      this.updateWheelGroundContact(bodyA, bodyB, false);
    });
  }

  private updateWheelGroundContact(bodyA: Body, bodyB: Body, isTouching: boolean): void {
    if (isCarWheel(bodyA) && this.isGroundLike(bodyB)) {
      const car = getCarFromBody(bodyA);
      if (car) {
        setCarGroundContact(car, bodyB, isTouching);
      }
    }

    if (isCarWheel(bodyB) && this.isGroundLike(bodyA)) {
      const car = getCarFromBody(bodyB);
      if (car) {
        setCarGroundContact(car, bodyA, isTouching);
      }
    }
  }

  private collectCoinIfNeeded(bodyA: Body, bodyB: Body): void {
    const coin = this.isCoin(bodyA) ? bodyA : this.isCoin(bodyB) ? bodyB : undefined;
    const other = coin === bodyA ? bodyB : bodyA;
    if (!coin || !getCarFromBody(other)) {
      return;
    }

    this.coins += 1;
    this.coinIds.delete(coin.id);
    matter.World.remove(this.world, coin);
  }

  private update(): void {
    try {
      const parts = getCarParts(this.car);
      const delta = FIXED_DELTA_SECONDS;
      this.distanceMeters = Math.max(0, (parts.chassis.position.x - START_X) * PX_TO_METERS);
      this.airTimeSeconds = parts.groundContacts.size > 0 ? 0 : this.airTimeSeconds + delta;

      // update DOM debug marker position if present
      try {
        if (this.debugCarEl) {
          const bounds = (this.render as any).bounds as Bounds || { min: { x: 0, y: 0 }, max: { x: this.width, y: this.height } };
          const rw = bounds.max.x - bounds.min.x || this.width;
          const rh = bounds.max.y - bounds.min.y || this.height;
          const scaleX = (this.render.options.width || this.width) / rw;
          const scaleY = (this.render.options.height || this.height) / rh;
          const screenX = (parts.chassis.position.x - bounds.min.x) * scaleX;
          const screenY = (parts.chassis.position.y - bounds.min.y) * scaleY;
          this.debugCarEl.style.left = `${Math.round(screenX)}px`;
          this.debugCarEl.style.top = `${Math.round(screenY)}px`;
        }
      } catch (e) {
        // ignore
      }

      ensureTerrainAhead(this.world, this.terrain, parts.chassis.position.x, this.difficulty);
    } catch (e) {
      console.warn("[DEBUG] Update failed:", e);
    }
    this.updateCamera();
  }

  private updateCamera(): void {
    const parts = getCarParts(this.car);
    const carX = parts.chassis.position.x;
    const carY = parts.chassis.position.y;
    const centerX = Math.max(this.width * 0.5, carX + this.width * 0.16);
    const minY = Math.max(0, carY - this.height * 0.45);
    const maxY = minY + this.height;
    console.log('[DEBUG] updateCamera', { carX, carY, centerX, minY, maxY, width: this.width, height: this.height });
    matter.Render.lookAt(this.render, {
      min: { x: centerX - this.width / 2, y: minY },
      max: { x: centerX + this.width / 2, y: maxY },
    });
  }

  private drawOverlayDetails(): void {
    const context = this.render.context;
    try {
      const parts = getCarParts(this.car);
      const bounds = (this.render as any).bounds as Bounds;
      const rw = bounds.max.x - bounds.min.x || this.width;
      const rh = bounds.max.y - bounds.min.y || this.height;
      const scaleX = (this.render.options.width || this.width) / rw;
      const scaleY = (this.render.options.height || this.height) / rh;
      const screenX = (parts.chassis.position.x - bounds.min.x) * scaleX;
      const screenY = (parts.chassis.position.y - bounds.min.y) * scaleY;
      context.save();
      context.fillStyle = 'rgba(0,255,100,0.9)';
      context.beginPath();
      context.arc(screenX, screenY, 18, 0, Math.PI * 2);
      context.fill();
      // draw prominent cross at START_X for reference
      const startScreenX = (START_X - bounds.min.x) * scaleX;
      context.strokeStyle = '#ff00aa';
      context.lineWidth = 6;
      context.beginPath();
      context.moveTo(startScreenX - 30, this.height / 2 - 30);
      context.lineTo(startScreenX + 30, this.height / 2 + 30);
      context.moveTo(startScreenX + 30, this.height / 2 - 30);
      context.lineTo(startScreenX - 30, this.height / 2 + 30);
      context.stroke();
      context.restore();
    } catch (e) {
      // ignore if conversion fails
    }
    drawHelmet(context, this.car);
    this.drawTrackMarker(this.terrain.startLine, "start");
    this.drawTrackMarker(this.terrain.finishLine, "finish");
  }

  private drawTrackMarker(body: Body, type: "start" | "finish"): void {
    const context = this.render.context;
    const width = type === "start" ? 18 : 22;
    const height = type === "start" ? 170 : 210;
    const primary = type === "start" ? "#ffffff" : "#ff00aa";
    const secondary = type === "start" ? "#080a12" : "#ffffff";
    const rows = 10;
    const cellHeight = height / rows;

    context.save();
    context.translate(body.position.x, body.position.y - height / 2);
    for (let row = 0; row < rows; row += 1) {
      context.fillStyle = row % 2 === 0 ? primary : secondary;
      context.fillRect(-width / 2, row * cellHeight, width, cellHeight);
    }
    context.restore();
  }

  private applyCanvasBackdrop(): void {
    this.canvas.style.background =
      "linear-gradient(180deg, #060714 0%, #111a31 45%, #1b2331 100%)";
  }

  private isCoin(body: Body): boolean {
    return this.coinIds.has(body.id) || body.label === "coin" || body.label.startsWith("coin");
  }

  private isGroundLike(body: Body): boolean {
    const sensor = body as SensorBody;
    if (sensor.isSensor || this.isCoin(body)) {
      return false;
    }

    return (
      body.isStatic ||
      this.obstacleBodies.has(body.id) ||
      body.label.startsWith("terrain_") ||
      body.label.startsWith("ar_") ||
      body.label === "start_line" ||
      body.label === "finish_line"
    );
  }
}

export function createGameEngine(options: GameEngineOptions): GameAPI {
  return new GameEngine(options);
}
