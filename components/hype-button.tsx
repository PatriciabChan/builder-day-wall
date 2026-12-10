"use client";
import { cn } from "@/lib/utils";

export function HypeButton({
  count, active, onClick, disabled, size = "md",
}: { count: number; active: boolean; onClick: () => void; disabled?: boolean; size?: "md" | "lg" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full font-bold tabular-nums transition active:scale-90 disabled:opacity-50",
        size === "lg" ? "px-5 py-2.5 text-2xl" : "px-3 py-1.5 text-base",
        active
          ? "bg-orange-500 text-white shadow-[0_0_20px_rgba(249,115,22,0.6)]"
          : "bg-white/10 text-white hover:bg-white/20",
      )}
    >
      <span key={count} className="animate-in zoom-in-50 duration-300">🔥</span>
      {count}
    </button>
  );
}
