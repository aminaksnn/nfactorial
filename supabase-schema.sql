-- Backgammon platform — Supabase schema
-- Run this in the Supabase SQL editor after creating your project.

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Profiles (extends auth.users)
create table if not exists public.profiles (
  id       uuid primary key references auth.users(id) on delete cascade,
  name     text,
  email    text,
  wins     integer not null default 0,
  losses   integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can read own profile"
  on public.profiles for select using (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update using (auth.uid() = id);

-- Games history
create table if not exists public.games (
  id         text primary key,
  user_id    uuid references public.profiles(id) on delete cascade,
  result     text not null check (result in ('win', 'loss')),
  opponent   text,
  mode       text,
  created_at timestamptz not null default now()
);

alter table public.games enable row level security;

create policy "Users can read own games"
  on public.games for select using (auth.uid() = user_id);

create policy "Users can insert own games"
  on public.games for insert with check (auth.uid() = user_id);

-- Increment wins/losses helper
create or replace function public.increment_stat(uid uuid, col text)
returns void language plpgsql security definer as $$
begin
  if col = 'wins' then
    update public.profiles set wins = wins + 1 where id = uid;
  elsif col = 'losses' then
    update public.profiles set losses = losses + 1 where id = uid;
  end if;
end;
$$;

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into public.profiles (id, name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.email
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
