// ---------------------------------------------------------------------------
// PixoEngine — renderer + scene + physics + loop. Mounts onto a <canvas>.
// ---------------------------------------------------------------------------

import * as THREE from "three";
import RAPIER from "@dimforge/rapier3d-compat";
import { World, Entity, type ColliderComponent, type RigidBodyComponent, type MeshComponent, type ScriptComponent } from "./Entity";

export interface EngineOptions {
  background?: string;
  fog?: { color: string; near: number; far: number };
  shadows?: boolean;
  cameraPosition?: [number, number, number];
}

export interface UpdateHook {
  update: (dt: number, engine: PixoEngine) => void;
}

export class PixoEngine {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  physics!: RAPIER.World;
  world = new World();
  clock = new THREE.Clock();
  running = false;
  disposed = false;
  onUpdateHooks: UpdateHook[] = [];

  private raf = 0;
  private resizeObserver?: ResizeObserver;

  constructor(
    private canvas: HTMLCanvasElement,
    private options: EngineOptions = {},
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = options.shadows ?? true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.3;

    this.scene = new THREE.Scene();
    if (options.background) this.scene.background = new THREE.Color(options.background);
    if (options.fog) this.scene.fog = new THREE.Fog(options.fog.color, options.fog.near, options.fog.far);

    this.camera = new THREE.PerspectiveCamera(65, 1, 0.1, 600);
    this.camera.position.set(...(options.cameraPosition ?? [0, 4, 12]));
  }

  async init(): Promise<void> {
    await RAPIER.init();
    this.physics = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    this.observeResize();
  }

  private observeResize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const resize = () => {
      const w = parent.clientWidth || window.innerWidth;
      const h = parent.clientHeight || window.innerHeight;
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    };
    resize();
    this.resizeObserver = new ResizeObserver(resize);
    this.resizeObserver.observe(parent);
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.clock.start();
    const loop = () => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(loop);
      this.tick();
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  private tick(): void {
    const dt = Math.min(this.clock.getDelta(), 0.05);

    // Scripts + custom systems.
    for (const entity of this.world.entities.values()) {
      entity.get<ScriptComponent>("script")?.onUpdate?.(dt);
    }

    // Rigid-body movement intents (arcade controls).
    for (const entity of this.world.entities.values()) {
      const rb = entity.get<RigidBodyComponent>("rigidBody");
      if (rb?.body && rb.setVelocity) {
        const v = rb.setVelocity(dt);
        rb.body.setLinvel({ x: v.x, y: v.y, z: v.z }, true);
      }
    }

    this.physics.step();

    // Sync physics -> transforms for dynamic bodies.
    for (const entity of this.world.entities.values()) {
      const rb = entity.get<RigidBodyComponent>("rigidBody");
      if (rb?.body && rb.kind !== "fixed") {
        const t = rb.body.translation();
        const r = rb.body.rotation();
        entity.transform.position.set(t.x, t.y, t.z);
        entity.transform.quaternion.set(r.x, r.y, r.z, r.w);
      }
    }

    for (const hook of this.onUpdateHooks) hook.update(dt, this);
    this.renderer.render(this.scene, this.camera);
  }

  // --- helpers --------------------------------------------------------------

  addObject(object: THREE.Object3D): void {
    this.scene.add(object);
  }

  addHook(hook: UpdateHook): void {
    this.onUpdateHooks.push(hook);
  }

  /** Spawn a dynamic/fixed physics box + optional mesh. */
  spawnBox(opts: {
    name: string;
    position: [number, number, number];
    size: [number, number, number];
    color?: string;
    kind?: "fixed" | "dynamic";
    emissive?: string;
    friction?: number;
    restitution?: number;
  }): Entity {
    const entity = new Entity(opts.name);
    entity.transform.position.set(...opts.position);

    const size = opts.size;
    const geometry = new THREE.BoxGeometry(size[0], size[1], size[2]);
    const material = new THREE.MeshStandardMaterial({
      color: new THREE.Color(opts.color ?? "#3a3a52"),
      roughness: 0.75,
      metalness: 0.1,
      emissive: opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color("#000000"),
      emissiveIntensity: opts.emissive ? 0.9 : 0,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    entity.transform.add(mesh);
    this.scene.add(entity.transform);

    const bodyDesc = opts.kind === "dynamic" ? RAPIER.RigidBodyDesc.dynamic() : RAPIER.RigidBodyDesc.fixed();
    bodyDesc.setTranslation(opts.position[0], opts.position[1], opts.position[2]);
    const body = this.physics.createRigidBody(bodyDesc);
    const collider = this.physics.createCollider(
      RAPIER.ColliderDesc.cuboid(size[0] / 2, size[1] / 2, size[2] / 2)
        .setFriction(opts.friction ?? 0.5)
        .setRestitution(opts.restitution ?? 0.2),
      body,
    );

    entity.add({ type: "mesh", object: mesh, color: opts.color ?? "#3a3a52", emissive: opts.emissive } as MeshComponent);
    entity.add({
      type: "collider",
      shape: "cuboid",
      halfExtents: [size[0] / 2, size[1] / 2, size[2] / 2],
      friction: opts.friction ?? 0.5,
      restitution: opts.restitution ?? 0.2,
      collider,
    } as ColliderComponent);
    entity.add({ type: "rigidBody", kind: opts.kind ?? "fixed", body } as RigidBodyComponent);

    this.world.spawn(entity);
    return entity;
  }

  spawnGround(size = 200, color = "#1a1a2b"): Entity {
    return this.spawnBox({
      name: "Ground",
      position: [0, -0.5, 0],
      size: [size, 1, size],
      color,
      kind: "fixed",
      friction: 0.9,
    });
  }

  raycast(cx: number, cy: number): { point: THREE.Vector3; object?: THREE.Object3D; distance: number } | null {
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2(cx, cy);
    raycaster.setFromCamera(ndc, this.camera);
    const targets: THREE.Object3D[] = [];
    for (const e of this.world.entities.values()) {
      const mesh = e.get<MeshComponent>("mesh");
      if (mesh) targets.push(mesh.object);
    }
    const hits = raycaster.intersectObjects(targets, true);
    if (hits.length === 0) return null;
    return { point: hits[0].point, object: hits[0].object, distance: hits[0].distance };
  }

  dispose(): void {
    this.disposed = true;
    this.stop();
    this.resizeObserver?.disconnect();
    this.renderer.dispose();
  }
}
