import Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/admin";

export const BOOST_MINUTES = 5;

export function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Missing STRIPE_SECRET_KEY");
  return new Stripe(key);
}

/** Pin a post to the spotlight for BOOST_MINUTES from now. Server-only. */
export async function applyBoost(postId: string) {
  const until = new Date(Date.now() + BOOST_MINUTES * 60_000).toISOString();
  const { error } = await createAdminClient().from("posts").update({ boosted_until: until }).eq("id", postId);
  if (error) throw error;
}
