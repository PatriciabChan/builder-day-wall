"use client";
import { useEffect, useRef, useState } from "react";
import { animate, motion, AnimatePresence } from "motion/react";
import confetti from "canvas-confetti";

const GREENS = ["#3ecf8e", "#6ee7b7", "#a3e635", "#bef264", "#22d3ee", "#ffffff"];

export function confettiBurst(opts: { x?: number; y?: number; big?: boolean } = {}) {
  if (typeof window === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const origin = { x: opts.x ?? 0.5, y: opts.y ?? 0.6 };
  if (opts.big) {
    const end = Date.now() + 900;
    (function frame() {
      confetti({ particleCount: 6, angle: 60, spread: 70, origin: { x: 0, y: 0.7 }, colors: GREENS });
      confetti({ particleCount: 6, angle: 120, spread: 70, origin: { x: 1, y: 0.7 }, colors: GREENS });
      if (Date.now() < end) requestAnimationFrame(frame);
    })();
    confetti({ particleCount: 140, spread: 100, startVelocity: 45, origin, colors: GREENS, scalar: 1.2 });
  } else {
    confetti({ particleCount: 40, spread: 60, startVelocity: 28, origin, colors: GREENS, scalar: 0.8, ticks: 120 });
  }
}

/** Point on screen (0-1) for confetti origin from an element. */
export function originOf(el: Element | null) {
  if (!el) return {};
  const r = el.getBoundingClientRect();
  return { x: (r.left + r.width / 2) / window.innerWidth, y: (r.top + r.height / 2) / window.innerHeight };
}

/** Floating 🔥 that rise and fade. Each change of `trigger` spawns a burst. */
export function FlameBurst({ trigger, count = 6, big = false }: { trigger: number; count?: number; big?: boolean }) {
  const [flames, setFlames] = useState<{ id: number; x: number; d: number; s: number; r: number }[]>([]);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const batch = Array.from({ length: count }, (_, i) => ({
      id: Date.now() + i + Math.random(),
      x: (Math.random() - 0.5) * (big ? 160 : 90),
      d: Math.random() * 0.25,
      s: (big ? 1.6 : 1) * (0.8 + Math.random() * 0.7),
      r: (Math.random() - 0.5) * 50,
    }));
    setFlames((f) => [...f, ...batch]);
    const t = setTimeout(() => setFlames((f) => f.filter((x) => !batch.includes(x))), 1600);
    return () => clearTimeout(t);
  }, [trigger, count, big]);

  return (
    <span className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center overflow-visible">
      <AnimatePresence>
        {flames.map((f) => (
          <motion.span
            key={f.id}
            className="absolute select-none"
            style={{ fontSize: `${f.s * 1.6}rem` }}
            initial={{ y: 0, x: 0, opacity: 0, scale: 0.3, rotate: 0 }}
            animate={{ y: big ? -260 : -140, x: f.x, opacity: [0, 1, 1, 0], scale: [0.3, 1.2, 1, 0.8], rotate: f.r }}
            transition={{ duration: 1.3, delay: f.d, ease: "easeOut" }}
          >
            🔥
          </motion.span>
        ))}
      </AnimatePresence>
    </span>
  );
}

/** Number that springs/counts to its new value. */
export function CountUp({ value, className }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const prev = useRef(value);
  useEffect(() => {
    const from = prev.current;
    prev.current = value;
    const c = animate(from, value, {
      duration: 0.8,
      ease: "easeOut",
      onUpdate: (v) => {
        if (ref.current) ref.current.textContent = Math.round(v).toString();
      },
    });
    return () => c.stop();
  }, [value]);
  return (
    <motion.span
      key={value}
      ref={ref}
      className={className}
      initial={{ scale: 1.35 }}
      animate={{ scale: 1 }}
      transition={{ type: "spring", stiffness: 400, damping: 12 }}
      style={{ display: "inline-block" }}
    >
      {value}
    </motion.span>
  );
}

/** Types text out letter by letter (for AI captions). */
export function Typewriter({ text, className }: { text: string; className?: string }) {
  const [shown, setShown] = useState(text);
  const seen = useRef(text);
  useEffect(() => {
    if (seen.current === text) return;
    seen.current = text;
    const chars = Array.from(text);
    let i = 0;
    setShown("");
    const t = setInterval(() => {
      i++;
      setShown(chars.slice(0, i).join(""));
      if (i >= chars.length) clearInterval(t);
    }, 35);
    return () => clearInterval(t);
  }, [text]);
  return (
    <p className={className}>
      {shown}
      {shown.length < text.length && <span className="ml-0.5 inline-block w-[2px] animate-pulse bg-current">&nbsp;</span>}
    </p>
  );
}

export function vibrate(ms: number | number[] = 15) {
  try {
    navigator.vibrate?.(ms);
  } catch {}
}
