"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Post } from "@/lib/types";

export type LiveEvent = {
  id: string;
  kind: "join" | "hype" | "caption";
  postId: string;
  name: string;
  image: string;
  count?: number;
};

// Live list of posts + which ones the current user has hyped.
export function useLivePosts(userId: string | null) {
  const supabase = useMemo(() => createClient(), []);
  const [posts, setPosts] = useState<Post[]>([]);
  const [newIds, setNewIds] = useState<Set<string>>(new Set());
  const [myHypes, setMyHypes] = useState<Set<string>>(new Set());
  const [loaded, setLoaded] = useState(false);
  // Live activity: hype bumps per post (for flame bursts) + a feed of recent events.
  const [bumps, setBumps] = useState<Record<string, number>>({});
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const postsRef = useRef<Post[]>([]);
  postsRef.current = posts;
  const pushEvent = useCallback((e: Omit<LiveEvent, "id">) => {
    setEvents((prev) => [{ ...e, id: `${Date.now()}-${Math.random()}` }, ...prev].slice(0, 5));
  }, []);

  useEffect(() => {
    let active = true;
    supabase
      .from("posts")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500)
      .then(({ data }) => {
        if (!active || !data) return;
        // merge in case realtime events arrived first
        setPosts((prev) => {
          const ids = new Set(prev.map((p) => p.id));
          return [...prev, ...(data as Post[]).filter((p) => !ids.has(p.id))];
        });
        setLoaded(true);
      });

    const channel = supabase
      .channel("posts-live")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "posts" }, ({ new: row }) => {
        const p = row as Post;
        setPosts((prev) => (prev.some((x) => x.id === p.id) ? prev : [p, ...prev]));
        pushEvent({ kind: "join", postId: p.id, name: p.name, image: p.image_url });
        setNewIds((prev) => new Set(prev).add(p.id));
        setTimeout(() => setNewIds((prev) => { const n = new Set(prev); n.delete(p.id); return n; }), 4000);
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "posts" }, ({ new: row }) => {
        const p = row as Post;
        const before = postsRef.current.find((x) => x.id === p.id);
        if (before && p.hype_count > before.hype_count) {
          setBumps((b) => ({ ...b, [p.id]: (b[p.id] ?? 0) + 1 }));
          pushEvent({ kind: "hype", postId: p.id, name: p.name, image: p.image_url, count: p.hype_count });
        }
        if (before && p.caption && !before.caption) {
          pushEvent({ kind: "caption", postId: p.id, name: p.name, image: p.image_url });
        }
        setPosts((prev) => prev.map((x) => (x.id === p.id ? { ...x, ...p } : x)));
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "posts" }, ({ old }) => {
        setPosts((prev) => prev.filter((x) => x.id !== (old as Post).id));
      })
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [supabase, pushEvent]);

  useEffect(() => {
    if (!userId) return;
    supabase
      .from("hypes")
      .select("post_id")
      .eq("user_id", userId)
      .then(({ data }) => data && setMyHypes(new Set(data.map((h) => h.post_id))));
  }, [supabase, userId]);

  const toggleHype = useCallback(
    async (postId: string) => {
      if (!userId) return;
      const had = myHypes.has(postId);
      // optimistic
      setMyHypes((prev) => { const n = new Set(prev); if (had) n.delete(postId); else n.add(postId); return n; });
      setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, hype_count: Math.max(0, p.hype_count + (had ? -1 : 1)) } : p)));
      const { error } = had
        ? await supabase.from("hypes").delete().match({ post_id: postId, user_id: userId })
        : await supabase.from("hypes").insert({ post_id: postId, user_id: userId });
      if (error && error.code !== "23505") {
        setMyHypes((prev) => { const n = new Set(prev); if (had) n.add(postId); else n.delete(postId); return n; });
        setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, hype_count: Math.max(0, p.hype_count + (had ? 1 : -1)) } : p)));
      }
    },
    [supabase, userId, myHypes],
  );

  return { posts, newIds, myHypes, toggleHype, loaded, bumps, events };
}
