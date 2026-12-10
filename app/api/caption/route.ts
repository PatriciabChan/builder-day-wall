import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Fire-and-forget from the client after a post is created.
// Only captions posts that don't have one yet, so it runs at most once per post.
export async function POST(req: Request) {
  try {
    const { postId } = await req.json();
    if (typeof postId !== "string" || !process.env.OPENAI_API_KEY) {
      return NextResponse.json({ ok: false });
    }
    const admin = createAdminClient();
    const { data: post } = await admin
      .from("posts")
      .select("id, name, pitch, caption")
      .eq("id", postId)
      .single();
    if (!post || post.caption) return NextResponse.json({ ok: false });

    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
        temperature: 0.9,
        max_tokens: 40,
        messages: [
          {
            role: "system",
            content:
              "You are an upbeat hype-person at a builder event. Write ONE punchy, friendly hype line about the builder's project. Max 12 words. Exactly 1 emoji. Never mean, sarcastic, or negative. No hashtags, no quotes. If the pitch is inappropriate, write a generic friendly hype line instead.",
          },
          { role: "user", content: `Builder: ${post.name}\nPitch: ${post.pitch}` },
        ],
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return NextResponse.json({ ok: false });
    const json = await res.json();
    let caption: string = json.choices?.[0]?.message?.content?.trim() ?? "";
    caption = caption.replace(/^["'“]+|["'”]+$/g, "").slice(0, 120);
    if (!caption) return NextResponse.json({ ok: false });

    await admin.from("posts").update({ caption }).eq("id", postId).is("caption", null);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }); // fail silently
  }
}
