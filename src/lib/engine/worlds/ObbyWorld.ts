// ---------------------------------------------------------------------------
// ObbyWorld — a bright, round-based obstacle-course minigame.
// Reach the glowing goal before the timer runs out. Each round the goal
// relocates and the timer resets. Fall off or run out of time → respawn.
// ---------------------------------------------------------------------------

import * as THREE from "three";
import RAPIER from "@dimforge/rapier3d-compat";
import { PixoEngine } from "../core/Engine";
import { PlayerController } from "../core/PlayerController";
import { buildAvatarGroup, type StyleResolver } from "../core/AvatarFactory";
import type { AvatarConfig } from "@/types";

export interface ObbyHooks {
  onHud?: (text: string | null) => void;
  onRound?: (round: number) => void;
  onTimer?: (secondsLeft: number) => void;
  onMessage?: (text: string | null) => void;
}

const ROUND_SECONDS = 30;

const goalSpots: [number, number, number][] = [
  [0, 2, -38],
  [14, 3, -18],
  [-12, 4, -30],
  [0, 5, -6],
];

const platformColors = ["#7c5cff", "#00d4ff", "#ff5ca8", "#3ddc84", "#ffc857", "#7c5cff", "#00d4ff", "#ff5ca8"];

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
  private respawnAt = 0;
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

    // Coherent winding course of floating platforms.
    const platforms: [number, number, number, number][] = [
      [0, 0.3, -8, 4], [2, 0.8, -14, 3], [-1, 1.3, -20, 3], [1, 1.8, -26, 3],
      [0, 2.3, -32, 3], [-3, 2.8, -36, 3], [0, 3, -38, 3], [8, 2.5, -20, 3],
    ];
    platforms.forEach(([x, y, z, size], i) => {
      e.spawnBox({
        name: "Platform",
        position: [x, y, z],
        size: [size, 0.4, size],
        color: platformColors[i % platformColors.length],
        kind: "fixed",
        friction: 0.8,
      });
    });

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
    return this;
  }

  private emitMessage(text: string | null, ms = 1600) {
    this.messageUntil = performance.now() + ms;
    this.hooks.onMessage?.(text);
  }

  private resetRound(playerToStart = true) {
    this.roundStart = performance.now();
    this.lastEmitted = -1;
    if (playerToStart) this.player.teleport(0, 1.2, 6);
  }

  private update(dt: number) {
    this.player.update(dt);
    const now = performance.now();

    // Clear transient messages.
    if (this.messageUntil && now > this.messageUntil) {
      this.messageUntil = 0;
      this.hooks.onMessage?.(null);
    }

    // Pulsing goal.
    this.goal.rotation.y += dt * 1.5;
    this.goalMat.emissiveIntensity = 0.8 + Math.sin(now / 250) * 0.4;

    // Round timer.
    const secondsLeft = Math.max(0, ROUND_SECONDS - (now - this.roundStart) / 1000);
    const whole = Math.ceil(secondsLeft);
    if (whole !== this.lastEmitted) {
      this.lastEmitted = whole;
      this.hooks.onTimer?.(whole);
    }

    // Time's up.
    if (secondsLeft <= 0) {
      this.emitMessage("⏰ Time's up! Restarting round…");
      this.resetRound(true);
      return;
    }

    // Reached the goal → round complete.
    const pos = this.player.position;
    if (this.player.grounded && pos.distanceTo(this.goal.position) < 2.3) {
      this.round += 1;
      this.hooks.onRound?.(this.round);
      this.emitMessage(`🎉 Round ${this.round} complete!`);
      const spot = goalSpots[this.round % goalSpots.length];
      this.goal.position.set(...spot);
      this.resetRound(true);
    }

    // Fell off the world → respawn (timer keeps running).
    if (pos.y < -12 && now - this.respawnAt > 800) {
      this.respawnAt = now;
      this.player.teleport(0, 1.2, 6);
    }
  }

  dispose() {
    this.player?.dispose();
  }
}

