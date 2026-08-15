"use client";

import dynamic from "next/dynamic";

// Heavy 3D + physics engine is loaded client-only.
const GameViewport = dynamic(() => import("./GameViewport"), {
  ssr: false,
  loading: () => <GameLoading />,
});

export function GameCanvas({ world = "urbania" }: { world?: string }) {
  return <GameViewport world={world} />;
}

export function GameLoading() {
  return (
    <div className="grid h-full w-full place-items-center bg-pixo-bg">
      <div className="text-center">
        <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-2 border-pixo-border border-t-pixo-accent" />
        <p className="font-display text-lg font-bold text-white">Loading PIXO Engine</p>
        <p className="mt-1 text-sm text-pixo-muted">Initializing WebGL + physics…</p>
      </div>
    </div>
  );
}
