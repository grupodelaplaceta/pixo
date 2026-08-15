"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useSession } from "@/lib/store/session";
import { api } from "@/lib/db";
import type { AvatarConfig, Experience, Item, User } from "@/types";
import { toast } from "@/lib/store/toast";
import { AvatarCanvas } from "@/components/three/AvatarCanvas";
import { GameCard } from "@/components/ui/GameCard";
import { ItemCard } from "@/components/ui/ItemCard";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatDate, formatNumber } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

const tabs = ["Experiences", "Badges", "Inventory", "Favorites"];

export default function ProfilePage() {
  const params = useParams<{ username: string }>();
  const { user: me } = useSession();
  const [profile, setProfile] = useState<User | null>(null);
  const [avatar, setAvatar] = useState<AvatarConfig | null>(null);
  const [experiences, setExperiences] = useState<Experience[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [favorites, setFavorites] = useState<Experience[]>([]);
  const [badges, setBadges] = useState<string[]>([]);
  const [stats, setStats] = useState({ followers: 0, following: 0, friends: 0 });
  const [following, setFollowing] = useState(false);
  const [tab, setTab] = useState("Experiences");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const u = await api.getUserByUsername(params.username);
      if (!u) {
        setLoading(false);
        return;
      }
      const [av, exps, its, favs, followers, followingList, friends, profileRec] = await Promise.all([
        api.getAvatar(u.id),
        api.getExperiencesByCreator(u.id),
        api.getItemsByCreator(u.id),
        api.getFavorites(u.id),
        api.getFollowers(u.id),
        api.getFollowing(u.id),
        api.getFriends(u.id),
        api.getUsers(),
      ]);
      if (cancelled) return;
      setProfile(u);
      setAvatar(av);
      setExperiences(exps);
      setItems(its);
      setFavorites(favs);
      setStats({ followers: followers.length, following: followingList.length, friends: friends.length });
      const prof = await Promise.resolve(api.getAchievements(u.id).then((a) => a.filter((x) => x.awarded).map((x) => x.name)));
      setBadges([...(u.isCreator ? ["Creator", "Verified"] : ["Player"]), ...prof]);
      if (me) setFollowing(await api.isFollowing(me.id, u.id));
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [params.username, me?.id]);

  if (loading || !profile) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  const isMe = me?.id === profile.id;

  async function toggleFollow() {
    if (!me) return;
    const now = await api.toggleFollow(me.id, profile!.id);
    setFollowing(now);
    setStats((s) => ({ ...s, followers: s.followers + (now ? 1 : -1) }));
  }

  async function addFriend() {
    if (!me) return;
    try {
      await api.sendFriendRequest(me.id, profile!.id);
      toast.success("Request sent", `Friend request sent to ${profile!.displayName}.`);
    } catch (err) {
      toast.error("Could not add", err instanceof Error ? err.message : "");
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Banner + avatar */}
      <div className="relative overflow-hidden rounded-2xl border border-pixo-border bg-hero-radial">
        <div className="h-36 bg-brand-gradient-soft sm:h-44" />
        <div className="grid-overlay absolute inset-0" />
        <div className="relative px-6 pb-6">
          <div className="-mt-16 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-end gap-4">
              <div className="h-28 w-28 overflow-hidden rounded-2xl border-4 border-pixo-bg bg-pixo-bg2 shadow-card">
                {avatar && <AvatarCanvas config={avatar} autoRotate={false} framing="bust" className="h-full w-full" />}
              </div>
              <div className="pb-1">
                <h1 className="font-display text-2xl font-bold text-white">{profile.displayName}</h1>
                <p className="text-sm text-pixo-muted">@{profile.username}</p>
              </div>
            </div>
            <div className="flex gap-2">
              {isMe ? (
                <Link href="/settings"><Button variant="secondary">Edit profile</Button></Link>
              ) : (
                <>
                  <Button variant={following ? "secondary" : "primary"} onClick={toggleFollow}>
                    {following ? "Following" : "Follow"}
                  </Button>
                  <Button variant="secondary" onClick={addFriend}>+ Add Friend</Button>
                </>
              )}
            </div>
          </div>

          <p className="mt-4 max-w-xl text-sm text-white/75">{profile.bio}</p>

          <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
            <span className="text-pixo-muted">Joined {formatDate(profile.joinDate)}</span>
            <span className="text-pixo-dim">·</span>
            <span className="text-white"><b className="font-display">{formatNumber(stats.friends)}</b> <span className="text-pixo-muted">Friends</span></span>
            <span className="text-white"><b className="font-display">{formatNumber(stats.followers)}</b> <span className="text-pixo-muted">Followers</span></span>
            <span className="text-white"><b className="font-display">{formatNumber(stats.following)}</b> <span className="text-pixo-muted">Following</span></span>
            <span className={cn("ml-1 flex items-center gap-1.5", profile.status !== "offline" ? "text-pixo-green" : "text-pixo-dim")}>
              <span className={cn("h-1.5 w-1.5 rounded-full", profile.status === "playing" ? "bg-pixo-yellow" : profile.status === "online" ? "bg-pixo-green" : "bg-pixo-dim")} />
              {profile.status === "playing" ? `Playing ${profile.currentlyPlaying}` : profile.status}
            </span>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-6 border-b border-pixo-border">
        <div className="flex gap-1">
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
        {tab === "Experiences" && (
          experiences.length === 0 ? (
            <p className="text-sm text-pixo-muted">No experiences published yet.</p>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {experiences.map((e) => <GameCard key={e.id} experience={e} creator={profile} />)}
            </div>
          )
        )}

        {tab === "Badges" && (
          <div className="flex flex-wrap gap-2">
            {badges.map((b) => <Badge key={b} tone="accent">🏅 {b}</Badge>)}
          </div>
        )}

        {tab === "Inventory" && (
          items.length === 0 ? (
            <p className="text-sm text-pixo-muted">No public items.</p>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {items.map((i) => <ItemCard key={i.id} item={i} creator={profile} />)}
            </div>
          )
        )}

        {tab === "Favorites" && (
          favorites.length === 0 ? (
            <p className="text-sm text-pixo-muted">No favorites yet.</p>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {favorites.map((e) => <GameCard key={e.id} experience={e} creator={profile} />)}
            </div>
          )
        )}
      </div>
    </div>
  );
}
