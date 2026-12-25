-- Unfiltered26 — Complete Supabase PostgreSQL Schema
-- Run this script once in your Supabase SQL Editor.

create extension if not exists "pgcrypto";

-- 1. USERS TABLE
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  username text unique not null,
  secret_token text not null,
  streak_count integer not null default 1 check (streak_count >= 0),
  last_active_date date not null default current_date,
  created_at timestamptz not null default now(),
  constraint username_format check (
    username = lower(username)
    and username ~ '^[a-z0-9_]{3,20}$'
  )
);

create index if not exists idx_users_username on public.users (username);
create index if not exists idx_users_last_active on public.users (last_active_date);

-- 2. MESSAGES TABLE
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  recipient_username text not null references public.users (username) on delete cascade,
  prompt_used text not null default 'Send me an anonymous message for 2026!',
  content text not null check (char_length(content) between 1 and 500),
  hint_device text not null default 'Unknown Device',
  hint_location text not null default 'Location unavailable',
  hint_time_streak text not null default 'Just now',
  hint_ai_clue text null,
  unlocked_tier integer not null default 0 check (unlocked_tier between 0 and 3),
  sender_ip_hash text not null,
  is_blocked boolean not null default false,
  is_system_bot boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_messages_recipient_created
  on public.messages (recipient_username, created_at desc)
  where is_blocked = false;

create index if not exists idx_messages_rate_limit
  on public.messages (sender_ip_hash, created_at desc);

create index if not exists idx_messages_sender_recipient
  on public.messages (recipient_username, sender_ip_hash);

-- 3. BLOCKED_SENDERS TABLE
create table if not exists public.blocked_senders (
  id uuid primary key default gen_random_uuid(),
  recipient_username text not null references public.users (username) on delete cascade,
  sender_ip_hash text not null,
  created_at timestamptz not null default now(),
  unique (recipient_username, sender_ip_hash)
);

create index if not exists idx_blocked_senders_lookup
  on public.blocked_senders (recipient_username, sender_ip_hash);

-- 4. ABUSE_REPORTS TABLE
create table if not exists public.abuse_reports (
  id uuid primary key default gen_random_uuid(),
  target_username text not null references public.users (username) on delete cascade,
  message_id uuid null references public.messages (id) on delete set null,
  reason text not null check (char_length(reason) between 3 and 80),
  details text null check (details is null or char_length(details) <= 500),
  reporter_ip_hash text not null,
  status text not null default 'open' check (status in ('open', 'reviewed', 'resolved')),
  created_at timestamptz not null default now()
);

create index if not exists idx_abuse_reports_status
  on public.abuse_reports (status, created_at desc);

-- 5. ROW LEVEL SECURITY (RLS)
-- All database reads/writes execute strictly through server-side API routes using SUPABASE_SERVICE_ROLE_KEY.
alter table public.users enable row level security;
alter table public.messages enable row level security;
alter table public.blocked_senders enable row level security;
alter table public.abuse_reports enable row level security;

revoke all on public.users from anon, authenticated;
revoke all on public.messages from anon, authenticated;
revoke all on public.blocked_senders from anon, authenticated;
revoke all on public.abuse_reports from anon, authenticated;

-- 6. ATOMIC USERNAME CLAIM RPC
create or replace function public.claim_unfiltered_username(
  p_username text,
  p_secret_token text
)
returns public.users
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user public.users;
  v_clean text := lower(trim(p_username));
begin
  insert into public.users (username, secret_token, streak_count, last_active_date)
  values (v_clean, p_secret_token, 1, current_date)
  returning * into v_user;

  insert into public.messages (
    recipient_username,
    prompt_used,
    content,
    hint_device,
    hint_location,
    hint_time_streak,
    hint_ai_clue,
    unlocked_tier,
    sender_ip_hash,
    is_system_bot
  ) values (
    v_clean,
    'Welcome to Unfiltered26!',
    'Yo @' || v_clean || '! Your 2026 anonymous inbox is live. Share your 9:16 story card on WhatsApp Status, Instagram Stories, or TikTok to receive real confessions.',
    'Unfiltered26 Cloud Bot',
    'Unfiltered26 HQ',
    'Sent right when you joined • Message #1',
    null,
    0,
    'system_bot',
    true
  );

  return v_user;
end;
$$;
