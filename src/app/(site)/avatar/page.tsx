"use client";

import { useEffect, useMemo, useState } from "react";
import { useSession } from "@/lib/store/session";
import { useAvatar } from "@/lib/store/avatar";
import { api } from "@/lib/db";
import type { AvatarConfig, Item } from "@/types";
import { AvatarCanvas } from "@/components/three/AvatarCanvas";
import { ItemArt } from "@/components/ui/ItemArt";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils/cn";

const skinTones = ["#f6d7b8", "#e8b98a", "#d29a6b", "#b97a4f", "#8d5a36", "#6b4026"];
const hairColors = ["#141414", "#4a3120", "#b08040", "#ffc857", "#7c5cff", "#00d4ff", "#ff5ca8", "#3ddc84", "#e6e6f0"];
const faces = [
  { id: "face_smile", label: "Smile" },
  { id: "face_neutral", label: "Neutral" },
  { id: "face_wink", label: "Wink" },
];
const headShapes = [
  { id: "round", label: "Round" },
  { id: "blocky", label: "Blocky" },
  { id: "slim", label: "Slim" },
];

type PanelTab = "Body" | "Head" | "Hair" | "Clothing" | "Accessories" | "Animations" | "Emotes";
const panelTabs: PanelTab[] = ["Body", "Head", "Hair", "Clothing", "Accessories", "Animations", "Emotes"];

export default function AvatarPage() {
  const { user } = useSession();
  const avatarStore = useAvatar();
  const config = avatarStore.config;
  const [tab, setTab] = useState<PanelTab>("Body");
  const [revision, setRevision] = useState(0);
  const [ownedItems, setOwnedItems] = useState<Item[]>([]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const inv = await api.getInventory(user.id);
      const items = await api.getItems();
      if (!cancelled) setOwnedItems(items.filter((i) => inv.some((x) => x.itemId === i.id)));
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const styleResolver = useMemo(() => {
    const map = new Map<string, { color: string; accent: string; icon?: string; texture?: string }>();
    for (const it of ownedItems) map.set(it.id, { color: it.style.color, accent: it.style.accent, icon: it.style.icon, texture: it.style.texture });
    return (id: string) => {
      const s = map.get(id);
      if (s) return s;
      if (id === "default_shirt") return { color: "#7c5cff", accent: "#00d4ff" };
      if (id === "default_pants") return { color: "#3b5bdb", accent: "#748ffc" };
      if (id === "default_shoes") return { color: "#222234", accent: "#ffffff" };
      if (id === "default_hair") return { color: config?.hairColor ?? "#7c5cff", accent: "#00d4ff" };
      return null;
    };
  }, [ownedItems, config?.hairColor]);

  if (!config || !user) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <Skeleton className="h-[520px] w-full rounded-2xl" />
      </div>
    );
  }

  async function patch(p: Partial<AvatarConfig>) {
    await avatarStore.update(user!.id, p);
    setRevision((r) => r + 1);
  }

  const clothing = ownedItems.filter((i) => i.slot === "shirt" || i.slot === "pants" || i.slot === "shoes");
  const accessories = ownedItems.filter((i) => i.slot === "accessory" || i.slot === "hat");
  const animations = ownedItems.filter((i) => i.slot === "animation");
  const emotes = ownedItems.filter((i) => i.slot === "emote");
  const hairs = ownedItems.filter((i) => i.slot === "hair");

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <h1 className="font-display text-3xl font-bold text-white">Avatar</h1>
      <p className="mt-1 text-sm text-pixo-muted">Customize your PIXO character. It travels with you into every experience.</p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        {/* 3D viewport */}
        <div className="relative h-[420px] overflow-hidden rounded-2xl border border-pixo-border bg-pixo-bg2 sm:h-[540px]">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_30%,rgba(124,92,255,0.15),transparent_60%)]" />
          <AvatarCanvas config={config} styleResolver={styleResolver} revision={revision} className="h-full w-full" />
          <div className="absolute bottom-3 left-3 rounded-md bg-black/50 px-2 py-1 text-[11px] text-white/70 backdrop-blur">
            Drag to rotate · auto-spins
          </div>
          <div className="absolute right-3 top-3 flex flex-col gap-1.5">
            {[config.shirtId, config.pantsId].some((id) => id !== "default_shirt" && id !== "default_pants") && <Badge tone="green">Custom outfit</Badge>}
          </div>
        </div>

        {/* Customize panel */}
        <div className="card flex flex-col overflow-hidden">
          <div className="border-b border-pixo-border p-4">
            <h2 className="font-display text-lg font-bold text-white">Customize</h2>
          </div>
          <div className="no-scrollbar flex gap-1 overflow-x-auto border-b border-pixo-border px-3 py-2">
            {panelTabs.map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={cn(
                  "shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                  tab === t ? "bg-pixo-accent/20 text-white" : "text-pixo-muted hover:text-white",
                )}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            {tab === "Body" && (
              <div className="space-y-5">
                <OptionLabel label="Skin tone" />
                <div className="flex gap-2.5">
                  {skinTones.map((c) => (
                    <Swatch key={c} color={c} active={config.skinColor === c} onClick={() => patch({ skinColor: c })} />
                  ))}
                </div>
                <OptionLabel label="Head shape" />
                <div className="flex gap-2">
                  {headShapes.map((h) => (
                    <button
                      key={h.id}
                      onClick={() => patch({ headShape: h.id as AvatarConfig["headShape"] })}
                      className={cn("chip", config.headShape === h.id && "border-pixo-accent bg-pixo-accent/15 text-white")}
                    >
                      {h.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {tab === "Head" && (
              <div className="space-y-3">
                <OptionLabel label="Face" />
                {faces.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => patch({ faceId: f.id })}
                    className={cn(
                      "flex w-full items-center justify-between rounded-xl border px-4 py-3 text-sm font-semibold transition-colors",
                      config.faceId === f.id ? "border-pixo-accent bg-pixo-accent/10 text-white" : "border-pixo-border bg-pixo-surface2 text-pixo-muted hover:text-white",
                    )}
                  >
                    <span>{f.label}</span>
                    <span className="text-lg">{f.id === "face_wink" ? "😉" : f.id === "face_neutral" ? "😐" : "🙂"}</span>
                  </button>
                ))}
              </div>
            )}

            {tab === "Hair" && (
              <div className="space-y-5">
                <OptionLabel label="Hair color" />
                <div className="flex flex-wrap gap-2.5">
                  {hairColors.map((c) => (
                    <Swatch key={c} color={c} active={config.hairColor === c} onClick={() => patch({ hairColor: c })} />
                  ))}
                </div>
                <OptionLabel label="Hair style" />
                <div className="space-y-2">
                  {hairs.map((h) => (
                    <button
                      key={h.id}
                      onClick={() => patch({ hairId: h.id })}
                      className={cn(
                        "flex w-full items-center justify-between rounded-xl border px-4 py-3 text-sm font-semibold transition-colors",
                        config.hairId === h.id ? "border-pixo-accent bg-pixo-accent/10 text-white" : "border-pixo-border bg-pixo-surface2 text-pixo-muted hover:text-white",
                      )}
                    >
                      <span>{h.name}</span>
                      {config.hairId === h.id && <Badge tone="green">Equipped</Badge>}
                    </button>
                  ))}
                  {hairs.length === 0 && <EmptyHint text="Own a hair item from the Marketplace to unlock styles." />}
                </div>
              </div>
            )}

            {tab === "Clothing" && (
              <div className="space-y-2">
                <OptionLabel label="Outfit items you own" />
                {clothing.map((i) => (
                  <ItemRow
                    key={i.id}
                    item={i}
                    active={[config.shirtId, config.pantsId, config.shoesId].includes(i.id)}
                    onClick={() => patch(
                      i.slot === "shirt" ? { shirtId: i.id } : i.slot === "pants" ? { pantsId: i.id } : { shoesId: i.id },
                    )}
                  />
                ))}
                {clothing.length === 0 && <EmptyHint text="No clothing yet — check the Marketplace." />}
              </div>
            )}

            {tab === "Accessories" && (
              <div className="space-y-2">
                <OptionLabel label="Hats & accessories" />
                {accessories.map((i) => {
                  const active = i.slot === "hat" ? config.hatId === i.id : config.accessoryIds.includes(i.id);
                  return (
                    <ItemRow
                      key={i.id}
                      item={i}
                      active={active}
                      onClick={async () => {
                        if (i.slot === "hat") {
                          await patch({ hatId: active ? null : i.id });
                        } else {
                          const ids = active ? config.accessoryIds.filter((x) => x !== i.id) : [...config.accessoryIds, i.id];
                          await patch({ accessoryIds: ids });
                        }
                      }}
                    />
                  );
                })}
                {accessories.length === 0 && <EmptyHint text="No accessories yet — check the Marketplace." />}
              </div>
            )}

            {tab === "Animations" && (
              <div className="space-y-2">
                <OptionLabel label="Idle animation" />
                {animations.map((i) => (
                  <ItemRow key={i.id} item={i} active={config.animationId === i.id} onClick={() => patch({ animationId: i.id })} />
                ))}
                {animations.length === 0 && <EmptyHint text="No animations owned yet." />}
              </div>
            )}

            {tab === "Emotes" && (
              <div className="space-y-2">
                <OptionLabel label="Equipped emote" />
                {emotes.map((i) => (
                  <ItemRow key={i.id} item={i} active={config.emoteId === i.id} onClick={() => patch({ emoteId: i.id })} />
                ))}
                {emotes.length === 0 && <EmptyHint text="No emotes owned yet." />}
              </div>
            )}
          </div>

          <div className="border-t border-pixo-border p-4">
            <p className="text-center text-xs text-pixo-dim">Changes save automatically to your profile.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function OptionLabel({ label }: { label: string }) {
  return <p className="text-xs font-bold uppercase tracking-wider text-pixo-dim">{label}</p>;
}

function Swatch({ color, active, onClick }: { color: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "h-9 w-9 rounded-full border-2 transition-transform hover:scale-110",
        active ? "border-white" : "border-transparent",
      )}
      style={{ backgroundColor: color }}
      aria-label={color}
    />
  );
}

function ItemRow({ item, active, onClick }: { item: Item; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors",
        active ? "border-pixo-accent bg-pixo-accent/10" : "border-pixo-border bg-pixo-surface2 hover:border-pixo-border2",
      )}
    >
      <ItemArt item={item} className="h-10 w-10" />
      <span className="flex-1">
        <span className="block text-sm font-semibold text-white">{item.name}</span>
        <span className="block text-[11px] text-pixo-muted">{item.slot}</span>
      </span>
      {active && <Badge tone="green">Equipped</Badge>}
    </button>
  );
}

function EmptyHint({ text }: { text: string }) {
  return <p className="rounded-xl border border-dashed border-pixo-border p-4 text-center text-xs text-pixo-dim">{text}</p>;
}
