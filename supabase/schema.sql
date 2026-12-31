-- Mahjong Calc Supabase Schema
-- Run this in your Supabase SQL Editor

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null default 'Player',
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Profiles are viewable by everyone"
  on public.profiles for select
  using (true);

create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id);

create table if not exists public.scores (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  nickname text not null,
  rule text not null check (rule in ('riichi', 'mcr', 'cantonese', 'sichuan', 'taiwan')),
  mode text not null check (mode in ('timed', 'endless')),
  score integer not null check (score >= 0),
  streak integer not null default 0,
  accuracy integer not null default 0 check (accuracy >= 0 and accuracy <= 100),
  season text not null,
  created_at timestamptz not null default now()
);

create index if not exists scores_leaderboard_idx
  on public.scores (rule, mode, season, score desc, created_at desc);

alter table public.scores enable row level security;

create policy "Scores are viewable by everyone"
  on public.scores for select
  using (true);

create policy "Authenticated users can insert own scores"
  on public.scores for insert
  with check (auth.uid() = user_id);
