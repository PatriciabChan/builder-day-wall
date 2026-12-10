"use client";
import { useRef, useState } from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { CountUp, FlameBurst, confettiBurst, originOf, vibrate } from "@/components/fx";

export function HypeButton({
  count, active, onClick, disabled, size = "md", remoteBump = 0,
}: {
  count: number;
  active: boolean;
  onClick: () => void;
  disabled?: boolean;
  size?: "sm" | "md" | "lg";
  /** increments when someone else hypes this post (realtime) */
  remoteBump?: number;
}) {
  const [burst, setBurst] = useState(0);
  const ref = useRef<HTMLButtonElement>(null);

  function handle() {
    if (!active) {
      setBurst((b) => b + 1);
      vibrate([12, 30, 12]);
      confettiBurst(originOf(ref.current));
    } else {
      vibrate(8);
    }
    onClick();
  }

  return (
    <motion.button
      ref={ref}
      type="button"
      onClick={handle}
      disabled={disabled}
      aria-pressed={active}
      aria-label={active ? `Remove hype (${count})` : `Hype this (${count})`}
      whileTap={{ scale: 0.8 }}
      whileHover={{ scale: 1.08 }}
      animate={active ? { scale: [1, 1.25, 1] } : { scale: 1 }}
      transition={{ type: "spring", stiffness: 500, damping: 15 }}
      className={cn(
        "relative inline-flex items-center gap-1.5 rounded-full font-black tabular-nums disabled:opacity-50",
        size === "lg" && "px-6 py-3 text-3xl",
        size === "md" && "px-4 py-2 text-lg",
        size === "sm" && "px-2.5 py-1 text-sm",
        active
          ? "bg-gradient-to-br from-[#3ecf8e] to-[#a3e635] text-[#0a0f0c] shadow-[0_0_24px_rgba(62,207,142,0.7)]"
          : "border border-[#3ecf8e]/40 bg-black/60 text-white backdrop-blur hover:border-[#3ecf8e] hover:bg-[#3ecf8e]/15",
      )}
    >
      <FlameBurst trigger={burst + remoteBump} count={size === "lg" ? 10 : 6} big={size === "lg"} />
      <motion.span
        key={`${burst}-${remoteBump}`}
        className="inline-block"
        initial={{ rotate: -20, scale: 0.6 }}
        animate={{ rotate: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 600, damping: 10 }}
      >
        🔥
      </motion.span>
      <CountUp value={count} />
    </motion.button>
  );
}
