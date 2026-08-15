import type { ThumbnailSpec } from "@/types";
import { cn } from "@/lib/utils/cn";

// Procedural, brand-owned thumbnail renderer. Produces a stylized "key art"
// per game so the platform looks alive without external image assets.
export function GameThumb({
  spec,
  className,
  showPlay = false,
}: {
  spec: ThumbnailSpec;
  className?: string;
  showPlay?: boolean;
}) {
  const flavor = spec.flavor ?? "city";
  return (
    <div
      className={cn("relative overflow-hidden rounded-xl", className)}
      style={{ background: `linear-gradient(140deg, ${spec.from} 0%, ${spec.to} 100%)` }}
    >
      <FlavorShapes flavor={flavor} />
      {/* soft glow + vignette */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.18),transparent_50%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_40%,rgba(0,0,0,0.55)_100%)]" />
      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/40 to-transparent" />

      <div className="absolute inset-0 grid place-items-center">
        <div className="h-28 w-28 rounded-full bg-white/10 blur-2xl" />
      </div>

      {showPlay && (
        <div className="absolute inset-0 grid place-items-center bg-black/0 transition-colors duration-300 group-hover:bg-black/25">
          <span className="grid h-14 w-14 scale-90 place-items-center rounded-full bg-white/95 text-lg text-black opacity-0 shadow-card transition-all duration-300 group-hover:scale-100 group-hover:opacity-100">
            ▶
          </span>
        </div>
      )}

      <div className="absolute bottom-2 right-2 rounded-md bg-black/50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white/80 backdrop-blur">
        PIXO
      </div>
    </div>
  );
}

function FlavorShapes({ flavor }: { flavor: string }) {
  switch (flavor) {
    case "city":
      return (
        <>
          {[18, 34, 52, 68, 82].map((left, i) => (
            <div
              key={i}
              className="absolute bottom-0 w-[14%] rounded-t-sm bg-black/30 backdrop-blur-[1px]"
              style={{ left: `${left}%`, height: `${28 + ((i * 17) % 40)}%`, boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.05)" }}
            >
              <CityWindows />
            </div>
          ))}
        </>
      );
    case "racing":
      return (
        <>
          <div className="absolute inset-y-0 left-1/3 w-[18%] -skew-x-12 bg-white/15" />
          <div className="absolute inset-y-0 right-0 w-[30%] -skew-x-12 bg-black/25" />
          <div className="absolute bottom-0 h-[16%] w-full bg-black/40" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="absolute bottom-0 h-[16%] w-[8%] bg-white/25" style={{ left: `${i * 16}%` }} />
          ))}
        </>
      );
    case "arena":
      return (
        <>
          <div className="absolute inset-0 grid place-items-center">
            <div className="h-[70%] w-[70%] rounded-full border-4 border-white/20" />
            <div className="absolute h-[40%] w-[40%] rounded-full border-4 border-white/20" />
            <div className="absolute h-0.5 w-[70%] bg-white/20" />
            <div className="absolute h-[70%] w-0.5 bg-white/20" />
          </div>
        </>
      );
    case "island":
      return (
        <>
          <div className="absolute left-[12%] top-[22%] h-6 w-16 rounded-full bg-white/25 blur-[2px]" />
          <div className="absolute right-[16%] top-[30%] h-4 w-12 rounded-full bg-white/20 blur-[2px]" />
          <div className="absolute bottom-[-10%] left-[20%] h-[45%] w-[60%] rounded-[50%] bg-black/30" />
        </>
      );
    case "zombie":
      return (
        <>
          <div className="absolute -left-6 top-0 h-full w-10 -skew-x-12 bg-white/10" />
          <div className="absolute -right-4 top-0 h-full w-8 -skew-x-12 bg-white/10" />
          <div className="absolute bottom-0 left-[10%] h-[30%] w-3 rounded-t-full bg-black/35" />
          <div className="absolute bottom-0 left-[30%] h-[20%] w-3 rounded-t-full bg-black/30" />
          <div className="absolute bottom-0 left-[60%] h-[36%] w-3 rounded-t-full bg-black/35" />
          <div className="absolute bottom-0 left-[80%] h-[24%] w-3 rounded-t-full bg-black/30" />
        </>
      );
    case "obby":
      return (
        <>
          {[10, 26, 42, 58, 74, 90].map((left, i) => (
            <div
              key={i}
              className="absolute bottom-0 w-[8%] rounded-t-lg bg-black/30"
              style={{ left: `${left}%`, height: `${30 + ((i * 23) % 45)}%` }}
            />
          ))}
        </>
      );
    case "pets":
      return (
        <>
          <div className="absolute left-[18%] top-[24%] h-10 w-10 rounded-full bg-white/15" />
          <div className="absolute left-[24%] top-[34%] h-4 w-4 rounded-full bg-white/15" />
          <div className="absolute left-[12%] top-[38%] h-4 w-4 rounded-full bg-white/15" />
          <div className="absolute left-[26%] top-[28%] h-4 w-4 rounded-full bg-white/15" />
          <div className="absolute right-[20%] top-[50%] h-6 w-10 rounded-full bg-black/25" />
        </>
      );
    default:
      return null;
  }
}

function CityWindows() {
  return (
    <div className="absolute inset-0 grid grid-cols-2 gap-1 p-1.5 opacity-70">
      {Array.from({ length: 12 }).map((_, i) => (
        <span key={i} className="rounded-[1px] bg-white/40" style={{ opacity: i % 3 === 0 ? 0.15 : 0.4 }} />
      ))}
    </div>
  );
}
