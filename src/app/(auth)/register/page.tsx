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

export default function RegisterPage() {
  const router = useRouter();
  const register = useSession((s) => s.register);
  const [form, setForm] = useState({ username: "", displayName: "", email: "", password: "" });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function set<K extends keyof typeof form>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await register(form.username, form.displayName, form.email, form.password);
      const user = useSession.getState().user!;
      await Promise.all([
        useWallet.getState().load(user.id),
        useInventory.getState().load(user.id),
        useAvatar.getState().load(user.id),
      ]);
      router.push("/avatar");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-hero-radial grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <Logo size="lg" />
        </div>
        <div className="card p-8">
          <h1 className="font-display text-2xl font-bold text-white">Join PIXO</h1>
          <p className="mt-1 text-sm text-pixo-muted">Create your account and get 250 starter Pixos.</p>

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-pixo-muted">Username</label>
              <input className="input" value={form.username} onChange={(e) => set("username", e.target.value)} placeholder="YourUniqueName" required />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-pixo-muted">Display name</label>
              <input className="input" value={form.displayName} onChange={(e) => set("displayName", e.target.value)} placeholder="Your Name" />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-pixo-muted">Email</label>
              <input className="input" type="email" value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="you@example.com" required />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-pixo-muted">Password</label>
              <input className="input" type="password" value={form.password} onChange={(e) => set("password", e.target.value)} placeholder="At least 6 characters" required />
            </div>
            {error && <p className="text-sm font-medium text-pixo-red">{error}</p>}
            <Button type="submit" className="w-full" size="lg" disabled={loading}>
              {loading ? "Creating account…" : "Create account"}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-pixo-muted">
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-pixo-accent hover:text-pixo-accent2">
              Log in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
