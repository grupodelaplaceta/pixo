// ---------------------------------------------------------------------------
// PlayerController — third-person character controller for the PIXO engine.
// WASD to move, Shift to run, Space to jump, mouse to look (pointer lock).
// ---------------------------------------------------------------------------

import * as THREE from "three";
import RAPIER from "@dimforge/rapier3d-compat";
import { PixoEngine } from "./Engine";
import { Entity, type ColliderComponent, type RigidBodyComponent, type InteractionComponent } from "./Entity";

export interface PlayerOptions {
  spawn: [number, number, number];
  walkSpeed?: number;
  runSpeed?: number;
  jumpForce?: number;
}

export class PlayerController {
  entity: Entity;
  yaw = Math.PI; // camera orbit angle (0 => camera at +z)
  pitch = 0.42; // vertical orbit, positive = higher
  distance = 9; // camera zoom (I/O keys)
  facingYaw = 0; // character facing
  grounded = false;
  nearbyInteraction: Entity | null = null;

  keys = new Set<string>();
  moveDir = new THREE.Vector3();
  // Touch / mobile input (set by the on-screen controls).
  touchMove = { x: 0, y: 0 };
  touchJump = false;
  touchRun = false;
  interactPressed = false;
  emotePressed = false;
  justJumped = false;
  private body?: RAPIER.RigidBody;
  private dragging = false;
  private touchDrag = false;
  private pinchDist = 0;
  private lastX = 0;
  private lastY = 0;
  private walkSpeed: number;
  private runSpeed: number;
  private jumpForce: number;
  private disposed = false;

  constructor(
    private engine: PixoEngine,
    private options: PlayerOptions,
  ) {
    this.walkSpeed = options.walkSpeed ?? 6;
    this.runSpeed = options.runSpeed ?? 10.5;
    this.jumpForce = options.jumpForce ?? 5.5;
    this.entity = new Entity("Player");
  }

  attach(): void {
    const [x, y, z] = this.options.spawn;
    this.entity.transform.position.set(x, y, z);

    const bodyDesc = RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z).lockRotations();
    const body = this.engine.physics.createRigidBody(bodyDesc);
    this.body = body;
    const collider = this.engine.physics.createCollider(
      RAPIER.ColliderDesc.capsule(0.55, 0.42).setFriction(0.2).setRestitution(0),
      body,
    );

    this.entity.add({
      type: "collider",
      shape: "capsule",
      radius: 0.42,
      halfHeight: 0.55,
      friction: 0.2,
      restitution: 0,
      collider,
    } as ColliderComponent);
    this.entity.add({
      type: "rigidBody",
      kind: "dynamic",
      body,
      setVelocity: () => this.computeVelocity(),
    } as RigidBodyComponent);

    this.engine.world.spawn(this.entity);
    // The player transform (and its avatar child) must be in the scene graph.
    this.engine.addObject(this.entity.transform);
    this.bindInput();
  }

  private computeVelocity(): THREE.Vector3 {
    const rb = this.entity.get<RigidBodyComponent>("rigidBody")?.body;
    if (!rb) return new THREE.Vector3();

    const current = rb.linvel();
    let f = (this.keys.has("w") || this.keys.has("arrowup") ? 1 : 0) - (this.keys.has("s") || this.keys.has("arrowdown") ? 1 : 0);
    let s = (this.keys.has("d") || this.keys.has("arrowright") ? 1 : 0) - (this.keys.has("a") || this.keys.has("arrowleft") ? 1 : 0);
    if (Math.abs(this.touchMove.x) > 0.08 || Math.abs(this.touchMove.y) > 0.08) {
      f = this.touchMove.y;
      s = this.touchMove.x;
    }

    const speed = this.keys.has("shift") || this.touchRun ? this.runSpeed : this.walkSpeed;

    // Camera-relative basis: W moves away from the camera, D strafes right.
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const dir = new THREE.Vector3().addScaledVector(forward, f).addScaledVector(right, s);
    if (dir.lengthSq() > 0.0001) dir.normalize();
    this.moveDir.copy(dir);

    let vy = current.y;
    if ((this.keys.has(" ") || this.touchJump) && this.grounded) {
      vy = this.jumpForce;
      this.touchJump = false;
      this.justJumped = true;
    }
    if (vy < -30) vy = -30; // terminal velocity

    return new THREE.Vector3(dir.x * speed, vy, dir.z * speed);
  }

  private bindInput() {
    const canvas = this.engine.renderer.domElement;

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(e.key.toLowerCase()) || e.key === " ") {
        e.preventDefault();
      }
      this.keys.add(k);
    };
    const onKeyUp = (e: KeyboardEvent) => this.keys.delete(e.key.toLowerCase());

    // Right-drag orbits the camera (no pointer lock needed).
    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 2) {
        this.dragging = true;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      }
    };
    const onMouseMove = (e: MouseEvent) => {
      if (!this.dragging) return;
      this.yaw -= (e.clientX - this.lastX) * 0.006;
      this.pitch += (e.clientY - this.lastY) * 0.006;
      this.pitch = THREE.MathUtils.clamp(this.pitch, 0.12, 1.35);
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    };
    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 2) this.dragging = false;
    };
    const onContext = (e: Event) => e.preventDefault();

    // Touch orbit (one finger) + pinch zoom (two fingers).
    const touchDist = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        this.touchDrag = true;
        this.lastX = e.touches[0].clientX;
        this.lastY = e.touches[0].clientY;
      } else if (e.touches.length === 2) {
        this.touchDrag = false;
        this.pinchDist = touchDist(e.touches);
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 1 && this.touchDrag) {
        this.yaw -= (e.touches[0].clientX - this.lastX) * 0.006;
        this.pitch += (e.touches[0].clientY - this.lastY) * 0.006;
        this.pitch = THREE.MathUtils.clamp(this.pitch, 0.12, 1.35);
        this.lastX = e.touches[0].clientX;
        this.lastY = e.touches[0].clientY;
        e.preventDefault();
      } else if (e.touches.length === 2 && this.pinchDist > 0) {
        const d = touchDist(e.touches);
        this.distance = THREE.MathUtils.clamp(this.distance * (this.pinchDist / d), 3, 22);
        this.pinchDist = d;
        e.preventDefault();
      }
    };
    const onTouchEnd = () => {
      this.touchDrag = false;
      this.pinchDist = 0;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    canvas.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    canvas.addEventListener("contextmenu", onContext);
    canvas.addEventListener("touchstart", onTouchStart, { passive: false });
    canvas.addEventListener("touchmove", onTouchMove, { passive: false });
    canvas.addEventListener("touchend", onTouchEnd);

    this.disposeInput = () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      canvas.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      canvas.removeEventListener("contextmenu", onContext);
      canvas.removeEventListener("touchstart", onTouchStart);
      canvas.removeEventListener("touchmove", onTouchMove);
      canvas.removeEventListener("touchend", onTouchEnd);
    };
  }

  private disposeInput: (() => void) | undefined;

  update(dt: number): void {
    if (this.disposed) return;
    const pos = this.entity.transform.position;

    // Grounded check: cast a short ray from just below the capsule center,
    // excluding our own body so the ray never self-hits (which caused the
    // "infinite jump / flying" bug).
    const origin = { x: pos.x, y: pos.y - 0.85, z: pos.z };
    const dir = { x: 0, y: -1, z: 0 };
    const ray = new RAPIER.Ray(origin, dir);
    const hit = this.engine.physics.castRay(ray, 0.4, true, undefined, undefined, undefined, this.body);
    this.grounded = hit !== null;

    // Zoom with I / O keys.
    if (this.keys.has("i")) this.distance = THREE.MathUtils.clamp(this.distance - dt * 14, 3, 22);
    if (this.keys.has("o")) this.distance = THREE.MathUtils.clamp(this.distance + dt * 14, 3, 22);

    // Turn the character to face its movement direction.
    if (this.moveDir.lengthSq() > 0.01) {
      const target = Math.atan2(this.moveDir.x, this.moveDir.z);
      let diff = target - this.facingYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.facingYaw += diff * Math.min(1, dt * 12);
    }

    // Nearby interaction.
    this.nearbyInteraction = null;
    let best = Infinity;
    for (const e of this.engine.world.entities.values()) {
      const i = e.get<InteractionComponent>("interaction");
      if (!i) continue;
      const d = e.transform.position.distanceTo(pos);
      if (d < i.radius && d < best) {
        best = d;
        this.nearbyInteraction = e;
      }
    }

    this.updateCamera(dt);
  }

  private updateCamera(_dt: number) {
    this.updateCameraManually(this.entity.transform.position);
  }

  /** Aim the third-person camera at a target (used while walking/driving). */
  updateCameraManually(target: THREE.Vector3): void {
    const d = this.distance;
    const horiz = Math.cos(this.pitch) * d;
    const camPos = new THREE.Vector3(
      target.x + Math.sin(this.yaw) * horiz,
      target.y + Math.sin(this.pitch) * d,
      target.z + Math.cos(this.yaw) * horiz,
    );
    this.engine.camera.position.lerp(camPos, 0.25);
    this.engine.camera.lookAt(target.x, target.y + 1.3, target.z);
  }

  /** Whether any movement key is currently held. */
  hasMotion(): boolean {
    return (
      this.keys.has("w") ||
      this.keys.has("a") ||
      this.keys.has("s") ||
      this.keys.has("d") ||
      this.keys.has("arrowup") ||
      this.keys.has("arrowdown") ||
      this.keys.has("arrowleft") ||
      this.keys.has("arrowright")
    );
  }

  /** Consume a one-shot key (e.g. interact). */
  consumeKey(key: string): void {
    this.keys.delete(key);
  }

  /** Instantly move the player (used when exiting a vehicle). */
  teleport(x: number, y: number, z: number): void {
    const body = this.entity.get<RigidBodyComponent>("rigidBody")?.body;
    if (body) {
      body.setTranslation({ x, y, z }, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    }
    this.entity.transform.position.set(x, y, z);
  }

  get position(): THREE.Vector3 {
    return this.entity.transform.position;
  }

  get verticalVelocity(): number {
    return this.entity.get<RigidBodyComponent>("rigidBody")?.body?.linvel().y ?? 0;
  }

  dispose(): void {
    this.disposed = true;
    this.disposeInput?.();
    this.engine.world.despawn(this.entity.id);
  }
}
