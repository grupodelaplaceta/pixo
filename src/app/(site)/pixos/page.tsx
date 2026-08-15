"use client";

import { useEffect, useState } from "react";
import { useSession } from "@/lib/store/session";
import { useWallet } from "@/lib/store/wallet";
import { toast } from "@/lib/store/toast";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { PixosIcon } from "@/components/ui/PixosIcon";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { timeAgo } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

// Simulated bundles. Exchange rate: 1 € = 2,500 Pixos.
// Replace `completePixosPurchase` with a Stripe/PayPal integration later.
const bundles = [
  { id: "b1", amount: 1000, price: 0.4, bonus: 0 },
  { id: "b2", amount: 2500, price: 1.0, bonus: 100 },
  { id: "b3", amount: 10000, price: 4.0, bonus: 500 },
  { id: "b4", amount: 25000, price: 10.0, bonus: 2500 },
];

export default function PixosPage() {
  const { user } = useSession();
  const wallet = useWallet();
  const [buyOpen, setBuyOpen] = useState(false);
  const [claiming, setClaiming] = useState(false);

  useEffect(() => {
    if (user) wallet.load(user.id);
  }, [user?.id]);

  async function claimDaily() {
    if (!user) return;
    setClaiming(true);
    try {
      await wallet.claimDaily(user.id);
      toast.success("Daily reward claimed", "+500 Pixos");
    } catch (err) {
      toast.error("Already claimed", err instanceof Error ? err.message : "");
    } finally {
      setClaiming(false);
    }
  }

  async function buyBundle(amount: number, price: number) {
    if (!user) return;
    // Simulated payment — no real charge.
    await wallet.add(user.id, amount, "pixos_purchase", `Pixos Bundle — ${amount.toLocaleString("en-US")}`);
    setBuyOpen(false);
    toast.success("Pixos added", `Purchased ${amount.toLocaleString("en-US")} Pixos (simulated $${price.toFixed(2)}).`);
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <h1 className="font-display text-3xl font-bold text-white">Pixos</h1>
      <p className="mt-1 text-sm text-pixo-muted">Your PIXO wallet and transaction history.</p>

      {!wallet.ready ? (
        <Skeleton className="mt-6 h-40 w-full rounded-2xl" />
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="relative overflow-hidden rounded-2xl border border-pixo-border bg-pixo-surface p-6">
            <div className="grid-overlay absolute inset-0" />
            <div className="relative">
              <p className="text-sm font-semibold text-pixo-muted">Balance</p>
              <p className="mt-2 flex items-center gap-3 font-display text-4xl font-bold text-white">
                <PixosIcon className="h-9 w-9" /> {wallet.balance.toLocaleString("en-US")}
              </p>
              <p className="mt-1 text-sm text-pixo-dim">Pixos</p>
              <div className="mt-5 flex gap-2">
                <Button onClick={() => setBuyOpen(true)}>BUY PIXOS</Button>
                <Button variant="secondary" onClick={claimDaily} disabled={claiming}>
                  {claiming ? "Claiming…" : "🎁 Daily Reward"}
                </Button>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-pixo-border bg-pixo-surface p-6">
            <p className="text-sm font-semibold text-pixo-muted">Ways to earn</p>
            <ul className="mt-3 space-y-2.5 text-sm text-white/80">
              <li className="flex gap-2"><span>🎁</span> Daily rewards — +500 Pixos/day</li>
              <li className="flex gap-2"><span>🛠️</span> Sell items on the Marketplace</li>
              <li className="flex gap-2"><span>🎮</span> Creator revenue from your games</li>
              <li className="flex gap-2"><span>🏆</span> Achievements & events</li>
            </ul>
          </div>
        </div>
      )}

      {/* History */}
      <div className="mt-8">
        <h2 className="section-title">History</h2>
        <div className="mt-4 overflow-hidden rounded-2xl border border-pixo-border">
          {wallet.transactions.length === 0 ? (
            <p className="p-6 text-sm text-pixo-muted">No transactions yet.</p>
          ) : (
            <ul className="divide-y divide-pixo-border">
              {wallet.transactions.slice(0, 20).map((t) => (
                <li key={t.id} className="flex items-center justify-between bg-pixo-surface px-4 py-3">
                  <div className="flex items-center gap-3">
                    <span className={cn(
                      "grid h-9 w-9 place-items-center rounded-lg font-bold",
                      t.amount > 0 ? "bg-pixo-green/10 text-pixo-green" : "bg-pixo-red/10 text-pixo-red",
                    )}>
                      {t.amount > 0 ? "+" : "−"}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-white">{t.description}</p>
                      <p className="text-[11px] text-pixo-dim">{timeAgo(t.createdAt)}</p>
                    </div>
                  </div>
                  <span className={cn("font-display text-sm font-bold", t.amount > 0 ? "text-pixo-green" : "text-pixo-red")}>
                    {t.amount > 0 ? "+" : ""}{t.amount.toLocaleString("en-US")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Buy modal */}
      <Modal open={buyOpen} onClose={() => setBuyOpen(false)} title="Buy Pixos" maxWidth="max-w-md">
        <p className="mb-4 text-xs text-pixo-muted">
          Demo mode — payments are simulated. A production build connects Stripe/PayPal here.
        </p>
        <div className="grid gap-3">
          {bundles.map((b) => (
            <button
              key={b.id}
              onClick={() => buyBundle(b.amount, b.price)}
              className="flex items-center justify-between rounded-xl border border-pixo-border bg-pixo-surface2 px-4 py-3 transition-colors hover:border-pixo-accent"
            >
              <div className="flex items-center gap-3">
                <PixosIcon className="h-7 w-7" />
                <div className="text-left">
                  <p className="font-display text-sm font-bold text-white">{b.amount.toLocaleString("en-US")} Pixos</p>
                  {b.bonus > 0 && <Badge tone="green" className="mt-0.5">+{b.bonus} bonus</Badge>}
                </div>
              </div>
              <span className="text-sm font-bold text-pixo-yellow">${b.price.toFixed(2)}</span>
            </button>
          ))}
        </div>
      </Modal>
    </div>
  );
}
