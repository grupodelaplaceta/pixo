"use client";

import Link from "next/link";
import type { Experience, User } from "@/types";
import { GameThumb } from "@/components/ui/GameThumb";
import { Badge } from "@/components/ui/Badge";
import { formatNumber } from "@/lib/utils/format";

export function GameCard({ experience, creator }: { experience: Experience; creator?: User | null }) {
  return (
    <Link href={`/games/${experience.slug}`} className="group block w-full">
      <div className="card card-hover overflow-hidden">
        <div className="group relative">
          <GameThumb spec={experience.thumbnail} className="aspect-video w-full rounded-b-none" showPlay />
          <div className="absolute left-2.5 top-2.5 flex items-center gap-1 rounded-md bg-black/55 px-2 py-1 text-[11px] font-semibold text-white backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-pixo-green animate-pulse-soft" />
            {formatNumber(experience.currentPlayers)} playing
          </div>
          <div className="absolute right-2.5 top-2.5">
            <Badge tone="muted" className="bg-black/55 backdrop-blur">{experience.category}</Badge>
          </div>
        </div>
        <div className="p-3.5">
          <h3 className="truncate font-display text-[15px] font-bold text-white transition-colors group-hover:text-pixo-accent2">
            {experience.name}
          </h3>
          <div className="mt-1 flex items-center justify-between text-xs text-pixo-muted">
            <span className="truncate">by {creator?.displayName ?? "PIXO"}</span>
            <span className="flex items-center gap-1 font-medium">
              <span className="text-pixo-pink">♥</span> {formatNumber(experience.likes)}
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
