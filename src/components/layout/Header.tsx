"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Logo } from "@/components/ui/Logo";
import { PixosIcon } from "@/components/ui/PixosIcon";
import { AvatarThumb } from "@/components/ui/AvatarThumb";
import { IconBackpack, IconCoin, IconKey, IconLogout, IconPalette, IconSettings, IconShield, IconSparkle, IconUser, IconUsers, IconBell } from "@/components/ui/Icons";
import { useSession } from "@/lib/store/session";
import { useWallet } from "@/lib/store/wallet";
import { cn } from "@/lib/utils/cn";
import { formatPixos } from "@/lib/utils/format";
import { api } from "@/lib/db";

const navLinks = [
  { href: "/discover", label: "Discover" },
  { href: "/games", label: "Games" },
  { href: "/marketplace", label: "Marketplace" },
  { href: "/create", label: "Create" },
];

export function Header() {
  const { user, ready } = useSession();
  const { balance } = useWallet();
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!user) return;
    api.getNotifications(user.id).then((n) => setUnread(n.filter((x) => !x.read).length));
  }, [user, pathname]);

  useEffect(() => {
    setMenuOpen(false);
    setMobileOpen(false);
  }, [pathname]);

  if (!ready) {
    return (
      <header className="sticky top-0 z-50 border-b border-pixo-border bg-pixo-bg/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <div className="h-8 w-24 animate-pulse rounded-lg bg-pixo-surface2" />
        </div>
      </header>
    );
  }

  return (
    <header className="sticky top-0 z-50 border-b border-pixo-border bg-pixo-bg/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
        <Logo />

        {/* Desktop nav */}
        <nav className="hidden items-center gap-1 md:flex">
          {navLinks.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={cn(
                "rounded-lg px-3 py-2 text-sm font-semibold transition-colors",
                pathname.startsWith(l.href)
                  ? "bg-pixo-surface2 text-white"
                  : "text-pixo-muted hover:bg-pixo-surface2 hover:text-white",
              )}
            >
              {l.label}
            </Link>
          ))}
        </nav>

        {/* Search */}
        <SearchBar />

        <div className="ml-auto flex items-center gap-1.5">
          <HeaderIcon href="/friends" label="Amigos" active={pathname.startsWith("/friends")}>
            <IconUsers className="h-5 w-5" />
          </HeaderIcon>

          <HeaderIcon href="/notifications" label="Notificaciones" active={pathname.startsWith("/notifications")}>
            <IconBell className="h-5 w-5" />
            {unread > 0 && (
              <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-pixo-red px-1 text-[10px] font-bold text-white">
                {unread}
              </span>
            )}
          </HeaderIcon>

          <Link
            href="/pixos"
            className="flex items-center gap-1.5 rounded-lg border border-pixo-yellow/25 bg-pixo-yellow/10 px-3 py-2 text-sm font-bold text-pixo-yellow transition-colors hover:bg-pixo-yellow/15"
          >
            <PixosIcon className="h-4 w-4" />
            <span className="hidden sm:inline">{user ? formatPixos(balance) : "—"}</span>
          </Link>

          <div className="relative">
            <button
              onClick={() => setMenuOpen((v) => !v)}
              className="ml-1 grid h-9 w-9 place-items-center overflow-hidden rounded-lg border border-pixo-border bg-pixo-surface2 transition-colors hover:border-pixo-accent"
            >
              {user ? (
                <AvatarThumb className="h-9 w-9" />
              ) : (
                <IconUser className="h-5 w-5 text-pixo-muted" />
              )}
            </button>

            {menuOpen && (
              <div className="absolute right-0 top-11 w-56 animate-fade-up rounded-xl border border-pixo-border bg-pixo-surface p-1.5 shadow-card">
                {user ? (
                  <>
                    <div className="border-b border-pixo-border px-3 py-2.5">
                      <p className="font-display text-sm font-bold text-white">{user.displayName}</p>
                      <p className="text-xs text-pixo-muted">@{user.username}</p>
                    </div>
                    <MenuLink href={`/profile/${user.username}`} label="Perfil" icon={<IconUser className="h-4 w-4" />} />
                    <MenuLink href="/avatar" label="Avatar" icon={<IconPalette className="h-4 w-4" />} />
                    <MenuLink href="/inventory" label="Inventario" icon={<IconBackpack className="h-4 w-4" />} />
                    <MenuLink href="/pixos" label="Pixos" icon={<IconCoin className="h-4 w-4" />} />
                    <MenuLink href="/settings" label="Ajustes" icon={<IconSettings className="h-4 w-4" />} />
                    {user.isAdmin && <MenuLink href="/admin" label="Admin" icon={<IconShield className="h-4 w-4" />} />}
                    <button
                      onClick={async () => {
                        await useSession.getState().logout();
                        router.push("/");
                      }}
                      className="mt-1 flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-pixo-red transition-colors hover:bg-pixo-surface2"
                    >
                      <IconLogout className="h-4 w-4" /> Cerrar sesión
                    </button>
                  </>
                ) : (
                  <>
                    <MenuLink href="/login" label="Iniciar sesión" icon={<IconKey className="h-4 w-4" />} />
                    <MenuLink href="/register" label="Crear cuenta" icon={<IconSparkle className="h-4 w-4" />} />
                  </>
                )}
              </div>
            )}
          </div>

          {/* Mobile toggle */}
          <button onClick={() => setMobileOpen((v) => !v)} className="grid h-9 w-9 place-items-center rounded-lg text-white md:hidden">
            {mobileOpen ? "✕" : "☰"}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav className="border-t border-pixo-border bg-pixo-bg px-4 py-3 md:hidden">
          {navLinks.map((l) => (
            <Link key={l.href} href={l.href} className="block rounded-lg px-3 py-2.5 text-sm font-semibold text-pixo-muted hover:bg-pixo-surface2 hover:text-white">
              {l.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}

function HeaderIcon({
  href,
  label,
  active,
  children,
}: {
  href: string;
  label: string;
  active?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      className={cn(
        "relative grid h-9 w-9 place-items-center rounded-lg transition-colors",
        active ? "bg-pixo-surface2 text-white" : "text-pixo-muted hover:bg-pixo-surface2 hover:text-white",
      )}
    >
      {children}
    </Link>
  );
}

function MenuLink({ href, label, icon }: { href: string; label: string; icon: React.ReactNode }) {
  return (
    <Link href={href} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-pixo-muted transition-colors hover:bg-pixo-surface2 hover:text-white">
      <span className="shrink-0">{icon}</span> {label}
    </Link>
  );
}

function SearchBar() {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<{ name: string; type: string; href: string }[]>([]);
  const [open, setOpen] = useState(false);
  const router = useRouter();

  async function onChange(value: string) {
    setQ(value);
    if (value.trim().length < 2) {
      setResults([]);
      setOpen(false);
      return;
    }
    const res = await api.search(value);
    const merged = [
      ...res.experiences.map((e) => ({ name: e.name, type: "Experience", href: `/games/${e.slug}` })),
      ...res.users.map((u) => ({ name: u.displayName, type: "User", href: `/profile/${u.username}` })),
      ...res.items.map((i) => ({ name: i.name, type: "Item", href: `/marketplace/${i.id}` })),
    ].slice(0, 8);
    setResults(merged);
    setOpen(true);
  }

  return (
    <div className="relative hidden flex-1 max-w-xs lg:block">
      <input
        value={q}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => q.length >= 2 && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && results[0]) router.push(results[0].href);
        }}
        placeholder="Search PIXO…"
        className="input py-2 pl-9"
      />
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-pixo-dim">
        <circle cx="11" cy="11" r="7" />
        <path d="M21 21l-4.35-4.35" />
      </svg>

      {open && results.length > 0 && (
        <div className="absolute left-0 right-0 top-11 overflow-hidden rounded-xl border border-pixo-border bg-pixo-surface shadow-card">
          {results.map((r, i) => (
            <Link
              key={i}
              href={r.href}
              className="flex items-center justify-between px-3.5 py-2.5 text-sm transition-colors hover:bg-pixo-surface2"
            >
              <span className="truncate font-medium text-white">{r.name}</span>
              <span className="ml-2 shrink-0 text-[11px] text-pixo-dim">{r.type}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
