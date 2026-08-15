import Link from "next/link";
import { cn } from "@/lib/utils/cn";

export function Logo({ className, size = "md" }: { className?: string; size?: "sm" | "md" | "lg" }) {
  const mark = size === "lg" ? "h-6 w-6 rounded-md" : size === "sm" ? "h-4 w-4 rounded-[4px]" : "h-5 w-5 rounded-md";
  const text = size === "lg" ? "text-2xl" : size === "sm" ? "text-base" : "text-lg";
  return (
    <Link href="/" className={cn("group flex items-center gap-2", className)}>
      <span className={cn("bg-brand-gradient relative grid place-items-center shadow-glow transition-transform duration-300 group-hover:rotate-6", mark)}>
        <span className="block h-1.5 w-1.5 rounded-[2px] bg-white/90" />
      </span>
      <span className={cn("pixo-logo text-white", text)}>
        PIXO
      </span>
    </Link>
  );
}
