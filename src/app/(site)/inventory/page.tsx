"use client";

import { useEffect, useMemo, useState } from "react";
import { useSession } from "@/lib/store/session";
import { useInventory, type InventoryEntry } from "@/lib/store/inventory";
import { api } from "@/lib/db";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { PixosIcon } from "@/components/ui/PixosIcon";
import { ItemArt } from "@/components/ui/ItemArt";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatDate } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

const tabs = ["All", "Clothing", "Accessories", "Avatar", "Animations", "Emotes", "Game Items"];

export default function InventoryPage() {
  const { user } = useSession();
  const inventory = useInventory();
  const [tab, setTab] = useState("All");
  const [inspect, setInspect] = useState<InventoryEntry | null>(null);

  useEffect(() => {
    if (user) inventory.load(user.id);
  }, [user?.id]);

  const filtered = useMemo(() => {
    if (tab === "All") return inventory.entries;
    const cat = tab.toLowerCase().replace(" ", "_").replace("game items", "game_assets");
    return inventory.entries.filter((e) => {
      const item = e.item;
      if (!item) return false;
      if (tab === "Avatar") return item.slot === "hair" || item.slot === "face" || item.slot === "hat";
      if (tab === "Game Items") return item.category === "gear" || item.category === "game_assets";
      return item.category === cat || item.slot === cat;
    });
  }, [inventory.entries, tab]);

  async function toggleEquip(entry: InventoryEntry) {
    if (!user) return;
    await inventory.equip(user.id, entry.itemId, !entry.equipped);
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <h1 className="font-display text-3xl font-bold text-white">Inventory</h1>
      <p className="mt-1 text-sm text-pixo-muted">{inventory.entries.length} items owned</p>

      <div className="no-scrollbar mt-6 flex gap-2 overflow-x-auto pb-2">
        {tabs.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn("chip shrink-0", tab === t && "border-pixo-accent bg-pixo-accent/15 text-white")}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {!inventory.ready
          ? Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="aspect-square rounded-xl" />)
          : filtered.map((entry) => {
              const item = entry.item!;
              return (
                <div key={entry.itemId} className="card card-hover overflow-hidden">
                  <div
                    className="relative grid aspect-square place-items-center"
                    style={{ background: `linear-gradient(145deg, ${item.style.color}24, ${item.style.accent}1c)` }}
                  >
                    <ItemArt item={item} className="h-20 w-20" />
                    {entry.equipped && (
                      <div className="absolute left-2 top-2">
                        <Badge tone="green">Equipped</Badge>
                      </div>
                    )}
                  </div>
                  <div className="p-3">
                    <h3 className="truncate font-display text-sm font-bold text-white">{item.name}</h3>
                    <p className="mt-0.5 text-[11px] uppercase tracking-wide text-pixo-dim">{item.slot}</p>
                    <p className="mt-0.5 text-[11px] text-pixo-muted">Acquired {formatDate(entry.acquiredAt)}</p>
                    <div className="mt-3 flex gap-2">
                      <Button size="sm" variant={entry.equipped ? "secondary" : "primary"} className="flex-1" onClick={() => toggleEquip(entry)}>
                        {entry.equipped ? "Unequip" : "Equip"}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setInspect(entry)}>Inspect</Button>
                    </div>
                  </div>
                </div>
              );
            })}
      </div>

      {inventory.ready && filtered.length === 0 && (
        <div className="mt-10 rounded-2xl border border-dashed border-pixo-border p-12 text-center">
          <p className="text-3xl">🎒</p>
          <p className="mt-2 font-display text-lg font-bold text-white">Nothing here yet</p>
          <p className="mt-1 text-sm text-pixo-muted">Visit the Marketplace to buy items with Pixos.</p>
        </div>
      )}

      <Modal open={inspect !== null} onClose={() => setInspect(null)} title={inspect?.item?.name ?? "Item"}>
        {inspect?.item && (
          <div className="space-y-3">
            <div
              className="grid h-48 place-items-center rounded-xl"
              style={{ background: `linear-gradient(145deg, ${inspect.item.style.color}24, ${inspect.item.style.accent}1c)` }}
            >
              <ItemArt item={inspect.item} className="h-32 w-32" />
            </div>
            <p className="text-sm leading-relaxed text-white/80">{inspect.item.description}</p>
            <div className="flex items-center justify-between text-sm">
              <span className="text-pixo-muted">Value</span>
              <span className="flex items-center gap-1.5 font-semibold text-pixo-yellow">
                <PixosIcon className="h-4 w-4" /> {inspect.item.price.toLocaleString("en-US")}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-pixo-muted">Status</span>
              <Badge tone={inspect.equipped ? "green" : "muted"}>{inspect.equipped ? "Equipped" : "Not equipped"}</Badge>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
