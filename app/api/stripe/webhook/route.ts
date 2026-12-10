import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { getStripe, applyBoost } from "@/lib/stripe";

// Stripe → checkout.session.completed → posts.boosted_until = now + 5 min.
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = req.headers.get("stripe-signature");
  if (!secret || !signature) return NextResponse.json({ error: "not configured" }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(await req.text(), signature, secret);
  } catch {
    return NextResponse.json({ error: "invalid signature" }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const postId = session.metadata?.postId;
    if (postId && session.payment_status === "paid") {
      try {
        await applyBoost(postId);
      } catch (e) {
        console.error("webhook boost failed", e);
        return NextResponse.json({ error: "db error" }, { status: 500 }); // Stripe will retry
      }
    }
  }
  return NextResponse.json({ received: true });
}
