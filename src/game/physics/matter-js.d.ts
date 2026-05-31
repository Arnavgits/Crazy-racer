declare module "matter-js" {
  export interface Vector {
    x: number;
    y: number;
  }

  export interface Body {
    angle: number;
    angularVelocity: number;
    id: number;
    isStatic: boolean;
    label: string;
    mass: number;
    position: Vector;
    velocity: Vector;
  }

  export interface Constraint {
    bodyA?: Body;
    bodyB?: Body;
    label?: string;
    length?: number;
    stiffness?: number;
    damping?: number;
    pointA?: Vector;
    pointB?: Vector;
  }

  export interface Composite {
    bodies: Body[];
    constraints: Constraint[];
  }

  export interface World extends Composite {
    gravity: Vector & { scale: number };
  }

  export interface Engine {
    world: World;
    gravity: Vector;
  }

  export interface Runner {
    enabled: boolean;
  }

  export interface BodyOptions {
    angle?: number;
    friction?: number;
    frictionAir?: number;
    frictionStatic?: number;
    isStatic?: boolean;
    label?: string;
    render?: {
      opacity?: number;
      visible?: boolean;
    };
    restitution?: number;
  }

  export const Bodies: {
    circle(x: number, y: number, radius: number, options?: BodyOptions): Body;
    rectangle(x: number, y: number, width: number, height: number, options?: BodyOptions): Body;
  };

  export const Body: {
    applyForce(body: Body, position: Vector, force: Vector): void;
    setAngularVelocity(body: Body, velocity: number): void;
    setMass(body: Body, mass: number): void;
    setVelocity(body: Body, velocity: Vector): void;
  };

  export const Composite: {
    clear(composite: Composite, keepStatic: boolean, deep?: boolean): void;
  };

  export const Constraint: {
    create(options: Constraint): Constraint;
  };

  export const Engine: {
    clear(engine: Engine): void;
    create(options?: { gravity?: Vector }): Engine;
    update(engine: Engine, delta?: number): Engine;
  };

  export const Runner: {
    create(): Runner;
    run(runner: Runner, engine: Engine): Runner;
    stop(runner: Runner): void;
  };

  export const World: {
    add(world: World, body: Body | Constraint | Array<Body | Constraint>): void;
  };
}
