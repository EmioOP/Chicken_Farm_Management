-- Run once in the Supabase SQL Editor if you already installed the first version.
alter table public.batches add column if not exists deleted_at timestamptz;
