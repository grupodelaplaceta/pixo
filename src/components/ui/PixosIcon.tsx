import { cn } from "@/lib/utils/cn";

// The PIXO currency glyph — a faceted coin.
export function PixosIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={cn("inline-block h-4 w-4", className)} aria-hidden>
      <defs>
        <linearGradient id="pixocoin" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#a78bfa" />
          <stop offset="55%" stopColor="#7c5cff" />
          <stop offset="100%" stopColor="#00d4ff" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="10" fill="url(#pixocoin)" />
      <path d="M12 6l4 3.5v5L12 18l-4-3.5v-5L12 6z" fill="rgba(255,255,255,0.92)" />
      <path d="M12 9l2.5 2.2v1.6L12 15l-2.5-2.2v-1.6L12 9z" fill="#7c5cff" />
    </svg>
  );
}
