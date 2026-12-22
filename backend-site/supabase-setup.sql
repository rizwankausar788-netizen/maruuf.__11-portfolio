-- ============================================================
-- Cinematic Portfolio — Real Backend Setup (Supabase)
--
-- ⚠️ PEHLE YE BADLO:
-- Neeche jaha-jaha 'YOUR_ADMIN_EMAIL@example.com' likha hai,
-- waha apna asli admin email likho (chhote letters me).
-- Wahi email jo Supabase Authentication me admin user banate
-- time use karoge. Phir poori file Supabase dashboard ke
-- SQL Editor me paste karke Run dabao.
--
-- Isse hoga:
-- 1. portfolio_content table — website ka saara text/videos list
-- 2. Public sirf padh sakta hai, sirf admin email edit kar sakta hai
-- 3. portfolio-videos storage bucket — uploaded videos ke liye
-- 4. Realtime on — edit karte hi khuli hui site bhi update hogi
-- ============================================================

-- 1) Content table
create table if not exists public.portfolio_content (
  id integer primary key check (id = 1),
  content jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.portfolio_content enable row level security;

drop policy if exists "Portfolio public read" on public.portfolio_content;
create policy "Portfolio public read"
  on public.portfolio_content
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Portfolio admin insert" on public.portfolio_content;
create policy "Portfolio admin insert"
  on public.portfolio_content
  for insert
  to authenticated
  with check ((auth.jwt() ->> 'email') = 'YOUR_ADMIN_EMAIL@example.com');

drop policy if exists "Portfolio admin update" on public.portfolio_content;
create policy "Portfolio admin update"
  on public.portfolio_content
  for update
  to authenticated
  using ((auth.jwt() ->> 'email') = 'YOUR_ADMIN_EMAIL@example.com')
  with check ((auth.jwt() ->> 'email') = 'YOUR_ADMIN_EMAIL@example.com');

-- Shuru ka content (baad me Admin Login se badal sakte ho)
insert into public.portfolio_content (id, content)
values (
  1,
  '{
    "name": "[His Name]",
    "title": "Video Editor",
    "tagline": "Turning moments into cinema.",
    "heroVideo": "videos/hero.mp4",
    "heroPoster": "images/hero-poster.jpg",
    "workTitle": "Selected Work",
    "workCaption": "Recent edits — tap any video to play with sound.",
    "works": [
      {
        "title": "Cinematic Montage",
        "caption": "A fast-cut montage — posters, workshop frames and a comic-book collage, cut to the beat.",
        "video": "videos/hero.mp4",
        "poster": "images/hero-poster.jpg",
        "vertical": false
      },
      {
        "title": "I''m a STAR — Lyric Reel",
        "caption": "Vertical lyric edit with animated text and a starry grade, made for reels.",
        "video": "videos/star-reel.mp4",
        "poster": "images/reel-poster.jpg",
        "vertical": true
      }
    ],
    "contactTitle": "Let''s Create Something Cinematic",
    "contactCaption": "Have a song, occasion or idea in mind? Send it over.",
    "whatsapp": "",
    "instagram": ""
  }'::jsonb
)
on conflict (id) do nothing;

-- 2) Videos ke liye public storage bucket
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'portfolio-videos',
  'portfolio-videos',
  true,
  52428800,
  array['video/mp4', 'video/webm', 'video/quicktime', 'image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public = true,
      file_size_limit = 52428800,
      allowed_mime_types = array['video/mp4', 'video/webm', 'video/quicktime', 'image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "Portfolio videos public read" on storage.objects;
create policy "Portfolio videos public read"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'portfolio-videos');

drop policy if exists "Portfolio videos admin upload" on storage.objects;
create policy "Portfolio videos admin upload"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'portfolio-videos'
    and (auth.jwt() ->> 'email') = 'YOUR_ADMIN_EMAIL@example.com'
  );

drop policy if exists "Portfolio videos admin update" on storage.objects;
create policy "Portfolio videos admin update"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'portfolio-videos'
    and (auth.jwt() ->> 'email') = 'YOUR_ADMIN_EMAIL@example.com'
  )
  with check (
    bucket_id = 'portfolio-videos'
    and (auth.jwt() ->> 'email') = 'YOUR_ADMIN_EMAIL@example.com'
  );

drop policy if exists "Portfolio videos admin delete" on storage.objects;
create policy "Portfolio videos admin delete"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'portfolio-videos'
    and (auth.jwt() ->> 'email') = 'YOUR_ADMIN_EMAIL@example.com'
  );

-- 3) Realtime: edit karte hi khuli hui website bhi update ho
do $$
begin
  alter publication supabase_realtime add table public.portfolio_content;
exception
  when duplicate_object then null;
end $$;
