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
