"use client";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

// Realtime Presence: everyone with /post or /wall open joins the "room" channel.
export function usePresenceCount(key: string) {
  const supabase = useMemo(() => createClient(), []);
  const [count, setCount] = useState(0);
  useEffect(() => {
    const ch = supabase.channel("room", { config: { presence: { key } } });
    ch.on("presence", { event: "sync" }, () => setCount(Object.keys(ch.presenceState()).length))
      .subscribe((s) => {
        if (s === "SUBSCRIBED") ch.track({ at: Date.now() });
      });
    return () => {
      supabase.removeChannel(ch);
    };
  }, [supabase, key]);
  return count;
}

export function WhosHere({ faces, online }: { faces: { id: string; src: string; name: string }[]; online: number }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex -space-x-3">
        {faces.slice(0, 8).map((f) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={f.id} src={f.src} alt={f.name} className="h-10 w-10 rounded-full border-2 border-zinc-950 object-cover" />
        ))}
      </div>
      <span className="flex items-center gap-2 text-lg text-zinc-300">
        <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-400" />
        {online} here live
      </span>
    </div>
  );
}
