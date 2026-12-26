-- รันใน Supabase SQL Editor ครั้งเดียว
create table if not exists public.translate_cache (
  k text primary key, d text, t text, v jsonb not null, created_at timestamptz default now()
);
alter table public.translate_cache enable row level security;
drop policy if exists "tc_read" on public.translate_cache;
create policy "tc_read" on public.translate_cache for select using (true);
-- ให้เซิร์ฟเวอร์ (service role) เขียนได้เท่านั้น กันคนนอกใส่คำแปลปลอม
drop policy if exists "tc_insert" on public.translate_cache;
-- ล้างคำแปลเก่าที่เคยเปิดให้ใครเขียนก็ได้
delete from public.translate_cache;

-- คลังประโยคที่สร้างอัตโนมัติ (เริ่มจาก 0 และเพิ่มทุกคืน)
create table if not exists public.sentences (
  k text primary key, zk text not null, th text not null, za text not null,
  source text, created_at timestamptz default now()
);
create index if not exists sentences_zk on public.sentences (zk);
alter table public.sentences enable row level security;
drop policy if exists "s_read" on public.sentences;
create policy "s_read" on public.sentences for select using (true);

-- คำใหม่ที่ระบบสร้าง (ห้ามซ้ำทั้งคำไทยและคำซาน)
create table if not exists public.ai_words (
  th text primary key, za text not null, zk text not null unique, created_at timestamptz default now()
);
alter table public.ai_words enable row level security;
drop policy if exists "aw_read" on public.ai_words;
create policy "aw_read" on public.ai_words for select using (true);

-- ที่พักคำรอตรวจ
alter table public.ai_words add column if not exists type text, add column if not exists meaning text,
  add column if not exists status text not null default 'pending';
update public.ai_words a set status = 'approved' where exists (select 1 from public.words w where w.word = a.za);
