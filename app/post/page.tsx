"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import { compressImage } from "@/lib/image";
import { useAnonUser } from "@/hooks/use-anon-user";
import { useLivePosts } from "@/hooks/use-live-posts";
import { HypeButton } from "@/components/hype-button";
import { cn } from "@/lib/utils";
import { CountUp, Typewriter, confettiBurst, vibrate } from "@/components/fx";

const rise = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { type: "spring" as const, stiffness: 300, damping: 24 } },
};

export default function PostPage() {
  const { userId, error: authError } = useAnonUser();
  const { posts, myHypes, toggleHype, bumps } = useLivePosts(userId);
  const [name, setName] = useState("");
  const [pitch, setPitch] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"top" | "new">("top");
  const [boostMsg, setBoostMsg] = useState<string | null>(null);
  const [boosting, setBoosting] = useState(false);
  const [clock, setClock] = useState(0);

  // Ticks once a second for the boost countdown.
  useEffect(() => {
    setClock(Date.now());
    const t = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Back from Stripe Checkout: verify the payment and apply the boost.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const boost = params.get("boost");
    if (!boost) return;
    window.history.replaceState(null, "", "/post");
    if (boost === "cancelled") {
      setBoostMsg("Super Hype cancelled. No charge 👍");
      return;
    }
    const sessionId = params.get("session_id");
    if (boost === "success" && sessionId) {
      setBoostMsg("Confirming your Super Hype… ⚡");
      fetch("/api/boost/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      })
        .then((r) => r.json())
        .then((j) => {
          if (j.ok) {
            setBoostMsg("⚡ SUPER HYPED! You're pinned to the spotlight for 5 minutes. Look up! 👀");
            confettiBurst({ big: true });
            vibrate([40, 60, 40, 60, 120]);
          } else {
            setBoostMsg("Payment received. Your boost will appear in a few seconds ⚡");
          }
        })
        .catch(() => setBoostMsg("Payment received. Your boost will appear in a few seconds ⚡"));
    }
  }, []);

  async function superHype(postId: string) {
    setBoosting(true);
    vibrate(15);
    try {
      const res = await fetch("/api/boost/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postId }),
      });
      const j = await res.json();
      if (j.url) {
        window.location.href = j.url;
        return;
      }
      setBoostMsg(j.error ?? "Super Hype isn't available right now");
    } catch {
      setBoostMsg("Super Hype isn't available right now");
    }
    setBoosting(false);
  }
  const fileRef = useRef<HTMLInputElement>(null);

  const myPost = posts.find((p) => p.user_id === userId);
  const sorted = useMemo(
    () =>
      tab === "new"
        ? posts
        : [...posts].sort((a, b) => b.hype_count - a.hype_count || a.created_at.localeCompare(b.created_at)),
    [posts, tab],
  );
  const rankOf = useMemo(() => {
    const m = new Map<string, number>();
    [...posts]
      .sort((a, b) => b.hype_count - a.hype_count || a.created_at.localeCompare(b.created_at))
      .forEach((p, i) => m.set(p.id, i + 1));
    return m;
  }, [posts]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!userId || !file) return;
    setStatus("sending");
    setError(null);
    try {
      const supabase = createClient();
      const blob = await compressImage(file);
      const path = `${userId}/${crypto.randomUUID()}.jpg`;
      const { error: upErr } = await supabase.storage
        .from("selfies")
        .upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
      if (upErr) throw upErr;
      const { data: pub } = supabase.storage.from("selfies").getPublicUrl(path);
      const { data: post, error: insErr } = await supabase
        .from("posts")
        .insert({ user_id: userId, name: name.trim(), pitch: pitch.trim(), image_url: pub.publicUrl })
        .select("id")
        .single();
      if (insErr) throw insErr;
      // AI caption: fire and forget, never blocks posting
      fetch("/api/caption", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postId: post.id }),
        keepalive: true,
      }).catch(() => {});
      setStatus("done");
      vibrate([30, 50, 30, 50, 80]);
      confettiBurst({ big: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setStatus("idle");
    }
  }

  const ready = !!userId && !!file && !!name.trim() && !!pitch.trim();

  return (
    <main className="bdw-bg relative min-h-dvh overflow-x-hidden">
      <div className="bdw-grid pointer-events-none absolute inset-x-0 top-0 h-[600px]" />
      <div className="bdw-blob -left-20 top-10 h-64 w-64 bg-[#3ecf8e]" />
      <div className="bdw-blob -right-24 top-80 h-72 w-72 bg-[#a3e635]/60" style={{ animationDelay: "-6s" }} />

      <div className="relative mx-auto max-w-md px-5 pb-16 pt-8">
        {/* Hero */}
        <div className="inline-flex items-center gap-2 rounded-full border border-[#3ecf8e]/40 bg-[#3ecf8e]/10 px-3 py-1 text-xs font-bold uppercase tracking-widest text-[#6ee7b7]">
          <span>⚡</span> Supabase Builder Day · SG
        </div>
        <h1 className="mt-4 text-5xl font-black leading-[0.95] tracking-tight">
          {"Builder Day".split("").map((ch, i) => (
            <motion.span
              key={i}
              className="inline-block"
              initial={{ y: 40, opacity: 0, rotate: 10 }}
              animate={{ y: 0, opacity: 1, rotate: 0 }}
              transition={{ delay: i * 0.035, type: "spring", stiffness: 400, damping: 18 }}
            >
              {ch === " " ? "\u00a0" : ch}
            </motion.span>
          ))}{" "}
          <motion.span
            className="bdw-text-gradient inline-block"
            initial={{ scale: 0, rotate: -15 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ delay: 0.45, type: "spring", stiffness: 300, damping: 10 }}
          >
            Wall
          </motion.span>
        </h1>
        <p className="mt-3 text-base text-zinc-300">
          Snap a selfie, drop your one-line pitch and go live on the big screen. ✨
        </p>

        <AnimatePresence>
          {boostMsg && (
            <motion.button
              type="button"
              onClick={() => setBoostMsg(null)}
              initial={{ y: -20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -20, opacity: 0 }}
              className="mt-5 w-full rounded-2xl border border-[#a3e635]/60 bg-[#a3e635]/15 p-3 text-left text-sm font-semibold text-[#ecfccb]"
            >
              {boostMsg} <span className="float-right text-zinc-400">✕</span>
            </motion.button>
          )}
        </AnimatePresence>

        {authError && (
          <p className="mt-5 rounded-2xl border border-red-500/40 bg-red-500/15 p-3 text-sm text-red-200">
            Sign-in failed: {authError}
          </p>
        )}

        {status === "done" || myPost ? (
          <motion.div
            className="bdw-ring mt-8 rounded-3xl"
            initial={{ scale: 0.5, opacity: 0, rotate: -4 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 14 }}
          >
            <div className="rounded-3xl bg-[#0f1a14] p-6 text-center">
              <motion.div
                className="text-6xl"
                animate={{ rotate: [0, -15, 15, -10, 10, 0], scale: [1, 1.2, 1] }}
                transition={{ duration: 1.2, repeat: Infinity, repeatDelay: 1.5 }}
              >
                🎉
              </motion.div>
              <p className="mt-2 text-2xl font-black">You&apos;re on the wall!</p>
              <p className="mt-1 text-zinc-300">Look up at the screen 👀 then hype other builders below.</p>
              {myPost && (
                <div className="mt-5 flex items-center gap-3 rounded-2xl bg-black/40 p-3 text-left">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={myPost.image_url} alt="" className="h-14 w-14 rounded-xl object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">{myPost.name}</p>
                    <p className="text-sm text-[#6ee7b7]">
                      Rank #<CountUp value={rankOf.get(myPost.id) ?? 0} /> · 🔥 <CountUp value={myPost.hype_count} /> hype{myPost.hype_count === 1 ? "" : "s"}
                    </p>
                  </div>
                </div>
              )}
              {myPost && (() => {
                const left = myPost.boosted_until ? new Date(myPost.boosted_until).getTime() - clock : 0;
                if (clock && left > 0) {
                  const m = Math.floor(left / 60000);
                  const sec = Math.floor((left % 60000) / 1000).toString().padStart(2, "0");
                  return (
                    <motion.div
                      className="mt-4 rounded-2xl bg-gradient-to-r from-[#3ecf8e] to-[#a3e635] p-3 font-black text-[#0a0f0c]"
                      animate={{ scale: [1, 1.03, 1] }}
                      transition={{ duration: 1, repeat: Infinity }}
                    >
                      ⚡ Pinned to the spotlight · {m}:{sec}
                    </motion.div>
                  );
                }
                return (
                  <motion.button
                    type="button"
                    onClick={() => superHype(myPost.id)}
                    disabled={boosting}
                    whileTap={{ scale: 0.94 }}
                    className="mt-4 w-full rounded-2xl border-2 border-[#a3e635] bg-[#a3e635]/10 py-3 font-black text-[#bef264] shadow-[0_0_30px_-8px_rgba(163,230,53,0.8)] disabled:opacity-50"
                  >
                    {boosting ? "Opening checkout…" : "⚡ Super Hype: pin me to the spotlight · S$1"}
                    <span className="block text-xs font-semibold text-zinc-400">5 minutes on the big screen · Stripe test mode</span>
                  </motion.button>
                );
              })()}
            </div>
          </motion.div>
        ) : (
          <motion.form
            onSubmit={submit}
            className="mt-8 space-y-4"
            initial="hidden"
            animate="show"
            variants={{ hidden: {}, show: { transition: { staggerChildren: 0.08, delayChildren: 0.3 } } }}
          >
            <motion.button
              variants={rise}
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={() => fileRef.current?.click()}
              className={cn(
                "group relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-3xl bg-[#0f1a14] transition active:scale-[0.98]",
                preview ? "bdw-ring" : "border-2 border-dashed border-[#3ecf8e]/50",
              )}
            >
              {preview ? (
                <>
                  { }
                  <motion.img
                    key={preview}
                    src={preview}
                    alt="Your selfie"
                    className="h-full w-full rounded-3xl object-cover"
                    initial={{ scale: 1.4, opacity: 0, filter: "blur(12px)" }}
                    animate={{ scale: 1, opacity: 1, filter: "blur(0px)" }}
                    transition={{ duration: 0.6, ease: "easeOut" }}
                  />
                  <span className="absolute bottom-3 rounded-full bg-black/70 px-4 py-1.5 text-sm font-semibold backdrop-blur">
                    🔄 Retake
                  </span>
                </>
              ) : (
                <span className="flex flex-col items-center gap-4 text-center">
                  <span className="relative flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-[#3ecf8e] to-[#a3e635] text-5xl shadow-[0_0_50px_rgba(62,207,142,0.6)]">
                    <span className="absolute inset-0 animate-ping rounded-full bg-[#3ecf8e]/30" />
                    📸
                  </span>
                  <span className="text-xl font-bold">Tap to snap a selfie</span>
                  <span className="text-sm text-zinc-400">Big smile, builder 😁</span>
                </span>
              )}
            </motion.button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              capture="user"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                setFile(f);
                setPreview(f ? URL.createObjectURL(f) : null);
                if (f) vibrate(20);
              }}
            />

            <motion.label variants={rise} className="block">
              <span className="mb-1.5 block text-xs font-bold uppercase tracking-widest text-[#6ee7b7]">Your name</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={40}
                required
                placeholder="e.g. Pat"
                className="bdw-input w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3.5 text-lg outline-none transition placeholder:text-zinc-500 focus:border-[#3ecf8e]"
              />
            </motion.label>
            <motion.label variants={rise} className="block">
              <span className="mb-1.5 flex justify-between text-xs font-bold uppercase tracking-widest text-[#6ee7b7]">
                What are you building?
                <span className={cn("tabular-nums", pitch.length > 90 ? "text-amber-300" : "text-zinc-500")}>
                  {pitch.length}/100
                </span>
              </span>
              <input
                value={pitch}
                onChange={(e) => setPitch(e.target.value)}
                maxLength={100}
                required
                placeholder="A live wall that hypes every builder 🔥"
                className="bdw-input w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3.5 text-lg outline-none transition placeholder:text-zinc-500 focus:border-[#3ecf8e]"
              />
              <span className="mt-2 block h-1 overflow-hidden rounded-full bg-white/10">
                <motion.span
                  className="block h-full rounded-full bg-gradient-to-r from-[#3ecf8e] to-[#a3e635]"
                  animate={{ width: `${pitch.length}%`, backgroundColor: pitch.length > 90 ? "#fbbf24" : "#3ecf8e" }}
                  transition={{ type: "spring", stiffness: 300, damping: 30 }}
                />
              </span>
            </motion.label>

            <AnimatePresence>
              {error && (
                <motion.p
                  initial={{ x: 0, opacity: 0 }}
                  animate={{ x: [0, -10, 10, -6, 6, 0], opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="rounded-xl bg-red-500/15 p-3 text-sm text-red-200"
                >
                  {error}
                </motion.p>
              )}
            </AnimatePresence>

            <motion.button
              variants={rise}
              type="submit"
              disabled={!ready || status === "sending"}
              whileTap={{ scale: 0.92 }}
              animate={ready && status !== "sending" ? { scale: [1, 1.03, 1] } : { scale: 1 }}
              transition={ready ? { duration: 1.4, repeat: Infinity } : undefined}
              className="bdw-btn w-full rounded-2xl py-4 text-xl font-black text-[#0a0f0c] disabled:opacity-40 disabled:shadow-none"
            >
              {status === "sending" ? (
                <span className="inline-flex items-center gap-2">
                  Launching
                  <motion.span
                    className="inline-block"
                    animate={{ y: [0, -6, 0], rotate: [0, -10, 0] }}
                    transition={{ duration: 0.5, repeat: Infinity }}
                  >
                    🚀
                  </motion.span>
                </span>
              ) : (
                "Post to the wall 🚀"
              )}
            </motion.button>
          </motion.form>
        )}

        {/* Feed */}
        <div className="mt-12 flex items-end justify-between">
          <h2 className="text-2xl font-black">
            Hype the builders <span className="inline-block animate-bounce">🔥</span>
          </h2>
          <span className="text-sm font-semibold text-[#6ee7b7]"><CountUp value={posts.length} /> posted</span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-1 rounded-full bg-white/5 p-1 ring-1 ring-white/10">
          {(["top", "new"] as const).map((t) => (
            <button
              key={t}
              onClick={() => {
                setTab(t);
                vibrate(8);
              }}
              className={cn(
                "relative rounded-full py-2 text-sm font-bold transition-colors",
                tab === t ? "text-[#0a0f0c]" : "text-zinc-300",
              )}
            >
              {tab === t && (
                <motion.span
                  layoutId="tab-pill"
                  className="absolute inset-0 rounded-full bg-[#3ecf8e] shadow-[0_0_20px_rgba(62,207,142,0.5)]"
                  transition={{ type: "spring", stiffness: 500, damping: 35 }}
                />
              )}
              <span className="relative">{t === "top" ? "🏆 Top" : "✨ Newest"}</span>
            </button>
          ))}
        </div>

        <ul className="mt-4 space-y-3">
          <AnimatePresence initial={false}>
          {sorted.map((p) => {
            const rank = rankOf.get(p.id) ?? 0;
            const mine = p.user_id === userId;
            return (
              <motion.li
                key={p.id}
                layout
                initial={{ opacity: 0, y: -30, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: -100 }}
                transition={{ type: "spring", stiffness: 350, damping: 30 }}
                className={cn(
                  "bdw-glass flex items-center gap-3 rounded-3xl p-3 transition",
                  mine && "border-[#3ecf8e]/70 shadow-[0_0_30px_-8px_rgba(62,207,142,0.6)]",
                )}
              >
                <div className="relative flex-none">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.image_url} alt={p.name} loading="lazy" className="h-20 w-20 rounded-2xl object-cover" />
                  <AnimatePresence>
                    {rank <= 3 && p.hype_count > 0 && (
                      <motion.span
                        key={rank}
                        initial={{ scale: 0, rotate: -90 }}
                        animate={{ scale: 1, rotate: 0 }}
                        exit={{ scale: 0 }}
                        transition={{ type: "spring", stiffness: 500, damping: 12 }}
                        className="absolute -left-2 -top-2 text-2xl drop-shadow"
                      >
                        {["🥇", "🥈", "🥉"][rank - 1]}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">
                    {p.name} {mine && <span className="ml-1 rounded-full bg-[#3ecf8e]/20 px-2 py-0.5 text-[10px] font-black uppercase text-[#6ee7b7]">you</span>}
                  </p>
                  <p className="line-clamp-2 text-sm leading-snug text-zinc-300">{p.pitch}</p>
                  {p.caption && <Typewriter text={`✨ ${p.caption}`} className="mt-1 line-clamp-2 text-xs font-medium italic text-[#6ee7b7]" />}
                </div>
                <HypeButton
                  count={p.hype_count}
                  active={myHypes.has(p.id)}
                  disabled={!userId}
                  onClick={() => toggleHype(p.id)}
                  remoteBump={bumps[p.id] ?? 0}
                />
              </motion.li>
            );
          })}
          </AnimatePresence>
          {posts.length === 0 && (
            <li className="rounded-3xl border border-dashed border-white/15 p-8 text-center text-zinc-400">
              No posts yet. Be the first legend 🫡
            </li>
          )}
        </ul>

        <p className="mt-10 text-center text-xs text-zinc-500">
          Built with <span className="font-bold text-[#3ecf8e]">Supabase</span> Auth · Storage · Realtime ⚡
        </p>
      </div>
    </main>
  );
}
