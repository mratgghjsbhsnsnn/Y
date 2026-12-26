-- คำใหม่ที่ระบบสร้าง (ห้ามซ้ำทั้งคำไทยและคำซาน)
create table if not exists public.ai_words (
  th text primary key, za text not null, zk text not null unique, created_at timestamptz default now()
);
alter table public.ai_words enable row level security;
drop policy if exists "aw_read" on public.ai_words;
create policy "aw_read" on public.ai_words for select using (true);
