-- ClearPlate Supabase Schema
-- 실행: Supabase Dashboard → SQL Editor 에 붙여넣고 Run

-- 1. profiles 테이블 (Supabase auth.users 와 연동)
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  gender text check (gender in ('male', 'female')),
  daily_calorie_target int default 2000,
  created_at timestamptz default now()
);

-- 2. food_entries 테이블
create table if not exists public.food_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade not null,
  date date not null,
  slot text not null check (slot in (
    'breakfast', 'morning_snack', 'lunch', 'afternoon_snack',
    'dinner', 'evening_snack', 'late_night'
  )),
  food_name text not null,
  servings numeric default 1,
  -- 영양소 (FatSecret 매핑)
  calories numeric default 0,
  carbs numeric default 0,
  protein numeric default 0,
  fat numeric default 0,
  saturated numeric default 0,
  poly numeric default 0,
  mono numeric default 0,
  trans numeric default 0,
  cholesterol numeric default 0,
  sodium numeric default 0,
  fiber numeric default 0,
  sugar numeric default 0,
  created_at timestamptz default now()
);

create index if not exists idx_food_entries_user_date
  on public.food_entries(user_id, date);

-- 3. RLS (Row Level Security) - 사용자는 자기 데이터만 보고 수정 가능
alter table public.profiles enable row level security;
alter table public.food_entries enable row level security;

create policy "users can view own profile"
  on public.profiles for select using (auth.uid() = id);
create policy "users can update own profile"
  on public.profiles for update using (auth.uid() = id);
create policy "users can insert own profile"
  on public.profiles for insert with check (auth.uid() = id);

create policy "users can view own entries"
  on public.food_entries for select using (auth.uid() = user_id);
create policy "users can insert own entries"
  on public.food_entries for insert with check (auth.uid() = user_id);
create policy "users can update own entries"
  on public.food_entries for update using (auth.uid() = user_id);
create policy "users can delete own entries"
  on public.food_entries for delete using (auth.uid() = user_id);
