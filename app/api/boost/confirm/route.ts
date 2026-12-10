import { NextResponse } from "next/server";
import { getStripe, applyBoost } from "@/lib/stripe";

// Called by /post after Stripe redirects back. Verifies the payment with Stripe
// and applies the boost, so boosting works even before the webhook is set up.
export async function POST(req: Request) {
  try {
    const { sessionId } = await req.json();
    if (typeof sessionId !== "string" || !sessionId.startsWith("cs_")) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }
    const session = await getStripe().checkout.sessions.retrieve(sessionId);
    const postId = session.metadata?.postId;
    if (session.payment_status !== "paid" || !postId) return NextResponse.json({ ok: false });
    // Ignore stale sessions (e.g. someone re-opening an old success URL).
    if (Date.now() / 1000 - session.created > 30 * 60) return NextResponse.json({ ok: false });
    await applyBoost(postId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("boost confirm failed", e);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
