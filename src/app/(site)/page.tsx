"use client";

import Link from "next/link";
import { Children, useMemo } from "react";
import { useSession } from "@/lib/store/session";
import { useCatalog } from "@/lib/hooks/useCatalog";
import { GameCard } from "@/components/ui/GameCard";
import { ItemCard } from "@/components/ui/ItemCard";
import { GameThumb } from "@/components/ui/GameThumb";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { GameCardSkeleton } from "@/components/ui/Skeleton";
import { formatNumber } from "@/lib/utils/format";

export default function HomePage() {
  const { user } = useSession();
  const catalog = useCatalog();
  const { experiences, userMap, items, loading } = catalog;

  const featured = experiences.find((e) => e.slug === "urbania") ?? experiences[0];

  const sections = useMemo(() => {
    if (!experiences.length) return [];
    const byLikes = [...experiences].sort((a, b) => b.likes - a.likes);
    const byPlayers = [...experiences].sort((a, b) => b.currentPlayers - a.currentPlayers);
    const byDate = [...experiences].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
    return [
      { title: "Recommended for You", subtitle: "Picked for your taste", items: byLikes.slice(0, 8) },
      { title: "Trending", subtitle: "Rising fast this week", items: byPlayers.slice(0, 8) },
      { title: "Popular Right Now", subtitle: "Everyone's playing", items: byPlayers.slice(0, 8) },
      { title: "New Experiences", subtitle: "Fresh from creators", items: byDate.slice(0, 8) },
      { title: "Most Played", subtitle: "All-time favourites", items: [...experiences].sort((a, b) => b.visits - a.visits).slice(0, 8) },
    ];
  }, [experiences]);

  const topCreators = useMemo(
    () => [...catalog.users].filter((u) => u.isCreator).sort((a, b) => b.followersCount - a.followersCount).slice(0, 8),
    [catalog.users],
  );

  return (
    <div className="bg-hero-radial">
      <div className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        {/* HERO */}
        {featured && !loading ? (
          <section className="relative mt-6 overflow-hidden rounded-3xl border border-pixo-border">
            <GameThumb spec={featured.thumbnail} className="absolute inset-0 h-full w-full rounded-none" />
            <div className="grid-overlay absolute inset-0" />
            <div className="relative flex min-h-[440px] flex-col justify-end bg-gradient-to-t from-pixo-bg via-pixo-bg/70 to-transparent p-6 sm:p-10">
              <div className="max-w-2xl animate-fade-up">
                <div className="mb-3 flex items-center gap-2">
                  <Badge tone="accent">Featured</Badge>
                  <Badge tone="muted">{featured.category}</Badge>
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-white/80">
                    <span className="h-1.5 w-1.5 rounded-full bg-pixo-green animate-pulse-soft" />
                    {formatNumber(featured.currentPlayers)} playing
                  </span>
                </div>
                <h1 className="font-display text-4xl font-bold leading-tight text-white sm:text-6xl">{featured.name}</h1>
                <p className="mt-3 line-clamp-2 max-w-xl text-sm text-white/70 sm:text-base">{featured.description}</p>
                <p className="mt-3 text-sm font-semibold text-white/80">
                  by {userMap.get(featured.creatorId)?.displayName ?? "PIXO"}
                </p>
                <div className="mt-6 flex items-center gap-3">
                  <Link href={`/games/${featured.slug}`}>
                    <Button size="xl" className="min-w-40">
                      ▶ PLAY
                    </Button>
                  </Link>
                  <Link href={`/games/${featured.slug}`}>
                    <Button variant="secondary" size="xl">♡ Favorite</Button>
                  </Link>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <section className="mt-6 h-[440px] overflow-hidden rounded-3xl border border-pixo-border">
            <div className="skeleton h-full w-full" />
          </section>
        )}

        {/* Quick greeting */}
        {user && (
          <p className="mt-8 font-display text-2xl font-bold text-white">
            Hey, {user.displayName} <span className="inline-block">👋</span>
          </p>
        )}

        {/* Shelves */}
        <div className="mt-2 space-y-12">
          {loading
            ? Array.from({ length: 3 }).map((_, i) => (
                <div key={i}>
                  <SectionHeader title="" />
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                    {Array.from({ length: 4 }).map((_, j) => (
                      <GameCardSkeleton key={j} />
                    ))}
                  </div>
                </div>
              ))
            : sections.map((s) => (
                <section key={s.title}>
                  <SectionHeader title={s.title} subtitle={s.subtitle} href="/games" />
                  <Shelf>
                    {s.items.map((e) => (
                      <GameCard key={e.id} experience={e} creator={userMap.get(e.creatorId)} />
                    ))}
                  </Shelf>
                </section>
              ))}

          {/* Continue playing */}
          {!loading && (
            <section>
              <SectionHeader title="Continue Playing" subtitle="Jump back in" href="/games" />
              <Shelf>
                {experiences.slice(0, 4).map((e) => (
                  <Link key={e.id} href={`/games/${e.slug}`} className="group relative w-72 shrink-0 overflow-hidden rounded-xl border border-pixo-border">
                    <GameThumb spec={e.thumbnail} className="aspect-video w-full rounded-b-none" showPlay />
                    <div className="p-3">
                      <p className="truncate font-display text-sm font-bold text-white">{e.name}</p>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-pixo-surface2">
                        <div className="h-full w-2/3 rounded-full bg-brand-gradient" />
                      </div>
                      <p className="mt-1.5 text-[11px] text-pixo-muted">Progress · Chapter 4</p>
                    </div>
                  </Link>
                ))}
              </Shelf>
            </section>
          )}

          {/* Top creators */}
          {!loading && (
            <section>
              <SectionHeader title="Top Creators" subtitle="The minds behind PIXO" href="/games" />
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {topCreators.map((c) => (
                  <Link key={c.id} href={`/profile/${c.username}`} className="card card-hover flex items-center gap-3 p-4">
                    <span className="bg-brand-gradient grid h-12 w-12 shrink-0 place-items-center rounded-xl font-display text-lg font-bold text-white">
                      {c.displayName.charAt(0)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-bold text-white">{c.displayName}</p>
                      <p className="truncate text-xs text-pixo-muted">{formatNumber(c.followersCount)} followers</p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Featured marketplace */}
          {!loading && (
            <section>
              <SectionHeader title="Featured Marketplace" subtitle="Fresh drops for your avatar" href="/marketplace" />
              <Shelf>
                {items.slice(0, 8).map((i) => (
                  <ItemCard key={i.id} item={i} creator={userMap.get(i.creatorId)} />
                ))}
              </Shelf>
            </section>
          )}

          {/* CTA */}
          <section className="relative overflow-hidden rounded-3xl border border-pixo-border bg-pixo-surface p-8 text-center sm:p-14">
            <div className="grid-overlay absolute inset-0" />
            <div className="relative">
              <h2 className="font-display text-3xl font-bold text-white sm:text-4xl">Build your own world</h2>
              <p className="mx-auto mt-3 max-w-lg text-sm text-pixo-muted">
                PIXO Studio lets you design 3D experiences right in your browser. Create, publish and earn Pixos.
              </p>
              <div className="mt-6 flex justify-center gap-3">
                <Link href="/create">
                  <Button size="lg">Open Creator Hub</Button>
                </Link>
                <Link href="/marketplace">
                  <Button variant="secondary" size="lg">Browse Marketplace</Button>
                </Link>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function Shelf({ children }: { children: React.ReactNode }) {
  return (
    <div className="no-scrollbar -mx-4 flex gap-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6">
      {Children.map(children, (child, i) => (
        <div key={i} className="w-64 shrink-0 sm:w-72">
          {child}
        </div>
      ))}
    </div>
  );
}
