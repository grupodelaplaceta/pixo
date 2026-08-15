"use client";

import { useToast } from "@/lib/store/toast";
import { cn } from "@/lib/utils/cn";

export function Toaster() {
  const { toasts, dismiss } = useToast();
  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-[200] flex w-full max-w-xs flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          onClick={() => dismiss(t.id)}
          className={cn(
            "pointer-events-auto animate-fade-up cursor-pointer rounded-xl border p-4 shadow-card backdrop-blur-xl",
            t.variant === "success" && "border-pixo-green/30 bg-pixo-surface/95",
            t.variant === "error" && "border-pixo-red/30 bg-pixo-surface/95",
            t.variant === "info" && "border-pixo-accent/30 bg-pixo-surface/95",
          )}
        >
          <div className="flex items-start gap-2">
            <span className="mt-0.5">
              {t.variant === "success" ? "✅" : t.variant === "error" ? "⚠️" : "ℹ️"}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white">{t.title}</p>
              {t.description && <p className="mt-0.5 text-xs text-pixo-muted">{t.description}</p>}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
