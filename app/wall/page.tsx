"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { motion, AnimatePresence } from "motion/react";
import { useAnonUser } from "@/hooks/use-anon-user";
import { useLivePosts, type LiveEvent } from "@/hooks/use-live-posts";
import { HypeButton } from "@/components/hype-button";
import { WhosHere, usePresenceCount } from "@/components/whos-here";
import { CountUp, Typewriter, confettiBurst } from "@/components/fx";
import type { Post } from "@/lib/types";

const byHype = (a: Post, b: Post) => b.hype_count - a.hype_count || a.created_at.localeCompare(b.created_at);
const isBoosted = (p: Post, now: number) => !!p.boosted_until && new Date(p.boosted_until).getTime() > now;
const boostLeft = (p: Post, now: number) => {
  const ms = Math.max(0, new Date(p.boosted_until!).getTime() - now);
  return `${Math.floor(ms / 60000)}:${Math.floor((ms % 60000) / 1000).toString().padStart(2, "0")}`;
};
const spring = { type: "spring" as const, stiffness: 300, damping: 26 };

export default function WallPage() {
  const { userId } = useAnonUser();
  const { posts, newIds, myHypes, toggleHype, bumps, events, loaded } = useLivePosts(userId);
  const online = usePresenceCount(userId ?? "wall");
  const [postUrl, setPostUrl] = useState("");
  const [now, setNow] = useState(0);
  const [crown, setCrown] = useState<Post | null>(null);
  const mosaicRef = useRef<HTMLElement>(null);
  useAutoScroll(mosaicRef);

  useEffect(() => {
    setPostUrl(`${window.location.origin}/post`);
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const ranked = useMemo(() => [...posts].sort(byHype), [posts]);

  // Spotlight: an active boost wins, else the most hyped.
  const spotlight = useMemo<Post | undefined>(() => {
    const boosted = ranked.filter((p) => p.boosted_until && new Date(p.boosted_until).getTime() > now);
    return boosted[0] ?? ranked[0];
  }, [ranked, now]);

  // Celebrate when a new post takes #1 (not on first load).
  const lastTop = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!loaded) return;
    const id = spotlight?.id ?? null;
    if (lastTop.current === undefined) {
      lastTop.current = id;
      return;
    }
    if (id && id !== lastTop.current && spotlight && (spotlight.hype_count > 0 || isBoosted(spotlight, Date.now()))) {
      confettiBurst({ big: true });
      setCrown(spotlight);
      const t = setTimeout(() => setCrown(null), 3500);
      lastTop.current = id;
      return () => clearTimeout(t);
    }
    lastTop.current = id;
  }, [spotlight, loaded]);

  // Small confetti pop for each new builder.
  const lastJoin = useRef<string | null>(null);
  useEffect(() => {
    const e = events.find((x) => x.kind === "join");
    if (e && e.id !== lastJoin.current) {
      lastJoin.current = e.id;
      confettiBurst({ x: 0.65, y: 0.3 });
    }
  }, [events]);

  const runnersUp = ranked.filter((p) => p.id !== spotlight?.id).slice(0, 4);
  const rest = posts.filter((p) => p.id !== spotlight?.id); // newest first
  const faces = posts.slice(0, 7).map((p) => ({ id: p.id, src: p.image_url, name: p.name }));
  const totalHype = posts.reduce((s, p) => s + p.hype_count, 0);

  // Tiles shrink as the wall fills up so everyone fits on the projector.
  const tile = rest.length <= 12 ? 230 : rest.length <= 30 ? 175 : rest.length <= 70 ? 130 : 100;
  const compact = tile <= 130;

  return (
    <main className="bdw-bg relative flex h-dvh flex-col overflow-hidden">
      <div className="bdw-grid pointer-events-none absolute inset-0" />
      <div className="bdw-blob -left-40 -top-40 h-[28rem] w-[28rem] bg-[#3ecf8e]/70" />
      <div className="bdw-blob -bottom-40 right-1/3 h-[26rem] w-[26rem] bg-[#a3e635]/40" style={{ animationDelay: "-7s" }} />

      {/* Header */}
      <header className="relative z-10 flex items-center justify-between gap-6 px-8 pb-4 pt-6">
        <motion.div initial={{ x: -60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={spring}>
          <div className="inline-flex items-center gap-2 rounded-full border border-[#3ecf8e]/40 bg-[#3ecf8e]/10 px-3 py-1 text-sm font-bold uppercase tracking-[0.2em] text-[#6ee7b7]">
            <motion.span animate={{ rotate: [0, 15, -15, 0] }} transition={{ duration: 1.2, repeat: Infinity, repeatDelay: 2 }}>
              ⚡
            </motion.span>
            Supabase Builder Day · Singapore
          </div>
          <h1 className="mt-2 text-6xl font-black leading-none tracking-tight">
            Builder Day <span className="bdw-text-gradient">Wall</span>
          </h1>
        </motion.div>
        <motion.div initial={{ y: -40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring, delay: 0.15 }}>
          <WhosHere faces={faces} online={online} />
        </motion.div>
        <motion.div className="flex gap-4" initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ ...spring, delay: 0.25 }}>
          <Stat value={posts.length} label="builders" />
          <Stat value={totalHype} label="hypes 🔥" />
        </motion.div>
      </header>

      <div className="relative z-10 flex min-h-0 flex-1 gap-6 px-8 pb-8">
        {/* Spotlight */}
        <section className="flex w-[32%] flex-none flex-col gap-4">
          <AnimatePresence mode="wait">
            {spotlight ? (
              <motion.div
                key={spotlight.id}
                initial={{ rotateY: 90, opacity: 0, scale: 0.8 }}
                animate={{ rotateY: 0, opacity: 1, scale: 1 }}
                exit={{ rotateY: -90, opacity: 0, scale: 0.8 }}
                transition={{ type: "spring", stiffness: 200, damping: 20 }}
                style={{ transformPerspective: 1200 }}
                className="bdw-ring flex min-h-0 flex-1 rounded-[2rem] shadow-[0_0_80px_-10px_rgba(62,207,142,0.55)]"
              >
                <div className="relative flex min-h-0 w-full flex-col overflow-hidden rounded-[2rem] bg-[#0f1a14]">
                  <div className="relative min-h-[50%] flex-1 overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={spotlight.image_url} alt={spotlight.name} className="bdw-kenburns absolute inset-0 h-full w-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0f1a14] via-transparent to-transparent" />
                    <motion.span
                      className="absolute left-4 top-4 rounded-full bg-gradient-to-r from-[#3ecf8e] to-[#a3e635] px-4 py-1.5 text-lg font-black uppercase tracking-wider text-[#0a0f0c] shadow-lg"
                      animate={{ y: [0, -4, 0] }}
                      transition={{ duration: 2, repeat: Infinity }}
                    >
                      {isBoosted(spotlight, now) ? `⚡ Super Hyped · ${boostLeft(spotlight, now)}` : "👑 Most hyped"}
                    </motion.span>
                  </div>
                  <div className="space-y-2 p-6 pt-0">
                    <div className="flex items-end justify-between gap-3">
                      <p className="line-clamp-2 min-w-0 break-words text-4xl font-black leading-tight">{spotlight.name}</p>
                      <HypeButton
                        size="lg"
                        count={spotlight.hype_count}
                        active={myHypes.has(spotlight.id)}
                        onClick={() => toggleHype(spotlight.id)}
                        disabled={!userId}
                        remoteBump={bumps[spotlight.id] ?? 0}
                      />
                    </div>
                    <p className="line-clamp-3 text-2xl leading-snug text-zinc-100">{spotlight.pitch}</p>
                    {spotlight.caption && <Typewriter text={`✨ ${spotlight.caption}`} className="line-clamp-2 text-xl font-semibold italic text-[#6ee7b7]" />}
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="empty"
                className="bdw-glass flex flex-1 flex-col items-center justify-center gap-3 rounded-[2rem] text-center"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <motion.span className="text-7xl" animate={{ y: [0, -20, 0] }} transition={{ duration: 1.6, repeat: Infinity }}>
                  🚀
                </motion.span>
                <p className="text-3xl font-black">Be the first to post!</p>
                <motion.p className="text-xl text-zinc-400" animate={{ x: [0, 10, 0] }} transition={{ duration: 1, repeat: Infinity }}>
                  Scan the QR code →
                </motion.p>
              </motion.div>
            )}
          </AnimatePresence>

          {runnersUp.length > 0 && (
            <motion.div layout className="bdw-glass rounded-3xl p-4">
              <p className="mb-2 text-sm font-black uppercase tracking-[0.2em] text-[#6ee7b7]">Leaderboard</p>
              <ol className="space-y-2">
                <AnimatePresence initial={false}>
                  {runnersUp.map((p, i) => (
                    <motion.li
                      key={p.id}
                      layout
                      initial={{ opacity: 0, x: -40 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 40 }}
                      transition={spring}
                      className="flex items-center gap-3"
                    >
                      <span className="w-8 text-center text-2xl font-black">
                        {(() => {
                          const r = ranked.indexOf(p) + 1;
                          return ["🥇", "🥈", "🥉"][r - 1] ?? r;
                        })()}
                      </span>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.image_url} alt="" className="h-10 w-10 rounded-full object-cover ring-2 ring-[#3ecf8e]/40" />
                      <span className="min-w-0 flex-1 truncate text-lg font-bold">{p.name}</span>
                      <span className="text-lg font-black tabular-nums text-[#3ecf8e]">
                        🔥 <CountUp value={p.hype_count} />
                      </span>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ol>
            </motion.div>
          )}
        </section>

        {/* Mosaic */}
        <section
          ref={mosaicRef}
          className="bdw-noscrollbar relative min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-2xl"
          style={{ maskImage: "linear-gradient(to bottom, black 92%, transparent)" }}
        >
          {spotlight && rest.length === 0 && (
            <motion.div
              className="absolute inset-0 flex flex-col items-center justify-center gap-4 rounded-[2rem] border-2 border-dashed border-[#3ecf8e]/30 text-center"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
            >
              <motion.span className="text-8xl" animate={{ y: [0, -18, 0], rotate: [0, -8, 8, 0] }} transition={{ duration: 2, repeat: Infinity }}>
                📸
              </motion.span>
              <p className="text-4xl font-black">Your face goes here next!</p>
              <p className="text-2xl text-zinc-300">
                Scan the QR · snap a selfie · pitch your build in one line
              </p>
              <motion.p
                className="text-3xl font-black text-[#3ecf8e]"
                animate={{ x: [0, 16, 0] }}
                transition={{ duration: 1.2, repeat: Infinity }}
              >
                →
              </motion.p>
            </motion.div>
          )}
          <motion.div layout className="grid gap-4 pb-16 pt-1" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${tile}px, 1fr))` }}>
            <AnimatePresence initial={false}>
              {rest.map((p, idx) => {
                const isNew = newIds.has(p.id);
                return (
                  <motion.article
                    key={p.id}
                    layout
                    initial={{ scale: 0, rotate: -12, opacity: 0 }}
                    animate={{ scale: 1, rotate: 0, opacity: 1 }}
                    exit={{ scale: 0, opacity: 0 }}
                    transition={{ type: "spring", stiffness: 260, damping: 18, delay: loaded && idx < 30 ? 0 : 0 }}
                    whileHover={{ y: -6, scale: 1.03 }}
                    className={
                      "bdw-glass relative overflow-hidden rounded-2xl " +
                      (isNew ? "border-[#3ecf8e] shadow-[0_0_40px_rgba(62,207,142,0.7)]" : "")
                    }
                  >
                    <div className="relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.image_url} alt={p.name} className="aspect-square w-full object-cover" />
                      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/80 to-transparent" />
                      <div className="absolute bottom-2 right-2">
                        <HypeButton
                          size={compact ? "sm" : "md"}
                          count={p.hype_count}
                          active={myHypes.has(p.id)}
                          onClick={() => toggleHype(p.id)}
                          disabled={!userId}
                          remoteBump={bumps[p.id] ?? 0}
                        />
                      </div>
                      {compact && <p className="absolute bottom-2 left-2 max-w-[55%] truncate text-sm font-bold">{p.name}</p>}
                      <AnimatePresence>
                        {isNew && (
                          <motion.span
                            initial={{ scale: 0, rotate: -30 }}
                            animate={{ scale: [0, 1.3, 1], rotate: 0 }}
                            exit={{ scale: 0, opacity: 0 }}
                            className="absolute left-2 top-2 rounded-full bg-[#3ecf8e] px-2.5 py-0.5 text-xs font-black text-[#0a0f0c] shadow-[0_0_20px_rgba(62,207,142,0.9)]"
                          >
                            ✨ NEW
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </div>
                    {!compact && (
                      <div className="p-3">
                        <p className="truncate text-lg font-bold">{p.name}</p>
                        <p className="line-clamp-2 text-sm leading-snug text-zinc-300">{p.pitch}</p>
                        {p.caption && <Typewriter text={`✨ ${p.caption}`} className="mt-1 line-clamp-2 text-xs font-medium italic text-[#6ee7b7]" />}
                      </div>
                    )}
                  </motion.article>
                );
              })}
            </AnimatePresence>
          </motion.div>
        </section>

        {/* Live activity feed + QR */}
        <aside className="flex w-[220px] flex-none flex-col justify-end gap-3">
          <p className="text-xs font-black uppercase tracking-[0.2em] text-[#6ee7b7]">
            <span className="mr-1 inline-block h-2 w-2 animate-pulse rounded-full bg-[#3ecf8e]" /> Live activity
          </p>
          <div className="flex min-h-0 flex-1 flex-col justify-end gap-2 overflow-hidden">
            <AnimatePresence initial={false}>
              {[...events].reverse().map((e) => (
                <ActivityToast key={e.id} e={e} />
              ))}
            </AnimatePresence>
          </div>
          {postUrl && (
            <motion.div
              className="bdw-ring rounded-3xl bg-white p-3 text-center text-[#0a0f0c] shadow-[0_0_60px_-5px_rgba(62,207,142,0.7)]"
              animate={{ scale: [1, 1.04, 1] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
            >
              <QRCodeSVG value={postUrl} size={190} fgColor="#0a0f0c" className="mx-auto" />
              <p className="mt-2 text-lg font-black">📸 Scan to post</p>
              <p className="truncate text-xs font-semibold text-zinc-500">{postUrl.replace(/^https?:\/\//, "")}</p>
            </motion.div>
          )}
        </aside>
      </div>

      {/* New #1 takeover */}
      <AnimatePresence>
        {crown && (
          <motion.div
            className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="bdw-ring flex items-center gap-6 rounded-[2rem] bg-[#0f1a14] p-6 pr-10"
              initial={{ scale: 0.3, rotate: -10 }}
              animate={{ scale: 1, rotate: 0 }}
              exit={{ scale: 1.5, opacity: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 14 }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={crown.image_url} alt="" className="h-40 w-40 rounded-3xl object-cover" />
              <div>
                <motion.p
                  className="text-2xl font-black uppercase tracking-[0.25em] text-[#a3e635]"
                  animate={{ scale: [1, 1.1, 1] }}
                  transition={{ duration: 0.6, repeat: Infinity }}
                >
                  {isBoosted(crown, Date.now()) ? "⚡ Super Hype!" : "👑 New #1!"}
                </motion.p>
                <p className="text-6xl font-black">{crown.name}</p>
                <p className="mt-1 text-2xl text-[#3ecf8e]">🔥 {crown.hype_count} hypes</p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}

/**
 * Projector-friendly auto-scroll: drifts down slowly, pauses at the bottom,
 * glides back to the top and repeats. Any manual scroll/touch pauses it for 8s.
 */
function useAutoScroll(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let pausedUntil = performance.now() + 3000;
    let pos = el.scrollTop;
    let raf = 0;
    let last = performance.now();
    const pause = (ms = 8000) => {
      pausedUntil = performance.now() + ms;
    };
    const onUser = () => pause();
    el.addEventListener("wheel", onUser, { passive: true });
    el.addEventListener("touchstart", onUser, { passive: true });
    el.addEventListener("mousedown", onUser);
    window.addEventListener("keydown", onUser);

    const tick = (t: number) => {
      const dt = Math.min(64, t - last);
      last = t;
      const max = el.scrollHeight - el.clientHeight;
      if (t < pausedUntil || max <= 4) {
        pos = el.scrollTop; // follow manual scrolling
      } else if (el.scrollTop >= max - 2) {
        pause(3500); // linger at the bottom…
        setTimeout(() => {
          el.scrollTo({ top: 0, behavior: "smooth" }); // …then glide back up
          pos = 0;
          pause(4000);
        }, 3000);
      } else {
        pos += dt * 0.03; // ~30px per second
        el.scrollTop = pos;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("wheel", onUser);
      el.removeEventListener("touchstart", onUser);
      el.removeEventListener("mousedown", onUser);
      window.removeEventListener("keydown", onUser);
    };
  }, [ref]);
}

function ActivityToast({ e }: { e: LiveEvent }) {
  const text =
    e.kind === "join" ? "just joined the wall ✨" : e.kind === "hype" ? `got hyped! 🔥 ${e.count}` : "got an AI hype line 🤖";
  return (
    <motion.div
      layout
      initial={{ x: 240, opacity: 0, scale: 0.8 }}
      animate={{ x: 0, opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.2 } }}
      transition={{ type: "spring", stiffness: 400, damping: 28 }}
      className="bdw-glass flex items-center gap-2 rounded-2xl p-2"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={e.image} alt="" className="h-9 w-9 flex-none rounded-full object-cover ring-2 ring-[#3ecf8e]/50" />
      <p className="min-w-0 text-sm leading-tight">
        <span className="font-bold">{e.name}</span> <span className="text-zinc-300">{text}</span>
      </p>
    </motion.div>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="bdw-glass min-w-[130px] rounded-2xl px-5 py-2 text-center">
      <CountUp value={value} className="text-5xl font-black tabular-nums text-[#3ecf8e] drop-shadow-[0_0_20px_rgba(62,207,142,0.6)]" />
      <div className="text-xs font-bold uppercase tracking-[0.2em] text-zinc-400">{label}</div>
    </div>
  );
}
