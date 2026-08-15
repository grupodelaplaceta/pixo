"use client";

import { useCallback, useEffect, useRef } from "react";
import { Button } from "@/components/ui/Button";

type Garment = "shirt" | "pants";

const SIZE = 256;

function drawTemplate(ctx: CanvasRenderingContext2D, garment: Garment, primary: string, accent: string) {
  ctx.clearRect(0, 0, SIZE, SIZE);
  // subtle checkerboard backdrop so transparent PNG areas are obvious
  ctx.save();
  for (let y = 0; y < SIZE; y += 16) {
    for (let x = 0; x < SIZE; x += 16) {
      ctx.fillStyle = (x + y) % 32 === 0 ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.02)";
      ctx.fillRect(x, y, 16, 16);
    }
  }
  ctx.restore();

  ctx.fillStyle = primary;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;

  if (garment === "shirt") {
    // body
    ctx.beginPath();
    ctx.roundRect(58, 48, 140, 160, 18);
    ctx.fill();
    ctx.stroke();
    // sleeves
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.roundRect(30, 56, 40, 66, 12);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(186, 56, 40, 66, 12);
    ctx.fill();
    ctx.stroke();
    // collar
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.roundRect(108, 44, 40, 22, 8);
    ctx.fill();
    // cuffs
    ctx.fillStyle = accent;
    ctx.fillRect(30, 110, 40, 12);
    ctx.fillRect(186, 110, 40, 12);
  } else {
    // waistband
    ctx.fillStyle = accent;
    ctx.fillRect(58, 44, 140, 24);
    ctx.fillStyle = primary;
    ctx.strokeStyle = accent;
    // left leg
    ctx.beginPath();
    ctx.roundRect(58, 68, 62, 150, 14);
    ctx.fill();
    ctx.stroke();
    // right leg
    ctx.beginPath();
    ctx.roundRect(136, 68, 62, 150, 14);
    ctx.fill();
    ctx.stroke();
  }
}

export function GarmentTextureEditor({
  garment,
  primary,
  accent,
  onCanvas,
}: {
  garment: Garment;
  primary: string;
  accent: string;
  onCanvas?: (canvas: HTMLCanvasElement) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokesRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const colorRef = useRef("#ffffff");

  const repaint = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    drawTemplate(ctx, garment, primary, accent);
    if (strokesRef.current) ctx.drawImage(strokesRef.current, 0, 0);
  }, [garment, primary, accent]);

  useEffect(() => {
    if (!strokesRef.current) {
      strokesRef.current = document.createElement("canvas");
      strokesRef.current.width = SIZE;
      strokesRef.current.height = SIZE;
    }
    repaint();
    onCanvas?.(canvasRef.current!);
  }, [repaint, onCanvas]);

  const pos = (e: React.PointerEvent) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * SIZE,
      y: ((e.clientY - rect.top) / rect.height) * SIZE,
    };
  };

  const onDown = (e: React.PointerEvent) => {
    drawingRef.current = true;
    canvasRef.current?.setPointerCapture(e.pointerId);
    stroke(e);
  };
  const onMove = (e: React.PointerEvent) => {
    if (drawingRef.current) stroke(e);
  };
  const onUp = () => {
    drawingRef.current = false;
  };

  const stroke = (e: React.PointerEvent) => {
    const sctx = strokesRef.current!.getContext("2d")!;
    const { x, y } = pos(e);
    sctx.fillStyle = colorRef.current;
    sctx.beginPath();
    sctx.arc(x, y, 5, 0, Math.PI * 2);
    sctx.fill();
    repaint();
    onCanvas?.(canvasRef.current!);
  };

  const exportPng = () => {
    const out = document.createElement("canvas");
    out.width = SIZE;
    out.height = SIZE;
    const ctx = out.getContext("2d")!;
    drawTemplate(ctx, garment, primary, accent);
    if (strokesRef.current) ctx.drawImage(strokesRef.current, 0, 0);
    const a = document.createElement("a");
    a.href = out.toDataURL("image/png");
    a.download = `pixo-${garment}-template.png`;
    a.click();
  };

  const importPng = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const sctx = strokesRef.current!.getContext("2d")!;
        sctx.clearRect(0, 0, SIZE, SIZE);
        sctx.drawImage(img, 0, 0, SIZE, SIZE);
        repaint();
        onCanvas?.(canvasRef.current!);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div>
      <canvas
        ref={canvasRef}
        width={SIZE}
        height={SIZE}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        className="w-full cursor-crosshair rounded-xl border border-pixo-border bg-pixo-bg"
        style={{ imageRendering: "pixelated" }}
      />
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {["#ffffff", primary, accent, "#1a1a24"].map((c) => (
          <button
            key={c}
            onClick={() => (colorRef.current = c)}
            className="h-7 w-7 rounded-full border border-pixo-border"
            style={{ background: c }}
            title={c}
          />
        ))}
        <span className="ml-auto text-[10px] text-pixo-dim">paint with your pointer</span>
      </div>
      <div className="mt-2 flex gap-2">
        <Button size="sm" variant="secondary" onClick={exportPng}>⬇ Export PNG template</Button>
        <label className="inline-flex cursor-pointer items-center rounded-lg border border-pixo-border bg-pixo-surface2 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-pixo-surface">
          ⬆ Import PNG
          <input type="file" accept="image/png" className="hidden" onChange={(e) => e.target.files?.[0] && importPng(e.target.files[0])} />
        </label>
      </div>
    </div>
  );
}
