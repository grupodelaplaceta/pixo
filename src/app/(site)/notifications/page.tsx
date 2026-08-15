"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSession } from "@/lib/store/session";
import { api } from "@/lib/db";
import type { Notification } from "@/types";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { timeAgo } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

const typeMeta: Record<Notification["type"], { icon: string; tone: "accent" | "cyan" | "green" | "yellow" | "pink" | "muted" }> = {
  friend_request: { icon: "🤝", tone: "cyan" },
  friend_accepted: { icon: "🎉", tone: "green" },
  experience_update: { icon: "🔄", tone: "accent" },
  marketplace_purchase: { icon: "🛍️", tone: "pink" },
  creator_revenue: { icon: "🪙", tone: "yellow" },
  system: { icon: "ℹ️", tone: "muted" },
};

export default function NotificationsPage() {
  const { user } = useSession();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    if (!user) return;
    const n = await api.getNotifications(user.id);
    setNotifications(n);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, [user?.id]);

  async function markRead(id: string) {
    if (!user) return;
    await api.markNotificationRead(user.id, id);
    setNotifications((ns) => ns.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }

  async function markAll() {
    if (!user) return;
    await api.markAllNotificationsRead(user.id);
    setNotifications((ns) => ns.map((n) => ({ ...n, read: true })));
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Notifications</h1>
          <p className="mt-1 text-sm text-pixo-muted">{notifications.filter((n) => !n.read).length} unread</p>
        </div>
        <Button variant="secondary" size="sm" onClick={markAll}>Mark all read</Button>
      </div>

      <div className="mt-6 space-y-2">
        {loading
          ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-xl" />)
          : notifications.map((n) => {
              const meta = typeMeta[n.type];
              const content = (
                <div
                  onClick={() => !n.read && markRead(n.id)}
                  className={cn(
                    "flex items-start gap-3 rounded-xl border px-4 py-3 transition-colors",
                    n.read ? "border-pixo-border bg-pixo-surface" : "border-pixo-accent/40 bg-pixo-accent/5",
                  )}
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-pixo-surface3 text-lg">{meta.icon}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-white">{n.title}</p>
                      {!n.read && <span className="h-2 w-2 rounded-full bg-pixo-accent" />}
                    </div>
                    <p className="mt-0.5 text-sm text-white/70">{n.body}</p>
                    <p className="mt-1 text-[11px] text-pixo-dim">{timeAgo(n.createdAt)}</p>
                  </div>
                  <Badge tone={meta.tone}>{n.type.replace(/_/g, " ")}</Badge>
                </div>
              );
              return n.link ? <Link key={n.id} href={n.link}>{content}</Link> : <div key={n.id}>{content}</div>;
            })}
      </div>

      {!loading && notifications.length === 0 && (
        <p className="mt-8 text-center text-sm text-pixo-muted">You're all caught up 🎉</p>
      )}
    </div>
  );
}
