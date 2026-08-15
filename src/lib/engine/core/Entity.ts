// ---------------------------------------------------------------------------
// PIXO engine — entity/component system.
//
// An entity is a plain container of typed components. Components hold live
// Three.js / Rapier handles. Designed to grow into a full sandboxed scripting
// runtime (see scriptApi.ts).
// ---------------------------------------------------------------------------

import * as THREE from "three";
import type RAPIER from "@dimforge/rapier3d-compat";

export type ComponentType =
  | "transform"
  | "mesh"
  | "collider"
  | "rigidBody"
  | "script"
  | "interaction"
  | "light"
  | "spawn"
  | "camera";

export interface Component {
  type: ComponentType;
}

export interface TransformComponent extends Component {
  type: "transform";
  object: THREE.Object3D;
}

export interface MeshComponent extends Component {
  type: "mesh";
  object: THREE.Mesh;
  // material registry keys used for visual styling.
  color: string;
  emissive?: string;
}

export interface ColliderComponent extends Component {
  type: "collider";
  shape: "cuboid" | "sphere" | "capsule" | "cylinder" | "ball";
  halfExtents?: [number, number, number];
  radius?: number;
  halfHeight?: number;
  friction: number;
  restitution: number;
  collider?: RAPIER.Collider;
}

export interface RigidBodyComponent extends Component {
  type: "rigidBody";
  kind: "fixed" | "dynamic" | "kinematic";
  body?: RAPIER.RigidBody;
  // velocity applied each frame (simple arcade movement)
  setVelocity?: (dt: number) => THREE.Vector3;
}

export interface ScriptComponent extends Component {
  type: "script";
  onStart?: () => void;
  onUpdate?: (dt: number) => void;
}

export interface InteractionComponent extends Component {
  type: "interaction";
  label: string;
  radius: number;
  onInteract: (engine: unknown) => void;
}

export interface LightComponent extends Component {
  type: "light";
  object: THREE.Light;
}

export interface SpawnComponent extends Component {
  type: "spawn";
}

export interface CameraComponent extends Component {
  type: "camera";
  object: THREE.Camera;
}

export type AnyComponent =
  | TransformComponent
  | MeshComponent
  | ColliderComponent
  | RigidBodyComponent
  | ScriptComponent
  | InteractionComponent
  | LightComponent
  | SpawnComponent
  | CameraComponent;

let entityCounter = 0;

export class Entity {
  id: string;
  name: string;
  components = new Map<ComponentType, AnyComponent>();

  constructor(name: string, id?: string) {
    this.id = id ?? `entity_${Date.now().toString(36)}_${entityCounter++}`;
    this.name = name;
    // Every entity gets a transform by default.
    this.add({ type: "transform", object: new THREE.Object3D() } as TransformComponent);
  }

  add<T extends AnyComponent>(component: T): this {
    this.components.set(component.type, component);
    return this;
  }

  get<T extends AnyComponent>(type: ComponentType): T | undefined {
    return this.components.get(type) as T | undefined;
  }

  has(type: ComponentType): boolean {
    return this.components.has(type);
  }

  get transform(): THREE.Object3D {
    return (this.components.get("transform") as TransformComponent).object;
  }
}

export class World {
  entities = new Map<string, Entity>();

  spawn(entity: Entity): Entity {
    this.entities.set(entity.id, entity);
    return entity;
  }

  despawn(id: string): void {
    this.entities.delete(id);
  }

  find(predicate: (e: Entity) => boolean): Entity[] {
    return [...this.entities.values()].filter(predicate);
  }

  byName(name: string): Entity | undefined {
    return [...this.entities.values()].find((e) => e.name === name);
  }

  clear(): void {
    this.entities.clear();
  }
}
