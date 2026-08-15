"use client";

import { useMemo, useState } from "react";
import { useCatalog } from "@/lib/hooks/useCatalog";
import { GameCard } from "@/components/ui/GameCard";
import { GameCardSkeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils/cn";

type Sort = "popular" | "likes" | "new" | "players";

const sorts: { id: Sort; label: string }[] = [
  { id: "popular", label: "Most played" },
  { id: "players", label: "Players now" },
  { id: "likes", label: "Most liked" },
  { id: "new", label: "Newest" },
];

export default function GamesPage() {
  const catalog = useCatalog();
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("players");

  const filtered = useMemo(() => {
    let list = [...catalog.experiences];
    if (q.trim()) list = list.filter((e) => e.name.toLowerCase().includes(q.toLowerCase()));
    switch (sort) {
      case "popular":
        list.sort((a, b) => b.visits - a.visits);
        break;
      case "likes":
        list.sort((a, b) => b.likes - a.likes);
        break;
      case "new":
        list.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
        break;
      default:
        list.sort((a, b) => b.currentPlayers - a.currentPlayers);
    }
    return list;
  }, [catalog.experiences, q, sort]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Games</h1>
          <p className="mt-1 text-sm text-pixo-muted">{catalog.experiences.length} experiences</p>
        </div>
        <div className="flex items-center gap-2">
          <input className="input max-w-56" placeholder="Search games…" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="flex gap-1">
            {sorts.map((s) => (
              <button
                key={s.id}
                onClick={() => setSort(s.id)}
                className={cn("chip", sort === s.id && "border-pixo-accent bg-pixo-accent/15 text-white")}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {catalog.loading
          ? Array.from({ length: 8 }).map((_, i) => <GameCardSkeleton key={i} />)
          : filtered.map((e) => <GameCard key={e.id} experience={e} creator={catalog.userMap.get(e.creatorId)} />)}
      </div>
    </div>
  );
}
