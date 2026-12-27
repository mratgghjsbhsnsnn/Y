-- ช่วยให้โหลดและค้นคำแสนกว่าคำเร็วขึ้น (รันครั้งเดียว)
create index if not exists words_seq_idx on public.words (seq);
create index if not exists words_meaning_idx on public.words using hash (meaning);
analyze public.words;
