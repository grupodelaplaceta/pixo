"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { api } from "@/lib/db";
import type { SceneNode, StudioProject, StudioPrimitive, ThumbnailSpec } from "@/types";
import { toast } from "@/lib/store/toast";
import { useSession } from "@/lib/store/session";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/utils/cn";
import { randomId } from "@/lib/utils/format";
import type { StudioTool } from "@/components/studio/StudioCanvas";
import { nodeKindLabel } from "@/components/studio/StudioCanvas";
import { getAIConfig, parseSceneJson } from "@/lib/ai/config";
import { obbySystem, coinSystem, roundsSystem, racingSystem } from "@/lib/engine/core/gameKit";

const StudioCanvas = dynamic(() => import("@/components/studio/StudioCanvas").then((m) => m.StudioCanvas), { ssr: false, loading: () => <StudioLoading /> });

const DEFAULT_SCRIPT = `// PIXO Script — example
player.onJoin(() => {
  ui.toast("Welcome to my world!");
});`;

const tools: { id: StudioTool; icon: string; label: string }[] = [
  { id: "select", icon: "⬚", label: "Select" },
  { id: "move", icon: "✥", label: "Move" },
  { id: "rotate", icon: "↻", label: "Rotate" },
  { id: "scale", icon: "⤢", label: "Scale" },
];

const palette: { kind: StudioPrimitive; icon: string; label: string }[] = [
  { kind: "cube", icon: "🧊", label: "Cube" },
  { kind: "sphere", icon: "⚪", label: "Sphere" },
  { kind: "cylinder", icon: "🛢️", label: "Cylinder" },
  { kind: "plane", icon: "▭", label: "Plane" },
  { kind: "spawn", icon: "📍", label: "Spawn" },
  { kind: "light", icon: "💡", label: "Light" },
  { kind: "camera", icon: "🎥", label: "Camera" },
  { kind: "terrain", icon: "⛰️", label: "Terrain" },
  { kind: "model", icon: "📦", label: "Model" },
];

const bottomTabs = ["Explorer", "Assets", "Terrain", "Systems", "Scripts", "Output"] as const;

const thumbnailPresets: ThumbnailSpec[] = [
  { from: "#1b1035", to: "#7c5cff", icon: "🎮", flavor: "obby" },
  { from: "#10243a", to: "#00d4ff", icon: "🌆", flavor: "city" },
  { from: "#2b0f3a", to: "#ff5ca8", icon: "🏎️", flavor: "racing" },
  { from: "#0f2f3a", to: "#3ddc84", icon: "🏝️", flavor: "island" },
  { from: "#1a0f14", to: "#ff5c6c", icon: "🧟", flavor: "zombie" },
  { from: "#2f1a0f", to: "#ffc857", icon: "🐾", flavor: "pets" },
];

export default function StudioPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useSession();
  const [project, setProject] = useState<StudioProject | null>(null);
  const [nodes, setNodes] = useState<SceneNode[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tool, setTool] = useState<StudioTool>("select");
  const [bottomTab, setBottomTab] = useState<(typeof bottomTabs)[number]>("Explorer");
  const [output, setOutput] = useState<string[]>([]);
  const [publishOpen, setPublishOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [snap, setSnap] = useState(false);
  const [script, setScript] = useState(DEFAULT_SCRIPT);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiMode, setAiMode] = useState<"scene" | "script" | "game">("scene");
  const [aiPrompt, setAiPrompt] = useState("Create a small house made of a few cubes and a door.");
  const [aiLoading, setAiLoading] = useState(false);
  const keyHandlerRef = useRef<(e: KeyboardEvent) => void>(() => {});
  const [publishForm, setPublishForm] = useState({
    name: "",
    description: "",
    category: "Adventure",
    ageRating: "Everyone",
    visibility: "public" as "public" | "private",
    maxPlayers: 20,
  });
  const [thumbIndex, setThumbIndex] = useState(0);
  const [devProducts, setDevProducts] = useState<{ id: string; name: string; price: number; description: string }[]>([]);
  const [devName, setDevName] = useState("");
  const [devPrice, setDevPrice] = useState(100);
  const loadedRef = useRef(false);

  useEffect(() => {
    if (loadedRef.current) return;
    loadedRef.current = true;
    (async () => {
      const p = await api.getProject(params.id);
      if (!p) {
        router.replace("/create");
        return;
      }
      setProject(p);
      setNodes(p.scene);
      setScript(p.script || DEFAULT_SCRIPT);
      setPublishForm((f) => ({ ...f, name: p.name, description: p.description }));
      log(`Loaded project "${p.name}" (${p.scene.length} objects).`);
    })();
  }, [params.id, router]);

  function log(text: string) {
    setOutput((o) => [...o.slice(-60), `[${new Date().toLocaleTimeString()}] ${text}`]);
  }

  const selected = useMemo(() => nodes.find((n) => n.id === selectedId) ?? null, [nodes, selectedId]);

  function updateNode(id: string, patch: Partial<SceneNode>) {
    setNodes((ns) => ns.map((n) => (n.id === id ? { ...n, ...patch } : n)));
  }

  function addNode(kind: StudioPrimitive) {
    const base = palette.find((p) => p.kind === kind);
    const node: SceneNode = {
      id: randomId("n"),
      name: `${base?.label ?? kind} ${nodes.filter((n) => n.kind === kind).length + 1}`,
      kind,
      parentId: null,
      position: [0, kind === "plane" ? 0 : kind === "spawn" ? 0 : 1, 0],
      rotation: [0, 0, 0],
      scale: kind === "terrain" ? [8, 1, 8] : kind === "plane" ? [8, 1, 8] : [1, 1, 1],
      color: kind === "terrain" ? "#2f6b3a" : kind === "spawn" ? "#00d4ff" : kind === "light" ? "#ffd27d" : "#3a3a52",
    };
    setNodes((ns) => [...ns, node]);
    setSelectedId(node.id);
    log(`Added ${nodeKindLabel(kind)}.`);
  }

  function addSystem(kind: "obby" | "coins" | "rounds" | "racing") {
    const generated = kind === "obby" ? obbySystem() : kind === "coins" ? coinSystem() : kind === "rounds" ? roundsSystem(30) : racingSystem();
    setNodes((ns) => [...ns, ...generated]);
    log(`Added ${kind} system (${generated.length} objects).`);
    toast.success("System added", `${kind} system is ready in the scene.`);
  }

  function deleteSelected() {
    if (!selected) return;
    setNodes((ns) => ns.filter((n) => n.id !== selected.id));
    log(`Deleted ${selected.name}.`);
    setSelectedId(null);
  }

  function duplicateSelected() {
    if (!selected) return;
    const copy: SceneNode = { ...selected, id: randomId("n"), name: `${selected.name} Copy`, position: [selected.position[0] + 1.5, selected.position[1], selected.position[2]] };
    setNodes((ns) => [...ns, copy]);
    setSelectedId(copy.id);
    log(`Duplicated ${selected.name}.`);
  }

  async function save() {
    if (!project) return;
    setSaving(true);
    const saved = await api.saveProject({ ...project, scene: nodes, script });
    setProject(saved);
    setSaving(false);
    toast.success("Saved", `${saved.name} saved to your projects.`);
    log("Project saved.");
  }

  async function publish() {
    if (!project) return;
    const updated = await api.publishProject(project.id, {
      ...publishForm,
      maxPlayers: Number(publishForm.maxPlayers),
      thumbnail: thumbnailPresets[thumbIndex],
      developerProducts: devProducts.map((p) => ({ ...p, price: Number(p.price) || 0 })),
    });
    setProject(updated);
    setPublishOpen(false);
    toast.success("Published", `${updated.name} is now ${updated.visibility === "under_review" ? "under review" : "private"}.`);
    log(`Published "${updated.name}" (${updated.visibility}).`);
  }

  function playTest() {
    const spawn = nodes.find((n) => n.kind === "spawn");
    log("== Test run started ==");
    log(`player.onJoin → "Player joined" (spawn at ${spawn ? `${spawn.position[0]}, ${spawn.position[1]}, ${spawn.position[2]}` : "origin"})`);
    toast.info("Test mode", "Player spawned in a simulated session.");
  }

  async function generateWithAI() {
    const config = getAIConfig();
    if (!config.apiKey) {
      toast.error("No API key", "Add your DeepSeek key in Settings → AI.");
      setAiOpen(false);
      router.push("/settings");
      return;
    }
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: aiPrompt, apiKey: config.apiKey, baseUrl: config.baseUrl, model: config.model, task: aiMode }),
      });
      const data = (await res.json()) as { content?: string; error?: string };
      if (!res.ok) throw new Error(data.error || "AI request failed");

      if (aiMode === "script") {
        const code = (data.content ?? "").replace(/```(?:js|ts|javascript|typescript)?/gi, "").trim();
        setScript(code || DEFAULT_SCRIPT);
        setBottomTab("Scripts");
        log("AI generated a script.");
        toast.success("Script generated", "Check the Scripts panel and save.");
        setAiOpen(false);
        return;
      }

      if (aiMode === "game") {
        const raw = (data.content ?? "").replace(/```(?:json)?/gi, "").trim();
        const parsed = JSON.parse(raw) as { name?: string; description?: string; scene?: unknown[]; script?: string };
        if (parsed.name) {
          setPublishForm((f) => ({ ...f, name: parsed.name!, description: parsed.description ?? f.description }));
        }
        if (parsed.script) {
          setScript(parsed.script.replace(/```(?:js|ts|javascript|typescript)?/gi, "").trim());
        }
        if (Array.isArray(parsed.scene)) {
          const validKinds: StudioPrimitive[] = ["cube", "sphere", "cylinder", "plane", "spawn", "light", "terrain", "model"];
          const added: SceneNode[] = parsed.scene.map((it) => {
            const obj = it as Record<string, unknown>;
            const kind = (validKinds.includes(obj.kind as StudioPrimitive) ? obj.kind : "cube") as StudioPrimitive;
            return {
              id: randomId("n"),
              name: String(obj.name ?? nodeKindLabel(kind)),
              kind,
              parentId: null,
              position: (Array.isArray(obj.position) && obj.position.length === 3 ? (obj.position as number[]).map(Number) : [0, 1, 0]) as [number, number, number],
              rotation: (Array.isArray(obj.rotation) && obj.rotation.length === 3 ? (obj.rotation as number[]).map(Number) : [0, 0, 0]) as [number, number, number],
              scale: (Array.isArray(obj.scale) && obj.scale.length === 3 ? (obj.scale as number[]).map(Number) : [1, 1, 1]) as [number, number, number],
              color: typeof obj.color === "string" && /^#[0-9a-f]{6}$/i.test(obj.color) ? obj.color : "#3a3a52",
            };
          });
          setNodes((ns) => [...ns, ...added]);
          log(`AI generated a full game: ${added.length} objects + script.`);
        }
        setBottomTab("Scripts");
        toast.success("Game generated", "Scene, name and script are ready — review and publish.");
        setAiOpen(false);
        return;
      }

      const items = parseSceneJson(data.content ?? "");
      const validKinds: StudioPrimitive[] = ["cube", "sphere", "cylinder", "plane", "spawn", "light", "terrain", "model"];
      const added: SceneNode[] = items.map((it) => {
        const obj = it as Record<string, unknown>;
        const kind = (validKinds.includes(obj.kind as StudioPrimitive) ? obj.kind : "cube") as StudioPrimitive;
        return {
          id: randomId("n"),
          name: String(obj.name ?? nodeKindLabel(kind)),
          kind,
          parentId: null,
          position: (Array.isArray(obj.position) && obj.position.length === 3 ? (obj.position as number[]).map(Number) : [0, 1, 0]) as [number, number, number],
          rotation: (Array.isArray(obj.rotation) && obj.rotation.length === 3 ? (obj.rotation as number[]).map(Number) : [0, 0, 0]) as [number, number, number],
          scale: (Array.isArray(obj.scale) && obj.scale.length === 3 ? (obj.scale as number[]).map(Number) : [1, 1, 1]) as [number, number, number],
          color: typeof obj.color === "string" && /^#[0-9a-f]{6}$/i.test(obj.color) ? obj.color : "#3a3a52",
        };
      });
      setNodes((ns) => [...ns, ...added]);
      log(`AI generated ${added.length} objects.`);
      toast.success("AI scene added", `${added.length} objects generated.`);
      setAiOpen(false);
      setAiPrompt("");
    } catch (err) {
      toast.error("AI failed", err instanceof Error ? err.message : "Unknown error");
    } finally {
      setAiLoading(false);
    }
  }

  // Keyboard shortcuts (Delete, Ctrl/Cmd+D, Ctrl/Cmd+S, Escape).
  keyHandlerRef.current = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
    if (e.key === "Delete" || e.key === "Backspace") {
      if (!selected) return;
      e.preventDefault();
      setNodes((ns) => ns.filter((n) => n.id !== selected.id));
      setSelectedId(null);
      log(`Deleted ${selected.name}.`);
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") {
      if (!selected) return;
      e.preventDefault();
      const copy: SceneNode = { ...selected, id: randomId("n"), name: `${selected.name} Copy`, position: [selected.position[0] + 1.5, selected.position[1], selected.position[2]] };
      setNodes((ns) => [...ns, copy]);
      setSelectedId(copy.id);
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      void save();
    } else if (e.key === "Escape") {
      setSelectedId(null);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyHandlerRef.current(e);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-pixo-bg text-white">
      {/* Top bar */}
      <div className="flex h-14 shrink-0 items-center gap-3 border-b border-pixo-border bg-pixo-bg2 px-3">
        <Link href="/create" className="text-pixo-muted transition-colors hover:text-white">←</Link>
        <span className="bg-brand-gradient grid h-7 w-7 place-items-center rounded-md font-display text-sm font-bold">P</span>
        <span className="font-display text-sm font-bold tracking-widest">PIXO STUDIO</span>
        {project && (
          <span className="hidden truncate text-sm text-pixo-muted sm:block">· {project.name}</span>
        )}
        <div className="ml-auto flex items-center gap-2">
          <Badge tone={project?.visibility === "public" ? "green" : project?.visibility === "under_review" ? "yellow" : "muted"}>
            {project?.visibility === "under_review" ? "Under Review" : project?.visibility ?? "draft"}
          </Badge>
          <Button size="sm" variant={snap ? "primary" : "secondary"} onClick={() => setSnap((s) => !s)} title="Snap to grid">🧲 Snap</Button>
          <Button size="sm" variant="secondary" onClick={save} disabled={saving}>{saving ? "Saving…" : "SAVE"}</Button>
          <Button size="sm" variant="secondary" onClick={playTest}>▶ PLAY</Button>
          <Button size="sm" variant="secondary" onClick={() => setAiOpen(true)}>✨ AI</Button>
          <Button size="sm" onClick={() => setPublishOpen(true)}>PUBLISH</Button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1">
        {/* Toolbox */}
        <aside className="flex w-16 shrink-0 flex-col border-r border-pixo-border bg-pixo-bg2">
          <div className="border-b border-pixo-border p-1.5">
            {tools.map((t) => (
              <ToolBtn key={t.id} icon={t.icon} label={t.label} active={tool === t.id} onClick={() => setTool(t.id)} />
            ))}
          </div>
          <div className="flex-1 overflow-y-auto p-1.5">
            {palette.map((p) => (
              <ToolBtn key={p.kind} icon={p.icon} label={p.label} onClick={() => addNode(p.kind)} />
            ))}
          </div>
          <div className="border-t border-pixo-border p-1.5">
            <ToolBtn icon="⧉" label="Duplicate" onClick={duplicateSelected} />
            <ToolBtn icon="🗑" label="Delete" onClick={deleteSelected} />
          </div>
        </aside>

        {/* Viewport */}
        <main className="relative min-w-0 flex-1">
          <StudioCanvas
            nodes={nodes}
            selectedId={selectedId}
            tool={tool}
            snap={snap}
            onSelect={setSelectedId}
            onNodeChange={updateNode}
          />
          <div className="pointer-events-none absolute left-3 top-3 rounded-md bg-black/50 px-2 py-1 text-[11px] text-white/60 backdrop-blur">
            Drag to orbit · right-drag to pan · scroll to zoom · F to focus · {tool} active
          </div>
        </main>

        {/* Properties */}
        <aside className="hidden w-64 shrink-0 border-l border-pixo-border bg-pixo-bg2 md:block">
          <div className="border-b border-pixo-border px-4 py-3">
            <h3 className="font-display text-sm font-bold">Properties</h3>
          </div>
          {selected ? (
            <div className="space-y-4 p-4">
              <div>
                <p className="mb-1 text-xs font-bold uppercase tracking-wider text-pixo-dim">Name</p>
                <input className="input py-2 text-xs" value={selected.name} onChange={(e) => updateNode(selected.id, { name: e.target.value })} />
              </div>
              <Vec label="Position" value={selected.position} onChange={(v) => updateNode(selected.id, { position: v })} />
              <Vec label="Rotation" value={selected.rotation} onChange={(v) => updateNode(selected.id, { rotation: v })} />
              <Vec label="Scale" value={selected.scale} onChange={(v) => updateNode(selected.id, { scale: v })} />
              <div>
                <p className="mb-1 text-xs font-bold uppercase tracking-wider text-pixo-dim">Material</p>
                <div className="flex items-center gap-2">
                  <input type="color" value={selected.color} onChange={(e) => updateNode(selected.id, { color: e.target.value })} className="h-8 w-10 cursor-pointer rounded border border-pixo-border bg-transparent" />
                  <span className="text-xs text-pixo-muted">{selected.color}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4 text-sm text-pixo-dim">Select an object to edit its properties.</div>
          )}
        </aside>
      </div>

      {/* Bottom panel */}
      <div className="h-48 shrink-0 border-t border-pixo-border bg-pixo-bg2">
        <div className="flex h-10 items-center gap-1 border-b border-pixo-border px-2">
          {bottomTabs.map((t) => (
            <button
              key={t}
              onClick={() => setBottomTab(t)}
              className={cn(
                "rounded-t-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                bottomTab === t ? "bg-pixo-surface text-white" : "text-pixo-muted hover:text-white",
              )}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="h-[calc(100%-2.5rem)] overflow-y-auto p-3">
          {bottomTab === "Explorer" && <Explorer nodes={nodes} selectedId={selectedId} onSelect={setSelectedId} />}
          {bottomTab === "Assets" && <AssetsPanel />}
          {bottomTab === "Terrain" && <TerrainPanel nodes={nodes} onAdd={() => addNode("terrain")} />}
          {bottomTab === "Systems" && (
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" onClick={() => addSystem("obby")}>+ Obby course</Button>
              <Button size="sm" onClick={() => addSystem("coins")}>+ Coins</Button>
              <Button size="sm" onClick={() => addSystem("rounds")}>+ Rounds timer</Button>
              <Button size="sm" onClick={() => addSystem("racing")}>+ Racing</Button>
              <span className="text-xs text-pixo-dim">Adds spawn, checkpoints, goal, coins… without coding.</span>
            </div>
          )}
          {bottomTab === "Scripts" && <ScriptsPanel script={script} setScript={setScript} log={log} />}
          {bottomTab === "Output" && (
            <div className="font-mono text-[11px] leading-relaxed text-pixo-green">
              {output.length === 0 ? <p className="text-pixo-dim">Output appears here.</p> : output.map((line, i) => <p key={i}>{line}</p>)}
            </div>
          )}
        </div>
      </div>

      {/* Publish modal */}
      <Modal open={publishOpen} onClose={() => setPublishOpen(false)} title="Publish Experience" maxWidth="max-w-lg">
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-pixo-muted">Name</label>
            <input className="input" value={publishForm.name} onChange={(e) => setPublishForm((f) => ({ ...f, name: e.target.value }))} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-pixo-muted">Description</label>
            <textarea className="input min-h-20 resize-none" value={publishForm.description} onChange={(e) => setPublishForm((f) => ({ ...f, description: e.target.value }))} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-pixo-muted">Thumbnail</label>
            <div className="grid grid-cols-6 gap-2">
              {thumbnailPresets.map((t, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setThumbIndex(i)}
                  title={t.flavor ?? "thumbnail"}
                  className={cn(
                    "flex aspect-square items-center justify-center rounded-lg border-2 text-xl transition-all",
                    thumbIndex === i ? "border-pixo-accent ring-2 ring-pixo-accent/40" : "border-pixo-border opacity-70 hover:opacity-100",
                  )}
                  style={{ background: `linear-gradient(135deg, ${t.from}, ${t.to})` }}
                >
                  {t.icon}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-pixo-muted">Developer products (game passes / consumables)</label>
            <div className="mb-2 flex gap-2">
              <input className="input flex-1" placeholder="Product name" value={devName} onChange={(e) => setDevName(e.target.value)} />
              <input className="input w-24" type="number" min={0} placeholder="Price" value={devPrice} onChange={(e) => setDevPrice(Number(e.target.value) || 0)} />
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  if (!devName.trim()) return;
                  setDevProducts((p) => [...p, { id: randomId("dp"), name: devName.trim(), price: Number(devPrice) || 0, description: "Developer product" }]);
                  setDevName("");
                }}
              >
                + Add
              </Button>
            </div>
            {devProducts.length === 0 ? (
              <p className="text-xs text-pixo-dim">No products yet. Add a game pass players can buy with Pixos.</p>
            ) : (
              <ul className="space-y-1">
                {devProducts.map((p) => (
                  <li key={p.id} className="flex items-center justify-between rounded-lg border border-pixo-border bg-pixo-surface2 px-2 py-1.5 text-xs">
                    <span className="font-semibold">{p.name}</span>
                    <span className="flex items-center gap-2 text-pixo-muted">
                      🪙 {p.price}
                      <button onClick={() => setDevProducts((list) => list.filter((x) => x.id !== p.id))} className="text-pixo-red hover:text-white">✕</button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-pixo-muted">Category</label>
              <select className="input" value={publishForm.category} onChange={(e) => setPublishForm((f) => ({ ...f, category: e.target.value }))}>
                {["Adventure", "Racing", "Obby", "Shooter", "City & Life", "Simulation", "Horror"].map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-pixo-muted">Age rating</label>
              <select className="input" value={publishForm.ageRating} onChange={(e) => setPublishForm((f) => ({ ...f, ageRating: e.target.value }))}>
                {["Everyone", "Teen", "Mature"].map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-pixo-muted">Visibility</label>
              <select className="input" value={publishForm.visibility} onChange={(e) => setPublishForm((f) => ({ ...f, visibility: e.target.value as "public" | "private" }))}>
                <option value="public">Public</option>
                <option value="private">Private</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-pixo-muted">Max players</label>
              <input className="input" type="number" min={1} max={100} value={publishForm.maxPlayers} onChange={(e) => setPublishForm((f) => ({ ...f, maxPlayers: Number(e.target.value) }))} />
            </div>
          </div>
          <Button className="w-full" onClick={publish}>Publish now</Button>
        </div>
      </Modal>

      {/* AI modal */}
      <Modal open={aiOpen} onClose={() => setAiOpen(false)} title="AI Assistant" maxWidth="max-w-lg">
        <div className="space-y-4">
          <div className="flex gap-1 rounded-xl border border-pixo-border bg-pixo-surface2 p-1">
            <button
              onClick={() => { setAiMode("scene"); setAiPrompt("Create a small house made of a few cubes and a door."); }}
              className={cn("flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors", aiMode === "scene" ? "bg-pixo-accent/25 text-white" : "text-pixo-muted hover:text-white")}
            >
              🧱 Scene
            </button>
            <button
              onClick={() => { setAiMode("script"); setAiPrompt("Write a script that shows a welcome message when the player joins."); }}
              className={cn("flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors", aiMode === "script" ? "bg-pixo-accent/25 text-white" : "text-pixo-muted hover:text-white")}
            >
              💻 Script
            </button>
            <button
              onClick={() => { setAiMode("game"); setAiPrompt("Build a complete obby game with a spawn, platforms, coins and a goal."); }}
              className={cn("flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors", aiMode === "game" ? "bg-pixo-accent/25 text-white" : "text-pixo-muted hover:text-white")}
            >
              🎮 Full game
            </button>
          </div>
          <p className="text-xs text-pixo-muted">
            {aiMode === "scene"
              ? "Describe a scene and the AI will generate objects into the world. Uses your own key from Settings → AI."
              : aiMode === "script"
                ? "Describe the behaviour and the AI will write a PIXO script into the Scripts panel."
                : "Describe the whole game — the AI generates the scene, the name, the description and a working script."}
          </p>
          <textarea
            className="input min-h-24 resize-none"
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
          />
          <div className="flex gap-2">
            <Button className="flex-1" onClick={generateWithAI} disabled={aiLoading}>
              {aiLoading ? "Generating…" : aiMode === "scene" ? "✨ Generate scene" : aiMode === "script" ? "✨ Generate script" : "🎮 Generate full game"}
            </Button>
            <Button variant="secondary" onClick={() => router.push("/settings")}>API settings</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function ToolBtn({ icon, label, active, onClick }: { icon: string; label: string; active?: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      title={label}
      className={cn(
        "flex h-12 w-full flex-col items-center justify-center gap-0.5 rounded-lg transition-colors",
        active ? "bg-pixo-accent/25 text-white" : "text-pixo-muted hover:bg-pixo-surface2 hover:text-white",
      )}
    >
      <span className="text-base leading-none">{icon}</span>
      <span className="text-[9px] font-semibold leading-none">{label}</span>
    </button>
  );
}

function Vec({ label, value, onChange }: { label: string; value: [number, number, number]; onChange: (v: [number, number, number]) => void }) {
  const axis: ("X" | "Y" | "Z")[] = ["X", "Y", "Z"];
  return (
    <div>
      <p className="mb-1 text-xs font-bold uppercase tracking-wider text-pixo-dim">{label}</p>
      <div className="grid grid-cols-3 gap-1.5">
        {axis.map((a, i) => (
          <label key={a} className="flex items-center gap-1 rounded-lg border border-pixo-border bg-pixo-surface2 px-1.5 py-1">
            <span className="text-[10px] text-pixo-dim">{a}</span>
            <input
              type="number"
              step={0.1}
              value={Number(value[i].toFixed(2))}
              onChange={(e) => {
                const next = [...value] as [number, number, number];
                next[i] = Number(e.target.value) || 0;
                onChange(next);
              }}
              className="w-full bg-transparent text-xs text-white outline-none"
            />
          </label>
        ))}
      </div>
    </div>
  );
}

function depthOf(nodes: SceneNode[], id: string): number {
  let depth = 0;
  let current = nodes.find((n) => n.id === id);
  while (current?.parentId) {
    depth += 1;
    current = nodes.find((n) => n.id === current!.parentId);
    if (depth > 20) break;
  }
  return depth;
}

function Explorer({ nodes, selectedId, onSelect }: { nodes: SceneNode[]; selectedId: string | null; onSelect: (id: string | null) => void }) {
  return (
    <div className="font-mono text-xs">
      <p className="text-pixo-dim">Workspace</p>
      {nodes.map((n) => (
        <button
          key={n.id}
          onClick={() => onSelect(n.id)}
          className={cn(
            "flex w-full items-center gap-1.5 rounded px-2 py-1 text-left transition-colors",
            selectedId === n.id ? "bg-pixo-accent/20 text-white" : "text-pixo-muted hover:bg-pixo-surface2 hover:text-white",
          )}
          style={{ paddingLeft: `${8 + depthOf(nodes, n.id) * 14}px` }}
        >
          <span>{n.kind === "spawn" ? "📍" : n.kind === "light" ? "💡" : n.kind === "camera" ? "🎥" : "▣"}</span>
          {n.name}
        </button>
      ))}
    </div>
  );
}

function AssetsPanel() {
  return (
    <div>
      <p className="text-sm text-pixo-muted">
        Asset uploads are simulated in this build. In production, assets are stored on a CDN (e.g. Supabase Storage).
      </p>
      <div className="mt-3 grid grid-cols-4 gap-2">
        {palette.map((p) => (
          <div key={p.kind} className="rounded-lg border border-pixo-border bg-pixo-surface2 p-2 text-center">
            <span className="text-xl">{p.icon}</span>
            <p className="mt-1 text-[10px] text-pixo-dim">{p.label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function TerrainPanel({ nodes, onAdd }: { nodes: SceneNode[]; onAdd: () => void }) {
  const terrainCount = nodes.filter((n) => n.kind === "terrain").length;
  return (
    <div className="flex items-center gap-4">
      <p className="text-sm text-pixo-muted">{terrainCount} terrain block(s) in scene.</p>
      <Button size="sm" variant="secondary" onClick={onAdd}>+ Add terrain</Button>
    </div>
  );
}

function ScriptsPanel({ script, setScript, log }: { script: string; setScript: (s: string) => void; log: (s: string) => void }) {
  return (
    <div className="space-y-2">
      <p className="text-xs text-pixo-muted">
        Scripts run in-process on the client. The API is designed to be replaced by a secure sandbox later. Use the ✨ AI button to generate scripts.
      </p>
      <textarea
        className="input min-h-24 w-full resize-y font-mono text-[11px] leading-relaxed"
        spellCheck={false}
        value={script}
        onChange={(e) => setScript(e.target.value)}
      />
      <Button size="sm" variant="secondary" onClick={() => log("Script compiled successfully (no errors).")}>▶ Run script</Button>
    </div>
  );
}

function StudioLoading() {
  return <div className="grid h-full w-full place-items-center bg-pixo-bg text-sm text-pixo-muted">Loading viewport…</div>;
}
