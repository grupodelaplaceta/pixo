"use client";

import { useEffect, useState } from "react";
import { useSession } from "@/lib/store/session";
import { api } from "@/lib/db";
import type { Report, User } from "@/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { toast } from "@/lib/store/toast";
import { formatNumber, timeAgo } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

type AdminStats = Awaited<ReturnType<typeof api.getAdminStats>>;

const statusTone = {
  pending: "yellow",
  reviewing: "cyan",
  resolved: "green",
  rejected: "red",
} as const;

export default function AdminPage() {
  const { user } = useSession();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [tab, setTab] = useState<"overview" | "users" | "reports">("overview");

  useEffect(() => {
    if (!user?.isAdmin) return;
    (async () => {
      const [s, u, r] = await Promise.all([api.getAdminStats(), api.getUsers(), api.getReports()]);
      setStats(s);
      setUsers(u);
      setReports(r);
    })();
  }, [user?.isAdmin]);

  if (!user?.isAdmin) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
        <p className="text-3xl">🛡️</p>
        <p className="mt-2 font-display text-lg font-bold text-white">Admins only</p>
        <p className="mt-1 text-sm text-pixo-muted">You don't have permission to view this area.</p>
      </div>
    );
  }

  async function setStatus(reportId: string, status: Report["status"]) {
    await api.setReportStatus(reportId, status);
    setReports(await api.getReports());
    toast.success("Report updated", `Status set to ${status}.`);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Admin</h1>
          <p className="mt-1 text-sm text-pixo-muted">Platform moderation & economy.</p>
        </div>
        <div className="flex gap-1">
          {(["overview", "users", "reports"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={cn("chip", tab === t && "border-pixo-accent bg-pixo-accent/15 text-white")}
            >
              {t[0].toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {tab === "overview" && (
        <div className="mt-6">
          {!stats ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <StatCard label="Users" value={formatNumber(stats.users)} icon="👥" />
              <StatCard label="Experiences" value={formatNumber(stats.experiences)} icon="🎮" />
              <StatCard label="Marketplace items" value={formatNumber(stats.items)} icon="🛍️" />
              <StatCard label="Total Pixos in circulation" value={formatNumber(stats.totalPixos)} icon="🪙" />
              <StatCard label="Transactions" value={formatNumber(stats.transactions)} icon="💸" />
              <StatCard label="Open reports" value={formatNumber(stats.pendingReports)} icon="🚨" tone="red" />
            </div>
          )}
        </div>
      )}

      {tab === "users" && (
        <div className="mt-6 overflow-hidden rounded-2xl border border-pixo-border">
          <table className="w-full text-left text-sm">
            <thead className="bg-pixo-surface2 text-xs uppercase text-pixo-dim">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Followers</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-pixo-border bg-pixo-surface">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3">
                    <span className="font-semibold text-white">{u.displayName}</span>{" "}
                    <span className="text-xs text-pixo-dim">@{u.username}</span>
                  </td>
                  <td className="px-4 py-3"><Badge tone={u.isAdmin ? "accent" : "muted"}>{u.isAdmin ? "Admin" : u.isCreator ? "Creator" : "Player"}</Badge></td>
                  <td className="px-4 py-3 text-pixo-muted">{formatNumber(u.followersCount)}</td>
                  <td className="px-4 py-3">
                    <span className={u.status === "offline" ? "text-pixo-dim" : "text-pixo-green"}>
                      {u.status === "playing" ? `Playing ${u.currentlyPlaying}` : u.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "reports" && (
        <div className="mt-6 space-y-3">
          {reports.length === 0 ? (
            <p className="text-sm text-pixo-muted">No reports.</p>
          ) : (
            reports.map((r) => (
              <div key={r.id} className="rounded-xl border border-pixo-border bg-pixo-surface p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-display text-sm font-bold text-white">{r.reason}</p>
                    <p className="text-xs text-pixo-muted">
                      {r.targetType} · {r.targetId} · reported {timeAgo(r.createdAt)}
                    </p>
                  </div>
                  <Badge tone={statusTone[r.status]}>{r.status}</Badge>
                </div>
                <p className="mt-2 text-sm text-white/75">{r.details}</p>
                <div className="mt-3 flex gap-2">
                  {(["reviewing", "resolved", "rejected"] as const).map((s) => (
                    <Button key={s} size="sm" variant={r.status === s ? "primary" : "secondary"} onClick={() => setStatus(r.id, s)}>
                      {s[0].toUpperCase() + s.slice(1)}
                    </Button>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, icon, tone = "accent" }: { label: string; value: string; icon: string; tone?: "accent" | "red" }) {
  return (
    <div className="card p-5">
      <span className="text-2xl">{icon}</span>
      <p className="mt-2 font-display text-2xl font-bold text-white">{value}</p>
      <p className={cn("text-xs", tone === "red" ? "text-pixo-red" : "text-pixo-muted")}>{label}</p>
    </div>
  );
}
