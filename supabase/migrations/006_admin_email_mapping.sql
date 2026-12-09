-- ============================================================================
-- Migration 006: Pre-map info@readislamicschool.com as Admin
-- ============================================================================

-- 1. Ensure info@readislamicschool.com is mapped as admin in public.user_roles
insert into public.user_roles (email, full_name, role)
values ('info@readislamicschool.com', 'READ Admin', 'admin')
on conflict (lower(full_name)) do update
  set email = 'info@readislamicschool.com',
      role = 'admin';

-- 2. If info@readislamicschool.com already signed up, promote their profile & link user_id
update public.profiles
set role = 'admin',
    is_active = true
where lower(email) = 'info@readislamicschool.com';

update public.user_roles ur
set user_id = p.id
from public.profiles p
where lower(ur.email) = 'info@readislamicschool.com'
  and lower(p.email) = 'info@readislamicschool.com';
