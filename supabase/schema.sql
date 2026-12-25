-- CutPulse Production PostgreSQL Schema for Supabase
-- Includes all 21 core tables + configurable pricing, feature flags, support tickets,
-- foreign keys, indexes, and strict Row Level Security (RLS) policies.

create extension if not exists "pgcrypto";

-- 1. users (mirrors or links to auth.users in Supabase)
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  password_hash text not null,
  auth_provider text not null default 'email',
  email_verified boolean not null default false,
  verification_token text,
  reset_token text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. profiles
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique not null references public.users(id) on delete cascade,
  full_name text not null default '',
  avatar_url text,
  company text,
  role_title text,
  preferred_language text not null default 'en',
  theme text not null default 'dark',
  onboarding_completed boolean not null default false,
  updated_at timestamptz not null default now()
);

-- 3. admin_users
create table if not exists public.admin_users (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique not null references public.users(id) on delete cascade,
  role text not null default 'super_admin',
  permissions jsonb not null default '["all"]'::jsonb,
  created_at timestamptz not null default now()
);

-- 4. brand_kits
create table if not exists public.brand_kits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  name text not null,
  logo_url text,
  primary_color text not null default '#6D5EF8',
  secondary_color text not null default '#10B981',
  accent_color text not null default '#F59E0B',
  font_family text not null default 'Inter',
  caption_preset text not null default 'karaoke',
  intro_template text,
  outro_template text,
  thumbnail_template text,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

-- 5. projects
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  description text,
  status text not null default 'draft',
  language text not null default 'en',
  aspect_ratio text not null default '9:16',
  thumbnail_url text,
  brand_kit_id uuid references public.brand_kits(id) on delete set null,
  settings_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. source_videos
create table if not exists public.source_videos (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  source_type text not null default 'upload',
  platform text not null default 'upload',
  source_url text,
  original_filename text,
  storage_path text,
  audio_path text,
  mime_type text,
  file_size_bytes bigint not null default 0,
  duration_seconds double precision not null default 0,
  width integer,
  height integer,
  fps double precision,
  thumbnail_url text,
  metadata_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 7. processing_jobs
create table if not exists public.processing_jobs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  source_video_id uuid references public.source_videos(id) on delete set null,
  user_id uuid not null references public.users(id) on delete cascade,
  job_type text not null default 'clip_pipeline',
  status text not null default 'Uploaded',
  progress integer not null default 0 check (progress between 0 and 100),
  current_step text not null default 'Queued',
  error_message text,
  retries integer not null default 0,
  credits_reserved integer not null default 0,
  result_summary jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 8. transcripts
create table if not exists public.transcripts (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  source_video_id uuid references public.source_videos(id) on delete set null,
  user_id uuid not null references public.users(id) on delete cascade,
  language text not null default 'en',
  provider text not null default 'faster-whisper',
  full_text text not null default '',
  duration_seconds double precision not null default 0,
  speaker_count integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 9. transcript_segments
create table if not exists public.transcript_segments (
  id uuid primary key default gen_random_uuid(),
  transcript_id uuid not null references public.transcripts(id) on delete cascade,
  segment_index integer not null default 0,
  speaker text not null default 'Speaker 1',
  start_time double precision not null,
  end_time double precision not null,
  text text not null,
  words_json jsonb not null default '[]'::jsonb,
  confidence double precision
);

-- 10. detected_moments
create table if not exists public.detected_moments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  source_video_id uuid references public.source_videos(id) on delete set null,
  user_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  hook text not null default '',
  description text not null default '',
  category text not null default 'insight',
  topic_group text,
  start_time double precision not null,
  end_time double precision not null,
  highlight_score double precision,
  transcript_excerpt text not null default '',
  analysis_provider text not null default 'gemini',
  selected boolean not null default true,
  created_at timestamptz not null default now()
);

-- 11. caption_styles
create table if not exists public.caption_styles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete cascade,
  name text not null,
  slug text not null,
  is_system boolean not null default false,
  config_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 12. generated_clips
create table if not exists public.generated_clips (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  moment_id uuid references public.detected_moments(id) on delete set null,
  title text not null,
  description text not null default '',
  hook text not null default '',
  start_time double precision not null,
  end_time double precision not null,
  duration_seconds double precision not null,
  highlight_score double precision,
  transcript_text text not null default '',
  aspect_ratio text not null default '9:16',
  caption_style_id uuid references public.caption_styles(id) on delete set null,
  video_path text,
  thumbnail_url text,
  status text not null default 'draft',
  is_supercut boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 13. clip_edits
create table if not exists public.clip_edits (
  id uuid primary key default gen_random_uuid(),
  clip_id uuid not null references public.generated_clips(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  edit_state_json jsonb not null default '{}'::jsonb,
  export_path text,
  version integer not null default 1,
  created_at timestamptz not null default now()
);

-- 14. music_tracks
create table if not exists public.music_tracks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete cascade,
  title text not null,
  artist text not null default 'CutPulse Library',
  category text not null default 'upbeat',
  duration_seconds double precision not null default 0,
  bpm integer,
  license_type text not null default 'royalty_free',
  storage_path text,
  audio_url text,
  is_system boolean not null default false,
  created_at timestamptz not null default now()
);

-- 15. social_accounts
create table if not exists public.social_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  platform text not null,
  account_name text not null,
  handle text,
  external_account_id text,
  access_token_encrypted text,
  refresh_token_encrypted text,
  scopes jsonb not null default '[]'::jsonb,
  status text not null default 'connected',
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

-- 16. scheduled_posts
create table if not exists public.scheduled_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  clip_id uuid references public.generated_clips(id) on delete set null,
  social_account_id uuid references public.social_accounts(id) on delete set null,
  platform text not null,
  title text not null,
  description text not null default '',
  hashtags jsonb not null default '[]'::jsonb,
  scheduled_for timestamptz not null,
  status text not null default 'scheduled',
  external_post_id text,
  error_message text,
  created_at timestamptz not null default now()
);

-- 17. pricing_plans (admin configurable)
create table if not exists public.pricing_plans (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  description text not null default '',
  monthly_price_usd numeric(10,2) not null default 0,
  annual_price_usd numeric(10,2) not null default 0,
  monthly_price_inr numeric(10,2) not null default 0,
  annual_price_inr numeric(10,2) not null default 0,
  credits_per_month integer not null default 60,
  features_json jsonb not null default '[]'::jsonb,
  is_popular boolean not null default false,
  is_active boolean not null default true,
  sort_order integer not null default 0
);

-- 18. subscriptions
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  plan_id uuid references public.pricing_plans(id) on delete set null,
  plan_slug text not null default 'free',
  billing_cycle text not null default 'monthly',
  provider text not null default 'internal',
  provider_subscription_id text,
  status text not null default 'active',
  current_period_start timestamptz not null default now(),
  current_period_end timestamptz,
  created_at timestamptz not null default now()
);

-- 19. credit_wallets
create table if not exists public.credit_wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique not null references public.users(id) on delete cascade,
  balance integer not null default 60,
  lifetime_earned integer not null default 60,
  lifetime_spent integer not null default 0,
  updated_at timestamptz not null default now()
);

-- 20. credit_transactions
create table if not exists public.credit_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  amount integer not null,
  balance_after integer not null,
  tx_type text not null,
  description text not null default '',
  reference_id text,
  created_at timestamptz not null default now()
);

-- 21. payment_transactions
create table if not exists public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  provider text not null,
  provider_order_id text,
  provider_payment_id text,
  amount numeric(10,2) not null,
  currency text not null default 'INR',
  purpose text not null default 'subscription',
  credits_granted integer not null default 0,
  status text not null default 'pending',
  webhook_verified boolean not null default false,
  metadata_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 22. notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  message text not null default '',
  level text not null default 'info',
  is_read boolean not null default false,
  link text,
  created_at timestamptz not null default now()
);

-- 23. feature_flags & support_tickets
create table if not exists public.feature_flags (
  id uuid primary key default gen_random_uuid(),
  key text unique not null,
  name text not null,
  description text not null default '',
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  subject text not null,
  message text not null,
  status text not null default 'open',
  priority text not null default 'normal',
  created_at timestamptz not null default now()
);

-- Row Level Security Policies (strict per-user isolation)
alter table public.projects enable row level security;
alter table public.source_videos enable row level security;
alter table public.processing_jobs enable row level security;
alter table public.transcripts enable row level security;
alter table public.detected_moments enable row level security;
alter table public.generated_clips enable row level security;
alter table public.clip_edits enable row level security;
alter table public.brand_kits enable row level security;
alter table public.social_accounts enable row level security;
alter table public.scheduled_posts enable row level security;
alter table public.subscriptions enable row level security;
alter table public.credit_wallets enable row level security;
alter table public.credit_transactions enable row level security;
alter table public.payment_transactions enable row level security;
alter table public.notifications enable row level security;
alter table public.support_tickets enable row level security;

create policy "users_manage_own_projects" on public.projects for all using (auth.uid() = user_id);
create policy "users_manage_own_sources" on public.source_videos for all using (auth.uid() = user_id);
create policy "users_manage_own_jobs" on public.processing_jobs for all using (auth.uid() = user_id);
create policy "users_manage_own_transcripts" on public.transcripts for all using (auth.uid() = user_id);
create policy "users_manage_own_moments" on public.detected_moments for all using (auth.uid() = user_id);
create policy "users_manage_own_clips" on public.generated_clips for all using (auth.uid() = user_id);
create policy "users_manage_own_clip_edits" on public.clip_edits for all using (auth.uid() = user_id);
create policy "users_manage_own_brand_kits" on public.brand_kits for all using (auth.uid() = user_id);
create policy "users_manage_own_social_accounts" on public.social_accounts for all using (auth.uid() = user_id);
create policy "users_manage_own_scheduled_posts" on public.scheduled_posts for all using (auth.uid() = user_id);
create policy "users_read_own_subscriptions" on public.subscriptions for select using (auth.uid() = user_id);
create policy "users_read_own_wallet" on public.credit_wallets for select using (auth.uid() = user_id);
create policy "users_read_own_credit_txs" on public.credit_transactions for select using (auth.uid() = user_id);
create policy "users_read_own_payments" on public.payment_transactions for select using (auth.uid() = user_id);
create policy "users_manage_own_notifications" on public.notifications for all using (auth.uid() = user_id);
create policy "users_manage_own_tickets" on public.support_tickets for all using (auth.uid() = user_id);

-- Performance indexes
create index if not exists idx_projects_user on public.projects(user_id);
create index if not exists idx_jobs_user_status on public.processing_jobs(user_id, status);
create index if not exists idx_clips_project_status on public.generated_clips(project_id, status);
create index if not exists idx_transcript_segments_tr on public.transcript_segments(transcript_id, start_time);
create index if not exists idx_scheduled_posts_for on public.scheduled_posts(scheduled_for);
