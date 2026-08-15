// ---------------------------------------------------------------------------
// ObbyWorld — a round-based obstacle-course minigame.
// Reach the glowing goal to complete a round; the goal relocates each round.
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
}

const goalSpots: [number, number, number][] = [
  [0, 2, -38],
  [14, 3, -18],
  [-12, 4, -30],
  [0, 5, -6],
];

export class ObbyWorld {
  player!: PlayerController;
  round = 0;

  private avatar: THREE.Group;
  private goal: THREE.Mesh;
  private armL?: THREE.Object3D;
  private armR?: THREE.Object3D;
  private legL?: THREE.Object3D;
  private legR?: THREE.Object3D;
  private respawnAt = 0;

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

    this.goal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.6, 1.6, 0.3, 32),
      new THREE.MeshStandardMaterial({ color: "#3ddc84", emissive: "#3ddc84", emissiveIntensity: 0.9, roughness: 0.4 }),
    );
  }

  build(): ObbyWorld {
    const e = this.engine;
    e.spawnGround(160, "#15151f");

    // Course platforms (fixed colliders).
    const platforms: [number, number, number, number][] = [
      // x, y, z, size
      [0, 0.3, -8, 4], [2, 0.8, -14, 3], [-1, 1.3, -20, 3], [1, 1.8, -26, 3],
      [0, 2.3, -32, 3], [10, 2.5, -14, 3], [14, 3, -18, 3], [-8, 2, -24, 3],
    ];
    for (const [x, y, z, size] of platforms) {
      e.spawnBox({ name: "Platform", position: [x, y, z], size: [size, 0.4, size], color: "#2b2b40", kind: "fixed", friction: 0.8 });
    }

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
    return this;
  }

  private update(dt: number) {
    this.player.update(dt);
    this.goal.rotation.y += dt * 1.5;
    this.goal.position.y += Math.sin(performance.now() / 400) * 0.001;

    const pos = this.player.position;
    if (this.player.grounded && pos.distanceTo(this.goal.position) < 2.2) {
      this.round += 1;
      this.hooks.onRound?.(this.round);
      // Move the goal to the next spot and respawn the player at the start.
      const spot = goalSpots[this.round % goalSpots.length];
      this.goal.position.set(...spot);
      this.player.teleport(0, 1.2, 6);
    }

    // Fall off the world → respawn.
    if (pos.y < -12 && performance.now() - this.respawnAt > 800) {
      this.respawnAt = performance.now();
      this.player.teleport(0, 1.2, 6);
    }
  }

  dispose() {
    this.player?.dispose();
  }
}
