"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { Experience, User } from "@/types";
import { api } from "@/lib/db";
import { useSession } from "@/lib/store/session";
import { toast } from "@/lib/store/toast";
import { GameThumb } from "@/components/ui/GameThumb";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatNumber, formatDate, timeAgo } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

const tabs = ["About", "Servers", "Store", "Updates", "Creator", "Ratings"] as const;
type Tab = (typeof tabs)[number];

export default function GameDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useSession();
  const [experience, setExperience] = useState<Experience | null>(null);
  const [creator, setCreator] = useState<User | null>(null);
  const [tab, setTab] = useState<Tab>("About");
  const [favorite, setFavorite] = useState(false);
  const [joining, setJoining] = useState<string | null>(null);
  const [ownedPasses, setOwnedPasses] = useState<string[]>([]);
  const [buyingPass, setBuyingPass] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const exp = await api.getExperienceById(params.id);
      if (cancelled) return;
      setExperience(exp);
      if (exp) {
        const c = await api.getUserById(exp.creatorId);
        if (!cancelled) setCreator(c);
        if (user) {
          const fav = await api.isFavorite(user.id, exp.id);
          if (!cancelled) setFavorite(fav);
          const owned = await api.getOwnedPasses(user.id);
          if (!cancelled) setOwnedPasses(owned);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [params.id, user?.id]);

  const likeRatio = useMemo(() => {
    if (!experience) return 0;
    const total = experience.likes + experience.dislikes;
    return total === 0 ? 0 : Math.round((experience.likes / total) * 100);
  }, [experience]);

  // Procedural "screenshots" carousel (variations of the key art).
  const shots = useMemo(() => {
    if (!experience) return [];
    const b = experience.thumbnail;
    return [
      b,
      { ...b, from: shade(b.from, -40), to: shade(b.to, -40) },
      { ...b, from: shade(b.from, 25), to: shade(b.to, 25) },
    ];
  }, [experience]);

  if (!experience) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <Skeleton className="h-[360px] w-full rounded-2xl" />
      </div>
    );
  }

  async function toggleFavorite() {
    if (!user) {
      router.push("/login");
      return;
    }
    const nowFav = await api.toggleFavoriteExperience(user.id, experience!.id);
    setFavorite(nowFav);
    toast.success(nowFav ? "Added to favorites" : "Removed from favorites", experience!.name);
  }

  async function like() {
    const exp = await api.likeExperience(experience!.id);
    setExperience(exp);
    toast.success("Liked", `You liked ${exp.name}`);
  }

  async function share() {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied", "Share it with your friends.");
    } catch {
      toast.info("Share", url);
    }
  }

  function play() {
    // Every experience launches a playable world (Urbania or the round-based Obby).
    router.push(`/play/${experience!.slug}`);
  }

  function joinServer(name: string) {
    setJoining(name);
    setTimeout(() => {
      setJoining(null);
      toast.success("Connected", `You joined ${name}.`);
    }, 1600);
  }

  async function buyPass(passId: string) {
    if (!user) {
      router.push("/login");
      return;
    }
    setBuyingPass(passId);
    try {
      await api.buyGamePass(user.id, experience!.id, passId);
      setOwnedPasses((p) => [...p, passId]);
      toast.success("Game pass unlocked", "It is now active on your account.");
    } catch (err) {
      toast.error("Purchase failed", err instanceof Error ? err.message : "Unknown error");
    } finally {
      setBuyingPass(null);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      {/* Breadcrumb */}
      <nav className="mb-4 text-xs text-pixo-dim">
        <Link href="/" className="hover:text-white">PIXO</Link> › <Link href="/games" className="hover:text-white">Experiences</Link> ›{" "}
        <span className="text-white">{experience.name}</span>
      </nav>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        {/* Main */}
        <div>
          <div className="overflow-hidden rounded-2xl border border-pixo-border">
            <GameThumb spec={experience.thumbnail} className="aspect-video w-full rounded-none" />
          </div>

          {/* Screenshot carousel */}
          <div className="mt-3 flex gap-3">
            {shots.map((s, i) => (
              <div key={i} className="flex-1 overflow-hidden rounded-xl border border-pixo-border">
                <GameThumb spec={s} className="aspect-video w-full rounded-none" />
              </div>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button size="lg" onClick={play} className="min-w-36">
              ▶ PLAY
            </Button>
            <Button variant="secondary" size="lg" onClick={toggleFavorite}>
              {favorite ? "♥ Favorited" : "♡ Favorite"}
            </Button>
            <Button variant="secondary" size="lg" onClick={share}>↗ Share</Button>
            <div className="ml-auto flex items-center gap-2 text-xs text-pixo-muted">
              <Badge tone="green">★ {formatNumber(experience.visits)} visits</Badge>
            </div>
          </div>

          <h1 className="mt-5 font-display text-3xl font-bold text-white">{experience.name}</h1>
          <p className="mt-1 text-sm text-pixo-muted">
            by{" "}
            <Link href={`/profile/${creator?.username ?? ""}`} className="font-semibold text-pixo-accent hover:text-pixo-accent2">
              {creator?.displayName ?? "PIXO"}
            </Link>{" "}
            · {experience.category}
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            {experience.tags.map((t) => (
              <Badge key={t} tone="muted">#{t}</Badge>
            ))}
            <Badge tone="cyan">{experience.ageRating}</Badge>
            <Badge tone="muted">v{experience.version}</Badge>
            <Badge tone="muted">{formatDate(experience.publishedAt)}</Badge>
          </div>

          {/* Tabs */}
          <div className="mt-6 border-b border-pixo-border">
            <div className="no-scrollbar flex gap-1 overflow-x-auto">
              {tabs.map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={cn(
                    "border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors",
                    tab === t ? "border-pixo-accent text-white" : "border-transparent text-pixo-muted hover:text-white",
                  )}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="py-6">
            {tab === "About" && (
              <div className="space-y-4">
                <p className="text-sm leading-relaxed text-white/80">{experience.description}</p>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <Stat label="Playing now" value={formatNumber(experience.currentPlayers)} />
                  <Stat label="Max players" value={`${experience.maxPlayers}`} />
                  <Stat label="Likes" value={formatNumber(experience.likes)} />
                  <Stat label="Favorites" value={formatNumber(experience.favorites)} />
                </div>
              </div>
            )}

            {tab === "Servers" && (
              <div className="space-y-2">
                {experience.servers.length === 0 ? (
                  <p className="text-sm text-pixo-muted">No public servers yet — private sessions only.</p>
                ) : (
                  experience.servers.map((s) => (
                    <div key={s.id} className="flex items-center justify-between rounded-xl border border-pixo-border bg-pixo-surface px-4 py-3">
                      <div>
                        <p className="font-display text-sm font-bold text-white">{s.name}</p>
                        <p className="text-xs text-pixo-muted">{s.ping}ms ping</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className={cn("text-sm font-semibold", s.players >= s.maxPlayers ? "text-pixo-red" : "text-pixo-green")}>
                          {s.players}/{s.maxPlayers}
                        </span>
                        <Button size="sm" variant="secondary" disabled={s.players >= s.maxPlayers} onClick={() => joinServer(s.name)}>
                          JOIN
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === "Store" && (
              <div className="space-y-2">
                {experience.passes.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-pixo-dim">Game passes</p>
                    {experience.passes.map((p) => {
                      const owned = ownedPasses.includes(p.id);
                      return (
                        <div key={p.id} className="flex items-center justify-between rounded-xl border border-pixo-border bg-pixo-surface px-4 py-3">
                          <div className="flex items-center gap-3">
                            <span className="grid h-10 w-10 place-items-center rounded-lg bg-pixo-surface2 text-xl">{p.icon}</span>
                            <div>
                              <p className="text-sm font-semibold text-white">{p.name}</p>
                              <p className="text-xs text-pixo-muted">{p.description}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-sm font-bold text-pixo-yellow">🪙 {p.price.toLocaleString()}</span>
                            <Button size="sm" variant={owned ? "secondary" : "primary"} disabled={owned} onClick={() => buyPass(p.id)}>
                              {owned ? "✓ Owned" : buyingPass === p.id ? "Buying…" : "BUY"}
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
                {experience.storeItems.length === 0 ? (
                  <p className="text-sm text-pixo-muted">No store items yet.</p>
                ) : (
                  experience.storeItems.map((id) => (
                    <Link key={id} href={`/marketplace/${id}`} className="block rounded-xl border border-pixo-border bg-pixo-surface px-4 py-3 transition-colors hover:border-pixo-border2">
                      <p className="text-sm font-semibold text-white">View item in Marketplace →</p>
                    </Link>
                  ))
                )}
              </div>
            )}

            {tab === "Updates" && (
              <div className="space-y-3">
                {experience.updates.length === 0 ? (
                  <p className="text-sm text-pixo-muted">No updates published yet.</p>
                ) : (
                  experience.updates.map((u) => (
                    <div key={u.id} className="rounded-xl border border-pixo-border bg-pixo-surface p-4">
                      <div className="flex items-center justify-between">
                        <p className="font-display text-sm font-bold text-white">v{u.version}</p>
                        <p className="text-xs text-pixo-muted">{timeAgo(u.date)}</p>
                      </div>
                      <p className="mt-1 text-sm text-white/75">{u.notes}</p>
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === "Creator" && (
              <div className="flex items-center gap-4 rounded-xl border border-pixo-border bg-pixo-surface p-5">
                <span className="bg-brand-gradient grid h-16 w-16 place-items-center rounded-2xl font-display text-2xl font-bold text-white">
                  {creator?.displayName.charAt(0)}
                </span>
                <div className="flex-1">
                  <p className="font-display text-lg font-bold text-white">{creator?.displayName}</p>
                  <p className="text-xs text-pixo-muted">@{creator?.username}</p>
                  <p className="mt-1 text-sm text-white/75">{creator?.bio}</p>
                </div>
                <div className="flex flex-col gap-2">
                  {user?.id === experience.creatorId && experience.projectId && (
                    <Link href={`/studio/${experience.projectId}`}>
                      <Button variant="primary" size="sm" className="w-full">🛠 Edit in Studio</Button>
                    </Link>
                  )}
                  <Link href={`/profile/${creator?.username}`}>
                    <Button variant="secondary" size="sm" className="w-full">View profile</Button>
                  </Link>
                </div>
              </div>
            )}

            {tab === "Ratings" && (
              <div>
                <div className="flex items-center gap-4">
                  <span className="font-display text-4xl font-bold text-pixo-green">{likeRatio}%</span>
                  <div className="flex-1">
                    <div className="h-3 w-full overflow-hidden rounded-full bg-pixo-surface2">
                      <div className="h-full rounded-full bg-brand-gradient" style={{ width: `${likeRatio}%` }} />
                    </div>
                    <div className="mt-1.5 flex justify-between text-xs text-pixo-muted">
                      <span>♥ {formatNumber(experience.likes)}</span>
                      <span>👎 {formatNumber(experience.dislikes)}</span>
                    </div>
                  </div>
                </div>
                <Button variant="secondary" size="sm" className="mt-4" onClick={like}>♥ Like this experience</Button>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <aside className="space-y-4">
          <div className="card p-4">
            <h3 className="font-display text-sm font-bold text-white">Quick stats</h3>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-pixo-muted">Visits</dt><dd className="font-semibold text-white">{formatNumber(experience.visits)}</dd></div>
              <div className="flex justify-between"><dt className="text-pixo-muted">Favorites</dt><dd className="font-semibold text-white">{formatNumber(experience.favorites)}</dd></div>
              <div className="flex justify-between"><dt className="text-pixo-muted">Genre</dt><dd className="font-semibold text-white">{experience.genre}</dd></div>
              <div className="flex justify-between"><dt className="text-pixo-muted">Age</dt><dd className="font-semibold text-white">{experience.ageRating}</dd></div>
            </dl>
          </div>
          <div className="card bg-brand-gradient-soft p-4">
            <h3 className="font-display text-sm font-bold text-white">More like this</h3>
            <p className="mt-1 text-xs text-pixo-muted">Discover similar {experience.category.toLowerCase()} experiences.</p>
            <Link href="/games">
              <Button variant="secondary" size="sm" className="mt-3 w-full">Browse games</Button>
            </Link>
          </div>
        </aside>
      </div>

      {/* Join modal */}
      <Modal open={joining !== null} onClose={() => setJoining(null)} title="Connecting" maxWidth="max-w-sm">
        <div className="flex flex-col items-center py-6 text-center">
          <div className="mb-4 h-10 w-10 animate-spin rounded-full border-2 border-pixo-border border-t-pixo-accent" />
          <p className="font-display text-lg font-bold text-white">Joining {joining}…</p>
          <p className="mt-1 text-sm text-pixo-muted">Handshake with game server</p>
        </div>
      </Modal>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-pixo-border bg-pixo-surface p-3.5">
      <p className="font-display text-xl font-bold text-white">{value}</p>
      <p className="text-xs text-pixo-muted">{label}</p>
    </div>
  );
}

function shade(hex: string, amt: number): string {
  const c = hex.replace("#", "");
  if (c.length !== 6) return hex;
  const n = parseInt(c, 16);
  const r = Math.min(255, Math.max(0, ((n >> 16) & 255) + amt));
  const g = Math.min(255, Math.max(0, ((n >> 8) & 255) + amt));
  const b = Math.min(255, Math.max(0, (n & 255) + amt));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}
