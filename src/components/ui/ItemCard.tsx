"use client";

import Link from "next/link";
import type { Item, User } from "@/types";
import { Badge } from "@/components/ui/Badge";
import { PixosIcon } from "@/components/ui/PixosIcon";
import { ItemArt } from "@/components/ui/ItemArt";
import { formatNumber } from "@/lib/utils/format";

const rarityTone: Record<Item["style"]["rarity"], "muted" | "cyan" | "accent" | "yellow"> = {
  common: "muted",
  rare: "cyan",
  epic: "accent",
  legendary: "yellow",
};

export function ItemCard({ item, creator }: { item: Item; creator?: User | null }) {
  return (
    <Link href={`/marketplace/${item.id}`} className="group block w-full">
      <div className="card card-hover overflow-hidden">
        <div
          className="relative grid aspect-square w-full place-items-center"
          style={{
            background: `linear-gradient(145deg, ${item.style.color}26, ${item.style.accent}1f)`,
          }}
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(255,255,255,0.08),transparent_60%)]" />
          <ItemArt item={item} className="h-28 w-28 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3" />
          <div className="absolute right-2 top-2">
            <Badge tone={rarityTone[item.style.rarity]} className="uppercase tracking-wide">
              {item.style.rarity}
            </Badge>
          </div>
        </div>
        <div className="p-3.5">
          <h3 className="truncate font-display text-[15px] font-bold text-white">{item.name}</h3>
          <p className="mt-0.5 truncate text-xs text-pixo-muted">by {creator?.displayName ?? "PIXO"}</p>
          <div className="mt-2.5 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-sm font-bold text-pixo-yellow">
              <PixosIcon className="h-4 w-4" /> {item.price.toLocaleString("en-US")}
            </span>
            <span className="flex items-center gap-1 text-xs text-pixo-muted">
              <span className="text-pixo-pink">♥</span> {formatNumber(item.likes)}
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
