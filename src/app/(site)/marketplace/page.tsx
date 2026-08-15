"use client";

import { useMemo, useState } from "react";
import { useCatalog } from "@/lib/hooks/useCatalog";
import { ItemCard } from "@/components/ui/ItemCard";
import { GameCardSkeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils/cn";

const categories = ["Featured", "Clothing", "Accessories", "Avatar Items", "Animations", "Emotes", "Gear", "Game Assets"];
const catToItem: Record<string, string[]> = {
  Featured: ["clothing", "accessories", "avatar", "animations", "emotes", "gear", "game_assets"],
  Clothing: ["clothing"],
  Accessories: ["accessories"],
  "Avatar Items": ["avatar", "accessories"],
  Animations: ["animations"],
  Emotes: ["emotes"],
  Gear: ["gear"],
  "Game Assets": ["game_assets"],
};

type Sort = "relevance" | "popular" | "new" | "low" | "high";

const sorts: { id: Sort; label: string }[] = [
  { id: "relevance", label: "Relevance" },
  { id: "popular", label: "Popular" },
  { id: "new", label: "New" },
  { id: "low", label: "Price: Low → High" },
  { id: "high", label: "Price: High → Low" },
];

export default function MarketplacePage() {
  const catalog = useCatalog();
  const [cat, setCat] = useState("Featured");
  const [sort, setSort] = useState<Sort>("relevance");
  const [q, setQ] = useState("");

  const filtered = useMemo(() => {
    let list = [...catalog.items];
    const cats = catToItem[cat] ?? [];
    list = list.filter((i) => cats.includes(i.category));
    if (q.trim()) list = list.filter((i) => i.name.toLowerCase().includes(q.toLowerCase()));
    switch (sort) {
      case "popular":
        list.sort((a, b) => b.sales - a.sales);
        break;
      case "new":
        list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        break;
      case "low":
        list.sort((a, b) => a.price - b.price);
        break;
      case "high":
        list.sort((a, b) => b.price - a.price);
        break;
      default:
        list.sort((a, b) => b.likes - a.likes);
    }
    return list;
  }, [catalog.items, cat, sort, q]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <h1 className="font-display text-3xl font-bold text-white">Marketplace</h1>
      <p className="mt-1 text-sm text-pixo-muted">Buy avatar items, gear and game assets with Pixos.</p>

      <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-2">
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setCat(c)}
              className={cn("chip shrink-0", cat === c && "border-pixo-accent bg-pixo-accent/15 text-white")}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <input className="input max-w-52" placeholder="Search items…" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="input max-w-48" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            {sorts.map((s) => (
              <option key={s.id} value={s.id}>{s.label}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {catalog.loading
          ? Array.from({ length: 10 }).map((_, i) => <GameCardSkeleton key={i} />)
          : filtered.map((i) => <ItemCard key={i.id} item={i} creator={catalog.userMap.get(i.creatorId)} />)}
      </div>
    </div>
  );
}
