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
    <div className="bdw-glass flex items-center gap-3 rounded-full py-2 pl-2 pr-5">
      <div className="flex -space-x-3">
        {faces.slice(0, 7).map((f) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={f.id} src={f.src} alt={f.name} className="h-11 w-11 rounded-full border-2 border-[#0a0f0c] object-cover ring-2 ring-[#3ecf8e]/50" />
        ))}
      </div>
      <span className="flex items-center gap-2 text-lg font-semibold text-white">
        <span className="relative flex h-3 w-3">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#3ecf8e] opacity-75" />
          <span className="relative inline-flex h-3 w-3 rounded-full bg-[#3ecf8e]" />
        </span>
        {online} here live
      </span>
    </div>
  );
}
