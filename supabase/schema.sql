-- ============================================================
-- Pathshala — Database Schema
-- Run this in Supabase SQL Editor to set up your database
-- ============================================================

-- Enable UUID generation
create extension if not exists "uuid-ossp";

-- ============================================================
-- 1. PROFILES (extends Supabase auth.users)
-- ============================================================
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  full_name text not null,
  role text not null check (role in ('student', 'guardian')),
  avatar_url text,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select using (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update using (auth.uid() = id);

create policy "Users can insert own profile"
  on public.profiles for insert with check (auth.uid() = id);

-- ============================================================
-- 2. GOALS (exam target, daily hours, etc.)
-- ============================================================
create table public.goals (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  exam_type text not null check (exam_type in ('jee', 'neet', 'upsc', 'nda', 'boards', 'other')),
  exam_date date not null,
  target_rank text,
  target_college text,
  daily_hours_target numeric(3,1) default 8.0 not null,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null,

  unique(user_id) -- one active goal per user
);

alter table public.goals enable row level security;

create policy "Users can manage own goals"
  on public.goals for all using (auth.uid() = user_id);

-- ============================================================
-- 3. SUBJECTS (configurable per user/exam)
-- ============================================================
create table public.subjects (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  name text not null,
  color text not null default '#0369A1',
  target_hours_daily numeric(3,1) default 2.0,
  sort_order int default 0,

  unique(user_id, name)
);

alter table public.subjects enable row level security;

create policy "Users can manage own subjects"
  on public.subjects for all using (auth.uid() = user_id);

-- ============================================================
-- 4. DAILY LOGS (the core — one per day per user)
-- ============================================================
create table public.daily_logs (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  log_date date not null,
  mood int check (mood between 1 and 5),
  sleep_hours numeric(3,1),
  problems_solved int default 0,
  win_of_day text,
  waste_of_day text,
  notes text,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null,

  unique(user_id, log_date)
);

alter table public.daily_logs enable row level security;

create policy "Users can manage own logs"
  on public.daily_logs for all using (auth.uid() = user_id);

-- ============================================================
-- 5. LOG ENTRIES (per-subject breakdown within a daily log)
-- ============================================================
create table public.log_entries (
  id uuid default uuid_generate_v4() primary key,
  log_id uuid references public.daily_logs(id) on delete cascade not null,
  subject_id uuid references public.subjects(id) on delete cascade not null,
  hours numeric(3,1) not null default 0,
  chapter text,

  unique(log_id, subject_id)
);

alter table public.log_entries enable row level security;

create policy "Users can manage own log entries"
  on public.log_entries for all
  using (
    exists (
      select 1 from public.daily_logs
      where daily_logs.id = log_entries.log_id
      and daily_logs.user_id = auth.uid()
    )
  );

-- ============================================================
-- 6. TESTS
-- ============================================================
create table public.tests (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  title text not null,
  test_type text not null check (test_type in ('diagnostic', 'chapter', 'weekly', 'monthly', 'custom')),
  total_marks int not null,
  score int,
  duration_minutes int,
  time_taken_seconds int,
  test_date date not null,
  subjects text[] default '{}',
  chapters text[] default '{}',
  created_at timestamptz default now() not null
);

alter table public.tests enable row level security;

create policy "Users can manage own tests"
  on public.tests for all using (auth.uid() = user_id);

-- ============================================================
-- 7. TEST QUESTIONS & RESPONSES
-- ============================================================
create table public.test_questions (
  id uuid default uuid_generate_v4() primary key,
  test_id uuid references public.tests(id) on delete cascade not null,
  question_number int not null,
  subject text,
  chapter text,
  question_type text check (question_type in ('mcq', 'numerical')),
  question_text text,
  options jsonb, -- for MCQ: ["option A", "option B", ...]
  correct_answer text,
  student_answer text,
  is_correct boolean,
  confidence text check (confidence in ('sure', 'maybe', 'guessing')),
  marks_awarded numeric(4,1) default 0,
  marks_possible numeric(4,1) not null,
  solution_image_url text,
  solution_hint text
);

alter table public.test_questions enable row level security;

create policy "Users can manage own test questions"
  on public.test_questions for all
  using (
    exists (
      select 1 from public.tests
      where tests.id = test_questions.test_id
      and tests.user_id = auth.uid()
    )
  );

-- ============================================================
-- 8. ERROR LOG (wrong answers tracked for re-drill)
-- ============================================================
create table public.error_log (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  test_question_id uuid references public.test_questions(id) on delete set null,
  subject text not null,
  chapter text,
  mistake_type text check (mistake_type in ('concept', 'formula', 'silly', 'misread', 'panic', 'unattempted')),
  what_went_wrong text,
  correct_approach text,
  re_attempted boolean default false,
  re_attempt_date date,
  created_at timestamptz default now() not null
);

alter table public.error_log enable row level security;

create policy "Users can manage own errors"
  on public.error_log for all using (auth.uid() = user_id);

-- ============================================================
-- 9. GUARDIAN LINKS (paired accounts)
-- ============================================================
create table public.guardian_links (
  id uuid default uuid_generate_v4() primary key,
  student_id uuid references public.profiles(id) on delete cascade not null,
  guardian_id uuid references public.profiles(id) on delete cascade,
  guardian_email text not null,
  relationship text check (relationship in ('parent', 'sibling', 'mentor', 'teacher', 'friend')),
  status text default 'pending' check (status in ('pending', 'active', 'revoked')),
  invite_code text unique default encode(gen_random_bytes(6), 'hex'),
  created_at timestamptz default now() not null,

  unique(student_id, guardian_email)
);

alter table public.guardian_links enable row level security;

create policy "Students can manage own links"
  on public.guardian_links for all using (auth.uid() = student_id);

create policy "Guardians can view linked students"
  on public.guardian_links for select using (auth.uid() = guardian_id);

-- ============================================================
-- 10. DOUBTS
-- ============================================================
create table public.doubts (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  subject text not null,
  chapter text,
  title text not null,
  description text,
  image_url text,
  status text default 'active' check (status in ('active', 'resolved')),
  resolved_at timestamptz,
  created_at timestamptz default now() not null
);

alter table public.doubts enable row level security;

create policy "Users can manage own doubts"
  on public.doubts for all using (auth.uid() = user_id);

create policy "All authenticated users can view doubts"
  on public.doubts for select using (auth.uid() is not null);

-- ============================================================
-- 11. DOUBT ANSWERS (community)
-- ============================================================
create table public.doubt_answers (
  id uuid default uuid_generate_v4() primary key,
  doubt_id uuid references public.doubts(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  answer_text text not null,
  upvotes int default 0,
  is_best_answer boolean default false,
  created_at timestamptz default now() not null
);

alter table public.doubt_answers enable row level security;

create policy "All authenticated users can view answers"
  on public.doubt_answers for select using (auth.uid() is not null);

create policy "Users can insert answers"
  on public.doubt_answers for insert with check (auth.uid() = user_id);

create policy "Users can update own answers"
  on public.doubt_answers for update using (auth.uid() = user_id);

-- ============================================================
-- 12. NOTIFICATION PREFERENCES
-- ============================================================
create table public.notification_prefs (
  user_id uuid references public.profiles(id) on delete cascade primary key,
  daily_reminder boolean default true,
  reminder_time time default '22:00:00',
  weekly_test_reminder boolean default true,
  drift_alerts boolean default true,
  guardian_reports boolean default true
);

alter table public.notification_prefs enable row level security;

create policy "Users can manage own prefs"
  on public.notification_prefs for all using (auth.uid() = user_id);

-- ============================================================
-- VIEWS (computed data for dashboards)
-- ============================================================

-- Streak calculation view
create or replace view public.user_streaks as
with log_days as (
  select
    user_id,
    log_date,
    log_date - (row_number() over (partition by user_id order by log_date))::int as streak_group
  from public.daily_logs
),
streaks as (
  select
    user_id,
    streak_group,
    count(*) as streak_length,
    min(log_date) as streak_start,
    max(log_date) as streak_end
  from log_days
  group by user_id, streak_group
)
select
  user_id,
  max(streak_length) as best_streak,
  (select streak_length from streaks s2
   where s2.user_id = streaks.user_id
   and s2.streak_end = current_date
   limit 1) as current_streak
from streaks
group by user_id;

-- Weekly stats view
create or replace view public.weekly_stats as
select
  dl.user_id,
  date_trunc('week', dl.log_date)::date as week_start,
  count(*) as days_logged,
  avg(dl.sleep_hours) as avg_sleep,
  sum(dl.problems_solved) as total_problems,
  round(avg(dl.mood), 1) as avg_mood,
  coalesce(sum(le.hours), 0) as total_hours
from public.daily_logs dl
left join public.log_entries le on le.log_id = dl.id
group by dl.user_id, date_trunc('week', dl.log_date);

-- ============================================================
-- FUNCTIONS
-- ============================================================

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', 'Student'),
    coalesce(new.raw_user_meta_data->>'role', 'student')
  );
  return new;
end;
$$ language plpgsql security definer;

create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Auto-create notification prefs on profile creation
create or replace function public.handle_new_profile()
returns trigger as $$
begin
  insert into public.notification_prefs (user_id)
  values (new.id);
  return new;
end;
$$ language plpgsql security definer;

create or replace trigger on_profile_created
  after insert on public.profiles
  for each row execute procedure public.handle_new_profile();

-- Guardian view: allow guardians to read linked student data
create policy "Guardians can view linked student logs"
  on public.daily_logs for select
  using (
    exists (
      select 1 from public.guardian_links
      where guardian_links.student_id = daily_logs.user_id
      and guardian_links.guardian_id = auth.uid()
      and guardian_links.status = 'active'
    )
  );

create policy "Guardians can view linked student tests"
  on public.tests for select
  using (
    exists (
      select 1 from public.guardian_links
      where guardian_links.student_id = tests.user_id
      and guardian_links.guardian_id = auth.uid()
      and guardian_links.status = 'active'
    )
  );
