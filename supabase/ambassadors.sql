-- =====================================================================
-- Codezy Christmas CodeBite 1.0 — Campus Ambassadors
-- Run AFTER supabase/schema.sql, once, in: Supabase Dashboard > SQL Editor
-- Safe to re-run: every object is created or replaced.
-- =====================================================================

-- ---------- Tables ---------------------------------------------------

create table if not exists public.ambassadors (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null unique references auth.users(id) on delete cascade,
  amb_code       text unique,                         -- referral code, e.g. CA-K7M3
  full_name      text not null,
  institution    text not null,
  department     text not null default '',
  phone          text not null,
  email          text not null unique,
  photo_path     text,                                -- private bucket, ambassadors/<user_id>/photo.jpg
  bio            text not null default '',
  status         text not null default 'pending' check (status in ('pending','approved','suspended')),
  consent        boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  approved_at    timestamptz
);

create index if not exists ambassadors_status_idx on public.ambassadors(status);
create index if not exists ambassadors_code_idx on public.ambassadors(amb_code);

-- Tasks & notices addressed to ambassadors. audience: one ambassador, a chosen few, or everyone.
create table if not exists public.ambassador_messages (
  id            uuid primary key default gen_random_uuid(),
  kind          text not null default 'task' check (kind in ('task','notice')),
  title         text not null,
  body          text not null default '',
  due_at        timestamptz,
  audience      text not null default 'all' check (audience in ('all','selected')),
  read_at       timestamptz,
  created_at    timestamptz not null default now()
);

create table if not exists public.ambassador_message_targets (
  message_id    uuid not null references public.ambassador_messages(id) on delete cascade,
  ambassador_id uuid not null references public.ambassadors(id) on delete cascade,
  primary key (message_id, ambassador_id)
);

-- Messages an ambassador sends to the students who registered with their code.
create table if not exists public.ambassador_student_messages (
  id            uuid primary key default gen_random_uuid(),
  ambassador_id uuid not null references public.ambassadors(id) on delete cascade,
  student_id    uuid not null references public.students(id) on delete cascade,
  kind          text not null default 'notice' check (kind in ('notice','resource')),
  title         text not null,
  body          text not null default '',
  url           text,
  created_at    timestamptz not null default now()
);
create index if not exists asm_ambassador_idx on public.ambassador_student_messages(ambassador_id, created_at desc);

-- Referral link: a student carries the ambassador who brought them in.
alter table public.students add column if not exists ambassador_id uuid references public.ambassadors(id) on delete set null;
create index if not exists students_ambassador_idx on public.students(ambassador_id);

-- ---------- Functions ------------------------------------------------

create or replace function public.gen_amb_code()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  alphabet text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  candidate text;
  i int;
begin
  if tg_op = 'INSERT' and (new.amb_code is null or new.amb_code = '') then
    loop
      candidate := 'CA-';
      for i in 1..4 loop
        candidate := candidate || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
      end loop;
      exit when not exists (select 1 from public.ambassadors where amb_code = candidate);
    end loop;
    new.amb_code := candidate;
  end if;
  return new;
end $$;

drop trigger if exists ambassadors_gen_code on public.ambassadors;
create trigger ambassadors_gen_code before insert on public.ambassadors
  for each row execute function public.gen_amb_code();

-- Ambassadors may not change their own status, code or identity.
create or replace function public.ambassadors_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if not public.is_admin() then
    new.user_id := old.user_id;
    new.status := old.status;
    new.email := old.email;
    new.created_at := old.created_at;
    new.approved_at := old.approved_at;
  end if;
  return new;
end $$;

drop trigger if exists ambassadors_guard_trg on public.ambassadors;
create trigger ambassadors_guard_trg before update on public.ambassadors
  for each row execute function public.ambassadors_guard();

-- Contact columns are not for the public. A security-definer view function exposes only the
-- columns the public ambassador directory needs; RLS keeps the raw table private.
create or replace function public.is_ambassador()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.ambassadors where user_id = auth.uid() and status = 'approved');
$$;

create or replace function public.my_ambassador_id()
returns uuid language sql stable security definer set search_path = public as $$
  select id from public.ambassadors where user_id = auth.uid() and status = 'approved' limit 1;
$$;

-- Public directory: name, institution, photo only. No phone, email or code.
create or replace function public.get_public_ambassadors()
returns table (id uuid, full_name text, institution text, photo_path text, amb_code text, students_count bigint, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select a.id, a.full_name, a.institution, a.photo_path, a.amb_code,
         (select count(*) from public.students s where s.ambassador_id = a.id) as students_count,
         a.created_at
  from public.ambassadors a
  where a.status = 'approved'
  order by students_count desc, a.created_at asc;
$$;
grant execute on function public.get_public_ambassadors() to anon, authenticated;

-- Resolve a referral code -> ambassador id. Used by the student registration run.
-- Is a volunteer referral code already used by anyone (any status)? Used by the
-- registration form to warn before submitting; the unique index is the real guard.
create or replace function public.amb_code_taken(code text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.ambassadors where amb_code = upper(trim($1)));
$$;
grant execute on function public.amb_code_taken(text) to anon, authenticated;

create or replace function public.ambassador_for_code(code text)
returns uuid language sql stable security definer set search_path = public as $$
  select id from public.ambassadors
  where amb_code = upper(trim(code)) and status = 'approved'
  limit 1;
$$;
grant execute on function public.ambassador_for_code(text) to anon, authenticated;

-- ---------- Row Level Security --------------------------------------

alter table public.ambassadors                    enable row level security;
alter table public.ambassador_messages            enable row level security;
alter table public.ambassador_message_targets     enable row level security;
alter table public.ambassador_student_messages    enable row level security;

-- Ambassadors: own row read/write, admins read/write all. Public reads go through the RPC above.
drop policy if exists "ambassadors self read" on public.ambassadors;
create policy "ambassadors self read" on public.ambassadors for select
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists "ambassadors self insert" on public.ambassadors;
create policy "ambassadors self insert" on public.ambassadors for insert
  with check (user_id = auth.uid() and lower(email) = lower(coalesce(auth.jwt() ->> 'email','')));
drop policy if exists "ambassadors self update" on public.ambassadors;
create policy "ambassadors self update" on public.ambassadors for update
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());
drop policy if exists "ambassadors admin delete" on public.ambassadors;
create policy "ambassadors admin delete" on public.ambassadors for delete
  using (public.is_admin());

-- Messages: admin writes; an ambassador reads ones addressed to all or targeted at them.
drop policy if exists "amb msg admin write" on public.ambassador_messages;
create policy "amb msg admin write" on public.ambassador_messages for all
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "amb msg ambassador read" on public.ambassador_messages;
create policy "amb msg ambassador read" on public.ambassador_messages for select
  using (
    public.is_ambassador() and (
      audience = 'all'
      or exists (
        select 1 from public.ambassador_message_targets t
        where t.message_id = ambassador_messages.id and t.ambassador_id = public.my_ambassador_id()
      )
    )
  );

drop policy if exists "amb targets admin write" on public.ambassador_message_targets;
create policy "amb targets admin write" on public.ambassador_message_targets for all
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "amb targets read" on public.ambassador_message_targets;
create policy "amb targets read" on public.ambassador_message_targets for select
  using (public.is_admin() or ambassador_id = public.my_ambassador_id());

-- Ambassador -> their own students: the ambassador writes, their students read, admins read.
drop policy if exists "asm ambassador all" on public.ambassador_student_messages;
create policy "asm ambassador all" on public.ambassador_student_messages for all
  using (ambassador_id = public.my_ambassador_id() or public.is_admin())
  with check (ambassador_id = public.my_ambassador_id() or public.is_admin());
drop policy if exists "asm student read" on public.ambassador_student_messages;
create policy "asm student read" on public.ambassador_student_messages for select
  using (exists (select 1 from public.students s where s.id = student_id and s.user_id = auth.uid()));

-- Students must be able to read their ambassador's name for the pass preview.
drop policy if exists "students ambassador read" on public.students;
create policy "students ambassador read" on public.students for select
  using (ambassador_id is not null and ambassador_id = public.my_ambassador_id());

-- ---------- Storage --------------------------------------------------
-- ambassadors: PUBLIC bucket (directory photos). Uploads go to ambassadors/<user_id>/photo.jpg.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('ambassadors', 'ambassadors', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists "ambassadors photo public read" on storage.objects;
create policy "ambassadors photo public read" on storage.objects for select
  using (bucket_id = 'ambassadors');
drop policy if exists "ambassadors photo owner write" on storage.objects;
create policy "ambassadors photo owner write" on storage.objects for all
  using (bucket_id = 'ambassadors' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'ambassadors' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "ambassadors photo admin write" on storage.objects;
create policy "ambassadors photo admin write" on storage.objects for all
  using (bucket_id = 'ambassadors' and public.is_admin())
  with check (bucket_id = 'ambassadors' and public.is_admin());

-- ---------- Grants ---------------------------------------------------
grant select, insert, update, delete on
  public.ambassadors, public.ambassador_messages,
  public.ambassador_message_targets, public.ambassador_student_messages
to authenticated;

-- ---------- Student-facing ambassador lookup -------------------------
-- The pass shows "referred by <ambassador>". A narrow function keeps phone/email private.
create or replace function public.get_ambassador_public(aid uuid)
returns table (full_name text, institution text)
language sql stable security definer set search_path = public as $$
  select full_name, institution from public.ambassadors where id = aid and status = 'approved';
$$;
grant execute on function public.get_ambassador_public(uuid) to authenticated;


-- ---------- Student guard -------------------------------------------
-- A student may edit their own details, but not the ambassador they were credited to
-- (admins can still correct it). Replaces the guard from schema.sql.
create or replace function public.students_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if not public.is_admin() then
    new.user_id := old.user_id;
    new.student_code := old.student_code;
    new.email := old.email;
    new.verified_at := old.verified_at;
    new.ambassador_id := old.ambassador_id;
  end if;
  return new;
end $$;
