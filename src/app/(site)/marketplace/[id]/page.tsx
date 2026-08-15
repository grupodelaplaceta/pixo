"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { AvatarConfig, Item, User } from "@/types";
import { api } from "@/lib/db";
import { useSession } from "@/lib/store/session";
import { useWallet } from "@/lib/store/wallet";
import { useInventory } from "@/lib/store/inventory";
import { useAvatar } from "@/lib/store/avatar";
import { toast } from "@/lib/store/toast";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { PixosIcon } from "@/components/ui/PixosIcon";
import { ItemArt } from "@/components/ui/ItemArt";
import { AvatarCanvas } from "@/components/three/AvatarCanvas";
import { RevenueSplit } from "@/components/ui/RevenueSplit";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatNumber, formatDate } from "@/lib/utils/format";

export default function ItemDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useSession();
  const wallet = useWallet();
  const inventory = useInventory();
  const avatarConfig = useAvatar((s) => s.config);
  const [item, setItem] = useState<Item | null>(null);
  const [creator, setCreator] = useState<User | null>(null);
  const [allItems, setAllItems] = useState<Item[]>([]);
  const [owned, setOwned] = useState(false);
  const [buying, setBuying] = useState(false);
  const [tryOn, setTryOn] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [it, items] = await Promise.all([api.getItemById(params.id), api.getItems()]);
      if (cancelled) return;
      setItem(it);
      setAllItems(items);
      if (it) {
        const c = await api.getUserById(it.creatorId);
        if (!cancelled) setCreator(c);
        if (user) {
          const inv = await api.getInventory(user.id);
          if (!cancelled) setOwned(inv.some((x) => x.itemId === it.id));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [params.id, user?.id]);

  const styleResolver = useMemo(() => {
    const map = new Map(allItems.map((i) => [i.id, { color: i.style.color, accent: i.style.accent, icon: i.style.icon, texture: i.style.texture }]));
    return (id: string) => {
      const s = map.get(id);
      if (s) return s;
      if (id === "default_shirt") return { color: "#7c5cff", accent: "#00d4ff" };
      if (id === "default_pants") return { color: "#3b5bdb", accent: "#748ffc" };
      if (id === "default_shoes") return { color: "#222234", accent: "#ffffff" };
      if (id === "default_hair") return { color: "#7c5cff", accent: "#00d4ff" };
      return null;
    };
  }, [allItems]);

  const tryOnConfig = useMemo<AvatarConfig | null>(() => {
    if (!avatarConfig || !item) return null;
    const c: AvatarConfig = { ...avatarConfig, accessoryIds: [...avatarConfig.accessoryIds] };
    if (item.slot === "shirt") c.shirtId = item.id;
    else if (item.slot === "pants") c.pantsId = item.id;
    else if (item.slot === "shoes") c.shoesId = item.id;
    else if (item.slot === "hair") c.hairId = item.id;
    else if (item.slot === "hat") c.hatId = item.id;
    else if (item.slot === "accessory") c.accessoryIds = [...c.accessoryIds, item.id];
    else if (item.slot === "animation") c.animationId = item.id;
    else if (item.slot === "emote") c.emoteId = item.id;
    return c;
  }, [avatarConfig, item]);

  async function buy() {
    if (!user) {
      router.push("/login");
      return;
    }
    if (!item) return;
    setBuying(true);
    try {
      const { balance } = await api.buyItem(user.id, item.id);
      wallet.setBalance(balance);
      await inventory.refresh(user.id);
      setOwned(true);
      toast.success("Purchase complete", `${item.name} added to your inventory.`);
    } catch (err) {
      toast.error("Purchase failed", err instanceof Error ? err.message : "Unknown error");
    } finally {
      setBuying(false);
    }
  }

  if (!item) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <Skeleton className="h-80 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <nav className="mb-4 text-xs text-pixo-dim">
        <Link href="/" className="hover:text-white">PIXO</Link> › <Link href="/marketplace" className="hover:text-white">Marketplace</Link> ›{" "}
        <span className="text-white">{item.name}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-2">
        {/* Render */}
        <div
          className="relative grid aspect-square place-items-center overflow-hidden rounded-2xl border border-pixo-border"
          style={{ background: `linear-gradient(145deg, ${item.style.color}30, ${item.style.accent}24)` }}
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(255,255,255,0.1),transparent_60%)]" />
          <ItemArt item={item} className="h-64 w-64 drop-shadow-[0_24px_48px_rgba(0,0,0,0.55)]" />
          <div className="absolute left-4 top-4">
            <Badge tone={item.style.rarity === "limited" ? "yellow" : "muted"} className="uppercase tracking-wide">{item.style.rarity}</Badge>
          </div>
        </div>

        {/* Info */}
        <div>
          <h1 className="font-display text-3xl font-bold text-white">{item.name}</h1>
          <p className="mt-1 text-sm text-pixo-muted">
            by{" "}
            <Link href={`/profile/${creator?.username ?? ""}`} className="font-semibold text-pixo-accent hover:text-pixo-accent2">
              {creator?.displayName ?? "PIXO"}
            </Link>
          </p>

          <p className="mt-4 text-sm leading-relaxed text-white/80">{item.description}</p>

          <div className="mt-6 flex items-center gap-3">
            <span className="flex items-center gap-2 font-display text-2xl font-bold text-pixo-yellow">
              <PixosIcon className="h-6 w-6" /> {item.price.toLocaleString("en-US")}
            </span>
            <span className="text-sm text-pixo-muted">Pixos</span>
          </div>

          {item.price > 0 && <RevenueSplit price={item.price} className="mt-4" />}

          <div className="mt-4 flex items-center gap-4 text-sm text-pixo-muted">
            <span><span className="text-pixo-pink">♥</span> {formatNumber(item.likes)}</span>
            <span>🛒 {formatNumber(item.sales)} sold</span>
            <span>🗓 {formatDate(item.createdAt)}</span>
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            {owned ? (
              <Link href="/inventory">
                <Button size="lg" variant="secondary" className="min-w-48">✓ Owned — view in Inventory</Button>
              </Link>
            ) : (
              <Button size="lg" className="min-w-48" onClick={buy} disabled={buying || (user ? wallet.balance < item.price : false)}>
                {buying ? "Processing…" : "BUY"}
              </Button>
            )}
            {avatarConfig && (
              <Button size="lg" variant="secondary" onClick={() => setTryOn((v) => !v)}>
                {tryOn ? "Hide preview" : "Try on avatar"}
              </Button>
            )}
          </div>

          {tryOn && tryOnConfig && (
            <div className="mt-6 flex items-center gap-5 rounded-2xl border border-pixo-border bg-pixo-bg2 p-5">
              <div className="h-40 w-40 shrink-0 overflow-hidden rounded-xl border border-pixo-border bg-pixo-surface2">
                <AvatarCanvas config={tryOnConfig} styleResolver={styleResolver} autoRotate framing="bust" interactive className="h-full w-full" />
              </div>
              <div>
                <p className="font-display font-bold text-white">Preview on your avatar</p>
                <p className="mt-1 text-sm text-pixo-muted">How it looks on {user?.displayName ?? "you"}.</p>
              </div>
            </div>
          )}

          {user && !owned && wallet.balance < item.price && (
            <p className="mt-3 text-sm text-pixo-red">
              Not enough Pixos.{" "}
              <Link href="/pixos" className="font-semibold underline">Get more Pixos →</Link>
            </p>
          )}

          {!user && (
            <p className="mt-3 text-sm text-pixo-muted">
              <Link href="/login" className="font-semibold text-pixo-accent hover:text-pixo-accent2">Log in</Link> to buy items.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
