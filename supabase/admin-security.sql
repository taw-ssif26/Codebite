-- CodeBite admin hardening: two-factor sign-in (TOTP, e.g. Google Authenticator) for every admin.
-- Run once in the Supabase SQL editor. The same definitions are in schema.sql, so later full
-- re-runs of schema.sql keep this behaviour. Enable TOTP under Authentication → Sign In / Multi-factor.

-- Admin privileges apply only to a session that has passed a second factor (aal2).
-- An admin who has signed in with a password alone (aal1) is treated as a visitor by the database.
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select public.admin_role() is not null and coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2';
$$;

create or replace function public.is_super_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() and public.admin_role() = 'super_admin';
$$;
