"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

// Ensures the visitor has a session; signs in anonymously if not.
export function useAnonUser() {
  const [userId, setUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;
    (async () => {
      const { data } = await supabase.auth.getSession();
      let id = data.session?.user.id ?? null;
      if (!id) {
        const { data: signed, error } = await supabase.auth.signInAnonymously();
        if (error) {
          if (!cancelled) setError(error.message);
          return;
        }
        id = signed.user?.id ?? null;
      }
      if (!cancelled) setUserId(id);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return { userId, error };
}
