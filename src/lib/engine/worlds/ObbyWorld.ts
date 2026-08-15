// ---------------------------------------------------------------------------
// ObbyWorld — a bright, round-based obstacle-course minigame.
// Mechanics: timed rounds, collectible gems, stompable enemies, a moving
// platform and particle effects. Reach the glowing goal before time runs out.
// ---------------------------------------------------------------------------

import * as THREE from "three";
import RAPIER from "@dimforge/rapier3d-compat";
import { PixoEngine } from "../core/Engine";
import { PlayerController } from "../core/PlayerController";
import { SoundFX } from "../core/audio";
import { buildAvatarGroup, type StyleResolver } from "../core/AvatarFactory";
import type { AvatarConfig } from "@/types";

export interface ObbyHooks {
  onHud?: (text: string | null) => void;
  onRound?: (round: number) => void;
  onTimer?: (secondsLeft: number) => void;
  onMessage?: (text: string | null) => void;
  onGems?: (collected: number, total: number) => void;
  onScore?: (score: number) => void;
}

const ROUND_SECONDS = 30;
const GEMS_PER_ROUND = 3;

// Forgiving course: large platforms, small gaps, gentle height steps.
const course: [number, number, number, number][] = [
  [0, 0.2, -4, 5],
  [1.5, 0.6, -10, 4.5],
  [-1.5, 1.0, -16, 4.5],
  [1.5, 1.4, -22, 4.5],
  [0, 1.8, -28, 4.5],
  [0, 2.2, -34, 5],
];

const goalSpots: [number, number, number][] = [
  [0, 2.2, -34],
  [2, 2.6, -32],
  [-2, 2.6, -32],
];

const gemSpots: [number, number, number][] = [
  [1.5, 1.6, -10],
  [-1.5, 2.0, -16],
  [0, 2.6, -28],
];

const enemySpots: [number, number, number][] = [
  [-1.5, 1.0, -16],
  [1.5, 1.4, -22],
  [0, 1.8, -28],
];

const platformColors = ["#7c5cff", "#00d4ff", "#ff5ca8", "#3ddc84", "#ffc857", "#7c5cff"];

interface Gem {
  mesh: THREE.Mesh;
  collected: boolean;
}

interface Enemy {
  group: THREE.Group;
  baseX: number;
  baseZ: number;
  y: number;
  range: number;
  speed: number;
  killed: boolean;
}

interface Burst {
  group: THREE.Group;
  parts: { mesh: THREE.Mesh; vel: THREE.Vector3; life: number }[];
}

export class ObbyWorld {
  player!: PlayerController;
  round = 0;

  private avatar: THREE.Group;
  private goal: THREE.Mesh;
  private goalMat: THREE.MeshStandardMaterial;
  private startPad: THREE.Mesh;
  private armL?: THREE.Object3D;
  private armR?: THREE.Object3D;
  private legL?: THREE.Object3D;
  private legR?: THREE.Object3D;
  private gems: Gem[] = [];
  private enemies: Enemy[] = [];
  private bursts: Burst[] = [];
  private movingPlatform?: { body: RAPIER.RigidBody; mesh: THREE.Mesh; baseY: number; baseZ: number };
  private gemsCollected = 0;
  private score = 0;
  private sfx = new SoundFX();
  private respawnAt = 0;
  private hitAt = 0;
  private roundStart = 0;
  private lastEmitted = -1;
  private messageUntil = 0;

  constructor(
    private engine: PixoEngine,
    private hooks: ObbyHooks = {},
    styleResolver?: StyleResolver,
    avatarConfig?: AvatarConfig,
  ) {
    this.avatar = buildAvatarGroup(
      avatarConfig ?? {
        skinColor: "#e8b98a",
        headShape: "round",
        hairId: "default_hair",
        hairColor: "#7c5cff",
        faceId: "face_smile",
        shirtId: "default_shirt",
        pantsId: "default_pants",
        shoesId: "default_shoes",
        hatId: null,
        accessoryIds: [],
        animationId: "default",
        emoteId: "default",
      },
      styleResolver,
    );

    this.goalMat = new THREE.MeshStandardMaterial({ color: "#3ddc84", emissive: "#3ddc84", emissiveIntensity: 1, roughness: 0.4 });
    this.goal = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.3, 32), this.goalMat);
    this.startPad = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 1.4, 0.2, 32),
      new THREE.MeshStandardMaterial({ color: "#00d4ff", emissive: "#00d4ff", emissiveIntensity: 0.8, roughness: 0.4 }),
    );
  }

  build(): ObbyWorld {
    const e = this.engine;
    e.spawnGround(160, "#4a6b8a");

    // Bright lighting.
    const sun = new THREE.DirectionalLight("#fff4e0", 2.6);
    sun.position.set(30, 50, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -80;
    sun.shadow.camera.right = 80;
    sun.shadow.camera.top = 80;
    sun.shadow.camera.bottom = -80;
    sun.shadow.camera.far = 200;
    e.addObject(sun);
    e.addObject(sun.target);
    e.addObject(new THREE.AmbientLight("#cfe4ff", 0.9));
    e.addObject(new THREE.HemisphereLight("#aaccff", "#33445a", 0.8));

    // Course platforms.
    course.forEach(([x, y, z, size], i) => {
      e.spawnBox({
        name: "Platform",
        position: [x, y, z],
        size: [size, 0.4, size],
        color: platformColors[i % platformColors.length],
        kind: "fixed",
        friction: 0.8,
      });
    });

    // Moving platform (kinematic) between two course platforms.
    const mpBody = e.physics.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 1.2, -19));
    e.physics.createCollider(RAPIER.ColliderDesc.cuboid(2, 0.2, 2), mpBody);
    const mpMesh = new THREE.Mesh(
      new THREE.BoxGeometry(4, 0.4, 4),
      new THREE.MeshStandardMaterial({ color: "#ff5ca8", roughness: 0.5 }),
    );
    mpMesh.position.set(0, 1.2, -19);
    mpMesh.castShadow = true;
    mpMesh.receiveShadow = true;
    e.addObject(mpMesh);
    this.movingPlatform = { body: mpBody, mesh: mpMesh, baseY: 1.2, baseZ: -19 };

    this.startPad.position.set(0, 0.06, 6);
    e.addObject(this.startPad);
    this.goal.position.set(...goalSpots[0]);
    e.addObject(this.goal);

    this.player = new PlayerController(this.engine, { spawn: [0, 1.2, 6], jumpForce: 6 });
    this.player.attach();

    this.avatar.position.set(0, -0.95, 0);
    this.avatar.scale.setScalar(0.62);
    this.player.entity.transform.add(this.avatar);
    this.avatar.traverse((o) => {
      const part = (o as THREE.Object3D).userData?.part as string | undefined;
      if (part === "armL") this.armL = o as THREE.Object3D;
      else if (part === "armR") this.armR = o as THREE.Object3D;
      else if (part === "legL") this.legL = o as THREE.Object3D;
      else if (part === "legR") this.legR = o as THREE.Object3D;
    });

    let bob = 0;
    this.engine.addHook({
      update: (dt) => {
        this.update(dt);
        const moving = this.player.hasMotion();
        const grounded = this.player.grounded;
        this.avatar.rotation.y = this.player.facingYaw;

        if (moving && grounded) {
          bob += dt * 10;
          const swing = Math.sin(bob);
          if (this.armL) this.armL.rotation.x = swing * 0.5;
          if (this.armR) this.armR.rotation.x = -swing * 0.5;
          if (this.legL) this.legL.rotation.x = -swing * 0.4;
          if (this.legR) this.legR.rotation.x = swing * 0.4;
          this.avatar.position.y = -0.95 + Math.abs(Math.sin(bob)) * 0.05;
        } else if (!grounded) {
          if (this.armL) this.armL.rotation.x = -1;
          if (this.armR) this.armR.rotation.x = -1;
          if (this.legL) this.legL.rotation.x = 0.35;
          if (this.legR) this.legR.rotation.x = -0.2;
        } else {
          const b = Math.sin(performance.now() / 700) * 0.03;
          if (this.armL) this.armL.rotation.x = 0.04 + b;
          if (this.armR) this.armR.rotation.x = 0.04 - b;
          if (this.legL) this.legL.rotation.x = 0;
          if (this.legR) this.legR.rotation.x = 0;
          this.avatar.position.y = -0.95;
        }
      },
    });

    this.respawnAt = performance.now();
    this.roundStart = performance.now();
    this.hooks.onRound?.(0);
    this.spawnRound();
    return this;
  }

  private spawnRound() {
    // Gems.
    this.gems.forEach((g) => this.engine.scene.remove(g.mesh));
    this.gems = [];
    this.gemsCollected = 0;
    for (const [x, y, z] of gemSpots) {
      const mesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.35, 0),
        new THREE.MeshStandardMaterial({ color: "#ffc857", emissive: "#c98a1b", emissiveIntensity: 0.9, metalness: 0.3, roughness: 0.3 }),
      );
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      this.engine.addObject(mesh);
      this.gems.push({ mesh, collected: false });
    }
    this.hooks.onGems?.(0, GEMS_PER_ROUND);

    // Enemies.
    this.enemies.forEach((en) => this.engine.scene.remove(en.group));
    this.enemies = [];
    for (const [x, y, z] of enemySpots) {
      const group = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 1.1, 0.8),
        new THREE.MeshStandardMaterial({ color: "#ff5c6c", roughness: 0.6 }),
      );
      body.position.y = 0.55;
      body.castShadow = true;
      const head = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, 0.4, 0.7),
        new THREE.MeshStandardMaterial({ color: "#b23a46", roughness: 0.6 }),
      );
      head.position.y = 1.25;
      head.castShadow = true;
      const eyeMat = new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: "#ffffff", emissiveIntensity: 0.6 });
      const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.05), eyeMat);
      eyeL.position.set(-0.16, 1.28, 0.36);
      const eyeR = eyeL.clone();
      eyeR.position.x = 0.16;
      group.add(body, head, eyeL, eyeR);
      group.position.set(x, y, z);
      this.engine.addObject(group);
      this.enemies.push({ group, baseX: x, baseZ: z, y, range: 3, speed: 1 + Math.random() * 0.8, killed: false });
    }
  }

  private burst(pos: THREE.Vector3, color: string, count = 14) {
    const group = new THREE.Group();
    const geo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9 });
    const parts: Burst["parts"] = [];
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(pos);
      group.add(m);
      parts.push({
        mesh: m,
        vel: new THREE.Vector3((Math.random() - 0.5) * 5, Math.random() * 5 + 1, (Math.random() - 0.5) * 5),
        life: 0,
      });
    }
    this.engine.addObject(group);
    this.bursts.push({ group, parts });
  }

  private updateBursts(dt: number) {
    for (const burst of this.bursts) {
      let alive = false;
      for (const p of burst.parts) {
        p.life += dt;
        if (p.life < 0.7) {
          alive = true;
          p.vel.y -= 9.8 * dt;
          p.mesh.position.addScaledVector(p.vel, dt);
          (p.mesh.material as THREE.MeshStandardMaterial).opacity = 1 - p.life / 0.7;
          (p.mesh.material as THREE.MeshStandardMaterial).transparent = true;
        }
      }
      if (!alive) {
        this.engine.scene.remove(burst.group);
        burst.parts.forEach((p) => p.mesh.geometry.dispose());
      }
    }
    this.bursts = this.bursts.filter((b) => b.parts.some((p) => p.life < 0.7));
  }

  private addScore(n: number) {
    this.score += n;
    this.hooks.onScore?.(this.score);
  }

  private emitMessage(text: string | null, ms = 1600) {
    this.messageUntil = performance.now() + ms;
    this.hooks.onMessage?.(text);
  }

  private resetTimer() {
    this.roundStart = performance.now();
    this.lastEmitted = -1;
  }

  private update(dt: number) {
    this.player.update(dt);
    const now = performance.now();
    const pos = this.player.position;

    // Clear transient messages.
    if (this.messageUntil && now > this.messageUntil) {
      this.messageUntil = 0;
      this.hooks.onMessage?.(null);
    }

    // Pulsing goal.
    this.goal.rotation.y += dt * 1.5;
    this.goalMat.emissiveIntensity = 0.8 + Math.sin(now / 250) * 0.4;

    // Moving platform.
    if (this.movingPlatform) {
      const x = Math.sin(now / 1400) * 2.5;
      const { baseY, baseZ } = this.movingPlatform;
      this.movingPlatform.body.setNextKinematicTranslation({ x, y: baseY, z: baseZ });
      this.movingPlatform.mesh.position.set(x, baseY, baseZ);
    }

    // Round timer.
    const secondsLeft = Math.max(0, ROUND_SECONDS - (now - this.roundStart) / 1000);
    const whole = Math.ceil(secondsLeft);
    if (whole !== this.lastEmitted) {
      this.lastEmitted = whole;
      this.hooks.onTimer?.(whole);
    }
    if (secondsLeft <= 0) {
      this.emitMessage("⏰ Time's up! Restarting round…");
      this.player.teleport(0, 1.2, 6);
      this.resetTimer();
      return;
    }

    // Collect gems.
    for (const gem of this.gems) {
      if (gem.collected) continue;
      gem.mesh.rotation.y += dt * 2;
      if (pos.distanceTo(gem.mesh.position) < 1.6) {
        gem.collected = true;
        this.gemsCollected += 1;
        this.engine.scene.remove(gem.mesh);
        this.sfx.ding();
        this.burst(gem.mesh.position, "#ffc857", 16);
        this.addScore(10);
        this.hooks.onGems?.(this.gemsCollected, GEMS_PER_ROUND);
      }
    }

    // Enemies: patrol, stomp to kill, touching them hurts.
    for (const en of this.enemies) {
      if (en.killed) continue;
      en.group.position.x = en.baseX + Math.sin(now / 1000 * en.speed) * en.range;
      const ex = en.group.position.x;
      const ez = en.group.position.z;
      const ey = en.y;
      const dist = Math.hypot(pos.x - ex, pos.z - ez);
      const stomp = this.player.verticalVelocity < -1 && pos.y > ey + 0.6 && dist < 1.4;
      if (stomp) {
        en.killed = true;
        this.engine.scene.remove(en.group);
        this.sfx.kill();
        this.burst(new THREE.Vector3(ex, ey + 0.8, ez), "#ff5c6c", 18);
        this.addScore(50);
        this.player.teleport(pos.x, pos.y + 2.4, pos.z); // bounce off the enemy
        this.emitMessage("💥 Enemy down! +50");
      } else if (dist < 1.0 && Math.abs(pos.y - (ey + 0.6)) < 1.3 && now - this.hitAt > 800) {
        this.hitAt = now;
        this.sfx.hit();
        this.burst(pos.clone(), "#ff5c6c", 12);
        this.emitMessage("💢 Ouch! Back to the start.");
        this.player.teleport(0, 1.2, 6);
      }
    }

    // Reached the goal → round complete.
    if (this.player.grounded && pos.distanceTo(this.goal.position) < 2.3) {
      this.round += 1;
      this.addScore(100);
      this.burst(this.goal.position, "#3ddc84", 24);
      this.hooks.onRound?.(this.round);
      this.emitMessage(`🎉 Round ${this.round} complete! +100`);
      this.goal.position.set(...goalSpots[this.round % goalSpots.length]);
      this.player.teleport(0, 1.2, 6);
      this.resetTimer();
      this.spawnRound();
    }

    // Fell off the world → respawn (timer keeps running).
    if (pos.y < -12 && now - this.respawnAt > 800) {
      this.respawnAt = now;
      this.player.teleport(0, 1.2, 6);
    }

    this.updateBursts(dt);
  }

  dispose() {
    this.player?.dispose();
  }
}


