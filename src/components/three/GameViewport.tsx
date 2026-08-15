"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PixoEngine } from "@/lib/engine/core/Engine";
import { UrbaniaWorld } from "@/lib/engine/worlds/UrbaniaWorld";
import { ObbyWorld } from "@/lib/engine/worlds/ObbyWorld";
import type { PlayerController } from "@/lib/engine/core/PlayerController";
import { TouchControls } from "@/components/three/TouchControls";
import { useAvatar } from "@/lib/store/avatar";
import { useSession } from "@/lib/store/session";
import { toast } from "@/lib/store/toast";
import { api } from "@/lib/db";

type Mode = "walk" | "drive";

const titles: Record<string, string> = {
  urbania: "URBANIA",
  "obby-world": "OBBY WORLD",
  "pixel-arena": "ARENA",
  "city-racer": "CITY RACER",
  "racing-legends": "RACING LEGENDS",
  "sky-islands": "SKY ISLANDS",
  "zombie-escape": "ZOMBIE ESCAPE",
  "pet-world": "PET WORLD",
};

export default function GameViewport({ world }: { world: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [hud, setHud] = useState<string | null>(null);
  const [isTouch, setIsTouch] = useState(false);
  const [player, setPlayer] = useState<PlayerController | null>(null);
  const [state, setState] = useState<{ mode: Mode; vehicleName: string | null; time: string }>({
    mode: "walk",
    vehicleName: null,
    time: "12:00",
  });
  const [coins, setCoins] = useState({ collected: 0, total: 0 });
  const awardedRef = useRef<Set<string>>(new Set());
  const [round, setRound] = useState(0);
  const [timer, setTimer] = useState(30);
  const [message, setMessage] = useState<string | null>(null);
  const [gems, setGems] = useState({ collected: 0, total: 0 });
  const [score, setScore] = useState(0);
  const isUrbania = world === "urbania";
  const title = titles[world] ?? world.toUpperCase().replace(/-/g, " ");

  useEffect(() => {
    setIsTouch(
      typeof window !== "undefined" &&
        (window.matchMedia?.("(pointer: coarse)").matches || "ontouchstart" in window || navigator.maxTouchPoints > 0),
    );
  }, []);

  useEffect(() => {
    if (!canvasRef.current) return;
    let disposed = false;
    let engine: PixoEngine | null = null;

    (async () => {
      const avatarConfig = useAvatar.getState().config;
      engine = new PixoEngine(canvasRef.current!, {
        background: isUrbania ? "#7ec8ff" : "#8ecfff",
        fog: isUrbania ? { color: "#7ec8ff", near: 60, far: 220 } : { color: "#a8dcff", near: 60, far: 200 },
        shadows: true,
      });
      await engine.init();

      const styleMap = new Map<string, { color: string; accent: string; icon?: string; texture?: string }>();
      try {
        const items = await api.getItems();
        for (const it of items) styleMap.set(it.id, { color: it.style.color, accent: it.style.accent, icon: it.style.icon, texture: it.style.texture });
      } catch {
        /* optional */
      }
      const resolver = (id: string) => {
        const s = styleMap.get(id);
        if (s) return s;
        if (id === "default_shirt") return { color: "#7c5cff", accent: "#00d4ff" };
        if (id === "default_pants") return { color: "#3b5bdb", accent: "#748ffc" };
        if (id === "default_shoes") return { color: "#222234", accent: "#ffffff" };
        if (id === "default_hair") return { color: avatarConfig?.hairColor ?? "#7c5cff", accent: "#00d4ff" };
        return null;
      };

      if (isUrbania) {
        const w = new UrbaniaWorld(
          engine,
          {
            onHud: (text) => setHud(text),
            onState: (s) => setState(s),
            onCoins: (collected, total) => setCoins({ collected, total }),
          },
          resolver,
          avatarConfig ?? undefined,
        );
        w.build();
        setPlayer(w.player);
      } else {
        const w = new ObbyWorld(
          engine,
          {
            onHud: (text) => setHud(text),
            onRound: (r) => setRound(r),
            onTimer: (s) => setTimer(s),
            onMessage: (m) => setMessage(m),
            onGems: (collected, total) => setGems({ collected, total }),
            onScore: (s) => setScore(s),
            onMilestone: (kind, value) => {
              const u = useSession.getState().user;
              if (!u) return;
              const id = kind === "gem" ? "a_gem" : value >= 10 ? "a_obby10" : value >= 3 ? "a_obby3" : null;
              if (!id || awardedRef.current.has(id)) return;
              awardedRef.current.add(id);
              void api.awardAchievement(u.id, id).then((b) => {
                if (b) toast.success("Badge unlocked", `${b.icon} ${b.name}`);
              });
            },
          },
          resolver,
          avatarConfig ?? undefined,
        );
        w.build();
        setPlayer(w.player);
      }

      engine.start();
      if (!disposed) setLoading(false);
    })();

    return () => {
      disposed = true;
      engine?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world]);

  return (
    <div className="relative h-full w-full bg-black">
      <canvas ref={canvasRef} className="block h-full w-full" />

      {loading && (
        <div className="absolute inset-0 grid place-items-center bg-pixo-bg">
          <div className="text-center">
            <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-2 border-pixo-border border-t-pixo-accent" />
            <p className="font-display text-lg font-bold text-white">Loading {title}</p>
            <p className="mt-1 text-sm text-pixo-muted">Preparing world…</p>
          </div>
        </div>
      )}

      {/* Top bar */}
      <div className="absolute left-0 right-0 top-0 flex items-center justify-between p-3 sm:p-4">
        <button
          onClick={() => router.back()}
          className="rounded-lg border border-pixo-border bg-black/60 px-3 py-2 text-sm font-semibold text-white backdrop-blur transition-colors hover:bg-black/80"
        >
          ← Leave
        </button>
        <div className="flex items-center gap-2 rounded-lg border border-pixo-border bg-black/60 px-3 py-2 text-xs font-semibold text-white backdrop-blur">
          <span className="font-display text-sm font-bold text-pixo-accent2">{title}</span>
          {isUrbania ? (
            <>
              <span className="text-pixo-dim">·</span>
              <span>{state.time}</span>
              <span className="text-pixo-dim">·</span>
              <span className={state.mode === "drive" ? "text-pixo-yellow" : "text-pixo-green"}>
                {state.mode === "drive" ? `Driving ${state.vehicleName}` : "Walking"}
              </span>
            </>
          ) : (
            <>
              <span className="text-pixo-dim">·</span>
              <span className="text-pixo-green">Round {round}</span>
              <span className="text-pixo-dim">·</span>
              <span className={timer <= 5 ? "font-bold text-pixo-red" : "text-pixo-yellow"}>⏱ {timer}s</span>
            </>
          )}
        </div>
      </div>

      {/* Urbania coin counter */}
      {isUrbania && (
        <div className="absolute left-1/2 top-16 -translate-x-1/2 rounded-full border border-pixo-yellow/30 bg-black/60 px-4 py-1.5 text-sm font-bold text-pixo-yellow backdrop-blur">
          🪙 {coins.collected} / {coins.total}
        </div>
      )}

      {/* Obby HUD: big timer + gems + score */}
      {!isUrbania && (
        <div className="absolute left-1/2 top-14 flex -translate-x-1/2 flex-col items-center gap-1">
          <div className={`font-display text-5xl font-bold drop-shadow-lg ${timer <= 5 ? "text-pixo-red" : "text-white"}`}>{timer}</div>
          <div className="h-1.5 w-44 overflow-hidden rounded-full bg-black/40">
            <div className={`h-full transition-all duration-500 ${timer <= 5 ? "bg-pixo-red" : "bg-brand-gradient"}`} style={{ width: `${(timer / 30) * 100}%` }} />
          </div>
          <div className="mt-1 flex items-center gap-3 text-sm font-bold">
            <span className="rounded-full bg-black/50 px-3 py-1 text-pixo-yellow backdrop-blur">💎 {gems.collected}/{gems.total}</span>
            <span className="rounded-full bg-black/50 px-3 py-1 text-pixo-accent2 backdrop-blur">★ {score}</span>
          </div>
        </div>
      )}

      {/* Interaction prompt */}
      {hud && (
        <div className="absolute bottom-28 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-pixo-accent/40 bg-black/70 px-4 py-2 text-sm font-semibold text-white backdrop-blur sm:bottom-24">
          {hud}
        </div>
      )}

      {/* Round / event banner */}
      {message && !isUrbania && (
        <div className="absolute left-1/2 top-1/3 -translate-x-1/2 rounded-2xl border border-pixo-green/40 bg-black/70 px-6 py-4 text-center backdrop-blur">
          <p className="font-display text-xl font-bold text-pixo-green">{message}</p>
        </div>
      )}

      {/* Controls help (desktop only) */}
      {!isTouch && !hud && (
        <div className="absolute bottom-24 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-black/50 px-3 py-1.5 text-[11px] text-white/70 backdrop-blur md:block">
          {isUrbania
            ? "Right-drag to orbit · WASD move · Shift run · Space jump · I/O zoom · E interact · F emote"
            : "Right-drag to orbit · WASD move · Space jump · I/O zoom"}
        </div>
      )}

      {/* Touch controls */}
      {isTouch && player && !loading && <TouchControls player={player} />}
    </div>
  );
}
