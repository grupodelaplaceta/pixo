// ---------------------------------------------------------------------------
// AvatarFactory — builds a stylized, blocky 3D avatar from an AvatarConfig.
// Item ids resolve to colors through `resolveStyle` so the avatar matches the
// marketplace catalog without shipping image assets.
// ---------------------------------------------------------------------------

import * as THREE from "three";
import type { AvatarConfig } from "@/types";

export interface ItemStyle {
  color: string;
  accent: string;
  icon?: string;
  /** Optional data-URL texture (custom clothing designs). */
  texture?: string;
}

const defaults: Record<string, ItemStyle> = {
  default_shirt: { color: "#7c5cff", accent: "#00d4ff" },
  default_pants: { color: "#3b5bdb", accent: "#748ffc" },
  default_shoes: { color: "#222234", accent: "#ffffff" },
  default_hair: { color: "#7c5cff", accent: "#00d4ff" },
  face_smile: { color: "#1b1b2b", accent: "#ffffff" },
  face_neutral: { color: "#1b1b2b", accent: "#ffffff" },
  face_wink: { color: "#1b1b2b", accent: "#ffffff" },
};

export type StyleResolver = (itemId: string) => ItemStyle | null;

export const fallbackStyle: StyleResolver = (id) => defaults[id] ?? null;

function style(resolve: StyleResolver, id: string): ItemStyle {
  return resolve(id) ?? defaults[id] ?? { color: "#cccccc", accent: "#ffffff" };
}

function makeMat(color: string, emissive?: string, opts: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness: 0.62,
    metalness: 0.08,
    emissive: new THREE.Color(emissive ?? "#000000"),
    emissiveIntensity: emissive ? 0.55 : 0,
    ...opts,
  });
}

function loadTexture(dataUrl?: string | null): THREE.Texture | null {
  if (!dataUrl) return null;
  try {
    return new THREE.TextureLoader().load(dataUrl);
  } catch {
    return null;
  }
}

function applyTexture(mat: THREE.MeshStandardMaterial, texture: THREE.Texture | null | undefined): void {
  if (!texture) return;
  mat.map = texture;
  mat.color.set("#ffffff");
  mat.needsUpdate = true;
}

function box(w: number, h: number, d: number, color: string, emissive?: string): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), makeMat(color, emissive));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function sphere(r: number, color: string, emissive?: string): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 16), makeMat(color, emissive));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function cylinder(rt: number, rb: number, h: number, color: string, emissive?: string): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 20), makeMat(color, emissive));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function buildAvatarGroup(
  config: AvatarConfig,
  resolve: StyleResolver = fallbackStyle,
  textures?: { shirt?: THREE.Texture | null; pants?: THREE.Texture | null },
): THREE.Group {
  const group = new THREE.Group();
  group.name = "PIXO-Avatar";

  const skin = config.skinColor;
  const shirt = style(resolve, config.shirtId);
  const pants = style(resolve, config.pantsId);
  const shoes = style(resolve, config.shoesId);
  const hair = style(resolve, config.hairId);

  // --- Legs (pivot at hip so they can swing) ---
  const legGeo = new THREE.BoxGeometry(0.26, 0.7, 0.26);
  legGeo.translate(0, -0.35, 0);
  const legMat = makeMat(pants.color);
  applyTexture(legMat, textures?.pants ?? loadTexture(pants.texture));
  const legL = new THREE.Mesh(legGeo, legMat);
  legL.position.set(-0.18, 0.73, 0);
  legL.userData.part = "legL";
  const legR = new THREE.Mesh(legGeo, legMat);
  legR.position.set(0.18, 0.73, 0);
  legR.userData.part = "legR";
  group.add(legL, legR);

  // --- Shoes (children of the legs so they follow the walk animation) ---
  const shoe = box(0.3, 0.18, 0.46, shoes.color, shoes.accent === "#ffffff" ? undefined : shoes.accent);
  const shoeL = shoe.clone();
  shoeL.position.set(0, -0.64, 0.06);
  legL.add(shoeL);
  const shoeR = shoe.clone();
  shoeR.position.set(0, -0.64, 0.06);
  legR.add(shoeR);

  // --- Torso ---
  const torsoMat = makeMat(shirt.color);
  const shirtTexture = textures?.shirt ?? loadTexture(shirt.texture);
  applyTexture(torsoMat, shirtTexture);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.82, 0.42), torsoMat);
  torso.position.set(0, 1.1, 0);
  torso.userData.part = "torso";
  group.add(torso);
  if (!shirtTexture) {
    const stripe = box(0.79, 0.13, 0.43, shirt.accent);
    stripe.position.set(0, 1.26, 0);
    group.add(stripe);
  }

  // --- Arms (pivot at shoulder so they can swing) ---
  const armGeo = new THREE.BoxGeometry(0.24, 0.72, 0.26);
  armGeo.translate(0, -0.36, 0);
  const armMat = makeMat(shirt.color);
  const armL = new THREE.Mesh(armGeo, armMat);
  armL.position.set(-0.53, 1.44, 0);
  armL.userData.part = "armL";
  const armR = new THREE.Mesh(armGeo, armMat);
  armR.position.set(0.53, 1.44, 0);
  armR.userData.part = "armR";
  group.add(armL, armR);

  // --- Hands (children of the arms so they follow the swing) ---
  const hand = box(0.2, 0.18, 0.2, skin);
  const handL = hand.clone();
  handL.position.set(0, -0.79, 0);
  armL.add(handL);
  const handR = hand.clone();
  handR.position.set(0, -0.79, 0);
  armR.add(handR);

  // --- Head ---
  const headShape = config.headShape;
  const headY = 1.84;
  let head: THREE.Mesh;
  let headR: number;
  if (headShape === "blocky") {
    head = box(0.6, 0.58, 0.6, skin);
    head.position.set(0, headY, 0);
    headR = 0.3;
  } else {
    head = sphere(0.36, skin);
    head.position.set(0, headY, 0);
    if (headShape === "slim") head.scale.set(0.9, 1, 1.05);
    headR = 0.36;
  }
  group.add(head);
  head.userData.part = "head";

  // --- Neck ---
  const neck = cylinder(0.1, 0.12, 0.16, skin);
  neck.position.set(0, 1.52, 0);
  group.add(neck);

  // --- Face ---
  addFace(group, config.faceId, headShape, headY, headR);

  // --- Hair ---
  addHair(group, hair, headShape, headY, headR);

  // --- Hat ---
  if (config.hatId) {
    const hat = style(resolve, config.hatId);
    addHat(group, hat, headY, headR, headShape);
  }

  // --- Accessories ---
  for (const id of config.accessoryIds) {
    const acc = style(resolve, id);
    if (acc.icon === "🕶️" || id.includes("glasses")) {
      addGlasses(group, acc.color, headY, headR, headShape);
    } else if (id.includes("backpack") || acc.icon === "🤖") {
      const pack = box(0.44, 0.52, 0.24, acc.color, acc.accent);
      pack.position.set(0, 1.18, -0.38);
      group.add(pack);
      const strapL = box(0.08, 0.4, 0.05, "#1b1b2b");
      strapL.position.set(-0.28, 1.2, -0.24);
      const strapR = strapL.clone();
      strapR.position.x = 0.28;
      group.add(strapL, strapR);
    } else if (id.includes("wings") || acc.icon === "🪽") {
      addWings(group, acc.color);
    } else if (acc.icon === "🧢" || id.includes("cap")) {
      addHat(group, acc, headY, headR, headShape);
    }
  }

  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      if (o.userData.part === "face") {
        o.castShadow = false;
        o.receiveShadow = false;
      }
    }
  });

  return group;
}

function addFace(group: THREE.Group, faceId: string, headShape: string, headY: number, headR: number) {
  const blocky = headShape === "blocky";
  const texture = makeFaceTexture(faceId);
  const w = blocky ? 0.44 : headR * 1.12;
  const h = w * 0.6;
  const z = blocky ? 0.315 : headR + 0.012;
  const mat = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  face.position.set(0, headY + (blocky ? 0.02 : 0.03), z);
  face.renderOrder = 1;
  face.userData.part = "face";
  group.add(face);
}

// Draws a Roblox-style 2D face decal onto a transparent canvas texture.
function makeFaceTexture(faceId: string): THREE.CanvasTexture {
  if (typeof document === "undefined") {
    return new THREE.Texture() as THREE.CanvasTexture;
  }
  const w = 256;
  const h = 160;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return new THREE.CanvasTexture(c);
  ctx.clearRect(0, 0, w, h);

  const cx = w / 2;
  const eyeY = h * 0.42;
  const eyeDX = w * 0.16;
  const eyeR = w * 0.052;

  const drawEye = (x: number, wink = false) => {
    if (wink) {
      ctx.strokeStyle = "#1a1a24";
      ctx.lineWidth = Math.max(2, w * 0.016);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(x, eyeY, eyeR, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
      return;
    }
    // sclera
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(x, eyeY, eyeR, 0, Math.PI * 2);
    ctx.fill();
    // outline
    ctx.strokeStyle = "#1a1a24";
    ctx.lineWidth = Math.max(2, w * 0.01);
    ctx.beginPath();
    ctx.arc(x, eyeY, eyeR, 0, Math.PI * 2);
    ctx.stroke();
    // pupil
    ctx.fillStyle = "#1a1a24";
    ctx.beginPath();
    ctx.arc(x, eyeY, eyeR * 0.48, 0, Math.PI * 2);
    ctx.fill();
    // glint
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(x - eyeR * 0.2, eyeY - eyeR * 0.24, eyeR * 0.18, 0, Math.PI * 2);
    ctx.fill();
  };

  drawEye(cx - eyeDX, faceId === "face_wink");
  drawEye(cx + eyeDX, false);

  // brows
  ctx.strokeStyle = "#1a1a24";
  ctx.lineWidth = Math.max(2, w * 0.018);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - eyeDX - eyeR * 0.7, eyeY - eyeR * 1.7);
  ctx.lineTo(cx - eyeDX + eyeR * 0.7, eyeY - eyeR * 1.3);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + eyeDX - eyeR * 0.7, eyeY - eyeR * 1.3);
  ctx.lineTo(cx + eyeDX + eyeR * 0.7, eyeY - eyeR * 1.7);
  ctx.stroke();

  // mouth
  const my = h * 0.72;
  ctx.strokeStyle = "#a0505a";
  ctx.lineWidth = Math.max(2, w * 0.02);
  ctx.lineCap = "round";
  if (faceId === "face_neutral") {
    ctx.beginPath();
    ctx.moveTo(cx - eyeR * 0.9, my);
    ctx.lineTo(cx + eyeR * 0.9, my);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(cx, my - eyeR * 0.5, eyeR * 0.95, Math.PI * 0.12, Math.PI * 0.88);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function addHair(group: THREE.Group, hair: ItemStyle, headShape: string, headY: number, headR: number) {
  const color = hair.color;
  if (headShape === "blocky") {
    const top = box(0.64, 0.16, 0.64, color);
    top.position.set(0, headY + 0.34, 0);
    group.add(top);
    const fringe = box(0.6, 0.18, 0.06, hair.accent);
    fringe.position.set(0, headY + 0.08, 0.3);
    group.add(fringe);
    return;
  }
  // Rounded hair: a hemisphere cap + swept fringe.
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(headR + 0.035, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    makeMat(color),
  );
  cap.position.set(0, headY + 0.03, 0);
  cap.castShadow = true;
  group.add(cap);
  const fringe = box(0.42, 0.16, 0.08, color);
  fringe.position.set(0, headY + 0.14, headR * 0.92);
  fringe.rotation.x = -0.2;
  group.add(fringe);
  // side swoops
  const side = box(0.06, 0.26, 0.2, hair.accent);
  const sideL = side.clone();
  sideL.position.set(-headR - 0.01, headY - 0.04, 0.02);
  const sideR = side.clone();
  sideR.position.set(headR + 0.01, headY - 0.04, 0.02);
  group.add(sideL, sideR);
}

function addHat(group: THREE.Group, hat: ItemStyle, headY: number, headR: number, headShape: string) {
  const topY = headShape === "blocky" ? headY + 0.4 : headY + 0.3;
  const crown = cylinder(0.4, 0.42, 0.24, hat.color);
  crown.position.set(0, topY, 0);
  group.add(crown);
  const brim = cylinder(0.66, 0.68, 0.06, hat.accent);
  brim.position.set(0, topY - 0.1, 0);
  group.add(brim);
}

function addGlasses(group: THREE.Group, color: string, headY: number, headR: number, headShape: string) {
  const z = headShape === "blocky" ? 0.34 : headR * 0.94;
  const ringGeo = new THREE.TorusGeometry(0.11, 0.025, 10, 20);
  const mat = makeMat(color, color);
  const l = new THREE.Mesh(ringGeo, mat);
  l.position.set(-0.14, headY + 0.03, z);
  const r = new THREE.Mesh(ringGeo, mat);
  r.position.set(0.14, headY + 0.03, z);
  const bridge = box(0.08, 0.03, 0.03, color);
  bridge.position.set(0, headY + 0.03, z);
  group.add(l, r, bridge);
}

function addWings(group: THREE.Group, color: string) {
  const mat = makeMat(color, color);
  const wingGeo = new THREE.BoxGeometry(0.2, 0.66, 0.05);
  const wl = new THREE.Mesh(wingGeo, mat);
  wl.position.set(-0.44, 1.3, -0.3);
  wl.rotation.z = 0.4;
  wl.castShadow = true;
  const wr = new THREE.Mesh(wingGeo, mat);
  wr.position.set(0.44, 1.3, -0.3);
  wr.rotation.z = -0.4;
  wr.castShadow = true;
  group.add(wl, wr);
}
