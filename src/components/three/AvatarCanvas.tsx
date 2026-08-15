"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { AvatarConfig } from "@/types";
import { buildAvatarGroup, type StyleResolver } from "@/lib/engine/core/AvatarFactory";

export function AvatarCanvas({
  config,
  styleResolver,
  autoRotate = true,
  className,
  revision = 0,
  framing = "full",
  interactive = true,
  shirtTexture,
  pantsTexture,
}: {
  config: AvatarConfig;
  styleResolver?: StyleResolver;
  autoRotate?: boolean;
  className?: string;
  // Bump to rebuild only the avatar mesh — the WebGL context stays alive.
  revision?: number;
  framing?: "full" | "bust";
  interactive?: boolean;
  shirtTexture?: THREE.Texture | null;
  pantsTexture?: THREE.Texture | null;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const configRef = useRef(config);
  const resolverRef = useRef(styleResolver);
  const autoRotateRef = useRef(autoRotate);
  const interactiveRef = useRef(interactive);
  const shirtTextureRef = useRef(shirtTexture);
  const pantsTextureRef = useRef(pantsTexture);
  configRef.current = config;
  resolverRef.current = styleResolver;
  autoRotateRef.current = autoRotate;
  interactiveRef.current = interactive;
  shirtTextureRef.current = shirtTexture;
  pantsTextureRef.current = pantsTexture;

  const sceneRef = useRef<THREE.Scene | null>(null);
  const avatarRef = useRef<THREE.Group | null>(null);
  const targetRotRef = useRef(0);
  const draggingRef = useRef(false);

  // --- renderer + scene + lights + loop (created once) ----------------------
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    if (framing === "bust") {
      camera.position.set(0, 1.7, 3.4);
      camera.lookAt(0, 1.45, 0);
    } else {
      camera.position.set(0, 2.3, 6.2);
      camera.lookAt(0, 1.05, 0); // aim at the torso
    }

    const key = new THREE.DirectionalLight("#ffffff", 2.6);
    key.position.set(4, 6, 5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    scene.add(key);
    const rim = new THREE.DirectionalLight("#7c5cff", 1.6);
    rim.position.set(-4, 2, -3);
    scene.add(rim);
    const fill = new THREE.DirectionalLight("#00d4ff", 0.9);
    fill.position.set(0, 1, -5);
    scene.add(fill);
    scene.add(new THREE.AmbientLight("#8899cc", 0.7));

    const platform = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1, 2.3, 0.3, 48),
      new THREE.MeshStandardMaterial({ color: "#141422", roughness: 0.4, metalness: 0.3 }),
    );
    platform.position.y = -1.1;
    platform.receiveShadow = true;
    scene.add(platform);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.32, 2.42, 64),
      new THREE.MeshStandardMaterial({ color: "#7c5cff", emissive: "#7c5cff", emissiveIntensity: 0.9, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -0.94;
    scene.add(ring);

    let lastX = 0;
    const onPointerDown = (e: PointerEvent) => {
      if (!interactiveRef.current) return;
      draggingRef.current = true;
      lastX = e.clientX;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!draggingRef.current) return;
      targetRotRef.current += (e.clientX - lastX) * 0.01;
      lastX = e.clientX;
    };
    const onPointerUp = () => (draggingRef.current = false);

    container.style.touchAction = "pan-y";
    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);

    let raf = 0;
    let disposed = false;
    const clock = new THREE.Clock();
    const loop = () => {
      if (disposed) return;
      raf = requestAnimationFrame(loop);
      const dt = clock.getDelta();
      if (autoRotateRef.current && !draggingRef.current) targetRotRef.current += dt * 0.5;
      const avatar = avatarRef.current;
      if (avatar) avatar.rotation.y = targetRotRef.current;
      renderer.render(scene, camera);
    };
    loop();

    const resize = () => {
      const w = container.clientWidth || 300;
      const h = container.clientHeight || 300;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      const avatar = avatarRef.current;
      if (avatar) {
        scene.remove(avatar);
        disposeGroup(avatar);
        avatarRef.current = null;
      }
      sceneRef.current = null;
      renderer.dispose();
      container.removeChild(renderer.domElement);
    };
  }, []);

  // --- rebuild only the avatar mesh on revision change ----------------------
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    const old = avatarRef.current;
    if (old) {
      scene.remove(old);
      disposeGroup(old);
    }
    const group = buildAvatarGroup(configRef.current, resolverRef.current, {
      shirt: shirtTextureRef.current,
      pants: pantsTextureRef.current,
    });
    avatarRef.current = group;
    scene.add(group);
  }, [revision]);

  return <div ref={containerRef} className={className ?? "h-full w-full"} />;
}

function disposeGroup(group: THREE.Group): void {
  group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
  });
}
