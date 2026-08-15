"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { api } from "@/lib/db";
import type { SceneNode, StudioProject, StudioPrimitive } from "@/types";
import { toast } from "@/lib/store/toast";
import { useSession } from "@/lib/store/session";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/utils/cn";
import { randomId } from "@/lib/utils/format";
import type { StudioTool } from "@/components/studio/StudioCanvas";
import { nodeKindLabel } from "@/components/studio/StudioCanvas";

const StudioCanvas = dynamic(() => import("@/components/studio/StudioCanvas").then((m) => m.StudioCanvas), { ssr: false, loading: () => <StudioLoading /> });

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

const bottomTabs = ["Explorer", "Assets", "Terrain", "Scripts", "Output"] as const;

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
  const [publishForm, setPublishForm] = useState({
    name: "",
    description: "",
    category: "Adventure",
    ageRating: "Everyone",
    visibility: "public" as "public" | "private",
    maxPlayers: 20,
  });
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
    const saved = await api.saveProject({ ...project, scene: nodes });
    setProject(saved);
    setSaving(false);
    toast.success("Saved", `${saved.name} saved to your projects.`);
    log("Project saved.");
  }

  async function publish() {
    if (!project) return;
    const updated = await api.publishProject(project.id, { ...publishForm, maxPlayers: Number(publishForm.maxPlayers) });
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
          <Button size="sm" variant="secondary" onClick={save} disabled={saving}>{saving ? "Saving…" : "SAVE"}</Button>
          <Button size="sm" variant="secondary" onClick={playTest}>▶ PLAY</Button>
          <Button size="sm" onClick={() => setPublishOpen(true)}>PUBLISH</Button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1">
        {/* Toolbox */}
        <aside className="flex w-14 shrink-0 flex-col border-r border-pixo-border bg-pixo-bg2">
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
            onSelect={setSelectedId}
            onNodeChange={updateNode}
          />
          <div className="pointer-events-none absolute left-3 top-3 rounded-md bg-black/50 px-2 py-1 text-[11px] text-white/60 backdrop-blur">
            Drag empty space to orbit · scroll to zoom · {tool} tool active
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
          {bottomTab === "Scripts" && <ScriptsPanel />}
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
    </div>
  );
}

function ToolBtn({ icon, label, active, onClick }: { icon: string; label: string; active?: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      title={label}
      className={cn(
        "grid h-10 w-full place-items-center rounded-lg text-lg transition-colors",
        active ? "bg-pixo-accent/25 text-white" : "text-pixo-muted hover:bg-pixo-surface2 hover:text-white",
      )}
    >
      {icon}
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

function ScriptsPanel() {
  return (
    <div className="space-y-2">
      <p className="text-xs text-pixo-muted">Scripts run in-process on the client. The API is designed to be replaced by a secure sandbox later.</p>
      <pre className="overflow-x-auto rounded-lg border border-pixo-border bg-pixo-surface2 p-3 font-mono text-[11px] leading-relaxed text-pixo-accent2">
{`// Example PIXO script (conceptual)
player.onJoin(() => {
  console.log("Player joined");
  ui.toast("Welcome to my world!");
});

objects.find("Spawn").onInteract(() => {
  teleports.teleport({ x: 0, y: 10, z: 0 });
});`}
      </pre>
    </div>
  );
}

function StudioLoading() {
  return <div className="grid h-full w-full place-items-center bg-pixo-bg text-sm text-pixo-muted">Loading viewport…</div>;
}
