"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import dynamic from "next/dynamic";
import { api } from "@/lib/db";
import type { SceneNode, StudioPrimitive } from "@/types";
import { useSession } from "@/lib/store/session";
import { toast } from "@/lib/store/toast";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { RevenueSplit } from "@/components/ui/RevenueSplit";
import { randomId } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import type { StudioTool } from "@/components/studio/StudioCanvas";
import { nodeKindLabel } from "@/components/studio/StudioCanvas";

const StudioCanvas = dynamic(() => import("@/components/studio/StudioCanvas").then((m) => m.StudioCanvas), { ssr: false, loading: () => <div className="grid h-full place-items-center text-pixo-muted">Loading editor…</div> });

const tools: { id: StudioTool; icon: string; label: string }[] = [
  { id: "select", icon: "⬚", label: "Select" },
  { id: "move", icon: "✥", label: "Move" },
  { id: "rotate", icon: "↻", label: "Rotate" },
  { id: "scale", icon: "⤢", label: "Scale" },
];

const blocks: { kind: StudioPrimitive; icon: string; label: string }[] = [
  { kind: "cube", icon: "🧊", label: "Cube" },
  { kind: "sphere", icon: "⚪", label: "Sphere" },
  { kind: "cylinder", icon: "🛢️", label: "Cylinder" },
];

export default function AccessoryEditorPage() {
  const router = useRouter();
  const { user } = useSession();
  const [nodes, setNodes] = useState<SceneNode[]>([
    { id: randomId("n"), name: "Core", kind: "cube", parentId: null, position: [0, 0.6, 0], rotation: [0, 0, 0], scale: [1, 1, 1], color: "#7c5cff" },
  ]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tool, setTool] = useState<StudioTool>("select");
  const [snap, setSnap] = useState(true);
  const [name, setName] = useState("My Accessory");
  const [price, setPrice] = useState(150);
  const [publishing, setPublishing] = useState(false);

  const selected = nodes.find((n) => n.id === selectedId) ?? null;

  function updateNode(id: string, patch: Partial<SceneNode>) {
    setNodes((ns) => ns.map((n) => (n.id === id ? { ...n, ...patch } : n)));
  }

  function addBlock(kind: StudioPrimitive) {
    const label = blocks.find((b) => b.kind === kind)?.label ?? kind;
    const node: SceneNode = {
      id: randomId("n"),
      name: `${label} ${nodes.filter((n) => n.kind === kind).length + 1}`,
      kind,
      parentId: null,
      position: [0, 0.6 + nodes.length * 0.1, 0],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      color: nodes.length % 2 === 0 ? "#7c5cff" : "#00d4ff",
    };
    setNodes((ns) => [...ns, node]);
    setSelectedId(node.id);
  }

  function deleteSelected() {
    if (!selected) return;
    setNodes((ns) => ns.filter((n) => n.id !== selected.id));
    setSelectedId(null);
  }

  async function publish() {
    if (!user) {
      router.push("/login");
      return;
    }
    if (!name.trim()) {
      toast.error("Name required");
      return;
    }
    setPublishing(true);
    try {
      const item = await api.createItem({
        creatorId: user.id,
        name: name.trim(),
        description: `A block-built accessory by ${user.displayName}. ${nodes.length} parts.`,
        category: "accessories",
        slot: "accessory",
        price,
        color: "#7c5cff",
        accent: "#00d4ff",
        icon: "🧩",
        rarity: "common",
      });
      toast.success("Published!", `${item.name} is now on the Marketplace.`);
      router.push(`/marketplace/${item.id}`);
    } catch (err) {
      toast.error("Publish failed", err instanceof Error ? err.message : "Unknown error");
    } finally {
      setPublishing(false);
    }
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-pixo-bg text-white">
      {/* Top bar */}
      <div className="flex h-14 shrink-0 items-center gap-3 border-b border-pixo-border bg-pixo-bg2 px-3">
        <Link href="/create" className="text-pixo-muted transition-colors hover:text-white">←</Link>
        <span className="bg-brand-gradient grid h-7 w-7 place-items-center rounded-md font-display text-sm font-bold">🧩</span>
        <span className="font-display text-sm font-bold tracking-widest">ACCESSORY STUDIO</span>
        <Badge tone="muted">{nodes.length} blocks</Badge>
        <div className="ml-auto flex items-center gap-2">
          <Button size="sm" variant={snap ? "primary" : "secondary"} onClick={() => setSnap((s) => !s)} title="Snap to grid">🧲 Snap</Button>
          <Button size="sm" variant="secondary" onClick={deleteSelected}>🗑 Delete</Button>
          <Button size="sm" onClick={publish} disabled={publishing}>{publishing ? "Publishing…" : "PUBLISH"}</Button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1">
        {/* Toolbox */}
        <aside className="flex w-16 shrink-0 flex-col border-r border-pixo-border bg-pixo-bg2">
          <div className="border-b border-pixo-border p-1.5">
            <p className="px-1 pb-1 text-[9px] font-bold uppercase tracking-wider text-pixo-dim">Tools</p>
            {tools.map((t) => (
              <ToolBtn key={t.id} icon={t.icon} label={t.label} active={tool === t.id} onClick={() => setTool(t.id)} />
            ))}
          </div>
          <div className="flex-1 overflow-y-auto p-1.5">
            <p className="px-1 pb-1 text-[9px] font-bold uppercase tracking-wider text-pixo-dim">Blocks</p>
            {blocks.map((b) => (
              <ToolBtn key={b.kind} icon={b.icon} label={b.label} onClick={() => addBlock(b.kind)} />
            ))}
          </div>
        </aside>

        {/* Viewport */}
        <main className="relative min-w-0 flex-1">
          <StudioCanvas nodes={nodes} selectedId={selectedId} tool={tool} snap={snap} onSelect={setSelectedId} onNodeChange={updateNode} />
          <div className="pointer-events-none absolute left-3 top-3 rounded-md bg-black/50 px-2 py-1 text-[11px] text-white/60 backdrop-blur">
            Drag to orbit · right-drag to pan · scroll to zoom · place blocks & scale them
          </div>
        </main>

        {/* Properties */}
        <aside className="hidden w-64 shrink-0 border-l border-pixo-border bg-pixo-bg2 md:block">
          <div className="border-b border-pixo-border px-4 py-3">
            <h3 className="font-display text-sm font-bold">Accessory</h3>
          </div>
          <div className="space-y-4 p-4">
            <div>
              <p className="mb-1 text-xs font-bold uppercase tracking-wider text-pixo-dim">Name</p>
              <input className="input py-2 text-xs" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <p className="mb-1 text-xs font-bold uppercase tracking-wider text-pixo-dim">Price (Pixos)</p>
              <input className="input py-2 text-xs" type="number" min={0} value={price} onChange={(e) => setPrice(Math.max(0, Number(e.target.value)))} />
            </div>
            <RevenueSplit price={price} />
            {selected ? (
              <div>
                <p className="mb-1 text-xs font-bold uppercase tracking-wider text-pixo-dim">Selected block</p>
                <p className="mb-2 text-xs text-pixo-muted">{selected.name} · {nodeKindLabel(selected.kind)}</p>
                <div className="flex items-center gap-2">
                  <input type="color" value={selected.color} onChange={(e) => updateNode(selected.id, { color: e.target.value })} className="h-8 w-10 cursor-pointer rounded border border-pixo-border bg-transparent" />
                  <span className="text-xs text-pixo-muted">{selected.color}</span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-pixo-dim">Select a block to recolour it.</p>
            )}
          </div>
        </aside>
      </div>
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
