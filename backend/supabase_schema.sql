-- Run this in your Supabase Dashboard -> SQL Editor

create table if not exists public.sanitization_jobs (
  id uuid primary key default gen_random_uuid(),
  filename text,
  mode text not null,
  policy text not null default 'all',
  entities_count integer not null default 0,
  rejected_non_luhn integer not null default 0,
  input_chars integer not null default 0,
  sanitized_output text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.custom_rules (
  id uuid primary key default gen_random_uuid(),
  term text not null,
  is_regex boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  event_type text not null,
  message text not null,
  created_at timestamptz not null default now()
);

-- Enable Row Level Security (optional: allow service_role full access;
-- if using anon key from backend, enable permissive policies below)
alter table public.sanitization_jobs enable row level security;
alter table public.custom_rules enable row level security;
alter table public.audit_logs enable row level security;

create policy "Allow all on sanitization_jobs" on public.sanitization_jobs
  for all using (true) with check (true);

create policy "Allow all on custom_rules" on public.custom_rules
  for all using (true) with check (true);

create policy "Allow all on audit_logs" on public.audit_logs
  for all using (true) with check (true);
