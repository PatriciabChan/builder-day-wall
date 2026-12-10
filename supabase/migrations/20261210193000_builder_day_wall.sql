-- Builder Day Wall: tables, RLS, hype counter, realtime, storage
-- Run in Supabase Dashboard → SQL Editor (paste whole file → Run).

-- ───────── Tables ─────────
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  pitch text not null check (char_length(pitch) between 1 and 100),
  image_url text not null,
  caption text,
  hype_count int not null default 0,
  boosted_until timestamptz,            -- stretch: Stripe Super Hype
  created_at timestamptz not null default now()
);

create table if not exists public.hypes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create index if not exists posts_created_at_idx on public.posts (created_at desc);
create index if not exists posts_hype_count_idx on public.posts (hype_count desc);

-- ───────── Hype counter (trigger keeps posts.hype_count in sync) ─────────
create or replace function public.sync_hype_count()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update public.posts set hype_count = hype_count + 1 where id = new.post_id;
  elsif tg_op = 'DELETE' then
    update public.posts set hype_count = greatest(hype_count - 1, 0) where id = old.post_id;
  end if;
  return null;
end $$;

drop trigger if exists hypes_count_trg on public.hypes;
create trigger hypes_count_trg after insert or delete on public.hypes
  for each row execute function public.sync_hype_count();

-- Clients must not be able to tamper with hype_count / caption / boosted_until.
-- (Server routes use the service role key, which bypasses these grants.)
revoke update on public.posts from anon, authenticated;
revoke insert on public.posts from anon, authenticated;
grant insert (user_id, name, pitch, image_url) on public.posts to authenticated;

-- ───────── RLS ─────────
alter table public.posts enable row level security;
alter table public.hypes enable row level security;

drop policy if exists "posts read all" on public.posts;
create policy "posts read all" on public.posts for select using (true);

drop policy if exists "posts insert own" on public.posts;
create policy "posts insert own" on public.posts for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "posts delete own" on public.posts;
create policy "posts delete own" on public.posts for delete to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "hypes read all" on public.hypes;
create policy "hypes read all" on public.hypes for select using (true);

drop policy if exists "hypes insert own" on public.hypes;
create policy "hypes insert own" on public.hypes for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "hypes delete own" on public.hypes;
create policy "hypes delete own" on public.hypes for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ───────── Realtime ─────────
alter table public.posts replica identity full;
alter table public.hypes replica identity full;
do $$ begin
  begin alter publication supabase_realtime add table public.posts; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.hypes; exception when duplicate_object then null; end;
end $$;

-- ───────── Storage: "selfies" bucket (public read, authenticated upload) ─────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('selfies', 'selfies', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true;

drop policy if exists "selfies public read" on storage.objects;
create policy "selfies public read" on storage.objects for select
  using (bucket_id = 'selfies');

-- Uploads must go into a folder named after the user's id: selfies/<uid>/<file>
drop policy if exists "selfies auth upload" on storage.objects;
create policy "selfies auth upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'selfies' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "selfies delete own" on storage.objects;
create policy "selfies delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'selfies' and owner_id = (select auth.uid())::text);
