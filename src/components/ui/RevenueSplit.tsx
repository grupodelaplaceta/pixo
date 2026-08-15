import { cn } from "@/lib/utils/cn";

/**
 * Shows the creator/PIXO revenue split for a given price so creators always
 * understand their earnings before publishing. 70% creator / 30% PIXO.
 */
export function RevenueSplit({ price, className }: { price: number; className?: string }) {
  const p = Math.max(0, Math.floor(price));
  const creator = Math.floor(p * 0.7);
  const pixo = p - creator;
  return (
    <div className={cn("rounded-xl border border-pixo-border bg-pixo-surface2 p-3", className)}>
      <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider">
        <span className="text-pixo-dim">Earnings split</span>
        <span className="text-pixo-muted">per sale</span>
      </div>
      <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-pixo-bg">
        <div className="bg-pixo-green" style={{ width: "70%" }} />
        <div className="bg-pixo-accent" style={{ width: "30%" }} />
      </div>
      <div className="mt-2 flex justify-between text-xs">
        <span className="flex items-center gap-1.5 text-pixo-green">
          <span className="inline-block h-2 w-2 rounded-full bg-pixo-green" /> You (70%) · {creator.toLocaleString("en-US")}
        </span>
        <span className="flex items-center gap-1.5 text-pixo-accent">
          <span className="inline-block h-2 w-2 rounded-full bg-pixo-accent" /> PIXO (30%) · {pixo.toLocaleString("en-US")}
        </span>
      </div>
    </div>
  );
}
