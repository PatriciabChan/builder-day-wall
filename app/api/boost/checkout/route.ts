import { NextResponse } from "next/server";
import { getStripe, BOOST_MINUTES } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";

// Creates a $1 Stripe Checkout session (TEST mode) for a "Super Hype" boost.
export async function POST(req: Request) {
  try {
    const { postId } = await req.json();
    if (typeof postId !== "string") return NextResponse.json({ error: "bad request" }, { status: 400 });

    const { data: post } = await createAdminClient().from("posts").select("id, name").eq("id", postId).single();
    if (!post) return NextResponse.json({ error: "post not found" }, { status: 404 });

    const origin = req.headers.get("origin") ?? new URL(req.url).origin;
    const session = await getStripe().checkout.sessions.create({
      mode: "payment",
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "sgd",
            unit_amount: 100,
            product_data: {
              name: `⚡ Super Hype for ${post.name}`,
              description: `Pins this post to the Builder Day Wall spotlight for ${BOOST_MINUTES} minutes.`,
            },
          },
        },
      ],
      metadata: { postId: post.id },
      success_url: `${origin}/post?boost=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/post?boost=cancelled`,
    });
    return NextResponse.json({ url: session.url });
  } catch (e) {
    console.error("boost checkout failed", e);
    return NextResponse.json({ error: "Payments are not available right now" }, { status: 500 });
  }
}
