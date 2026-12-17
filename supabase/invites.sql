-- Admin-added students and ambassadors ("invites").
-- Run once in the Supabase SQL editor, after ambassadors.sql, admin-security.sql and manual-verification.sql.
-- Safe to re-run. No service-role key is needed: the person activates the account themselves with an email code.

-- 1. Invites: the data an admin entered (or a sheet supplied). Missing fields are completed after activation.
create table if not exists public.invites (
  id                    uuid primary key default gen_random_uuid(),
  kind                  text not null check (kind in ('student', 'ambassador')),
  email                 text not null,
  full_name             text not null default '',
  phone                 text not null default '',
  institution           text not null default '',
  department            text not null default '',
  grade                 text check (grade in ('school_6_8', 'school_9_10', 'college_hsc', 'university')),
  address               text not null default '',
  experience            text check (experience in ('zero', 'basic', 'built')),
  preferred_field       text check (preferred_field in ('web', 'ai', 'cp', 'game', 'cyber', 'undecided')),
  amb_code              text unique,
  user_id               uuid references auth.users(id) on delete set null,
  status                text not null default 'invited' check (status in ('invited', 'activated')),
  instructions_sent_at  timestamptz,
  created_at            timestamptz not null default now(),
  activated_at          timestamptz
);
create unique index if not exists invites_email_key on public.invites (lower(email));
create unique index if not exists invites_user_key on public.invites (user_id) where user_id is not null;

-- 2. Ambassador referral code, generated the same way as the others (CA- plus 4 characters, no look-alikes).
create or replace function public.new_invite_amb_code()
returns text language plpgsql set search_path = public as $$
declare
  c text;
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  tries int := 0;
begin
  loop
    c := 'CA-';
    for i in 1..4 loop
      c := c || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.invites where amb_code = c)
          and not exists (select 1 from public.ambassadors where amb_code = c);
    tries := tries + 1;
    if tries > 50 then raise exception 'Could not generate a unique referral code.'; end if;
  end loop;
  return c;
end $$;

-- 3. Admin: create many invites at once. Returns one result per row, so one bad row does not block the rest.
create or replace function public.admin_create_invites(p_rows jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r jsonb;
  results jsonb := '[]'::jsonb;
  em text; kind text; new_id uuid; ok boolean; err text;
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    em := lower(trim(coalesce(r->>'email', '')));
    kind := coalesce(nullif(trim(r->>'kind'), ''), 'student');
    ok := true; err := null; new_id := null;
    begin
      if em !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then raise exception 'Enter a valid email address.'; end if;
      if length(trim(coalesce(r->>'full_name', ''))) < 2 then raise exception 'Enter a name.'; end if;
      if kind not in ('student', 'ambassador') then raise exception 'Type must be student or ambassador.'; end if;
      if exists (select 1 from public.students s where lower(s.email) = em)
         or exists (select 1 from public.ambassadors a where lower(a.email) = em) then
        raise exception 'This email already has an account.';
      end if;
      insert into public.invites (kind, email, full_name, phone, institution, department, grade, address,
                                  experience, preferred_field, amb_code)
      values (kind, em, trim(r->>'full_name'), trim(coalesce(r->>'phone', '')), trim(coalesce(r->>'institution', '')),
              trim(coalesce(r->>'department', '')), nullif(r->>'grade', ''), trim(coalesce(r->>'address', '')),
              nullif(r->>'experience', ''), nullif(r->>'preferred_field', ''),
              case when kind = 'ambassador' then public.new_invite_amb_code() else null end)
      returning id into new_id;
    exception when others then
      ok := false; err := sqlerrm;
    end;
    results := results || jsonb_build_object('id', new_id, 'email', em, 'ok', ok, 'error', err);
  end loop;
  return results;
end $$;
revoke all on function public.admin_create_invites(jsonb) from public, anon;
grant execute on function public.admin_create_invites(jsonb) to authenticated;

-- 4. After the email code: link the signed-in account to its invite. Returns 'student', 'ambassador', or null when no invite matches.
create or replace function public.claim_invite()
returns text language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  em text; confirmed timestamptz;
  inv public.invites;
begin
  if uid is null then raise exception 'Not signed in.'; end if;
  select u.email, u.email_confirmed_at into em, confirmed from auth.users u where u.id = uid;
  if confirmed is null then raise exception 'Verify your email first.'; end if;
  select * into inv from public.invites where lower(email) = lower(em) limit 1;
  if not found then return null; end if;
  if inv.user_id is not null and inv.user_id <> uid then
    raise exception 'This invitation belongs to another account.';
  end if;
  update public.invites
     set user_id = uid, status = 'activated', activated_at = coalesce(activated_at, now())
   where id = inv.id;
  return inv.kind;
end $$;
revoke all on function public.claim_invite() from public, anon;
grant execute on function public.claim_invite() to authenticated;

-- 5. Save the details the invitee completed. Creates the student pass or the ambassador profile.
--    Ambassadors go live straight away, with the code the admin's invite was given.
create or replace function public.complete_invite_profile(p jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  inv public.invites;
  em text;
  fname text := trim(coalesce(p->>'full_name', ''));
begin
  if uid is null then raise exception 'Not signed in.'; end if;
  select * into inv from public.invites where user_id = uid limit 1;
  if not found then raise exception 'No invitation is linked to this account.'; end if;
  select u.email into em from auth.users u where u.id = uid;
  if length(fname) < 2 then raise exception 'Enter your full name.'; end if;

  if inv.kind = 'student' then
    if exists (select 1 from public.students where user_id = uid) then return 'student'; end if;
    if nullif(trim(coalesce(p->>'phone', '')), '') is null then raise exception 'Enter your phone number.'; end if;
    if nullif(trim(coalesce(p->>'institution', '')), '') is null then raise exception 'Enter your institution.'; end if;
    if nullif(p->>'grade', '') is null then raise exception 'Choose your level.'; end if;
    if length(trim(coalesce(p->>'address', ''))) < 5 then raise exception 'Enter your full address.'; end if;
    if nullif(p->>'experience', '') is null then raise exception 'Choose your experience level.'; end if;
    if nullif(p->>'photo_path', '') is null then raise exception 'Add your pass photo.'; end if;
    insert into public.students (user_id, email, full_name, phone, grade, institution, address, experience,
                                 preferred_field, photo_path, consent)
    values (uid, em, fname, trim(p->>'phone'), p->>'grade', trim(p->>'institution'), trim(p->>'address'),
            p->>'experience', nullif(p->>'preferred_field', ''), p->>'photo_path', true);
    return 'student';
  end if;

  if exists (select 1 from public.ambassadors where user_id = uid) then return 'ambassador'; end if;
  if nullif(trim(coalesce(p->>'phone', '')), '') is null then raise exception 'Enter your phone number.'; end if;
  if nullif(trim(coalesce(p->>'institution', '')), '') is null then raise exception 'Enter your institution.'; end if;
  if nullif(trim(coalesce(p->>'department', '')), '') is null then raise exception 'Enter your department or year.'; end if;
  if nullif(trim(coalesce(p->>'bio', '')), '') is null then raise exception 'Tell us why you want to represent CodeBite.'; end if;
  if nullif(p->>'photo_path', '') is null then raise exception 'Add your ambassador photo.'; end if;
  if coalesce((p->>'consent')::boolean, false) is not true then raise exception 'Please confirm to continue.'; end if;
  insert into public.ambassadors (user_id, amb_code, full_name, institution, department, phone, email, bio,
                                  photo_path, status, consent, approved_at)
  values (uid, inv.amb_code, fname, trim(p->>'institution'), trim(p->>'department'),
          trim(p->>'phone'), em, trim(p->>'bio'), p->>'photo_path', 'approved', true, now());
  return 'ambassador';
end $$;
revoke all on function public.complete_invite_profile(jsonb) from public, anon;
grant execute on function public.complete_invite_profile(jsonb) to authenticated;

-- 6. Row-level security for invites.
alter table public.invites enable row level security;
drop policy if exists "invites admin all" on public.invites;
create policy "invites admin all" on public.invites for all
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "invites self read" on public.invites;
create policy "invites self read" on public.invites for select
  using (user_id = auth.uid());

-- 7. Tighten the ambassador self-registration insert: a self-registered ambassador must start as pending.
drop policy if exists "ambassadors self insert" on public.ambassadors;
create policy "ambassadors self insert" on public.ambassadors for insert
  with check (user_id = auth.uid() and status = 'pending'
              and lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

-- 8. Table privileges for signed-in users. Without these, queries fail with "permission denied for table invites".
--    Row-level security above still decides which rows each person can see.
grant select, insert, update, delete on public.invites to authenticated;
revoke all on public.invites from anon;
