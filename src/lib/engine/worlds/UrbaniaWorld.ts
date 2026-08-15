// ---------------------------------------------------------------------------
// Urbania — the playable PIXO demo city.
// Roads, buildings, trees, lampposts, vehicles, traffic lights, a plaza and a
// full day/night cycle. Third-person walk + drivable cars.
// ---------------------------------------------------------------------------

import * as THREE from "three";
import RAPIER from "@dimforge/rapier3d-compat";
import { PixoEngine } from "../core/Engine";
import { PlayerController } from "../core/PlayerController";
import { Entity, type RigidBodyComponent, type InteractionComponent } from "../core/Entity";
import { buildAvatarGroup, type StyleResolver } from "../core/AvatarFactory";
import { SoundFX } from "../core/audio";
import type { AvatarConfig } from "@/types";

export interface UrbaniaHooks {
  onHud?: (text: string | null) => void;
  onState?: (state: { mode: "walk" | "drive"; vehicleName: string | null; time: string }) => void;
  onCoins?: (collected: number, total: number) => void;
}

class Vehicle {
  entity: Entity;
  yaw = 0;
  speed = 0;
  constructor(entity: Entity) {
    this.entity = entity;
  }
}

export class UrbaniaWorld {
  player!: PlayerController;
  driving: Vehicle | null = null;

  private vehicles: Vehicle[] = [];
  private windowMats: THREE.MeshStandardMaterial[] = [];
  private lampMats: THREE.MeshStandardMaterial[] = [];
  private sun: THREE.DirectionalLight;
  private ambient: THREE.AmbientLight;
  private hemi: THREE.HemisphereLight;
  private time = 12; // hours, 0..24 (noon => brightest)
  private traffic: { meshes: THREE.Mesh[]; phase: number }[] = [];
  private avatar: THREE.Group;
  private armL?: THREE.Object3D;
  private armR?: THREE.Object3D;
  private legL?: THREE.Object3D;
  private legR?: THREE.Object3D;
  private torso?: THREE.Object3D;
  private coins: { mesh: THREE.Mesh; collected: boolean }[] = [];
  private npcs: { group: THREE.Group; dir: number; baseX: number; baseZ: number }[] = [];
  private coinCollected = 0;
  private totalCoins = 0;
  private sfx = new SoundFX();
  private emoteUntil = 0;
  private emoteId = "i_wave_emote";
  private jumpSoundAt = 0;
  private footstepAt = 0;

  constructor(
    private engine: PixoEngine,
    private hooks: UrbaniaHooks = {},
    styleResolver?: StyleResolver,
    avatarConfig?: AvatarConfig,
  ) {
    this.sun = new THREE.DirectionalLight("#fff4e0", 2.4);
    this.ambient = new THREE.AmbientLight("#8899cc", 0.5);
    this.hemi = new THREE.HemisphereLight("#aaccff", "#222233", 0.6);
    this.emoteId = avatarConfig?.emoteId ?? "i_wave_emote";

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
  }

  build(): UrbaniaWorld {
    this.buildCity();
    this.buildLighting();
    this.spawnCoins();
    this.spawnNPCs();
    this.hooks.onCoins?.(0, this.totalCoins);
    this.player = new PlayerController(this.engine, { spawn: [0, 1.2, 8], jumpForce: 5.5 });
    this.player.attach();

    // Attach avatar visual to the player body.
    this.avatar.position.set(0, -0.95, 0);
    this.avatar.scale.setScalar(0.62);
    this.player.entity.transform.add(this.avatar);

    this.avatar.traverse((o) => {
      const part = (o as THREE.Object3D).userData?.part as string | undefined;
      if (part === "armL") this.armL = o as THREE.Object3D;
      else if (part === "armR") this.armR = o as THREE.Object3D;
      else if (part === "legL") this.legL = o as THREE.Object3D;
      else if (part === "legR") this.legR = o as THREE.Object3D;
      else if (part === "torso") this.torso = o as THREE.Object3D;
    });

    // Avatar animation (walk / run / jump / idle / emotes).
    let bob = 0;
    this.engine.addHook({
      update: (dt) => {
        this.update(dt);
        const now = performance.now();
        const running = this.player.keys.has("shift");
        const moving = this.playerHasMotion();
        const grounded = this.player.grounded;
        const speed = running ? 16 : 10;
        this.avatar.rotation.y = this.player.facingYaw;

        // Jump sound (edge-triggered).
        if (this.player.justJumped) {
          this.player.justJumped = false;
          this.sfx.jump();
        }

        // Trigger an emote with F (keyboard) or the emote button (touch).
        if (!this.driving && (this.player.keys.has("f") || this.player.emotePressed)) {
          this.emoteUntil = now + 1600;
          this.player.consumeKey("f");
          this.player.emotePressed = false;
        }

        if (now < this.emoteUntil) {
          // Emote pose (wave or dab).
          if (this.armL) this.armL.rotation.x = 0.1;
          if (this.armR) {
            if (this.emoteId.includes("dab")) this.armR.rotation.x = -2.3;
            else this.armR.rotation.x = -2.4 + Math.sin(now / 70) * 0.35;
          }
          if (this.legL) this.legL.rotation.x = 0;
          if (this.legR) this.legR.rotation.x = 0;
          if (this.torso) this.torso.rotation.x = 0.08;
          this.avatar.position.y = -0.95;
        } else if (moving && grounded) {
          bob += dt * speed;
          const swing = Math.sin(bob);
          if (Math.abs(swing) < 0.06 && now - this.footstepAt > 220) {
            this.footstepAt = now;
            this.sfx.footstep();
          }
          if (this.armL) this.armL.rotation.x = swing * 0.55;
          if (this.armR) this.armR.rotation.x = -swing * 0.55;
          if (this.legL) this.legL.rotation.x = -swing * 0.45;
          if (this.legR) this.legR.rotation.x = swing * 0.45;
          if (this.torso) this.torso.rotation.x = running ? 0.2 : 0.1;
          this.avatar.position.y = -0.95 + Math.abs(Math.sin(bob)) * 0.06;
        } else if (!grounded) {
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
          this.avatar.position.y = -0.95;
        }
      },
    });

    return this;
  }

  private playerHasMotion(): boolean {
    // Access keys indirectly through a public getter we add below.
    return this.player.hasMotion?.() ?? false;
  }

  // --- city ----------------------------------------------------------------

  private buildCity() {
    const e = this.engine;
    e.spawnGround(240, "#15151f");

    // Sidewalk + roads are painted ON TOP of the ground (visual only — the
    // ground collider handles walking so the player never trips on edges).
    this.visualBox("Sidewalk", [0, 0.04, 0], [88, 0.06, 88], "#1c1c2a");
    this.visualBox("RoadX", [0, 0.03, 0], [9, 0.06, 198], "#0d0d15");
    this.visualBox("RoadZ", [0, 0.03, 0], [198, 0.06, 9], "#0d0d15");
    // center dashes
    for (let z = -80; z <= 80; z += 8) {
      if (Math.abs(z) < 6) continue;
      this.visualBox("Dash", [0, 0.065, z], [0.35, 0.02, 2.4], "#e8e8f0");
      this.visualBox("Dash", [z, 0.065, 0], [2.4, 0.02, 0.35], "#e8e8f0");
    }

    // Buildings around the intersection.
    this.building([-18, 0, -22], [7, 14, 7], "#23233a", "#ffd27d");
    this.building([18, 0, -24], [8, 10, 8], "#2a2a42", "#7c5cff");
    this.building([-24, 0, 18], [9, 18, 9], "#1f1f33", "#00d4ff");
    this.building([24, 0, 18], [6, 8, 6], "#2c2c45", "#ff5ca8");
    this.building([-36, 0, -30], [12, 22, 12], "#1c1c30", "#3ddc84");
    this.building([36, 0, -30], [10, 16, 10], "#282840", "#ffc857");

    // Plaza
    const plaza = new THREE.Mesh(
      new THREE.CylinderGeometry(7, 7, 0.14, 32),
      new THREE.MeshStandardMaterial({ color: "#20202f", roughness: 0.8 }),
    );
    plaza.position.set(-14, 0.02, 10);
    plaza.receiveShadow = true;
    e.addObject(plaza);
    const fountain = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 2.6, 0.8, 24),
      new THREE.MeshStandardMaterial({ color: "#2b2b40", roughness: 0.5 }),
    );
    fountain.position.set(-14, 0.14, 10);
    fountain.castShadow = true;
    e.addObject(fountain);
    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(1.7, 1.7, 0.2, 24),
      new THREE.MeshStandardMaterial({ color: "#00d4ff", roughness: 0.1, metalness: 0.4, emissive: "#00a4c4", emissiveIntensity: 0.6 }),
    );
    water.position.set(-14, 0.54, 10);
    e.addObject(water);
    // Fountain collider.
    const fBody = e.physics.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(-14, 0.5, 10));
    e.physics.createCollider(RAPIER.ColliderDesc.cylinder(0.5, 2.4), fBody);

    // Trees.
    for (const [x, z] of [
      [-26, -6], [26, -6], [-6, -26], [6, -26], [-30, 26], [30, 26], [-38, 4], [38, 4],
    ] as [number, number][]) {
      this.tree(x, z);
    }

    // Lampposts along roads.
    for (let z = -50; z <= 50; z += 20) {
      this.lamppost(6, z);
      this.lamppost(-6, z);
      this.lamppost(z, 6);
      this.lamppost(z, -6);
    }

    // Traffic lights at the 4 corners of the intersection.
    this.trafficLight(5.5, 5.5);
    this.trafficLight(-5.5, -5.5);
    this.trafficLight(5.5, -5.5);
    this.trafficLight(-5.5, 5.5);

    // Vehicles (drivable).
    this.spawnVehicle("Neon GT", [8, 0.4, -14], "#00d4ff", 0);
    this.spawnVehicle("Volt Coupe", [-8, 0.4, 16], "#7c5cff", Math.PI);
    this.spawnVehicle("Crimson Z", [16, 0.4, 8], "#ff5c6c", Math.PI / 2);
  }

  private box(name: string, pos: [number, number, number], size: [number, number, number], color: string, kind: "fixed" | "dynamic", friction = 0.5): Entity {
    return this.engine.spawnBox({ name, position: pos, size, color, kind, friction });
  }

  /** A decorative box with no physics collider (roads, sidewalk, markings). */
  private visualBox(name: string, pos: [number, number, number], size: [number, number, number], color: string): void {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(size[0], size[1], size[2]),
      new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0.05 }),
    );
    mesh.name = name;
    mesh.position.set(...pos);
    mesh.receiveShadow = true;
    this.engine.addObject(mesh);
  }

  private building(pos: [number, number, number], size: [number, number, number], color: string, windowColor: string) {
    const e = this.engine;
    const entity = e.spawnBox({
      name: "Building",
      position: [pos[0], pos[1] + size[1] / 2 - 0.02, pos[2]],
      size,
      color,
      kind: "fixed",
      friction: 0.8,
    });
    // Emissive windows on the front facade.
    const winMat = new THREE.MeshStandardMaterial({ color: "#1b1b2b", emissive: new THREE.Color(windowColor), emissiveIntensity: 0, roughness: 0.3 });
    this.windowMats.push(winMat);
    const cols = Math.max(2, Math.floor(size[0] / 2.2));
    const rows = Math.max(2, Math.floor(size[1] / 2.6));
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 0.06), winMat);
        win.position.set(
          -size[0] / 2 + 1 + c * 2,
          -size[1] / 2 + 1 + r * 2.4,
          size[2] / 2 + 0.04,
        );
        entity.transform.add(win);
      }
    }
  }

  private tree(x: number, z: number) {
    const e = this.engine;
    const group = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.35, 2, 8),
      new THREE.MeshStandardMaterial({ color: "#6b4a2f", roughness: 0.9 }),
    );
    trunk.position.y = 1;
    trunk.castShadow = true;
    const leafMat = new THREE.MeshStandardMaterial({ color: "#3ddc84", roughness: 0.7 });
    const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6, 0), leafMat);
    leaves.position.y = 2.6;
    leaves.castShadow = true;
    group.add(trunk, leaves);
    group.position.set(x, 0, z);
    e.addObject(group);
    // trunk collider
    const body = e.physics.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, 0.5, z));
    e.physics.createCollider(RAPIER.ColliderDesc.cylinder(1, 0.3), body);
  }

  private lamppost(x: number, z: number) {
    const e = this.engine;
    const group = new THREE.Group();
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.1, 4, 6),
      new THREE.MeshStandardMaterial({ color: "#3a3a52", metalness: 0.5, roughness: 0.4 }),
    );
    pole.position.y = 2;
    pole.castShadow = true;
    const lampMat = new THREE.MeshStandardMaterial({ color: "#ffd27d", emissive: new THREE.Color("#ffd27d"), emissiveIntensity: 0, roughness: 0.4 });
    this.lampMats.push(lampMat);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), lampMat);
    bulb.position.y = 4.1;
    group.add(pole, bulb);
    group.position.set(x, 0, z);
    e.addObject(group);
    // Collider so the player cannot walk through lampposts.
    const body = e.physics.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, 1.8, z));
    e.physics.createCollider(RAPIER.ColliderDesc.cylinder(1.8, 0.12), body);
  }

  private trafficLight(x: number, z: number) {
    const e = this.engine;
    const group = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.6, 6), new THREE.MeshStandardMaterial({ color: "#2b2b40", metalness: 0.4, roughness: 0.5 }));
    pole.position.y = 1.8;
    group.add(pole);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.2, 0.5), new THREE.MeshStandardMaterial({ color: "#141422" }));
    box.position.y = 3.8;
    group.add(box);
    const red = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), new THREE.MeshStandardMaterial({ color: "#ff5c6c", emissive: new THREE.Color("#ff5c6c"), emissiveIntensity: 1.4 }));
    const yellow = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), new THREE.MeshStandardMaterial({ color: "#ffc857", emissive: new THREE.Color("#ffc857"), emissiveIntensity: 1.4 }));
    const green = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), new THREE.MeshStandardMaterial({ color: "#3ddc84", emissive: new THREE.Color("#3ddc84"), emissiveIntensity: 1.4 }));
    red.position.y = 4.2;
    yellow.position.y = 3.8;
    green.position.y = 3.4;
    group.add(red, yellow, green);
    group.position.set(x, 0, z);
    group.rotation.y = Math.atan2(-x, -z);
    e.addObject(group);
    this.traffic.push({ meshes: [red, yellow, green], phase: Math.random() * 6 });
  }

  private spawnVehicle(name: string, pos: [number, number, number], color: string, yaw: number) {
    const e = this.engine;
    const entity = new Entity(name);

    const bodyDesc = RAPIER.RigidBodyDesc.dynamic().setTranslation(pos[0], pos[1], pos[2]).lockRotations();
    const body = e.physics.createRigidBody(bodyDesc);
    const collider = e.physics.createCollider(
      RAPIER.ColliderDesc.cuboid(1.3, 0.45, 2.4).setFriction(0.8).setRestitution(0.1),
      body,
    );

    const group = new THREE.Group();
    const bodyMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.8, 4.4),
      new THREE.MeshStandardMaterial({ color, metalness: 0.55, roughness: 0.35 }),
    );
    bodyMesh.position.y = 0.55;
    bodyMesh.castShadow = true;
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.55, 2.1),
      new THREE.MeshStandardMaterial({ color: "#111118", metalness: 0.6, roughness: 0.2 }),
    );
    cabin.position.set(0, 1.2, -0.1);
    cabin.castShadow = true;
    group.add(bodyMesh, cabin);
    const wheelGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.3, 12);
    const wheelMat = new THREE.MeshStandardMaterial({ color: "#0a0a0f", roughness: 0.9 });
    for (const [wx, wz] of [[-1.05, 1.35], [1.05, 1.35], [-1.05, -1.35], [1.05, -1.35]] as [number, number][]) {
      const wheel = new THREE.Mesh(wheelGeo, wheelMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.35, wz);
      group.add(wheel);
    }
    entity.transform.add(group);
    e.addObject(entity.transform);
    entity.transform.position.set(pos[0], pos[1], pos[2]);

    entity.add({
      type: "collider",
      shape: "cuboid",
      halfExtents: [1.3, 0.45, 2.4],
      friction: 0.8,
      restitution: 0.1,
      collider,
    } as import("../core/Entity").ColliderComponent);
    entity.add({
      type: "rigidBody",
      kind: "dynamic",
      body,
    } as RigidBodyComponent);
    entity.add({
      type: "interaction",
      label: `Drive ${name}`,
      radius: 4,
      onInteract: () => this.enterVehicle(name),
    } as InteractionComponent);

    const vehicle = new Vehicle(entity);
    vehicle.yaw = yaw;
    this.vehicles.push(vehicle);
    e.world.spawn(entity);
  }

  // --- driving --------------------------------------------------------------

  private enterVehicle(name: string) {
    const v = this.vehicles.find((x) => x.entity.name === name);
    if (!v) return;
    this.driving = v;
    this.avatar.visible = false; // hide the character while driving
    this.sfx.engine(true);
    this.hooks.onState?.({ mode: "drive", vehicleName: name, time: this.clockLabel() });
  }

  private exitVehicle() {
    this.driving = null;
    this.avatar.visible = true; // feet on the ground beside the car
    this.sfx.engine(false);
    this.hooks.onState?.({ mode: "walk", vehicleName: null, time: this.clockLabel() });
  }

  // --- lighting / day-night -------------------------------------------------

  private buildLighting() {
    const e = this.engine;
    this.sun.position.set(40, 50, 20);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.left = -120;
    this.sun.shadow.camera.right = 120;
    this.sun.shadow.camera.top = 120;
    this.sun.shadow.camera.bottom = -120;
    this.sun.shadow.camera.far = 300;
    e.addObject(this.sun);
    e.addObject(this.sun.target);
    e.addObject(this.ambient);
    e.addObject(this.hemi);
  }

  private clockLabel(): string {
    const h = Math.floor(this.time) % 24;
    const m = Math.floor((this.time % 1) * 60);
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  // --- coins + NPCs ---------------------------------------------------------

  private spawnCoins() {
    const coinGeo = new THREE.TorusGeometry(0.45, 0.12, 10, 24);
    const coinMat = new THREE.MeshStandardMaterial({ color: "#ffc857", emissive: "#c98a1b", emissiveIntensity: 1.1, metalness: 0.4, roughness: 0.3 });
    const spots: [number, number, number][] = [
      [6, 1.2, -20], [-6, 1.2, -34], [18, 1.2, -8], [-16, 1.2, 8],
      [20, 1.2, 18], [-20, 1.2, 20], [8, 1.2, 26], [-8, 1.2, -14],
      [-14, 1.5, 10], [0, 1.2, -40], [28, 1.2, -4], [-28, 1.2, 4],
    ];
    this.totalCoins = spots.length;
    for (const [x, y, z] of spots) {
      const mesh = new THREE.Mesh(coinGeo, coinMat);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      this.engine.addObject(mesh);
      this.coins.push({ mesh, collected: false });
    }
  }

  private updateCoins(dt: number) {
    const playerPos = this.player.position;
    for (const coin of this.coins) {
      if (coin.collected) continue;
      coin.mesh.rotation.y += dt * 2.4;
      coin.mesh.position.y += Math.sin(performance.now() / 300 + coin.mesh.position.x) * 0.001;
      if (playerPos.distanceTo(coin.mesh.position) < 1.6) {
        coin.collected = true;
        this.coinCollected += 1;
        this.engine.scene.remove(coin.mesh);
        this.sfx.ding();
        this.hooks.onCoins?.(this.coinCollected, this.totalCoins);
      }
    }
  }

  private spawnNPCs() {
    const styles: { shirt: string; pants: string; skin: string }[] = [
      { shirt: "#ff5ca8", pants: "#2b2b40", skin: "#e8b98a" },
      { shirt: "#3ddc84", pants: "#1b1b2b", skin: "#f6d7b8" },
      { shirt: "#00d4ff", pants: "#3b5bdb", skin: "#d29a6b" },
      { shirt: "#ffc857", pants: "#141422", skin: "#b97a4f" },
    ];
    const walks: [number, number, number][] = [
      [4, 20, 0], [-4, -24, Math.PI], [22, 4, Math.PI / 2], [-22, -4, -Math.PI / 2],
    ];
    for (let i = 0; i < styles.length; i++) {
      const s = styles[i];
      const [baseX, baseZ, dir] = walks[i];
      const npc = buildAvatarGroup({
        skinColor: s.skin,
        headShape: "blocky",
        hairId: "default_hair",
        hairColor: "#141414",
        faceId: "face_smile",
        shirtId: "default_shirt",
        pantsId: "default_pants",
        shoesId: "default_shoes",
        hatId: null,
        accessoryIds: [],
        animationId: "default",
        emoteId: "default",
      }, (id) => {
        if (id === "default_shirt") return { color: s.shirt, accent: "#ffffff" };
        if (id === "default_pants") return { color: s.pants, accent: "#ffffff" };
        if (id === "default_shoes") return { color: "#141414", accent: "#ffffff" };
        if (id === "default_hair") return { color: "#141414", accent: "#141414" };
        return null;
      });
      npc.scale.setScalar(0.62);
      npc.position.set(baseX, 0, baseZ);
      npc.rotation.y = dir;
      this.engine.addObject(npc);
      this.npcs.push({ group: npc, dir: dir === Math.PI ? -1 : 1, baseX, baseZ });
    }
  }

  private updateNPCs(dt: number) {
    for (const npc of this.npcs) {
      const g = npc.group;
      g.position.z += npc.dir * dt * 1.6;
      if (Math.abs(g.position.z - npc.baseZ) > 14) npc.dir *= -1;
      g.rotation.y = npc.dir > 0 ? 0 : Math.PI;
    }
  }

  // --- per-frame ------------------------------------------------------------

  private update(dt: number) {
    this.time = (this.time + dt * 0.008) % 24; // slow cycle

    // Traffic lights.
    for (const t of this.traffic) {
      t.phase = (t.phase + dt * 0.4) % 6;
      const idx = t.phase < 2.4 ? 0 : t.phase < 3 ? 1 : 2;
      t.meshes.forEach((m, i) => {
        const on = i === idx;
        (m.material as THREE.MeshStandardMaterial).emissiveIntensity = on ? 1.5 : 0.05;
      });
    }

    // Day/night.
    const angle = ((this.time - 6) / 24) * Math.PI * 2; // noon at 12:00
    const daylight = Math.max(0, Math.sin(angle));
    const night = 1 - daylight;
    this.sun.position.set(Math.cos(angle) * 60, Math.max(5, Math.sin(angle) * 60) + 10, 25);
    this.sun.intensity = 0.6 + daylight * 2.4;
    this.ambient.intensity = 0.4 + daylight * 0.5;
    this.hemi.intensity = 0.35 + daylight * 0.55;

    const skyTop = new THREE.Color("#1b2b4f").lerp(new THREE.Color("#7ec8ff"), daylight);
    if (this.engine.scene.background instanceof THREE.Color) this.engine.scene.background.copy(skyTop);

    const winIntensity = 0.1 + night * 1.4;
    for (const m of this.windowMats) m.emissiveIntensity = winIntensity;
    for (const m of this.lampMats) m.emissiveIntensity = night * 1.6 + 0.15;

    // Collectible Pixos coins + wandering NPCs.
    this.updateCoins(dt);
    this.updateNPCs(dt);

    // Driving.
    if (this.driving) {
      this.updateDriving(dt);
      const seat = this.driving.entity.transform.position;
      const playerBody = this.player.entity.get<RigidBodyComponent>("rigidBody")?.body;
      if (playerBody) {
        // Freeze the hidden player on the ground beside the car.
        playerBody.setTranslation({ x: seat.x + 2.5, y: 0.97, z: seat.z }, true);
        playerBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
      }
      this.player.entity.transform.position.set(seat.x + 2.5, 0.97, seat.z);
      this.player.yaw = this.driving.yaw + Math.PI;
      this.player.facingYaw = this.driving.yaw;
      this.player.updateCameraManually(seat);
    } else {
      this.player.update(dt);
      const i = this.player.nearbyInteraction?.get<InteractionComponent>("interaction");
      this.hooks.onHud?.(i ? `E — ${i.label}` : null);
    }

    this.hooks.onState?.({ mode: this.driving ? "drive" : "walk", vehicleName: this.driving?.entity.name ?? null, time: this.clockLabel() });

    // Enter/exit vehicle (E key or interact button).
    if (this.player.keys?.has("e") || this.player.interactPressed) {
      if (this.driving) this.exitVehicle();
      else if (this.player.nearbyInteraction?.has("interaction")) {
        (this.player.nearbyInteraction.get<InteractionComponent>("interaction"))!.onInteract(this.engine);
      }
      this.player.consumeKey("e");
      this.player.interactPressed = false;
    }
  }

  private updateDriving(dt: number) {
    const v = this.driving!;
    const e = this.engine;
    const body = v.entity.get<RigidBodyComponent>("rigidBody")?.body;
    if (!body) return;

    const keys = this.player.keys ?? new Set<string>();
    const forward = (keys.has("w") || keys.has("arrowup") ? 1 : 0) - (keys.has("s") || keys.has("arrowdown") ? 1 : 0);
    const steer = (keys.has("d") || keys.has("arrowright") ? 1 : 0) - (keys.has("a") || keys.has("arrowleft") ? 1 : 0);

    const maxSpeed = keys.has("shift") ? 26 : 16;
    if (forward !== 0) v.speed += forward * dt * 14;
    else v.speed *= 0.94;
    v.speed = THREE.MathUtils.clamp(v.speed, -8, maxSpeed);

    v.yaw -= steer * dt * (v.speed === 0 ? 0 : 1.6);

    const dir = new THREE.Vector3(Math.sin(v.yaw), 0, Math.cos(v.yaw));
    body.setLinvel({ x: dir.x * v.speed, y: body.linvel().y, z: dir.z * v.speed }, true);
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), v.yaw);
    body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
    void e;
  }

  dispose() {
    this.player?.dispose();
  }
}
