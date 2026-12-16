-- Manual verification: a student who cannot receive the email code can request admin approval instead.
-- Run once in the Supabase SQL editor, after ambassadors.sql and admin-security.sql. Safe to re-run.
--
-- Pending = students row with verified_at null. The pass, the vault and the public pass stay locked
-- until either (a) the student enters an email code (claim_pass) or (b) an admin approves (approve_student).

-- 1. Allow a pending row. New OTP sign-ups still get verified_at = now() by default.
alter table public.students alter column verified_at drop not null;

-- 2. Guard: non-admins may only move verified_at from null to a time through claim_pass(),
--    which requires a confirmed email. Everything else in the guard is unchanged.
create or replace function public.students_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if not public.is_admin() then
    new.user_id := old.user_id;
    new.student_code := old.student_code;
    new.email := old.email;
    if not (old.verified_at is null and new.verified_at is not null
            and coalesce(current_setting('app.claim_pass', true), '') = 'on') then
      new.verified_at := old.verified_at;
    end if;
    new.ambassador_id := old.ambassador_id;
  end if;
  return new;
end $$;

-- 3. The public pass only resolves once the student is verified.
create or replace function public.get_public_pass(sid text)
returns table (student_code text, display_name text, grade text, verified_at timestamptz)
language sql stable security definer set search_path = public as $$
  select s.student_code,
         split_part(s.full_name, ' ', 1) ||
           case when position(' ' in trim(s.full_name)) > 0
                then ' ' || left(regexp_replace(trim(s.full_name), '^.*\s', ''), 1) || '.'
                else '' end,
         s.grade,
         s.verified_at
  from public.students s
  where s.student_code = upper(sid) and s.verified_at is not null
  limit 1;
$$;
grant execute on function public.get_public_pass(text) to anon, authenticated;

-- 4. Sign-up without a code: create a pending student row for an account the visitor just made.
--    The account must be unconfirmed (or belong to the caller), so nobody can attach a row to a verified account.
create or replace function public.submit_pending_registration(p_email text, p_payload jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  uid uuid; em text; confirmed timestamptz; amb uuid;
  ref text := upper(trim(coalesce(p_payload->>'refer_code', '')));
begin
  select u.id, u.email, u.email_confirmed_at into uid, em, confirmed
  from auth.users u where lower(u.email) = lower(trim(p_email)) limit 1;
  if uid is null then raise exception 'Create your account first.'; end if;
  if confirmed is not null and auth.uid() is distinct from uid then
    raise exception 'This email is already verified. Log in instead.';
  end if;
  if exists (select 1 from public.students where user_id = uid) then
    raise exception 'This email is already registered. Log in to see your pass.';
  end if;
  if coalesce((p_payload->>'consent')::boolean, false) is not true then
    raise exception 'Please confirm your details to continue.';
  end if;
  if ref <> '' then
    amb := public.ambassador_for_code(ref);
    if amb is null then
      raise exception 'That refer code does not match an approved ambassador. Remove it or check the code.';
    end if;
  end if;
  insert into public.students (user_id, email, full_name, phone, grade, institution, address, experience,
                               preferred_field, consent, ambassador_id, verified_at)
  values (uid, em, trim(p_payload->>'full_name'), trim(p_payload->>'phone'), p_payload->>'grade',
          trim(p_payload->>'institution'), trim(p_payload->>'address'), p_payload->>'experience',
          nullif(p_payload->>'preferred_field', ''), true, amb, null);
  return uid;
end $$;
revoke all on function public.submit_pending_registration(text, jsonb) from public;
grant execute on function public.submit_pending_registration(text, jsonb) to anon, authenticated;

-- 5. The student proves their email with a code, then claims their pass.
create or replace function public.claim_pass()
returns boolean language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not signed in.'; end if;
  if not exists (select 1 from auth.users u where u.id = uid and u.email_confirmed_at is not null) then
    raise exception 'Verify your email first.';
  end if;
  perform set_config('app.claim_pass', 'on', true);
  update public.students set verified_at = now() where user_id = uid and verified_at is null;
  return found;
end $$;
revoke all on function public.claim_pass() from public, anon;
grant execute on function public.claim_pass() to authenticated;

-- 6. Admin approval: unlock the pass, store the photo path, and confirm the account so password sign-in works.
create or replace function public.approve_student(p_student uuid, p_photo_path text default null)
returns void language plpgsql security definer set search_path = public as $$
declare target uuid;
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  update public.students
     set verified_at = coalesce(verified_at, now()),
         photo_path = coalesce(p_photo_path, photo_path)
   where id = p_student
  returning user_id into target;
  if target is null then raise exception 'Student not found.'; end if;
  update auth.users set email_confirmed_at = coalesce(email_confirmed_at, now()) where id = target;
end $$;
revoke all on function public.approve_student(uuid, text) from public, anon;
grant execute on function public.approve_student(uuid, text) to authenticated;

-- 7. Storage: a private bucket for photos submitted before the account is verified.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('pending-student-photos', 'pending-student-photos', false, 2097152, array['image/jpeg'])
on conflict (id) do nothing;

-- Anyone registering may create one file, in a folder named after their account id. They cannot read or overwrite.
drop policy if exists "pending photo insert" on storage.objects;
create policy "pending photo insert" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'pending-student-photos' and name ~ '^[0-9a-f-]{36}/photo\.jpg$');
-- The student, once they hold a session, can read and delete their own pending photo.
drop policy if exists "pending photo owner read" on storage.objects;
create policy "pending photo owner read" on storage.objects for select to authenticated
  using (bucket_id = 'pending-student-photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "pending photo owner delete" on storage.objects;
create policy "pending photo owner delete" on storage.objects for delete to authenticated
  using (bucket_id = 'pending-student-photos' and (storage.foldername(name))[1] = auth.uid()::text);
-- Admins can read, move and clear pending photos.
drop policy if exists "pending photo admin" on storage.objects;
create policy "pending photo admin" on storage.objects for all to authenticated
  using (bucket_id = 'pending-student-photos' and public.is_admin())
  with check (bucket_id = 'pending-student-photos' and public.is_admin());
-- Admins can place approved photos in the student bucket.
drop policy if exists "photos admin write" on storage.objects;
create policy "photos admin write" on storage.objects for all to authenticated
  using (bucket_id = 'student-photos' and public.is_admin())
  with check (bucket_id = 'student-photos' and public.is_admin());
