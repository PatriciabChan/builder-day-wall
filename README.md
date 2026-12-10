# Builder Day Wall 🧱🔥

A live selfie + pitch wall for **Supabase Builder Day Singapore**. Scan the QR, sign in anonymously, post your name, a one-line pitch and a selfie, and it appears on the projector right away. Everyone can 🔥 hype posts. The most-hyped post gets the spotlight, and an AI hype-man writes a one-liner under each post.

**Live:** _https://YOUR-APP.vercel.app_ · `/post` (phones) · `/wall` (projector)

<!-- screenshots: docs/wall.png, docs/post.png -->

## Stack
- Next.js (App Router, TypeScript, Tailwind), from the Supabase `with-supabase` starter (cookie auth via `@supabase/ssr`)
- Supabase **Anonymous Auth**, **Postgres + RLS**, **Storage** (`selfies` bucket), **Realtime** (Postgres changes + Presence)
- OpenAI `gpt-4o-mini` for hype captions (server route, fire-and-forget)
- Vercel

## How it works
- `/post`: anonymous sign-in → selfie (`capture="user"`), resized to ≤800px JPEG in the browser → uploaded to `selfies/<uid>/…` → row inserted in `posts` → `/api/caption` called and not awaited. Below the form is a live feed with hype buttons.
- `/wall`: live mosaic (new posts animate in), a most-hyped spotlight, a live post counter, a "here live" Presence count and a QR code to `/post`.
- Hypes: the `hypes` table has PK `(post_id, user_id)`, so each user can hype a post once. A trigger keeps `posts.hype_count` in sync, and Realtime UPDATEs on `posts` push the counts.
- Captions: `/api/caption` reads the post with the secret key, asks OpenAI for at most 12 words and 1 emoji, and writes `posts.caption` only if it is still null. Errors are ignored.
- Security: RLS lets anyone read. Users can insert or delete only their own rows. Clients can insert only `name/pitch/image_url/user_id` (column grants), so they can't fake `hype_count` or `caption`.

## Setup
1. Run `supabase/migrations/*.sql` in the Supabase SQL editor.
2. Dashboard → Authentication → Sign In / Providers → enable **Anonymous sign-ins**.
3. Copy `.env.example` → `.env.local` and fill it in. Add the same variables in Vercel.
4. `npm i && npm run dev`
