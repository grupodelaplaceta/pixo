"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Logo } from "@/components/ui/Logo";
import { Button } from "@/components/ui/Button";
import { useSession } from "@/lib/store/session";
import { useWallet } from "@/lib/store/wallet";
import { useInventory } from "@/lib/store/inventory";
import { useAvatar } from "@/lib/store/avatar";

export default function LoginPage() {
  const router = useRouter();
  const login = useSession((s) => s.login);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(username, password);
      const user = useSession.getState().user!;
      await Promise.all([
        useWallet.getState().load(user.id),
        useInventory.getState().load(user.id),
        useAvatar.getState().load(user.id),
      ]);
      router.push("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-hero-radial grid min-h-screen place-items-center px-4">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <Logo size="lg" />
        </div>
        <div className="card p-8">
          <h1 className="font-display text-2xl font-bold text-white">Welcome back</h1>
          <p className="mt-1 text-sm text-pixo-muted">Log in to play, create and trade.</p>

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-pixo-muted">Username</label>
              <input className="input" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Nova" required />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-pixo-muted">Password</label>
              <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••" required />
            </div>
            {error && <p className="text-sm font-medium text-pixo-red">{error}</p>}
            <Button type="submit" className="w-full" size="lg" disabled={loading}>
              {loading ? "Logging in…" : "Log in"}
            </Button>
          </form>

          <div className="mt-5 rounded-xl border border-pixo-border bg-pixo-surface2 p-3 text-center text-xs text-pixo-muted">
            Demo account: <span className="font-semibold text-white">Nova</span> / <span className="font-semibold text-white">pixo123</span>
          </div>

          <p className="mt-6 text-center text-sm text-pixo-muted">
            New to PIXO?{" "}
            <Link href="/register" className="font-semibold text-pixo-accent hover:text-pixo-accent2">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
