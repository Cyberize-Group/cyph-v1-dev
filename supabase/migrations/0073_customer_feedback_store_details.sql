-- Customer feedback repair (CF-07; Director ruling D-4, 2 Dec 2026): address, phone and software for a pharmacy added
-- after signup. Forward-only. Migrations 0001 to 0072 are not edited.
--
--   1. store_quotes gains six nullable columns for the details entered on the Add a pharmacy form. Existing rows keep null.
--   2. store_quote_set_details(...) — service-only. Saves the details on a quote that belongs to that owner, is unexpired
--      and has not been used. Same rules as signup (0056 draft fields / the Portal's pharmacy schema): street 2 to 160,
--      city 2 to 80, two-letter state, ZIP 5 or 5+4, phone 10 to 20 of digits + ( ) - . space, software 1 to 80.
--      It changes nothing about the price, the NPI hold, the period or the terms: those columns are not touched.
--   3. store_add_activate — the 0070 body with three changes and nothing else: the quote is read once; a NEW pharmacy
--      row is created with the quote's details; a RESTORED pharmacy (a paid re-add of a removed one) takes each detail
--      the quote carries and keeps its stored value where the quote carries none (Director ruling RB-1: what the Owner
--      typed is never dropped, and an absent input never overwrites a good value). Signature, grants, every check, the
--      quantity rule, the reservation rule and the paid-time rule are identical. The exact line diff against 0070 is in
--      the engineering return (evidence/store_add_activate_0070_vs_0073.diff).
--   4. store_profile_support_correct(...) — service-only, for support. Fills address, city, state, ZIP, phone and software
--      on ONE existing pharmacy, with a ticket, a declared operator and a reason, recorded in operator_actions (dry run or
--      apply). It cannot change the name, NPI, NCPDP, status, account, ownership or any billing field. There is no
--      customer route to it. PREPARED ONLY: this migration does not call it.
--
-- Compatibility: a Portal build that does not know about details never calls (2), so (3) inserts nulls for a new
-- pharmacy and leaves a restored pharmacy's values alone, exactly as 0070 did. A Portal build that does know, on a
-- database WITHOUT this migration, finds no function (2) and refuses before any price is shown (Director ruling RB-2:
-- fail closed). This migration must therefore be on the database before that Portal build takes traffic.
-- Recovery: forward-only. Re-creating store_add_activate from 0070 restores the previous activation; the columns and the
-- two new functions are inert when nothing calls them.

alter table public.store_quotes
 add column address text check (address is null or length(btrim(address)) between 2 and 160),
 add column city text check (city is null or length(btrim(city)) between 2 and 80),
 add column state text check (state is null or state ~ '^[A-Z]{2}$'),
 add column zip text check (zip is null or zip ~ '^[0-9]{5}(-[0-9]{4})?$'),
 add column phone text check (phone is null or phone ~ '^[0-9+()\-. ]{10,20}$'),
 add column pharmacy_software_system text check (pharmacy_software_system is null or length(btrim(pharmacy_software_system)) between 1 and 80);

create function public.store_details_refusal(p_address text, p_city text, p_state text, p_zip text, p_phone text, p_software text) returns text
language sql immutable set search_path = '' as $$
 select case
  when p_address is null or length(btrim(p_address)) not between 2 and 160 or p_address ~ '[\x01-\x1f\x7f]' then 'address'
  when p_city is null or length(btrim(p_city)) not between 2 and 80 or p_city ~ '[\x01-\x1f\x7f]' then 'city'
  when p_state is null or upper(btrim(p_state)) !~ '^[A-Z]{2}$' then 'state'
  when p_zip is null or btrim(p_zip) !~ '^[0-9]{5}(-[0-9]{4})?$' then 'zip'
  when p_phone is null or btrim(p_phone) !~ '^[0-9+()\-. ]{10,20}$' then 'phone'
  when p_software is null or length(btrim(p_software)) not between 1 and 80 or p_software ~ '[\x01-\x1f\x7f]' then 'software'
  else null end;
$$;

create function public.store_quote_set_details(p_quote uuid, p_actor uuid, p_address text, p_city text, p_state text, p_zip text, p_phone text, p_software text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare q public.store_quotes%rowtype; v_bad text;
begin
 select * into q from public.store_quotes x where x.id = p_quote for update;
 -- the quote must be this owner's own: same actor, and still the owner of that account
 if not found or q.actor_user_id is distinct from p_actor
    or not exists (select 1 from public.accounts a where a.id = q.account_id and a.owner_user_id = p_actor) then
  return jsonb_build_object('error', 'quote_not_found'); end if;
 if exists (select 1 from public.store_operations o where o.quote_id = q.id) then return jsonb_build_object('error', 'quote_used'); end if;
 if q.expires_at <= now() then return jsonb_build_object('error', 'quote_expired'); end if;
 v_bad := public.store_details_refusal(p_address, p_city, p_state, p_zip, p_phone, p_software);
 if v_bad is not null then return jsonb_build_object('error', 'invalid_details', 'field', v_bad); end if;
 update public.store_quotes x set address = btrim(p_address), city = btrim(p_city), state = upper(btrim(p_state)), zip = btrim(p_zip),
   phone = btrim(p_phone), pharmacy_software_system = btrim(p_software) where x.id = q.id;
 return jsonb_build_object('saved', true);
end $$;

-- The 0070 body with one change: the INSERT into businesses carries the quote's details.
create or replace function public.store_add_activate(p_operation uuid, p_invoice text, p_paid_cents integer, p_currency text,
  p_quantity integer, p_period_start timestamptz, p_period_end timestamptz)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare o public.store_operations%rowtype; a public.accounts%rowtype; v_identity uuid; v_business uuid; v_now timestamptz; t public.store_transfers%rowtype; q public.store_quotes%rowtype;
begin
 select * into o from public.store_operations x where x.id = p_operation for update;
 if not found or o.kind <> 'store_add' then return jsonb_build_object('outcome', 'unknown_operation'); end if;
 if o.state = 'activated' then return jsonb_build_object('outcome', 'already_activated', 'business_id', o.business_id); end if;
 if o.state <> 'paid_pending_activation' then return jsonb_build_object('outcome', 'not_paid_pending'); end if;
 -- 0070: consent deadline backstop (provider paid time on or before the stored deadline, or an operator resume).
 if o.close_reference is null and (o.provider_paid_at is null or o.provider_paid_at > o.payment_deadline) then
  update public.store_operations x set state = 'attention',
    last_error_code = case when o.provider_paid_at is null then 'paid_time_unverified' else 'paid_after_deadline' end where x.id = o.id;
  return jsonb_build_object('outcome', 'attention', 'code', case when o.provider_paid_at is null then 'paid_time_unverified' else 'paid_after_deadline' end); end if;
 select * into a from public.accounts x where x.id = o.account_id for update;
 if not exists (select 1 from public.provider_invoice_operations m where m.invoice_id = p_invoice and m.operation_id = o.id)
    or o.invoice_id is distinct from p_invoice or p_paid_cents <> o.amount_cents or p_currency <> 'usd' then
  update public.store_operations x set state = 'attention', last_error_code = 'payment_mismatch' where x.id = o.id;
  return jsonb_build_object('outcome', 'attention', 'code', 'payment_mismatch'); end if;
 if p_period_start <> o.period_start or p_period_end <> o.period_end then
  update public.store_operations x set state = 'attention', last_error_code = 'period_changed' where x.id = o.id;
  return jsonb_build_object('outcome', 'attention', 'code', 'period_changed'); end if;
 if p_quantity <> o.target_quantity or public.account_billable_count(o.account_id) + 1 <> o.target_quantity then
  update public.store_operations x set state = 'attention', last_error_code = 'quantity_mismatch' where x.id = o.id;
  return jsonb_build_object('outcome', 'attention', 'code', 'quantity_mismatch'); end if;
 perform pg_advisory_xact_lock(hashtextextended('apbm007a:npi:' || o.npi, 0));
 v_now := public.billing_now(o.account_id);
 -- 0073: the details the Owner entered with this quote (all null when none were saved: an older Portal build).
 select * into q from public.store_quotes x where x.id = o.quote_id;
 if o.reactivation_business_id is not null then
  if not exists (select 1 from public.npi_reservations r where r.store_operation_id = o.id and r.npi = o.npi and r.status = 'op_held')
     or not exists (select 1 from public.store_reactivations r join public.businesses b on b.id = r.business_id where r.business_id = o.reactivation_business_id
       and r.status = 'authorized' and b.status = 'removed' and b.account_id = o.account_id)
     or exists (select 1 from public.businesses b where b.npi = o.npi and b.ownership_ended_at is null) then
   update public.store_operations x set state = 'attention', last_error_code = 'reactivation_state' where x.id = o.id;
   return jsonb_build_object('outcome', 'attention', 'code', 'reactivation_state'); end if;
  -- Decision 9: only now, after payment and quantity reconciliation, the original record and its history return.
  -- 0073 (RB-1): a paid re-add keeps what the Owner typed with this quote. Each stored value is replaced only when the
  -- quote carries one; a quote without details (an older Portal build) leaves the stored values exactly as they were.
  update public.businesses b set status = 'active', ownership_ended_at = null, removal_requested_at = null, removal_effective_at = null,
    reactivated_at = v_now,
    address = coalesce(q.address, b.address), city = coalesce(q.city, b.city), state = coalesce(q.state, b.state), zip = coalesce(q.zip, b.zip),
    phone = coalesce(q.phone, b.phone), pharmacy_software_system = coalesce(q.pharmacy_software_system, b.pharmacy_software_system)
   where b.id = o.reactivation_business_id;
  insert into public.user_businesses (user_id, business_id, role, is_primary) values (a.owner_user_id, o.reactivation_business_id, 'admin', false)
   on conflict (user_id, business_id) do update set role = 'admin';
  update public.npi_reservations r set status = 'consumed' where r.store_operation_id = o.id and r.status = 'op_held';
  update public.store_reactivations r set status = 'used' where r.business_id = o.reactivation_business_id and r.status = 'authorized';
  update public.subscriptions s set quantity = p_quantity where s.account_id = o.account_id and s.stripe_subscription_id = o.stripe_subscription_id;
  update public.provider_invoice_operations m set outcome = 'paid', verified_at = now() where m.invoice_id = p_invoice;
  update public.store_operations x set state = 'activated', business_id = o.reactivation_business_id, activated_at = now(),
    lease_owner = null, lease_until = null, last_error_code = null where x.id = o.id;
  return jsonb_build_object('outcome', 'activated', 'business_id', o.reactivation_business_id, 'reactivated', true);
 elsif o.transfer_id is null then
  if not exists (select 1 from public.npi_reservations r where r.store_operation_id = o.id and r.npi = o.npi and r.status = 'op_held') then
   update public.store_operations x set state = 'attention', last_error_code = 'reservation_lost' where x.id = o.id;
   return jsonb_build_object('outcome', 'attention', 'code', 'reservation_lost'); end if;
  if exists (select 1 from public.pharmacy_identities i where i.npi = o.npi) then
   update public.store_operations x set state = 'attention', last_error_code = 'npi_registered' where x.id = o.id;
   return jsonb_build_object('outcome', 'attention', 'code', 'npi_registered'); end if;
  insert into public.pharmacy_identities (npi) values (o.npi) returning id into v_identity;
 else
  select * into t from public.store_transfers x where x.id = o.transfer_id for update;
  if t.status not in ('buyer_reserved', 'attention') or t.buyer_account_id <> o.account_id
     or exists (select 1 from public.businesses b where b.pharmacy_id = t.pharmacy_id and b.ownership_ended_at is null)
     or not exists (select 1 from public.npi_reservations r where r.transfer_id = t.id and r.status = 'transfer_held') then
   update public.store_operations x set state = 'attention', last_error_code = 'transfer_state' where x.id = o.id;
   return jsonb_build_object('outcome', 'attention', 'code', 'transfer_state'); end if;
  v_identity := t.pharmacy_id;
 end if;
 insert into public.businesses (account_id, pharmacy_id, npi, ncpdp, pharmacy_name, status, date_of_registration, ownership_started_at,
   address, city, state, zip, phone, pharmacy_software_system)
  values (o.account_id, v_identity, o.npi, o.ncpdp, o.store_name, 'active', v_now, v_now,
   q.address, q.city, q.state, q.zip, q.phone, q.pharmacy_software_system) returning id into v_business;
 insert into public.user_businesses (user_id, business_id, role, is_primary) values (a.owner_user_id, v_business, 'admin', false);
 update public.npi_reservations r set status = 'consumed' where (r.store_operation_id = o.id and r.status = 'op_held') or (o.transfer_id is not null and r.transfer_id = o.transfer_id and r.status = 'transfer_held');
 if o.transfer_id is not null then update public.store_transfers x set status = 'completed', buyer_business_id = v_business where x.id = o.transfer_id; end if;
 update public.subscriptions s set quantity = p_quantity where s.account_id = o.account_id and s.stripe_subscription_id = o.stripe_subscription_id;
 update public.provider_invoice_operations m set outcome = 'paid', verified_at = now() where m.invoice_id = p_invoice;
 update public.store_operations x set state = 'activated', business_id = v_business, pharmacy_id = v_identity, activated_at = now(),
   lease_owner = null, lease_until = null, last_error_code = null where x.id = o.id;
 return jsonb_build_object('outcome', 'activated', 'business_id', v_business);
end $$;

-- Support correction for a pharmacy that was added before details were collected. Prepared, not run.
alter table public.operator_actions drop constraint operator_actions_action_check;
alter table public.operator_actions add constraint operator_actions_action_check check (action in ('store-transfer-authorize','store-transfer-complete','store-transfer-cancel','owner-replace','store-admin-set',
   'store-operation-reconcile','store-operation-close','quantity-check','removed-store-reactivate','event-recover','operation-recover','store-profile-correct'));

create function public.store_profile_support_correct(p_business uuid, p_address text, p_city text, p_state text, p_zip text, p_phone text, p_software text,
  p_actor text, p_reason text, p_ticket text, p_apply boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare b public.businesses%rowtype; v_bad text; v_before jsonb; v_after jsonb; v_target jsonb;
begin
 select * into b from public.businesses x where x.id = p_business for update;
 v_target := jsonb_build_object('business_id', p_business);
 if not found then
  perform public.operator_action_record('store-profile-correct', p_actor, p_reason, p_ticket, case when p_apply then 'apply' else 'dry_run' end, v_target, null, null, 'refused', 'store_not_found');
  return jsonb_build_object('result', 'refused', 'code', 'store_not_found'); end if;
 v_before := jsonb_build_object('address', b.address, 'city', b.city, 'state', b.state, 'zip', b.zip, 'phone', b.phone, 'pharmacy_software_system', b.pharmacy_software_system);
 v_bad := public.store_details_refusal(p_address, p_city, p_state, p_zip, p_phone, p_software);
 if v_bad is not null or not public.store_is_live(b.id) then
  perform public.operator_action_record('store-profile-correct', p_actor, p_reason, p_ticket, case when p_apply then 'apply' else 'dry_run' end, v_target, v_before, null, 'refused',
    case when v_bad is not null then 'invalid_' || v_bad else 'store_not_live' end);
  return jsonb_build_object('result', 'refused', 'code', case when v_bad is not null then 'invalid_' || v_bad else 'store_not_live' end); end if;
 v_after := jsonb_build_object('address', btrim(p_address), 'city', btrim(p_city), 'state', upper(btrim(p_state)), 'zip', btrim(p_zip), 'phone', btrim(p_phone), 'pharmacy_software_system', btrim(p_software));
 if not p_apply then
  perform public.operator_action_record('store-profile-correct', p_actor, p_reason, p_ticket, 'dry_run', v_target, v_before, v_after, 'planned', null);
  return jsonb_build_object('result', 'planned', 'before', v_before, 'after', v_after); end if;
 -- only these six columns; name, NPI, NCPDP, status, account, ownership and billing are never written here
 update public.businesses x set address = v_after->>'address', city = v_after->>'city', state = v_after->>'state', zip = v_after->>'zip',
   phone = v_after->>'phone', pharmacy_software_system = v_after->>'pharmacy_software_system' where x.id = b.id;
 perform public.operator_action_record('store-profile-correct', p_actor, p_reason, p_ticket, 'apply', v_target, v_before, v_after, 'applied', null);
 return jsonb_build_object('result', 'applied', 'before', v_before, 'after', v_after);
end $$;

-- Grants: all three are server-only. No customer can call them.
revoke all on function public.store_details_refusal(text, text, text, text, text, text),
 public.store_quote_set_details(uuid, uuid, text, text, text, text, text, text),
 public.store_profile_support_correct(uuid, text, text, text, text, text, text, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.store_details_refusal(text, text, text, text, text, text),
 public.store_quote_set_details(uuid, uuid, text, text, text, text, text, text),
 public.store_profile_support_correct(uuid, text, text, text, text, text, text, text, text, text, boolean) to service_role;

do $$
declare bad text;
begin
 select string_agg(p.oid::regprocedure::text || ':' || r, ', ') into bad
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace cross join unnest(array['anon','authenticated']) r
  where n.nspname = 'public' and p.proname in ('store_details_refusal','store_quote_set_details','store_profile_support_correct','store_add_activate')
    and has_function_privilege(r, p.oid, 'EXECUTE');
 if bad is not null then raise exception 'CF/0073 ASSERT: executable by customers: %', bad; end if;
 if (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'store_add_activate') <> 1 then
  raise exception 'CF/0073 ASSERT: store_add_activate must not gain an overload'; end if;
 if not has_function_privilege('service_role', 'public.store_add_activate(uuid,text,integer,text,integer,timestamptz,timestamptz)', 'EXECUTE') then
  raise exception 'CF/0073 ASSERT: store_add_activate not executable by service_role'; end if;
 select string_agg(p.proname, ', ') into bad from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.prosecdef and p.proname in ('store_quote_set_details','store_profile_support_correct','store_add_activate')
    and not coalesce(p.proconfig @> array['search_path=""'], false);
 if bad is not null then raise exception 'CF/0073 ASSERT: search_path not pinned: %', bad; end if;
 if has_table_privilege('authenticated', 'public.store_quotes', 'SELECT') or has_table_privilege('anon', 'public.store_quotes', 'SELECT') then
  raise exception 'CF/0073 ASSERT: store_quotes readable by customers'; end if;
end $$;
