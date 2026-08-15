"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSession } from "@/lib/store/session";
import { api } from "@/lib/db";
import type { Friendship, User } from "@/types";
import { toast } from "@/lib/store/toast";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils/cn";

export default function FriendsPage() {
  const { user } = useSession();
  const [friends, setFriends] = useState<{ user: User; friendship: Friendship }[]>([]);
  const [requests, setRequests] = useState<{ user: User; friendship: Friendship }[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<User[]>([]);

  async function load() {
    if (!user) return;
    const [f, r] = await Promise.all([api.getFriends(user.id), api.getPendingFriendRequests(user.id)]);
    setFriends(f);
    setRequests(r);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, [user?.id]);

  async function onSearch(q: string) {
    setSearch(q);
    if (q.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    const res = await api.search(q);
    setSearchResults(res.users.filter((u) => u.id !== user?.id));
  }

  async function addFriend(target: User) {
    if (!user) return;
    try {
      await api.sendFriendRequest(user.id, target.id);
      toast.success("Request sent", `Friend request sent to ${target.displayName}.`);
      setSearch("");
      setSearchResults([]);
    } catch (err) {
      toast.error("Could not add", err instanceof Error ? err.message : "");
    }
  }

  async function respond(id: string, accept: boolean) {
    if (!user) return;
    await api.respondFriendRequest(user.id, id, accept);
    toast.success(accept ? "Friend added" : "Request declined");
    load();
  }

  async function remove(friendId: string) {
    if (!user) return;
    await api.removeFriend(user.id, friendId);
    toast.success("Friend removed");
    load();
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Friends</h1>
          <p className="mt-1 text-sm text-pixo-muted">{friends.length} friends</p>
        </div>
        <div className="relative w-full sm:w-72">
          <input className="input pl-9" placeholder="Add friend by username…" value={search} onChange={(e) => onSearch(e.target.value)} />
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-pixo-dim">
            <circle cx="11" cy="11" r="7" /><path d="M21 21l-4.35-4.35" />
          </svg>
          {searchResults.length > 0 && (
            <div className="absolute left-0 right-0 top-11 z-10 overflow-hidden rounded-xl border border-pixo-border bg-pixo-surface shadow-card">
              {searchResults.map((u) => (
                <button
                  key={u.id}
                  onClick={() => addFriend(u)}
                  className="flex w-full items-center justify-between px-3.5 py-2.5 text-sm transition-colors hover:bg-pixo-surface2"
                >
                  <span className="flex items-center gap-2 text-white">
                    <span className="bg-brand-gradient grid h-7 w-7 place-items-center rounded-lg text-xs font-bold">{u.displayName.charAt(0)}</span>
                    {u.displayName} <span className="text-xs text-pixo-dim">@{u.username}</span>
                  </span>
                  <span className="text-xs font-semibold text-pixo-accent">+ Add</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {requests.length > 0 && (
        <div className="mt-8">
          <h2 className="section-title">Requests</h2>
          <div className="mt-3 space-y-2">
            {requests.map((r) => (
              <div key={r.friendship.id} className="flex items-center justify-between rounded-xl border border-pixo-border bg-pixo-surface px-4 py-3">
                <Link href={`/profile/${r.user.username}`} className="flex items-center gap-3">
                  <span className="bg-brand-gradient grid h-10 w-10 place-items-center rounded-xl font-display font-bold text-white">{r.user.displayName.charAt(0)}</span>
                  <div>
                    <p className="text-sm font-bold text-white">{r.user.displayName}</p>
                    <p className="text-xs text-pixo-muted">@{r.user.username}</p>
                  </div>
                </Link>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => respond(r.friendship.id, true)}>Accept</Button>
                  <Button size="sm" variant="secondary" onClick={() => respond(r.friendship.id, false)}>Decline</Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mt-8">
        <h2 className="section-title">All friends</h2>
        {loading ? (
          <div className="mt-3 space-y-2">
            {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-xl" />)}
          </div>
        ) : friends.length === 0 ? (
          <p className="mt-3 text-sm text-pixo-muted">You have no friends yet. Search a username to add someone.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {friends.map((f) => (
              <div key={f.user.id} className="flex items-center justify-between rounded-xl border border-pixo-border bg-pixo-surface px-4 py-3">
                <Link href={`/profile/${f.user.username}`} className="flex items-center gap-3">
                  <div className="relative">
                    <span className="bg-brand-gradient grid h-10 w-10 place-items-center rounded-xl font-display font-bold text-white">{f.user.displayName.charAt(0)}</span>
                    <span className={cn(
                      "absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-pixo-surface",
                      f.user.status === "online" ? "bg-pixo-green" : f.user.status === "playing" ? "bg-pixo-yellow" : "bg-pixo-dim",
                    )} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">{f.user.displayName}</p>
                    <p className="text-xs text-pixo-muted">
                      {f.user.status === "playing" ? `Playing ${f.user.currentlyPlaying}` : f.user.status === "online" ? "Online" : "Offline"}
                    </p>
                  </div>
                </Link>
                <div className="flex items-center gap-2">
                  <Badge tone={f.user.status === "offline" ? "muted" : "green"}>{f.user.status === "playing" ? "In game" : f.user.status}</Badge>
                  <Button size="sm" variant="ghost" onClick={() => remove(f.user.id)}>Remove</Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
