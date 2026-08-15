"use client";

import { useMemo, useState } from "react";
import { useCatalog } from "@/lib/hooks/useCatalog";
import { GameCard } from "@/components/ui/GameCard";
import { GameCardSkeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils/cn";

const genres = ["All", "Exploration", "Racing", "PvP", "Adventure", "Survival", "Platformer", "Casual"];

export default function DiscoverPage() {
  const catalog = useCatalog();
  const [genre, setGenre] = useState("All");

  const filtered = useMemo(() => {
    const list = [...catalog.experiences].sort((a, b) => b.currentPlayers - a.currentPlayers);
    if (genre === "All") return list;
    return list.filter((e) => e.genre === genre || e.category === genre);
  }, [catalog.experiences, genre]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <h1 className="font-display text-3xl font-bold text-white">Discover</h1>
      <p className="mt-1 text-sm text-pixo-muted">Explore the best experiences in PIXO.</p>

      <div className="no-scrollbar mt-6 flex gap-2 overflow-x-auto pb-2">
        {genres.map((g) => (
          <button
            key={g}
            onClick={() => setGenre(g)}
            className={cn(
              "chip shrink-0",
              genre === g && "border-pixo-accent bg-pixo-accent/15 text-white",
            )}
          >
            {g}
          </button>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {catalog.loading
          ? Array.from({ length: 8 }).map((_, i) => <GameCardSkeleton key={i} />)
          : filtered.map((e) => <GameCard key={e.id} experience={e} creator={catalog.userMap.get(e.creatorId)} />)}
      </div>
    </div>
  );
}
