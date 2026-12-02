-- Grithon Shimi database schema
-- Run once in Supabase SQL Editor. Re-running is safe for the base schema.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  role text not null default 'student' check (role in ('student','teacher','admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.profiles(id) on delete restrict,
  title text not null,
  description text not null default '',
  grade text not null default 'دهم',
  thumbnail_path text,
  is_published boolean not null default false,
  is_premium boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.courses add column if not exists is_premium boolean not null default true;

create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  title text not null,
  description text not null default '',
  video_path text,
  duration_seconds integer not null default 0,
  position integer not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  created_by uuid references public.profiles(id) on delete set null,
  topic text not null,
  grade text not null default 'دهم',
  difficulty text not null default 'medium' check (difficulty in ('easy','medium','hard')),
  question_text text not null,
  options jsonb not null default '[]'::jsonb,
  correct_index integer not null default 0,
  explanation text not null default '',
  created_at timestamptz not null default now(),
  constraint questions_correct_index_check check (correct_index >= 0)
);

create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  subject text not null,
  message text not null,
  reply text,
  status text not null default 'open' check (status in ('open','answered','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.library_files (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete restrict,
  title text not null,
  file_path text not null,
  file_type text not null default 'application/octet-stream',
  category text not null default 'resource',
  is_published boolean not null default true,
  is_premium boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.library_files add column if not exists is_premium boolean not null default true;

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  plan_id text not null check (plan_id in ('monthly','quarterly')),
  amount_irr bigint not null check (amount_irr > 0),
  gateway text not null default 'zarinpal',
  authority text unique,
  ref_id text,
  status text not null default 'pending' check (status in ('pending','paid','failed')),
  created_at timestamptz not null default now()
);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  plan_id text not null,
  status text not null default 'active' check (status in ('active','expired','cancelled')),
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  payment_id uuid references public.payments(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  topic text not null,
  total_questions integer not null default 0,
  correct_answers integer not null default 0,
  duration_seconds integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists courses_published_idx on public.courses(is_published, created_at desc);
create index if not exists lessons_course_position_idx on public.lessons(course_id, position);
create index if not exists questions_topic_grade_idx on public.questions(topic, grade);
create index if not exists tickets_user_created_idx on public.support_tickets(user_id, created_at desc);
create index if not exists payments_user_created_idx on public.payments(user_id, created_at desc);
create index if not exists subscriptions_end_idx on public.subscriptions(ends_at);

-- Role checks run with the function owner's privileges, avoiding recursive RLS on profiles.
create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = public
as $function$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin','teacher')
  );
$function$;

create or replace function public.is_super_admin()
returns boolean
language sql stable security definer
set search_path = public
as $function$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$function$;

create or replace function public.has_active_subscription()
returns boolean
language sql stable security definer
set search_path = public
as $function$
  select exists (
    select 1 from public.subscriptions
    where user_id = auth.uid() and status = 'active' and ends_at > now()
  );
$function$;

-- Create a student profile automatically when Supabase Auth creates a user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  insert into public.profiles(id, full_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email,''),'@',1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- Prevent users from promoting themselves to teacher/admin in their own profile.
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- A null auth.uid() denotes a trusted SQL Editor / migration context.
  -- Authenticated users can only change roles when they are already administrators.
  if auth.uid() is not null and new.role is distinct from old.role and not public.is_super_admin() then
    raise exception 'Only an administrator can change account roles';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_role_trigger on public.profiles;
create trigger protect_profile_role_trigger
before update on public.profiles
for each row execute procedure public.protect_profile_role();

alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.lessons enable row level security;
alter table public.questions enable row level security;
alter table public.support_tickets enable row level security;
alter table public.library_files enable row level security;
alter table public.payments enable row level security;
alter table public.subscriptions enable row level security;
alter table public.quiz_attempts enable row level security;

-- Remove broad defaults, then grant the exact API capabilities required by this starter.
revoke all on public.profiles, public.courses, public.lessons, public.questions,
  public.support_tickets, public.library_files, public.payments, public.subscriptions,
  public.quiz_attempts from anon, authenticated;

grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.courses to authenticated;
grant select, insert, update, delete on public.lessons to authenticated;
grant insert, update, delete on public.questions to authenticated;
grant select (id, created_by, topic, grade, difficulty, question_text, options, explanation, created_at)
  on public.questions to authenticated;

-- Public-facing question view intentionally omits the answer key.
create or replace view public.questions_public with (security_invoker = true) as
select id, created_by, topic, grade, difficulty, question_text, options, explanation, created_at
from public.questions;
grant select on public.questions_public to authenticated;
grant select, insert, update on public.support_tickets to authenticated;
grant select, insert, update, delete on public.library_files to authenticated;
grant select on public.payments, public.subscriptions to authenticated;
grant select, insert on public.quiz_attempts to authenticated;

-- Profile policies.
drop policy if exists "profile self or admin read" on public.profiles;
create policy "profile self or admin read" on public.profiles
for select to authenticated using (id = auth.uid() or public.is_admin());
drop policy if exists "profile self or admin update" on public.profiles;
drop policy if exists "profile self or super admin update" on public.profiles;
create policy "profile self or super admin update" on public.profiles
for update to authenticated using (id = auth.uid() or public.is_super_admin())
with check (id = auth.uid() or public.is_super_admin());

-- Courses and lessons.
drop policy if exists "published courses or admin" on public.courses;
create policy "published courses or admin" on public.courses
for select to authenticated using (public.is_admin() or (is_published and (not is_premium or public.has_active_subscription())));
drop policy if exists "admin manages courses" on public.courses;
create policy "admin manages courses" on public.courses
for all to authenticated using (public.is_admin()) with check (public.is_admin() and teacher_id = auth.uid() or public.is_admin());
drop policy if exists "published lessons or admin" on public.lessons;
create policy "published lessons or admin" on public.lessons
for select to authenticated using (
  public.is_admin() or (is_published and exists (
    select 1 from public.courses c where c.id = course_id and c.is_published
      and (not c.is_premium or public.has_active_subscription())
  ))
);
drop policy if exists "admin manages lessons" on public.lessons;
create policy "admin manages lessons" on public.lessons
for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Questions: SELECT is column-scoped above so correct_index is never exposed to student clients.
drop policy if exists "authenticated question bank read" on public.questions;
create policy "authenticated question bank read" on public.questions
for select to authenticated using (true);
drop policy if exists "admin manages questions" on public.questions;
create policy "admin manages questions" on public.questions
for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Support.
drop policy if exists "ticket owner or admin read" on public.support_tickets;
create policy "ticket owner or admin read" on public.support_tickets
for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "users create own tickets" on public.support_tickets;
create policy "users create own tickets" on public.support_tickets
for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "admin updates tickets" on public.support_tickets;
create policy "admin updates tickets" on public.support_tickets
for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Library.
drop policy if exists "published files or owner or admin" on public.library_files;
create policy "published files or owner or admin" on public.library_files
for select to authenticated using (
  owner_id = auth.uid() or public.is_admin() or
  (is_published and (not is_premium or public.has_active_subscription()))
);
drop policy if exists "admin manages files" on public.library_files;
create policy "admin manages files" on public.library_files
for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Payment and subscription rows are created/updated only by server-side service-role code.
drop policy if exists "payment owner or admin read" on public.payments;
create policy "payment owner or admin read" on public.payments
for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "subscription owner or admin read" on public.subscriptions;
create policy "subscription owner or admin read" on public.subscriptions
for select to authenticated using (user_id = auth.uid() or public.is_admin());

-- Quiz history belongs to the student.
drop policy if exists "quiz owner or admin read" on public.quiz_attempts;
create policy "quiz owner or admin read" on public.quiz_attempts
for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "student creates own quiz attempts" on public.quiz_attempts;
create policy "student creates own quiz attempts" on public.quiz_attempts
for insert to authenticated with check (user_id = auth.uid());

-- Private storage bucket for lesson media and downloadable classroom resources.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('course-assets','course-assets',false,524288000,
  array['application/pdf','video/mp4','video/webm','image/png','image/jpeg','image/webp','application/zip'])
on conflict (id) do update set public = false, file_size_limit = 524288000;

drop policy if exists "authenticated read course assets" on storage.objects;
create policy "authenticated read course assets" on storage.objects
for select to authenticated using (
  bucket_id = 'course-assets' and (
    public.is_admin() or
    exists (select 1 from public.library_files f where f.file_path = name and f.owner_id = auth.uid()) or
    exists (select 1 from public.library_files f where f.file_path = name and f.is_published
      and (not f.is_premium or public.has_active_subscription())) or
    exists (select 1 from public.lessons l join public.courses c on c.id = l.course_id
      where l.video_path = name and l.is_published and c.is_published
      and (not c.is_premium or public.has_active_subscription()))
  )
);
drop policy if exists "teachers upload course assets" on storage.objects;
create policy "teachers upload course assets" on storage.objects
for insert to authenticated with check (bucket_id = 'course-assets' and public.is_admin());
drop policy if exists "teachers update course assets" on storage.objects;
create policy "teachers update course assets" on storage.objects
for update to authenticated using (bucket_id = 'course-assets' and public.is_admin())
with check (bucket_id = 'course-assets' and public.is_admin());
drop policy if exists "teachers delete course assets" on storage.objects;
create policy "teachers delete course assets" on storage.objects
for delete to authenticated using (bucket_id = 'course-assets' and public.is_admin());

-- After the first account is registered, promote it manually from the SQL Editor:
-- update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'YOUR_EMAIL');
