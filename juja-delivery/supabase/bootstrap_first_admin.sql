-- ONE-TIME FIRST ADMIN BOOTSTRAP
-- 1. Create and confirm your owner account through the production JujaDash sign-up page.
-- 2. Replace the email below with that exact account email.
-- 3. Run this script in the PRODUCTION Supabase SQL Editor.
-- This refuses to run if an admin already exists.

do $$
declare
  target_user uuid;
begin
  select id into target_user
  from auth.users
  where lower(email) = lower('REPLACE_WITH_OWNER_EMAIL')
  limit 1;

  if target_user is null then
    raise exception 'No account found. Sign up and confirm the owner account first.';
  end if;

  if exists (
    select 1 from public.user_roles
    where role in ('admin', 'super_admin')
  ) then
    raise exception 'An administrator already exists. Do not run first-admin bootstrap.';
  end if;

  insert into public.user_roles (user_id, role, granted_by)
  values (target_user, 'super_admin', target_user)
  on conflict do nothing;
end
$$;
