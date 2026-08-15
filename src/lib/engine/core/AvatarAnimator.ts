// ---------------------------------------------------------------------------
// AvatarAnimator — shared avatar animation service.
// Every PIXO world uses this single implementation for walk / run / jump /
// idle / emote poses (the worlds no longer duplicate animation logic).
// ---------------------------------------------------------------------------

import * as THREE from "three";

export interface AnimState {
  facingYaw: number;
  moving: boolean;
  grounded: boolean;
  running: boolean;
  /** performance.now() timestamp until which an emote plays. */
  emoteUntil: number;
  emoteId: string;
}

export class AvatarAnimator {
  private bob = 0;
  private armL?: THREE.Object3D;
  private armR?: THREE.Object3D;
  private legL?: THREE.Object3D;
  private legR?: THREE.Object3D;
  private torso?: THREE.Object3D;

  constructor(
    private avatar: THREE.Group,
    private onStep?: () => void,
    private baseY = -0.95,
  ) {
    avatar.traverse((o) => {
      const part = (o as THREE.Object3D).userData?.part as string | undefined;
      if (part === "armL") this.armL = o as THREE.Object3D;
      else if (part === "armR") this.armR = o as THREE.Object3D;
      else if (part === "legL") this.legL = o as THREE.Object3D;
      else if (part === "legR") this.legR = o as THREE.Object3D;
      else if (part === "torso") this.torso = o as THREE.Object3D;
    });
  }

  update(dt: number, s: AnimState): void {
    this.avatar.rotation.y = s.facingYaw;
    const now = performance.now();

    // Emote pose (wave / dab).
    if (now < s.emoteUntil) {
      if (this.armL) this.armL.rotation.x = 0.1;
      if (this.armR) this.armR.rotation.x = s.emoteId.includes("dab") ? -2.3 : -2.4 + Math.sin(now / 70) * 0.35;
      if (this.legL) this.legL.rotation.x = 0;
      if (this.legR) this.legR.rotation.x = 0;
      if (this.torso) this.torso.rotation.x = 0.08;
      this.avatar.position.y = this.baseY;
      return;
    }

    if (s.moving && s.grounded) {
      this.bob += dt * (s.running ? 16 : 10);
      const swing = Math.sin(this.bob);
      if (Math.abs(swing) < 0.06) this.onStep?.();
      if (this.armL) this.armL.rotation.x = swing * 0.55;
      if (this.armR) this.armR.rotation.x = -swing * 0.55;
      if (this.legL) this.legL.rotation.x = -swing * 0.45;
      if (this.legR) this.legR.rotation.x = swing * 0.45;
      if (this.torso) this.torso.rotation.x = s.running ? 0.2 : 0.1;
      this.avatar.position.y = this.baseY + Math.abs(Math.sin(this.bob)) * 0.06;
    } else if (!s.grounded) {
      // Airborne pose: arms up, legs tucked.
      if (this.armL) this.armL.rotation.x = -1.1;
      if (this.armR) this.armR.rotation.x = -1.1;
      if (this.legL) this.legL.rotation.x = 0.4;
      if (this.legR) this.legR.rotation.x = -0.25;
      if (this.torso) this.torso.rotation.x = 0.05;
    } else {
      // Idle breathing.
      const breathe = Math.sin(now / 700) * 0.03;
      if (this.armL) this.armL.rotation.x = 0.04 + breathe;
      if (this.armR) this.armR.rotation.x = 0.04 - breathe;
      if (this.legL) this.legL.rotation.x = 0;
      if (this.legR) this.legR.rotation.x = 0;
      if (this.torso) {
        this.torso.rotation.x = 0;
        this.torso.scale.y = 1 + breathe;
      }
      this.avatar.position.y = this.baseY;
    }
  }
}
