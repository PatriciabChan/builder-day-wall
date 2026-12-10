-- ════════════════════════════════════════════════════════════════════
-- Builder Day Wall: DEMO DATA
-- Paste into Supabase → SQL Editor → Run.
-- Every fake row belongs to a fake user tagged {"seed": true}, so the
-- CLEANUP block at the bottom removes everything (posts + hypes cascade).
-- Tip: keep /wall open while you run it to watch the animations live.
-- ════════════════════════════════════════════════════════════════════

-- 1) 40 fake anonymous users (the posters + voters)
insert into auth.users (id, instance_id, aud, role, is_anonymous, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', true,
       '{"provider":"anonymous","providers":["anonymous"]}'::jsonb, '{"seed": true}'::jsonb, now(), now()
from generate_series(1, 40);

-- 2) 14 demo posts with cartoon avatars + AI-style captions
with u as (
  select id, row_number() over (order by id) as rn
  from auth.users where raw_user_meta_data->>'seed' = 'true'
),
p(rn, name, pitch, caption, mins_ago) as (values
  (1,  'Wei Ling', 'AI meal planner for hawker centre lovers',            'Chicken rice, but make it machine learning! 🍗', 55),
  (2,  'Arjun',    'Realtime multiplayer whiteboard on Supabase',          'Sketching the future, one live cursor at a time! ✏️', 50),
  (3,  'Mei',      'Expense splitter that reads your receipts',            'No more awkward IOUs, pure money magic! 💸', 46),
  (4,  'Daniel',   'Study buddy matcher for NUS students',                 null, 42),
  (5,  'Siti',     'Voice notes to to-do lists, instantly',                'Talk it out, check it off, absolute legend! 🎙️', 38),
  (6,  'Kenji',    'Pet adoption finder for Singapore shelters',           'Finding furever homes at lightning speed! 🐶', 33),
  (7,  'Priya',    'Carbon tracker for your daily MRT commute',            null, 29),
  (8,  'Marcus',   'Book swap app for HDB neighbours',                     'Turning void decks into libraries, love it! 📚', 25),
  (9,  'Hana',     'Gym buddy finder with live check-ins',                 'Gains are better with friends, go go go! 💪', 21),
  (10, 'Ravi',     'Plant care reminders with photo ID',                   null, 17),
  (11, 'Chloe',    'Telegram bot that handles event RSVPs',                'RSVP chaos? Solved with style! 🤖', 13),
  (12, 'Jun',      'Kopi order queue for office pantries',                 'Kopi-O, zero queue, maximum vibes! ☕', 9),
  (13, 'Aisha',    'Recipe remixer powered by AI',                         'Leftovers to Michelin, chef''s kiss! 👩‍🍳', 6),
  (14, 'Zara',     'MRT crowd predictor using live data',                  'Dodge the crowd like a pro, genius! 🚇', 3)
)
insert into public.posts (user_id, name, pitch, image_url, caption, created_at)
select u.id, p.name, p.pitch,
       'https://api.dicebear.com/9.x/notionists/svg?seed=' || p.name || p.rn
         || '&backgroundColor=3ecf8e,6ee7b7,a7f3d0,bef264,c4b5fd,fda4af,fde68a',
       p.caption, now() - make_interval(mins => p.mins_ago)
from p join u using (rn);

-- 3) Random hypes from the fake users (each post gets its own popularity level)
insert into public.hypes (post_id, user_id)
select po.id, u.id
from public.posts po
join auth.users pu on pu.id = po.user_id and pu.raw_user_meta_data->>'seed' = 'true'
cross join auth.users u
where u.raw_user_meta_data->>'seed' = 'true'
  and u.id <> po.user_id
  -- per-vote dice roll vs. per-post popularity (5%–80%)
  and (abs(hashtext(po.id::text || u.id::text)) % 1000) / 1000.0
      < 0.05 + 0.75 * ((abs(hashtext(po.name || 'pop')) % 100) / 100.0)
on conflict do nothing;

-- Check the result:
select name, hype_count, caption is not null as has_caption
from public.posts order by hype_count desc;


-- ════════════════════════════════════════════════════════════════════
-- OPTIONAL: LIVE DEMO. Run this alone (select it, then Run) while /wall is
-- open: 8 random hypes arrive → flames, activity feed, maybe a new #1!
-- ════════════════════════════════════════════════════════════════════
-- insert into public.hypes (post_id, user_id)
-- select po.id, u.id
-- from public.posts po cross join auth.users u
-- where u.raw_user_meta_data->>'seed' = 'true'
--   and not exists (select 1 from public.hypes h where h.post_id = po.id and h.user_id = u.id)
-- order by random() limit 8;


-- ════════════════════════════════════════════════════════════════════
-- CLEANUP: run before the real event! Removes ALL demo users, posts
-- and hypes. Real posts are untouched.
-- ════════════════════════════════════════════════════════════════════
-- delete from auth.users where raw_user_meta_data->>'seed' = 'true';
