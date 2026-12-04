-- Customer feedback repair (CF-06; Director ruling D-5, 2 Dec 2026). A signed-in person may save their OWN display name.
-- Forward-only. One new function and one new trigger on public.profiles (below); no table, column, policy or stored row is
-- changed by applying it.
--
--   profile_set_own_name(p_name) — sets public.profiles.full_name for auth.uid() and nobody else. There is no user
--     parameter, so another person's row cannot be named. The name is trimmed, inner whitespace is collapsed, and it
--     must be 1 to 80 characters with no control character. It does not touch email, password, roles, memberships,
--     accounts or ownership. A person with no profile row yet (created before the signup trigger) gets one, with the
--     email Auth already holds for them.
--
-- The name is display text only: nothing in authorization reads it (0016: no helper or policy consults profiles).
-- Recovery: forward-only; dropping the function and the trigger restores the previous surface. Saved names remain as data.

create function public.profile_set_own_name(p_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_name text;
begin
 if v_uid is null then raise exception 'not authenticated' using errcode = '42501'; end if;
 v_name := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
 if length(v_name) < 1 or length(v_name) > 80 or v_name ~ '[\x01-\x1f\x7f]' then
  raise exception 'invalid name' using errcode = '22023'; end if;
 update public.profiles p set full_name = v_name where p.id = v_uid;
 if not found then
  insert into public.profiles (id, email, full_name) select u.id, u.email, v_name from auth.users u where u.id = v_uid;
 end if;
 return jsonb_build_object('name', v_name);
end $$;

-- RB-5 (QA Lead review of return 02; Director ruling 2 Dec 2026). The table already lets a signed-in person UPDATE their
-- own profiles row directly (baseline policy "Profiles are updatable by owner or superadmins", table UPDATE privilege
-- kept by 0053), with no column limit. So, around the function above, a person could (1) write a name of any length or
-- content and (2) rewrite the EMAIL on their row, which the audit page and the invitation email print as trusted.
-- This trigger closes both for customer sessions and changes nothing else:
--   - a customer session (JWT role "authenticated") that is not a superadmin cannot change profiles.email or profiles.id;
--   - any customer session, superadmin included, that changes full_name must satisfy the same rule as the function:
--     1 to 80 characters after trimming, no control character, not cleared to empty;
--   - the service role, the sign-up trigger and migrations (no customer JWT) are not restricted, and a superadmin keeps
--     the email edit the existing policy already gave them.
-- It rejects; it never rewrites a value.
create function public.profiles_guard_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_role text := coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '');
        v_super boolean;
begin
 if v_role <> 'authenticated' then return new; end if;
 v_super := coalesce((select r.role::text from public.user_roles r where r.user_id = auth.uid()) = 'superadmin', false);
 if not v_super and (new.email is distinct from old.email or new.id is distinct from old.id) then
  raise exception 'profile email is not editable' using errcode = '42501'; end if;
 if new.full_name is distinct from old.full_name then
  if new.full_name is null or length(btrim(new.full_name)) < 1 or length(new.full_name) > 80 or new.full_name ~ '[\x01-\x1f\x7f]' then
   raise exception 'invalid name' using errcode = '22023'; end if;
 end if;
 return new;
end $$;
revoke all on function public.profiles_guard_write() from public, anon, authenticated;
create trigger profiles_guard_write before update on public.profiles for each row execute function public.profiles_guard_write();

revoke all on function public.profile_set_own_name(text) from public, anon;
grant execute on function public.profile_set_own_name(text) to authenticated;

do $$
begin
 if has_function_privilege('anon', 'public.profile_set_own_name(text)', 'EXECUTE') then
  raise exception 'CF/0074 ASSERT: executable by anon'; end if;
 if not coalesce((select p.proconfig @> array['search_path=""'] from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname = 'profile_set_own_name'), false) then
  raise exception 'CF/0074 ASSERT: search_path not pinned'; end if;
 if not exists (select 1 from pg_trigger where tgrelid = 'public.profiles'::regclass and tgname = 'profiles_guard_write' and not tgisinternal) then
  raise exception 'CF/0074 ASSERT: profiles write guard missing'; end if;
 if has_function_privilege('authenticated', 'public.profiles_guard_write()', 'EXECUTE') then
  raise exception 'CF/0074 ASSERT: guard function callable by customers'; end if;
end $$;
