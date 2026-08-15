"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useSession } from "@/lib/store/session";
import { api } from "@/lib/db";
import type { Experience, StudioProject } from "@/types";
import { toast } from "@/lib/store/toast";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { GameThumb } from "@/components/ui/GameThumb";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatNumber, timeAgo } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

export default function CreatePage() {
  const { user } = useSession();
  const router = useRouter();
  const [projects, setProjects] = useState<StudioProject[]>([]);
  const [experiences, setExperiences] = useState<Experience[]>([]);
  const [salesRevenue, setSalesRevenue] = useState(0);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  async function load() {
    if (!user) return;
    const [p, e, revs] = await Promise.all([
      api.getProjects(user.id),
      api.getExperiencesByCreator(user.id),
      api.getCreatorRevenues(user.id),
    ]);
    setProjects(p);
    setExperiences(e);
    setSalesRevenue(revs.reduce((a, r) => a + r.amount, 0));
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, [user?.id]);

  async function createExperience() {
    if (!user) {
      router.push("/login");
      return;
    }
    setCreating(true);
    const project = await api.createProject(user.id, `My Experience ${projects.length + 1}`);
    toast.success("Experience created", "Opening PIXO Studio…");
    router.push(`/studio/${project.id}`);
  }

  const totalVisits = experiences.reduce((a, e) => a + e.visits, 0);
  const totalLikes = experiences.reduce((a, e) => a + e.likes, 0);
  const visitsRevenue = experiences.reduce((a, e) => a + Math.round(e.visits * 0.35), 0);
  const totalRevenue = visitsRevenue + salesRevenue;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-pixo-accent">Creator Hub</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-white">My Experiences</h1>
          <p className="mt-1 text-sm text-pixo-muted">Design, publish and monetize your worlds.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/create/designer">
            <Button variant="secondary" size="lg">🎨 Design clothing</Button>
          </Link>
          <Link href="/create/accessory">
            <Button variant="secondary" size="lg">🧩 Build accessory</Button>
          </Link>
          <Button size="lg" onClick={createExperience} disabled={creating}>
            {creating ? "Creating…" : "+ CREATE EXPERIENCE"}
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard label="Total visits" value={formatNumber(totalVisits)} icon="👀" />
        <StatCard label="Total likes" value={formatNumber(totalLikes)} icon="❤️" />
        <StatCard label="Est. revenue" value={`${formatNumber(totalRevenue)} Pixos`} icon="🪙" />
        <StatCard label="Published" value={formatNumber(experiences.length)} icon="🚀" />
      </div>

      {/* Commission preview */}
      <div className="mt-4 rounded-2xl border border-pixo-border bg-pixo-surface p-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-pixo-dim">Commission split</p>
            <p className="mt-0.5 text-sm text-white">
              You keep <span className="font-bold text-pixo-green">70%</span> of every sale · PIXO keeps 30%
            </p>
          </div>
          <div className="ml-auto flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <span className="text-pixo-muted">
              Game visits <span className="font-bold text-white">≈ {formatNumber(visitsRevenue)}</span>
            </span>
            <span className="text-pixo-muted">
              Marketplace & passes <span className="font-bold text-white">+ {formatNumber(salesRevenue)}</span>
            </span>
            <span className="text-pixo-muted">
              Total <span className="font-bold text-pixo-accent2">{formatNumber(totalRevenue)} Pixos</span>
            </span>
          </div>
        </div>
      </div>

      {/* Projects */}
      <div className="mt-10">
        <h2 className="section-title">Projects</h2>
        {loading ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-44 rounded-xl" />)}
          </div>
        ) : projects.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-pixo-border p-12 text-center">
            <p className="text-3xl">🛠️</p>
            <p className="mt-2 font-display text-lg font-bold text-white">No projects yet</p>
            <p className="mt-1 text-sm text-pixo-muted">Create your first experience and open PIXO Studio.</p>
            <Button className="mt-4" onClick={createExperience}>+ Create Experience</Button>
          </div>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((p) => {
              const published = experiences.find((e) => e.name === p.name);
              return (
                <div key={p.id} className="card card-hover overflow-hidden">
                  <div className="relative h-36 bg-pixo-surface2">
                    {published ? (
                      <GameThumb spec={published.thumbnail} className="h-full w-full rounded-none" />
                    ) : (
                      <div className="grid h-full w-full place-items-center bg-brand-gradient-soft">
                        <span className="text-4xl">🌌</span>
                      </div>
                    )}
                    <div className="absolute left-2 top-2">
                      <Badge tone={p.visibility === "public" ? "green" : p.visibility === "under_review" ? "yellow" : "muted"}>
                        {p.visibility === "under_review" ? "Under Review" : p.visibility}
                      </Badge>
                    </div>
                  </div>
                  <div className="p-4">
                    <h3 className="truncate font-display text-sm font-bold text-white">{p.name}</h3>
                    <p className="mt-1 text-xs text-pixo-muted">
                      {published ? `${formatNumber(published.visits)} visits · ${formatNumber(published.likes)} likes` : `Edited ${timeAgo(p.updatedAt)}`}
                    </p>
                    {published && (
                      <p className="mt-1 text-xs font-semibold text-pixo-yellow">
                        ≈ {formatNumber(Math.round(published.visits * 0.35))} Pixos earned
                      </p>
                    )}
                    <div className="mt-3 flex gap-2">
                      <Link href={`/studio/${p.id}`} className="flex-1">
                        <Button size="sm" className="w-full">Edit in Studio</Button>
                      </Link>
                      <Button size="sm" variant="ghost" onClick={async () => { await api.deleteProject(p.id); load(); toast.success("Deleted", p.name); }}>
                        🗑
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ label, value, icon }: { label: string; value: string; icon: string }) {
  return (
    <div className="card p-5">
      <span className="text-xl">{icon}</span>
      <p className="mt-1.5 font-display text-xl font-bold text-white">{value}</p>
      <p className="text-xs text-pixo-muted">{label}</p>
    </div>
  );
}
