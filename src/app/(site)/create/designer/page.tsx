"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as THREE from "three";
import type { AvatarConfig, Item } from "@/types";
import { api } from "@/lib/db";
import { useSession } from "@/lib/store/session";
import { useAvatar } from "@/lib/store/avatar";
import { toast } from "@/lib/store/toast";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { PixosIcon } from "@/components/ui/PixosIcon";
import { AvatarCanvas } from "@/components/three/AvatarCanvas";
import { RevenueSplit } from "@/components/ui/RevenueSplit";
import { GarmentTextureEditor } from "@/components/designer/GarmentTextureEditor";
import { cn } from "@/lib/utils/cn";

const garments: { slot: "shirt" | "pants" | "shoes" | "hat"; label: string; icon: string; category: Item["category"] }[] = [
  { slot: "shirt", label: "Shirt", icon: "🧥", category: "clothing" },
  { slot: "pants", label: "Pants", icon: "👖", category: "clothing" },
  { slot: "shoes", label: "Shoes", icon: "👟", category: "clothing" },
  { slot: "hat", label: "Hat", icon: "🧢", category: "accessories" },
];

const rarities: { value: Item["style"]["rarity"]; label: string }[] = [
  { value: "common", label: "Normal" },
  { value: "limited", label: "Limited" },
];

export default function DesignerPage() {
  const router = useRouter();
  const { user } = useSession();
  const avatarConfig = useAvatar((s) => s.config);
  const [garment, setGarment] = useState<(typeof garments)[number]>(garments[0]);
  const [primary, setPrimary] = useState("#7c5cff");
  const [accent, setAccent] = useState("#00d4ff");
  const [name, setName] = useState("My Design");
  const [price, setPrice] = useState(250);
  const [rarity, setRarity] = useState<Item["style"]["rarity"]>("common");
  const [allItems, setAllItems] = useState<Item[]>([]);
  const [publishing, setPublishing] = useState(false);
  const [textureRevision, setTextureRevision] = useState(0);
  const shirtTextureRef = useRef<THREE.Texture | null>(null);
  const pantsTextureRef = useRef<THREE.Texture | null>(null);
  const textureCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    api.getItems().then(setAllItems);
  }, []);

  const handleTextureCanvas = useCallback(
    (canvas: HTMLCanvasElement) => {
      textureCanvasRef.current = canvas;
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      if (garment.slot === "shirt") shirtTextureRef.current = tex;
      else if (garment.slot === "pants") pantsTextureRef.current = tex;
      setTextureRevision((r) => r + 1);
    },
    [garment.slot],
  );

  const resolver = useMemo(() => {
    const map = new Map(allItems.map((i) => [i.id, { color: i.style.color, accent: i.style.accent, icon: i.style.icon, texture: i.style.texture }]));
    return (id: string) => {
      if (id === "design") return { color: primary, accent };
      const s = map.get(id);
      if (s) return s;
      if (id === "default_shirt") return { color: "#7c5cff", accent: "#00d4ff" };
      if (id === "default_pants") return { color: "#3b5bdb", accent: "#748ffc" };
      if (id === "default_shoes") return { color: "#222234", accent: "#ffffff" };
      if (id === "default_hair") return { color: "#7c5cff", accent: "#00d4ff" };
      return null;
    };
  }, [allItems, primary, accent]);

  const previewConfig = useMemo<AvatarConfig | null>(() => {
    if (!avatarConfig) return null;
    const c: AvatarConfig = { ...avatarConfig, accessoryIds: [...avatarConfig.accessoryIds] };
    if (garment.slot === "shirt") c.shirtId = "design";
    else if (garment.slot === "pants") c.pantsId = "design";
    else if (garment.slot === "shoes") c.shoesId = "design";
    else if (garment.slot === "hat") c.hatId = "design";
    return c;
  }, [avatarConfig, garment]);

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
        description: `Designed in PIXO Studio. ${garment.label} by ${user.displayName}.`,
        category: garment.category,
        slot: garment.slot,
        price,
        color: primary,
        accent,
        icon: garment.icon,
        rarity,
        texture:
          garment.slot === "shirt" || garment.slot === "pants" ? textureCanvasRef.current?.toDataURL("image/png") : undefined,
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
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-pixo-accent">PIXO Clothing Designer</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-white">Design an item</h1>
          <p className="mt-1 text-sm text-pixo-muted">Pick a template, choose colours and preview it on your avatar in real time.</p>
        </div>
        <Link href="/create">
          <Button variant="secondary" size="sm">← Creator Hub</Button>
        </Link>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        {/* Controls */}
        <div className="space-y-4">
          <div className="card p-5">
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-pixo-dim">Template</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {garments.map((g) => (
                <button
                  key={g.slot}
                  onClick={() => setGarment(g)}
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-xl border p-3 text-sm font-semibold transition-colors",
                    garment.slot === g.slot ? "border-pixo-accent bg-pixo-accent/15 text-white" : "border-pixo-border bg-pixo-surface2 text-pixo-muted hover:text-white",
                  )}
                >
                  <span className="text-2xl">{g.icon}</span>
                  {g.label}
                </button>
              ))}
            </div>
          </div>

          <div className="card space-y-4 p-5">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-pixo-dim">Primary colour</p>
                <div className="flex items-center gap-2">
                  <input type="color" value={primary} onChange={(e) => setPrimary(e.target.value)} className="h-10 w-14 cursor-pointer rounded border border-pixo-border bg-transparent" />
                  <span className="text-xs uppercase text-pixo-muted">{primary}</span>
                </div>
              </div>
              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-pixo-dim">Accent colour</p>
                <div className="flex items-center gap-2">
                  <input type="color" value={accent} onChange={(e) => setAccent(e.target.value)} className="h-10 w-14 cursor-pointer rounded border border-pixo-border bg-transparent" />
                  <span className="text-xs uppercase text-pixo-muted">{accent}</span>
                </div>
              </div>
            </div>
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-pixo-dim">Rarity</p>
              <div className="flex gap-2">
                {rarities.map((r) => (
                  <button
                    key={r.value}
                    onClick={() => setRarity(r.value)}
                    className={cn("chip capitalize", rarity === r.value && "border-pixo-accent bg-pixo-accent/15 text-white")}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {(garment.slot === "shirt" || garment.slot === "pants") && (
            <div className="card space-y-3 p-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-pixo-dim">2D texture</p>
                <p className="mt-1 text-[11px] text-pixo-muted">Paint your design on the template, then export/import it as a PNG. It maps onto the 3D preview.</p>
              </div>
              <GarmentTextureEditor
                garment={garment.slot}
                primary={primary}
                accent={accent}
                onCanvas={handleTextureCanvas}
              />
            </div>
          )}

          <div className="card space-y-4 p-5">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-pixo-muted">Name</label>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-pixo-muted">Price (Pixos)</label>
              <input className="input" type="number" min={0} value={price} onChange={(e) => setPrice(Math.max(0, Number(e.target.value)))} />
            </div>
            <RevenueSplit price={price} />
            <Button className="w-full" onClick={publish} disabled={publishing}>
              {publishing ? "Publishing…" : "🚀 Publish to Marketplace"}
            </Button>
          </div>
        </div>

        {/* 3D preview */}
        <div className="relative h-[420px] overflow-hidden rounded-2xl border border-pixo-border bg-pixo-bg2 sm:h-[520px]">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_30%,rgba(124,92,255,0.14),transparent_60%)]" />
          {previewConfig ? (
            <AvatarCanvas
              config={previewConfig}
              styleResolver={resolver}
              framing="full"
              className="h-full w-full"
              revision={textureRevision}
              shirtTexture={garment.slot === "shirt" ? shirtTextureRef.current : null}
              pantsTexture={garment.slot === "pants" ? pantsTextureRef.current : null}
            />
          ) : (
            <div className="grid h-full place-items-center text-pixo-muted">Loading avatar…</div>
          )}
          <div className="absolute left-3 top-3">
            <Badge tone="muted">{garment.label} preview</Badge>
          </div>
          <div className="absolute bottom-3 right-3 flex items-center gap-1.5 rounded-lg bg-black/50 px-3 py-1.5 text-sm font-bold text-pixo-yellow backdrop-blur">
            <PixosIcon className="h-4 w-4" /> {price.toLocaleString("en-US")}
          </div>
        </div>
      </div>
    </div>
  );
}
