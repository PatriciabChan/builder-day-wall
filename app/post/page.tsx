"use client";
import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { compressImage } from "@/lib/image";
import { useAnonUser } from "@/hooks/use-anon-user";
import { useLivePosts } from "@/hooks/use-live-posts";
import { HypeButton } from "@/components/hype-button";

export default function PostPage() {
  const { userId, error: authError } = useAnonUser();
  const { posts, myHypes, toggleHype } = useLivePosts(userId);
  const [name, setName] = useState("");
  const [pitch, setPitch] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const myPost = posts.find((p) => p.user_id === userId);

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
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setStatus("idle");
    }
  }

  return (
    <main className="min-h-dvh bg-zinc-950 text-white">
      <div className="mx-auto max-w-md px-4 py-6">
        <h1 className="text-3xl font-black tracking-tight">
          Builder Day <span className="text-emerald-400">Wall</span> 🧱
        </h1>
        <p className="mt-1 text-sm text-zinc-400">Supabase Builder Day Singapore — show the room what you&apos;re building.</p>

        {authError && <p className="mt-4 rounded bg-red-500/20 p-3 text-sm text-red-300">Sign-in failed: {authError}</p>}

        {status === "done" || myPost ? (
          <div className="mt-6 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-center">
            <p className="text-lg font-bold">You&apos;re on the wall! 🎉</p>
            <p className="text-sm text-zinc-300">Now go hype other builders below 👇</p>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-zinc-700 bg-zinc-900"
            >
              {preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview} alt="Your selfie" className="h-full w-full object-cover" />
              ) : (
                <span className="text-center text-zinc-400">
                  <span className="block text-5xl">📸</span>
                  Tap to snap a selfie
                </span>
              )}
            </button>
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
              }}
            />
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              required
              placeholder="Your name"
              className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-3 text-lg outline-none focus:border-emerald-400"
            />
            <div>
              <input
                value={pitch}
                onChange={(e) => setPitch(e.target.value)}
                maxLength={100}
                required
                placeholder="What are you building? (one line)"
                className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-3 text-lg outline-none focus:border-emerald-400"
              />
              <p className="mt-1 text-right text-xs text-zinc-500">{pitch.length}/100</p>
            </div>
            {error && <p className="text-sm text-red-400">{error}</p>}
            <button
              type="submit"
              disabled={!userId || !file || !name.trim() || !pitch.trim() || status === "sending"}
              className="w-full rounded-xl bg-emerald-500 py-4 text-lg font-black text-black transition active:scale-95 disabled:opacity-40"
            >
              {status === "sending" ? "Posting…" : "Post to the wall 🚀"}
            </button>
          </form>
        )}

        <h2 className="mt-10 mb-3 text-xl font-bold">Hype the builders 🔥</h2>
        <ul className="space-y-3">
          {posts.map((p) => (
            <li key={p.id} className="flex gap-3 rounded-2xl bg-zinc-900 p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.image_url} alt={p.name} loading="lazy" className="h-20 w-20 flex-none rounded-xl object-cover" />
              <div className="min-w-0 flex-1">
                <p className="font-bold">{p.name}</p>
                <p className="text-sm text-zinc-300">{p.pitch}</p>
                {p.caption && <p className="mt-1 text-xs italic text-emerald-300">{p.caption}</p>}
              </div>
              <div className="self-center">
                <HypeButton
                  count={p.hype_count}
                  active={myHypes.has(p.id)}
                  disabled={!userId}
                  onClick={() => toggleHype(p.id)}
                />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
