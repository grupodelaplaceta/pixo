"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/store/session";
import { api } from "@/lib/db";
import { toast } from "@/lib/store/toast";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { formatDate } from "@/lib/utils/format";
import { getAIConfig, setAIConfig, DEFAULT_AI } from "@/lib/ai/config";

export default function SettingsPage() {
  const { user, setUser, logout } = useSession();
  const router = useRouter();
  const [displayName, setDisplayName] = useState(user?.displayName ?? "");
  const [bio, setBio] = useState(user?.bio ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [saving, setSaving] = useState(false);
  const [ai, setAi] = useState(() => getAIConfig());

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
        <p className="text-sm text-pixo-muted">Please log in to manage your settings.</p>
        <Button className="mt-4" onClick={() => router.push("/login")}>Log in</Button>
      </div>
    );
  }

  async function save() {
    setSaving(true);
    try {
      const updated = await api.updateUser(user!.id, { displayName, bio, email });
      setUser(updated);
      toast.success("Saved", "Your profile has been updated.");
    } catch (err) {
      toast.error("Could not save", err instanceof Error ? err.message : "");
    } finally {
      setSaving(false);
    }
  }

  async function resetDemo() {
    await api.resetDemo();
    toast.success("Demo reset", "All demo data restored.");
    window.location.reload();
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <h1 className="font-display text-3xl font-bold text-white">Settings</h1>
      <p className="mt-1 text-sm text-pixo-muted">Manage your PIXO account.</p>

      <div className="mt-6 space-y-4">
        <div className="card space-y-4 p-6">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-pixo-muted">Display name</label>
            <input className="input" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-pixo-muted">Bio</label>
            <textarea className="input min-h-24 resize-none" value={bio} onChange={(e) => setBio(e.target.value)} />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-pixo-muted">Email</label>
            <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <Button onClick={save} disabled={saving}>{saving ? "Saving…" : "Save changes"}</Button>
        </div>

        <div className="card p-6">
          <h3 className="font-display text-sm font-bold text-white">Account</h3>
          <div className="mt-3 space-y-2 text-sm text-pixo-muted">
            <p>Username: <span className="font-semibold text-white">@{user.username}</span></p>
            <p>Member since: <span className="font-semibold text-white">{formatDate(user.joinDate)}</span></p>
            <p className="flex items-center gap-2">Role: <Badge tone={user.isAdmin ? "accent" : "muted"}>{user.isAdmin ? "Admin" : "Player"}</Badge></p>
          </div>
        </div>

        <div className="card p-6">
          <h3 className="font-display text-sm font-bold text-white">AI Assistant</h3>
          <p className="mt-1 text-xs text-pixo-muted">
            Bring your own key (DeepSeek or any OpenAI-compatible API). The key is stored only in your browser and used to generate scenes in PIXO Studio.
          </p>
          <div className="mt-4 space-y-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-pixo-muted">API key</label>
              <input
                className="input"
                type="password"
                placeholder="sk-…"
                value={ai.apiKey}
                onChange={(e) => setAi((a) => ({ ...a, apiKey: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-pixo-muted">Base URL</label>
                <input className="input" value={ai.baseUrl} onChange={(e) => setAi((a) => ({ ...a, baseUrl: e.target.value }))} />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-pixo-muted">Model</label>
                <input className="input" value={ai.model} onChange={(e) => setAi((a) => ({ ...a, model: e.target.value }))} />
              </div>
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => { setAIConfig(ai); toast.success("Saved", "AI configuration stored locally."); }}>Save AI config</Button>
              <Button size="sm" variant="secondary" onClick={() => { setAi(DEFAULT_AI); setAIConfig(DEFAULT_AI); }}>Reset</Button>
            </div>
          </div>
        </div>

        <div className="card p-6">
          <h3 className="font-display text-sm font-bold text-white">Danger zone</h3>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={resetDemo}>Reset demo data</Button>
            <Button variant="danger" size="sm" onClick={async () => { await logout(); router.push("/"); }}>Log out</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
