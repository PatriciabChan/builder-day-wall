"use client";
import { useEffect, useMemo, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { useAnonUser } from "@/hooks/use-anon-user";
import { useLivePosts } from "@/hooks/use-live-posts";
import { HypeButton } from "@/components/hype-button";
import { WhosHere, usePresenceCount } from "@/components/whos-here";
import { cn } from "@/lib/utils";
import type { Post } from "@/lib/types";

export default function WallPage() {
  const { userId } = useAnonUser();
  const { posts, newIds, myHypes, toggleHype } = useLivePosts(userId);
  const online = usePresenceCount(userId ?? "wall");
  const [postUrl, setPostUrl] = useState("");
  const [now, setNow] = useState(0);

  useEffect(() => {
    setPostUrl(`${window.location.origin}/post`);
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(t);
  }, []);

  // Spotlight: an active boost wins, else the most hyped (ties → earliest).
  const spotlight = useMemo<Post | undefined>(() => {
    const boosted = posts.filter((p) => p.boosted_until && new Date(p.boosted_until).getTime() > now);
    const pool = boosted.length ? boosted : posts;
    return [...pool].sort(
      (a, b) => b.hype_count - a.hype_count || a.created_at.localeCompare(b.created_at),
    )[0];
  }, [posts, now]);

  const rest = posts.filter((p) => p.id !== spotlight?.id); // newest first
  const faces = posts.slice(0, 8).map((p) => ({ id: p.id, src: p.image_url, name: p.name }));

  return (
    <main className="flex h-dvh flex-col overflow-hidden bg-zinc-950 text-white">
      <header className="flex items-center justify-between gap-6 border-b border-white/10 px-8 py-4">
        <div>
          <h1 className="text-4xl font-black tracking-tight">
            Builder Day <span className="text-emerald-400">Wall</span> 🧱
          </h1>
          <p className="text-zinc-400">Supabase Builder Day Singapore</p>
        </div>
        <WhosHere faces={faces} online={online} />
        <div className="text-right">
          <div key={posts.length} className="text-6xl font-black tabular-nums text-emerald-400 animate-in zoom-in-75 duration-500">
            {posts.length}
          </div>
          <div className="text-sm uppercase tracking-widest text-zinc-400">builders posted</div>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 gap-6 p-6">
        {/* Spotlight */}
        <section className="flex w-[34%] flex-none flex-col">
          <h2 className="mb-3 text-xl font-bold uppercase tracking-widest text-orange-400">🏆 Most hyped</h2>
          {spotlight ? (
            <div
              key={spotlight.id}
              className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-3xl border-4 border-orange-500 bg-zinc-900 shadow-[0_0_60px_rgba(249,115,22,0.35)] animate-in fade-in zoom-in-95 duration-700"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={spotlight.image_url} alt={spotlight.name} className="min-h-0 w-full flex-1 object-cover" />
              <div className="space-y-2 p-5">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-3xl font-black">{spotlight.name}</p>
                  <HypeButton size="lg" count={spotlight.hype_count} active={myHypes.has(spotlight.id)} onClick={() => toggleHype(spotlight.id)} disabled={!userId} />
                </div>
                <p className="text-xl text-zinc-200">{spotlight.pitch}</p>
                {spotlight.caption && <p className="text-lg italic text-emerald-300">{spotlight.caption}</p>}
              </div>
            </div>
          ) : (
            <div className="flex flex-1 items-center justify-center rounded-3xl border-2 border-dashed border-zinc-700 text-2xl text-zinc-500">
              Be the first to post! 👉
            </div>
          )}
        </section>

        {/* Mosaic */}
        <section className="min-h-0 flex-1 overflow-hidden">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-4">
            {rest.map((p) => (
              <article
                key={p.id}
                className={cn(
                  "overflow-hidden rounded-2xl bg-zinc-900 ring-1 ring-white/10",
                  newIds.has(p.id) && "ring-4 ring-emerald-400 animate-in fade-in zoom-in-50 slide-in-from-top-8 duration-700",
                )}
              >
                <div className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.image_url} alt={p.name} className="aspect-square w-full object-cover" />
                  <div className="absolute bottom-2 right-2">
                    <HypeButton count={p.hype_count} active={myHypes.has(p.id)} onClick={() => toggleHype(p.id)} disabled={!userId} />
                  </div>
                  {newIds.has(p.id) && (
                    <span className="absolute left-2 top-2 rounded-full bg-emerald-400 px-2 py-0.5 text-xs font-black text-black">NEW</span>
                  )}
                </div>
                <div className="p-3">
                  <p className="truncate font-bold">{p.name}</p>
                  <p className="line-clamp-2 text-sm text-zinc-300">{p.pitch}</p>
                  {p.caption && <p className="mt-1 line-clamp-2 text-xs italic text-emerald-300 animate-in fade-in duration-700">{p.caption}</p>}
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>

      {/* QR corner */}
      {postUrl && (
        <div className="fixed bottom-6 right-6 rounded-2xl bg-white p-3 text-center text-black shadow-2xl">
          <QRCodeSVG value={postUrl} size={170} />
          <p className="mt-1 text-sm font-black">Scan to post 📸</p>
        </div>
      )}
    </main>
  );
}
