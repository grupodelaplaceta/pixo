import type { Item } from "@/types";

// Procedural vector "miniature" for marketplace/inventory items.
// Replaces emoji placeholders with clean, color-matched SVG art.

export function ItemArt({ item, className }: { item: Item; className?: string }) {
  const { color, accent } = item.style;
  const slot = item.slot;
  const icon = item.style.icon ?? "";

  return (
    <svg viewBox="0 0 96 96" className={className} aria-hidden>
      {/* soft glow behind the item */}
      <defs>
        <radialGradient id={`glow-${item.id}`} cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor={accent} stopOpacity="0.28" />
          <stop offset="100%" stopColor={accent} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="96" height="96" fill={`url(#glow-${item.id})`} />

      {slot === "shirt" && <Hoodie color={color} accent={accent} />}
      {slot === "pants" && <Pants color={color} accent={accent} />}
      {slot === "shoes" && <Sneaker color={color} accent={accent} />}
      {slot === "hat" && <Cap color={color} accent={accent} />}
      {slot === "hair" && <Hair color={color} accent={accent} />}
      {slot === "accessory" && (icon.includes("🕶") || item.id.includes("glasses") ? <Glasses color={color} accent={accent} /> : icon.includes("🤖") || item.id.includes("backpack") ? <Backpack color={color} accent={accent} /> : icon.includes("🪽") || item.id.includes("wings") ? <Wings color={color} accent={accent} /> : icon.includes("🧩") || item.id.includes("acc") ? <BlockArt color={color} accent={accent} /> : <Spark color={color} accent={accent} />)}
      {slot === "animation" && <AnimationIcon color={color} accent={accent} />}
      {slot === "emote" && <EmoteIcon color={color} accent={accent} />}
      {(slot === "gear" || item.category === "game_assets") && <Crate color={color} accent={accent} />}
      {slot === "face" && <FaceIcon color={color} accent={accent} />}
    </svg>
  );
}

function Hoodie({ color, accent }: { color: string; accent: string }) {
  return (
    <g>
      <path d="M28 38 h40 l5 44 H23 Z" fill={color} stroke="rgba(0,0,0,0.25)" strokeWidth="2" />
      <path d="M28 42 l-9 12 v16 l11-8 Z" fill={shade(color)} />
      <path d="M68 42 l9 12 v16 l-11-8 Z" fill={shade(color)} />
      <path d="M32 38 q16 -16 32 0 q-6 12 -16 12 t-16 -12 Z" fill={accent} />
      <rect x="39" y="60" width="18" height="13" rx="4" fill={accent} opacity="0.9" />
      <path d="M44 38 v10 M52 38 v10" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
    </g>
  );
}

function Pants({ color, accent }: { color: string; accent: string }) {
  return (
    <g>
      <path d="M34 28 h28 l5 20 l-10 34 h-18 l-10 -34 Z" fill={color} stroke="rgba(0,0,0,0.25)" strokeWidth="2" />
      <rect x="30" y="26" width="36" height="9" rx="3" fill={accent} />
      <path d="M48 28 v20" stroke={accent} strokeWidth="2" />
      <circle cx="48" cy="28" r="2.5" fill="#ffffff" />
    </g>
  );
}

function Sneaker({ color, accent }: { color: string; accent: string }) {
  return (
    <g>
      <path d="M14 64 q0 -16 14 -18 l32 4 q16 2 18 16 l2 10 q0 8 -11 8 H22 q-8 0 -8 -8 Z" fill={color} stroke="rgba(0,0,0,0.25)" strokeWidth="2" />
      <path d="M16 62 h50 q8 0 10 4" fill="none" stroke={accent} strokeWidth="5" strokeLinecap="round" />
      <path d="M30 46 l2 6 M40 47 l2 6 M50 49 l2 6 M60 52 l2 6" stroke={accent} strokeWidth="3" strokeLinecap="round" />
    </g>
  );
}

function Cap({ color, accent }: { color: string; accent: string }) {
  return (
    <g>
      <path d="M20 54 q4 -20 28 -20 q24 0 28 20 Z" fill={color} stroke="rgba(0,0,0,0.25)" strokeWidth="2" />
      <path d="M14 54 h68 q-2 12 -10 12 H24 q-8 0 -10 -12 Z" fill={accent} />
      <circle cx="48" cy="48" r="4" fill={accent} />
    </g>
  );
}

function Hair({ color, accent }: { color: string; accent: string }) {
  return (
    <g>
      <path d="M22 58 q-2 -28 26 -28 q28 0 26 28 q-12 -8 -26 -8 t-26 8 Z" fill={color} stroke="rgba(0,0,0,0.25)" strokeWidth="2" />
      <path d="M24 58 q4 16 14 16 M72 58 q-4 16 -14 16" fill="none" stroke={accent} strokeWidth="4" strokeLinecap="round" />
      <path d="M48 30 v10" stroke={accent} strokeWidth="3" strokeLinecap="round" />
    </g>
  );
}

function Glasses({ color, accent }: { color: string; accent: string }) {
  return (
    <g>
      <circle cx="34" cy="46" r="13" fill="none" stroke={color} strokeWidth="6" />
      <circle cx="62" cy="46" r="13" fill="none" stroke={color} strokeWidth="6" />
      <path d="M47 46 h6" stroke={accent} strokeWidth="6" strokeLinecap="round" />
      <path d="M22 44 L10 38 M74 44 L86 38" stroke={color} strokeWidth="5" strokeLinecap="round" />
      <circle cx="34" cy="46" r="13" fill={accent} opacity="0.15" />
      <circle cx="62" cy="46" r="13" fill={accent} opacity="0.15" />
    </g>
  );
}

function Backpack({ color, accent }: { color: string; accent: string }) {
  return (
    <g>
      <path d="M36 34 q-4 -10 4 -12 M60 34 q4 -10 -4 -12" fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" />
      <rect x="27" y="32" width="42" height="46" rx="10" fill={color} stroke="rgba(0,0,0,0.25)" strokeWidth="2" />
      <rect x="34" y="40" width="28" height="17" rx="5" fill={accent} />
      <circle cx="48" cy="48" r="3" fill="#ffffff" />
    </g>
  );
}

function Wings({ color, accent }: { color: string; accent: string }) {
  return (
    <g>
      <path d="M48 50 Q22 30 18 48 Q16 66 34 74 Q46 78 48 50 Z" fill={color} stroke="rgba(0,0,0,0.25)" strokeWidth="2" />
      <path d="M48 50 Q74 30 78 48 Q80 66 62 74 Q50 78 48 50 Z" fill={color} stroke="rgba(0,0,0,0.25)" strokeWidth="2" />
      <path d="M48 52 Q32 46 28 58 M48 54 Q64 46 68 58" fill="none" stroke={accent} strokeWidth="4" strokeLinecap="round" />
    </g>
  );
}

function AnimationIcon({ color, accent }: { color: string; accent: string }) {
  return (
    <g>
      <circle cx="48" cy="48" r="22" fill="none" stroke={color} strokeWidth="7" />
      <path d="M48 30 v18 M48 48 l-8 -8 M48 48 l8 -8" stroke={accent} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

function EmoteIcon({ color, accent }: { color: string; accent: string }) {
  return (
    <g>
      <path d="M28 26 h40 q10 0 10 10 v18 q0 10 -10 10 H40 l-12 12 v-12 h-4 q-8 0 -8 -8 V36 q0 -8 8 -8 Z" fill={color} stroke="rgba(0,0,0,0.25)" strokeWidth="2" />
      <circle cx="40" cy="46" r="3.5" fill={accent} />
      <circle cx="50" cy="46" r="3.5" fill={accent} />
      <circle cx="60" cy="46" r="3.5" fill={accent} />
    </g>
  );
}

function Crate({ color, accent }: { color: string; accent: string }) {
  return (
    <g>
      <rect x="25" y="27" width="46" height="46" rx="6" fill={color} stroke={accent} strokeWidth="5" />
      <path d="M25 46 h46 M48 27 v46" stroke={accent} strokeWidth="5" />
      <circle cx="48" cy="46" r="4" fill={accent} />
    </g>
  );
}

function FaceIcon({ color, accent }: { color: string; accent: string }) {
  return (
    <g>
      <circle cx="48" cy="48" r="26" fill={color} stroke="rgba(0,0,0,0.25)" strokeWidth="2" />
      <circle cx="38" cy="44" r="3.5" fill="#141414" />
      <circle cx="58" cy="44" r="3.5" fill="#141414" />
      <path d="M38 58 q10 10 20 0" fill="none" stroke={accent} strokeWidth="4" strokeLinecap="round" />
    </g>
  );
}

function Spark({ color, accent }: { color: string; accent: string }) {
  return (
    <g>
      <path d="M48 18 l7 16 17 3 -13 12 4 17 -15 -9 -15 9 4 -17 -13 -12 17 -3 Z" fill={color} stroke={accent} strokeWidth="3" strokeLinejoin="round" />
    </g>
  );
}

function BlockArt({ color, accent }: { color: string; accent: string }) {
  return (
    <g>
      <rect x="22" y="22" width="26" height="26" rx="5" fill={color} stroke="rgba(0,0,0,0.25)" strokeWidth="2" />
      <rect x="48" y="22" width="26" height="26" rx="5" fill={accent} stroke="rgba(0,0,0,0.25)" strokeWidth="2" />
      <rect x="22" y="48" width="26" height="26" rx="5" fill={accent} stroke="rgba(0,0,0,0.25)" strokeWidth="2" />
      <rect x="48" y="48" width="26" height="26" rx="5" fill={color} stroke="rgba(0,0,0,0.25)" strokeWidth="2" />
    </g>
  );
}

function shade(hex: string): string {
  // Simple darken helper.
  const c = hex.replace("#", "");
  if (c.length !== 6) return hex;
  const n = parseInt(c, 16);
  const r = Math.max(0, ((n >> 16) & 255) - 30);
  const g = Math.max(0, ((n >> 8) & 255) - 30);
  const b = Math.max(0, (n & 255) - 30);
  return `rgb(${r},${g},${b})`;
}
