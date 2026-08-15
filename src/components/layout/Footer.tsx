import Link from "next/link";
import { Logo } from "@/components/ui/Logo";

export function Footer() {
  return (
    <footer className="mt-20 border-t border-pixo-border bg-pixo-bg2">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-4">
        <div className="space-y-3">
          <Logo size="lg" />
          <p className="max-w-xs text-sm text-pixo-muted">
            The next-generation browser platform to play, create and share 3D experiences.
          </p>
        </div>
        <FooterCol
          title="Platform"
          links={[
            { href: "/discover", label: "Discover" },
            { href: "/games", label: "Games" },
            { href: "/marketplace", label: "Marketplace" },
            { href: "/create", label: "Create" },
          ]}
        />
        <FooterCol
          title="You"
          links={[
            { href: "/avatar", label: "Avatar" },
            { href: "/inventory", label: "Inventory" },
            { href: "/friends", label: "Friends" },
            { href: "/pixos", label: "Pixos" },
          ]}
        />
        <FooterCol
          title="Company"
          links={[
            { href: "/settings", label: "Settings" },
            { href: "/notifications", label: "Notifications" },
            { href: "/admin", label: "Admin" },
          ]}
        />
      </div>
      <div className="border-t border-pixo-border">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-pixo-dim sm:flex-row sm:px-6">
          <p>© 2026 PIXO. An original concept — not affiliated with Roblox Corporation.</p>
          <p>Built with Next.js · Three.js · Rapier</p>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  return (
    <div>
      <h4 className="mb-3 text-sm font-bold uppercase tracking-wider text-white">{title}</h4>
      <ul className="space-y-2">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="text-sm text-pixo-muted transition-colors hover:text-white">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
