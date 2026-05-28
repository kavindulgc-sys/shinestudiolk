-- Shine Studio website data table for Supabase
-- Run this in Supabase Dashboard → SQL Editor → New query → Run.

create table if not exists public.shine_studio_site_data (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- Keep Row Level Security enabled for safety.
-- The website reads/writes through Netlify Functions using the Supabase service role key.
alter table public.shine_studio_site_data enable row level security;

-- No public RLS policies are required because browser visitors do not access this table directly.
-- Netlify Functions use SUPABASE_SERVICE_ROLE_KEY server-side.
