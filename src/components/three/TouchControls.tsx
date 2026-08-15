"use client";

import { useRef, useState } from "react";
import type { PlayerController } from "@/lib/engine/core/PlayerController";

// On-screen controls for touch devices: virtual joystick + action buttons.
export function TouchControls({ player }: { player: PlayerController | null }) {
  const [thumb, setThumb] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [run, setRun] = useState(false);
  const stickRef = useRef<HTMLDivElement>(null);
  const activeId = useRef<number | null>(null);
  const center = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const radius = 44;

  function onStickDown(e: React.PointerEvent) {
    const rect = stickRef.current!.getBoundingClientRect();
    center.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    activeId.current = e.pointerId;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  }

  function onStickMove(e: React.PointerEvent) {
    if (activeId.current !== e.pointerId || !player) return;
    const dx = e.clientX - center.current.x;
    const dy = e.clientY - center.current.y;
    const len = Math.hypot(dx, dy);
    const cl = Math.min(len, radius);
    const nx = len > 0 ? dx / len : 0;
    const ny = len > 0 ? dy / len : 0;
    setThumb({ x: nx * cl, y: ny * cl });
    player.touchMove = { x: nx * (cl / radius), y: -ny * (cl / radius) };
  }

  function onStickEnd(e: React.PointerEvent) {
    if (activeId.current !== e.pointerId) return;
    activeId.current = null;
    setThumb({ x: 0, y: 0 });
    if (player) player.touchMove = { x: 0, y: 0 };
  }

  function toggleRun() {
    setRun((v) => {
      if (player) player.touchRun = !v;
      return !v;
    });
  }

  return (
    <div className="pointer-events-none absolute inset-0 z-20 select-none">
      {/* Joystick */}
      <div
        ref={stickRef}
        onPointerDown={onStickDown}
        onPointerMove={onStickMove}
        onPointerUp={onStickEnd}
        onPointerCancel={onStickEnd}
        className="pointer-events-auto absolute bottom-7 left-6 h-32 w-32 rounded-full border border-white/20 bg-white/5 backdrop-blur-sm"
        style={{ touchAction: "none" }}
      >
        <div
          className="absolute left-1/2 top-1/2 h-12 w-12 rounded-full bg-white/40 shadow-lg"
          style={{ transform: `translate(calc(-50% + ${thumb.x}px), calc(-50% + ${thumb.y}px))` }}
        />
      </div>

      {/* Action buttons */}
      <div className="absolute bottom-7 right-6 flex flex-col items-end gap-3">
        <div className="flex gap-3">
          <TouchBtn label="Run" active={run} onDown={toggleRun}>
            🏃
          </TouchBtn>
          <TouchBtn
            label="Emote"
            onDown={() => {
              if (player) player.emotePressed = true;
            }}
          >
            👋
          </TouchBtn>
        </div>
        <div className="flex items-end gap-3">
          <TouchBtn
            label="Interact"
            onDown={() => {
              if (player) player.interactPressed = true;
            }}
          >
            ✋
          </TouchBtn>
          <TouchBtn
            label="Jump"
            big
            onDown={() => {
              if (player) player.touchJump = true;
            }}
          >
            ⤒
          </TouchBtn>
        </div>
      </div>
    </div>
  );
}

function TouchBtn({
  children,
  label,
  onDown,
  active,
  big,
}: {
  children: React.ReactNode;
  label: string;
  onDown: () => void;
  active?: boolean;
  big?: boolean;
}) {
  return (
    <button
      aria-label={label}
      onPointerDown={(e) => {
        e.preventDefault();
        onDown();
      }}
      className={`pointer-events-auto grid place-items-center rounded-full border text-lg font-bold text-white backdrop-blur-sm transition-colors ${
        big ? "h-20 w-20 border-pixo-accent/50 bg-pixo-accent/30" : "h-14 w-14 border-white/20 bg-white/10"
      } ${active ? "!bg-pixo-accent/60" : ""}`}
      style={{ touchAction: "none" }}
    >
      {children}
    </button>
  );
}
