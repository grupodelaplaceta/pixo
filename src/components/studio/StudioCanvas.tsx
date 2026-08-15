"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { SceneNode, StudioPrimitive } from "@/types";

export type StudioTool = "select" | "move" | "rotate" | "scale";

interface StudioCanvasProps {
  nodes: SceneNode[];
  selectedId: string | null;
  tool: StudioTool;
  snap?: boolean;
  onSelect: (id: string | null) => void;
  onNodeChange: (id: string, patch: Partial<SceneNode>) => void;
}

// Lightweight WebGL viewport for PIXO Studio. Plain Three.js, custom orbit.
export function StudioCanvas({ nodes, selectedId, tool, snap = false, onSelect, onNodeChange }: StudioCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const propsRef = useRef({ nodes, selectedId, tool, snap, onSelect, onNodeChange });
  propsRef.current = { nodes, selectedId, tool, snap, onSelect, onNodeChange };

  const objectsRef = useRef<Map<string, THREE.Object3D>>(new Map());
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const selectedRef = useRef<string | null>(null);

  // --- scene bootstrap ------------------------------------------------------
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#0d0d18");
    scene.fog = new THREE.Fog("#0d0d18", 60, 220);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 500);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const hemi = new THREE.HemisphereLight("#aaccff", "#222233", 0.9);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight("#ffffff", 2.2);
    sun.position.set(20, 30, 15);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -60;
    sun.shadow.camera.right = 60;
    sun.shadow.camera.top = 60;
    sun.shadow.camera.bottom = -60;
    sun.shadow.camera.far = 200;
    scene.add(sun);
    scene.add(sun.target);

    const grid = new THREE.GridHelper(200, 80, "#2b2b40", "#1a1a2b");
    scene.add(grid);

    // Orbit state
    const orbit = { theta: 0.9, phi: 1.1, radius: 22, target: new THREE.Vector3(0, 2, 0) };

    let dragging = false;
    let panning = false;
    let dragObject: THREE.Object3D | null = null;
    let dragNodeId: string | null = null;
    let startX = 0;
    let startY = 0;
    let startValue: { position: THREE.Vector3; rotation: THREE.Euler; scale: number };

    const setCamera = () => {
      camera.position.set(
        orbit.target.x + orbit.radius * Math.sin(orbit.phi) * Math.sin(orbit.theta),
        orbit.target.y + orbit.radius * Math.cos(orbit.phi),
        orbit.target.z + orbit.radius * Math.sin(orbit.phi) * Math.cos(orbit.theta),
      );
      camera.lookAt(orbit.target);
    };
    setCamera();

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    function pickObject(e: PointerEvent): { id: string; object: THREE.Object3D } | null {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects([...objectsRef.current.values()], true);
      if (hits.length === 0) return null;
      let obj: THREE.Object3D = hits[0].object;
      while (obj && !obj.userData.nodeId) obj = obj.parent as THREE.Object3D;
      if (!obj) return null;
      return { id: obj.userData.nodeId as string, object: obj };
    }

    const onPointerDown = (e: PointerEvent) => {
      if (e.button === 2) {
        panning = true;
        startX = e.clientX;
        startY = e.clientY;
        return;
      }
      if (e.button !== 0) return;
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;

      const hit = pickObject(e);
      if (hit) {
        propsRef.current.onSelect(hit.id);
        selectedRef.current = hit.id;
        dragNodeId = hit.id;
        dragObject = hit.object;
        const t = propsRef.current.tool;
        if (t === "move" || t === "rotate" || t === "scale") {
          startValue = {
            position: hit.object.position.clone(),
            rotation: hit.object.rotation.clone(),
            scale: hit.object.scale.x,
          };
        } else {
          dragNodeId = null;
          dragObject = null;
        }
      } else {
        propsRef.current.onSelect(null);
        selectedRef.current = null;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;

      if (panning) {
        // Pan the view with right-drag.
        const scale = orbit.radius * 0.0016;
        const fwd = new THREE.Vector3();
        camera.getWorldDirection(fwd);
        const camRight = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
        const camUp = new THREE.Vector3().crossVectors(camRight, fwd).normalize();
        orbit.target.addScaledVector(camRight, -dx * scale);
        orbit.target.addScaledVector(camUp, dy * scale);
        startX = e.clientX;
        startY = e.clientY;
        setCamera();
        return;
      }

      if (dragging && dragObject && dragNodeId && dragObject.userData.nodeId) {
        const t = propsRef.current.tool;
        if (t === "move") {
          // Drag on a horizontal plane at the object's current height.
          const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -startValue.position.y);
          const ray = raycasterForPointer(e);
          const pt = new THREE.Vector3();
          if (ray.ray.intersectPlane(plane, pt)) {
            const snapOn = propsRef.current.snap;
            const x = snapOn ? Math.round(pt.x * 2) / 2 : pt.x;
            const z = snapOn ? Math.round(pt.z * 2) / 2 : pt.z;
            dragObject.position.set(x, startValue.position.y, z);
            propsRef.current.onNodeChange(dragNodeId, { position: [x, startValue.position.y, z] });
          }
        } else if (t === "rotate") {
          const rot = startValue.rotation.y + dx * 0.01;
          dragObject.rotation.y = rot;
          propsRef.current.onNodeChange(dragNodeId, { rotation: [startValue.rotation.x, rot, startValue.rotation.z] });
        } else if (t === "scale") {
          const s = Math.max(0.1, startValue.scale * (1 + dy * 0.01));
          dragObject.scale.setScalar(s);
          propsRef.current.onNodeChange(dragNodeId, { scale: [s, s, s] });
        }
        return;
      }

      if (dragging) {
        // Orbit camera.
        orbit.theta -= dx * 0.006;
        orbit.phi = THREE.MathUtils.clamp(orbit.phi - dy * 0.006, 0.15, 2.6);
        setCamera();
      }
    };

    function raycasterForPointer(e: PointerEvent) {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      return raycaster;
    }

    const onPointerUp = (e: PointerEvent) => {
      dragging = false;
      panning = false;
      dragObject = null;
      dragNodeId = null;
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      orbit.radius = THREE.MathUtils.clamp(orbit.radius * (1 + e.deltaY * 0.001), 4, 120);
      setCamera();
    };

    // Focus the camera on the selected object (F key).
    const focusSelected = () => {
      const sel = selectedRef.current;
      const obj = sel ? objectsRef.current.get(sel) : null;
      if (!obj) return;
      const p = new THREE.Vector3();
      obj.getWorldPosition(p);
      orbit.target.lerp(p, 0.6);
      orbit.radius = 6;
      setCamera();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.key.toLowerCase() === "f") {
        e.preventDefault();
        focusSelected();
      }
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    renderer.domElement.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKeyDown);

    // Reconcile scene graph whenever nodes change.
    const reconcile = () => {
      const map = objectsRef.current;
      const seen = new Set<string>();
      for (const node of propsRef.current.nodes) {
        seen.add(node.id);
        let obj = map.get(node.id);
        if (!obj) {
          obj = createNodeObject(node);
          obj.userData.nodeId = node.id;
          map.set(node.id, obj);
          scene.add(obj);
        }
        applyNodeTransform(obj, node);
      }
      for (const [id, obj] of map) {
        if (!seen.has(id)) {
          scene.remove(obj);
          disposeObject(obj);
          map.delete(id);
        }
      }
    };
    reconcile();

    const highlightSelected = () => {
      const sel = selectedRef.current;
      for (const [id, obj] of objectsRef.current) {
        obj.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (mesh.isMesh) {
            const mat = mesh.material as THREE.MeshStandardMaterial;
            if (mat.emissive) {
              mat.emissive.set(id === sel ? "#7c5cff" : "#000000");
              mat.emissiveIntensity = id === sel ? 0.5 : 0;
            }
          }
        });
      }
    };

    let raf = 0;
    let disposed = false;
    const loop = () => {
      if (disposed) return;
      raf = requestAnimationFrame(loop);
      reconcile(); // cheap for demo-scale scenes
      highlightSelected();
      renderer.render(scene, camera);
    };
    loop();

    const resize = () => {
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 500;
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
      renderer.domElement.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKeyDown);
      objectsRef.current.clear();
      renderer.dispose();
      container.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={containerRef} className="h-full w-full" />;
}

// --- node -> three ----------------------------------------------------------

function createNodeObject(node: SceneNode): THREE.Object3D {
  const color = new THREE.Color(node.color);
  switch (node.kind) {
    case "cube":
    case "model":
    case "terrain": {
      const geo = new THREE.BoxGeometry(1, 1, 1);
      const mat = standardMat(color);
      const mesh = new THREE.Mesh(geo, mat);
      if (node.kind !== "model") {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      } else {
        mat.opacity = 0.35;
        mat.transparent = true;
      }
      return mesh;
    }
    case "sphere": {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.5, 24, 18), standardMat(color));
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    }
    case "cylinder": {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 24), standardMat(color));
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    }
    case "plane": {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), standardMat(color));
      mesh.rotation.x = -Math.PI / 2;
      mesh.receiveShadow = true;
      return mesh;
    }
    case "spawn": {
      const group = new THREE.Group();
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1, 0.08, 8, 32),
        new THREE.MeshStandardMaterial({ color: "#00d4ff", emissive: "#00d4ff", emissiveIntensity: 1.2 }),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.05;
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.05, 2, 8),
        new THREE.MeshStandardMaterial({ color: "#00d4ff", emissive: "#00d4ff", emissiveIntensity: 0.8 }),
      );
      pillar.position.y = 1;
      group.add(ring, pillar);
      return group;
    }
    case "light": {
      const group = new THREE.Group();
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.4, 16, 12),
        new THREE.MeshStandardMaterial({ color: "#ffd27d", emissive: "#ffd27d", emissiveIntensity: 1.4 }),
      );
      group.add(bulb);
      return group;
    }
    case "camera": {
      const group = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.9), standardMat(color));
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.4, 16), standardMat(new THREE.Color("#141414")));
      lens.rotation.x = Math.PI / 2;
      lens.position.z = 0.6;
      group.add(body, lens);
      return group;
    }
    default:
      return new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), standardMat(color));
  }
}

function standardMat(color: THREE.Color): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.15 });
}

const colorableKinds = new Set<SceneNode["kind"]>(["cube", "sphere", "cylinder", "plane", "terrain", "model", "camera"]);

function applyNodeTransform(obj: THREE.Object3D, node: SceneNode): void {
  obj.position.set(node.position[0], node.position[1], node.position[2]);
  obj.rotation.set(node.rotation[0], node.rotation[1], node.rotation[2]);
  obj.scale.set(node.scale[0], node.scale[1], node.scale[2]);
  if (colorableKinds.has(node.kind) && (obj as THREE.Mesh).isMesh) {
    const mat = (obj as THREE.Mesh).material as THREE.MeshStandardMaterial;
    // Always repaint base color; the selection highlight is re-applied
    // afterwards by the render loop.
    if (mat?.color) mat.color.set(node.color);
  }
}

function disposeObject(obj: THREE.Object3D): void {
  obj.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
  });
}

export function nodeKindLabel(kind: StudioPrimitive): string {
  const labels: Record<StudioPrimitive, string> = {
    cube: "Cube",
    sphere: "Sphere",
    cylinder: "Cylinder",
    plane: "Plane",
    spawn: "Spawn",
    light: "Light",
    camera: "Camera",
    terrain: "Terrain",
    model: "Model",
  };
  return labels[kind];
}
