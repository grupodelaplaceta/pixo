import { cn } from "@/lib/utils/cn";

type Tone = "accent" | "cyan" | "green" | "red" | "yellow" | "pink" | "muted";

const tones: Record<Tone, string> = {
  accent: "bg-pixo-accent/15 text-pixo-accent border-pixo-accent/30",
  cyan: "bg-pixo-accent2/10 text-pixo-accent2 border-pixo-accent2/30",
  green: "bg-pixo-green/10 text-pixo-green border-pixo-green/30",
  red: "bg-pixo-red/10 text-pixo-red border-pixo-red/30",
  yellow: "bg-pixo-yellow/10 text-pixo-yellow border-pixo-yellow/30",
  pink: "bg-pixo-pink/10 text-pixo-pink border-pixo-pink/30",
  muted: "bg-pixo-surface2 text-pixo-muted border-pixo-border",
};

export function Badge({
  children,
  tone = "muted",
  className,
}: {
  children: React.ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold", tones[tone], className)}>
      {children}
    </span>
  );
}
