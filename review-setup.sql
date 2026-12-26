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
