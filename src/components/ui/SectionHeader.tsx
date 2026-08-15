import Link from "next/link";
import { cn } from "@/lib/utils/cn";

export function SectionHeader({
  title,
  subtitle,
  href,
  action,
  className,
}: {
  title: string;
  subtitle?: string;
  href?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-4 flex items-end justify-between gap-4", className)}>
      <div>
        <h2 className="section-title">{title}</h2>
        {subtitle && <p className="mt-0.5 text-sm text-pixo-muted">{subtitle}</p>}
      </div>
      {action ? (
        action
      ) : href ? (
        <Link href={href} className="text-sm font-semibold text-pixo-accent transition-colors hover:text-pixo-accent2">
          View all →
        </Link>
      ) : null}
    </div>
  );
}
