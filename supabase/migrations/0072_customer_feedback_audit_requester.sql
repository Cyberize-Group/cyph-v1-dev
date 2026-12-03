-- Customer feedback repair (CF-02, CF-11; Director scope amendment 2 Dec 2026). Forward-only, read-side only.
-- No table, column, trigger, policy or stored row is changed: audit history is untouched and append-only as before.
-- Replaces two functions from 0071 (same signatures, same grants):
--
--   audit_detail — the fixed whitelist gains, from the audited row's OWN stored columns only:
--     store_operations     requested_by  (actor_user_id: the owner who asked for the add, removal or undo),
--                          effective_at  (period_end, for removal and undo: the cutoff the request was bound to),
--                          error         (last_error_code, a fixed code, when the operation changed state)
--     checkout_operations  status_from, status_to, error, requested_by (owner_user_id once the owner is known)
--     store_invitations    invited_by    (inviter_user_id)
--   Whole rows are still never returned.
--
--   admin_audit — unchanged authority check, scoping, snapshot, ordering, limit and paging. Adds per row:
--     requester      the profile (name, email) of requested_by / invited_by. It is the person recorded ON THAT ROW. The
--                    writer of the row (actor / actor_kind) is reported exactly as before, so "the system carried it out"
--                    and "the owner asked for it" stay two separate facts. Nothing is inferred from other events.
--     via_operation  true on a pharmacy row that the same stored operation produced (keys below). It only lets the page
--                    file that row under technical steps; it never attributes anything and a miss leaves the row as it was.
--   and to the OWNER's scope only:
--     (a) this account's store_operations rows written before the operation had a pharmacy (an Add pharmacy that is
--         waiting, expired unpaid or needs attention, and the early steps of every add). The operation is matched by
--         its own id and account.
--     (b) Director ruling R-1 (2 Dec 2026): the rows of this account's REMOVED pharmacies. Before, the read covered live
--         pharmacies only, so the removal itself ("Store removed") could never be seen. The match is the pharmacy
--         record's own account_id, nothing else.
--         Transfers: a transfer never moves a pharmacy record between accounts. The seller's record stays in the
--         seller's account (status 'transferred'); the buyer gets a NEW record in the buyer's account (0063/0069). Audit
--         rows are keyed by record, so the seller's Owner keeps the seller's history up to the transfer and never sees
--         the buyer's rows, and the buyer's Owner sees only the new record's rows and never the seller's history.
--   A STORE ADMIN's scope is not widened: still the one live pharmacy they manage, and (Director ruling R-2) no
--   checkout_operations rows at all. Those record the Owner's registration payment; a store admin was never given their
--   content. Their "Pharmacy added" row stays, unmarked, as the listed event for the first pharmacy.
--   The result also carries detail_version = 2 so the page knows these fields exist.
--
-- Keys used for via_operation (stored relations, not wording or nearby timestamps):
--   pharmacy insert          a provisioned checkout_operations row, or an activated store_add operation, names this pharmacy
--   removal date set/cleared a completed store_removal / store_removal_undo operation for this pharmacy whose closed_at
--                            equals the audit row's occurred_at. Both are now() of the one transaction that wrote them
--                            (store_lifecycle_commit, 0063), so equality means "same transaction".
--   pharmacy restored        (status removed to active) an activated store_add operation that names this pharmacy as the
--                            one it restores, whose activated_at equals the row's occurred_at (store_add_activate, same rule).
--
-- Least privilege by viewer (Director ruling D-11, 2 Dec 2026). The OWNER receives everything above. A STORE ADMIN (not
-- the account owner) receives, for the same rows as before:
--     requester      the NAME only; the email is always null (no email fallback when no name is saved);
--     detail         without error, requested_by and invited_by; registration checkout rows are not returned at all (R-2);
--     via_operation  only for rows whose listed outcome row the store admin can also read (store operations of their
--                    pharmacy); never for the first pharmacy, whose outcome is a checkout row they get no detail for.
-- The viewer is decided by the same owner_access flag the function already computes; nothing is trusted from the caller.
--
-- Recovery: forward-only. The previous bodies are in 0071; re-creating them from there restores the earlier read.

create or replace function public.audit_detail(p_table text, p_action text, p_old jsonb, p_new jsonb) returns jsonb
language sql immutable set search_path = '' as $$
 select case p_table
  when 'store_invitations' then jsonb_strip_nulls(jsonb_build_object('email', coalesce(p_new->>'email', p_old->>'email'), 'role', coalesce(p_new->>'role', p_old->>'role'),
    'status_from', p_old->>'status', 'status_to', p_new->>'status', 'reason', p_new->>'status_reason',
    'sent', case when p_action = 'update' and (p_new->>'dispatch_attempts') is distinct from (p_old->>'dispatch_attempts') then true end,
    'invited_by', coalesce(p_new->>'inviter_user_id', p_old->>'inviter_user_id')))
  when 'user_businesses' then jsonb_strip_nulls(jsonb_build_object('user_id', coalesce(p_new->>'user_id', p_old->>'user_id'), 'role_from', p_old->>'role', 'role_to', p_new->>'role'))
  when 'businesses' then jsonb_strip_nulls(jsonb_build_object('store', coalesce(p_new->>'pharmacy_name', p_old->>'pharmacy_name'),
    'status_from', p_old->>'status', 'status_to', p_new->>'status',
    'removal_from', p_old->>'removal_effective_at', 'removal_to', p_new->>'removal_effective_at',
    'removal_changed', case when p_action = 'update' and (p_new->>'removal_effective_at') is distinct from (p_old->>'removal_effective_at') then true end))
  when 'subscriptions' then jsonb_strip_nulls(jsonb_build_object('status_from', p_old->>'status', 'status_to', p_new->>'status',
    'cancel_from', p_old->>'cancel_at_period_end', 'cancel_to', p_new->>'cancel_at_period_end',
    'quantity_from', p_old->>'quantity', 'quantity_to', p_new->>'quantity'))
  when 'store_operations' then jsonb_strip_nulls(jsonb_build_object('kind', coalesce(p_new->>'kind', p_old->>'kind'), 'store', coalesce(p_new->>'store_name', p_old->>'store_name'),
    'state_from', p_old->>'state', 'state_to', p_new->>'state',
    'requested_by', coalesce(p_new->>'actor_user_id', p_old->>'actor_user_id'),
    'effective_at', case when coalesce(p_new->>'kind', p_old->>'kind') in ('store_removal', 'store_removal_undo') then coalesce(p_new->>'period_end', p_old->>'period_end') end,
    'error', case when (p_new->>'state') is distinct from (p_old->>'state') then p_new->>'last_error_code' end))
  when 'checkout_operations' then jsonb_strip_nulls(jsonb_build_object('status_from', p_old->>'status', 'status_to', p_new->>'status',
    'error', case when (p_new->>'status') is distinct from (p_old->>'status') then p_new->>'last_error_code' end,
    'requested_by', coalesce(p_new->>'owner_user_id', p_old->>'owner_user_id')))
  else '{}'::jsonb end;
$$;

create or replace function public.admin_audit(p_business_id uuid, p_limit integer default 50, p_before bigint default null, p_include_reads boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare acct uuid; owner_access boolean; snapshot_id bigint; result jsonb;
begin
 select b.account_id, public.is_owner_of_account(b.account_id) into acct, owner_access from public.businesses b
  where b.id = p_business_id and public.store_is_live(b.id) and (public.is_owner_of_account(b.account_id) or public.is_admin_of(b.id));
 if acct is null then raise exception 'not an administrator of business' using errcode = '42501'; end if;
 if p_limit is null or p_limit < 1 or p_limit > 100 then raise exception 'invalid limit' using errcode = '22023'; end if;
 select coalesce(max(a.id), 0) into snapshot_id from public.audit_logs a;
 select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'occurred_at', s.occurred_at, 'actor_user_id', s.actor_user_id, 'business_id', s.business_id,
   'table_name', s.table_name, 'row_id', s.row_id, 'action', s.action, 'context', s.context,
   'actor', case when s.actor_user_id is null then null else jsonb_build_object('name', ap.full_name, 'email', ap.email) end,
   'actor_kind', case when s.actor_user_id is not null then 'person' when s.actor_role = 'service_role' then 'system' else 'unknown' end,
   'requester', case when rp.id is null or (not owner_access and s.table_name = 'checkout_operations') then null
                     else jsonb_build_object('name', rp.full_name, 'email', case when owner_access then rp.email end) end,
   'detail', (case when owner_access then s.detail
                   when s.table_name = 'checkout_operations' then '{}'::jsonb
                   else s.detail - 'error' - 'requested_by' - 'invited_by' end)
     || case when s.detail ? 'user_id' then jsonb_strip_nulls(jsonb_build_object('person_name', mp.full_name, 'person_email', mp.email)) else '{}'::jsonb end
     || case when s.table_name = 'businesses' and s.action = 'insert' and (
               (owner_access and exists (select 1 from public.checkout_operations c where c.business_id = s.business_id and c.status = 'provisioned'))
               or exists (select 1 from public.store_operations o where o.business_id = s.business_id and o.kind = 'store_add' and o.state = 'activated'
                          and o.reactivation_business_id is null))
             then jsonb_build_object('via_operation', true)
             when s.table_name = 'businesses' and s.action = 'update' and (s.detail ? 'removal_changed')
               and exists (select 1 from public.store_operations o where o.business_id = s.business_id and o.kind in ('store_removal', 'store_removal_undo')
                           and o.state = 'completed' and o.closed_at = s.occurred_at)
             then jsonb_build_object('via_operation', true)
             when s.table_name = 'businesses' and s.action = 'update' and s.detail->>'status_from' = 'removed' and s.detail->>'status_to' = 'active'
               and exists (select 1 from public.store_operations o where o.reactivation_business_id = s.business_id and o.kind = 'store_add'
                           and o.state = 'activated' and o.activated_at = s.occurred_at)
             then jsonb_build_object('via_operation', true)
             else '{}'::jsonb end
  ) order by s.id desc), '[]'::jsonb) into result
 from (
  select a.id, a.occurred_at, a.actor_user_id, a.actor_role, a.business_id, a.table_name, a.row_id, a.action, a.context,
         public.audit_detail(a.table_name, a.action, a.old_data, a.new_data) detail
  from public.audit_logs a where a.id <= snapshot_id and (p_before is null or a.id < p_before)
   and (p_include_reads or a.action <> 'read_page')
   and ((not owner_access and a.business_id = p_business_id and a.table_name <> 'checkout_operations') or (owner_access and (
    a.business_id in (select b.id from public.businesses b where b.account_id = acct)
    or (a.business_id is null and a.table_name = 'accounts' and a.row_id = acct::text)
    or (a.business_id is null and a.table_name = 'subscriptions' and (a.new_data->>'account_id' = acct::text or a.old_data->>'account_id' = acct::text))
    or (a.business_id is null and a.table_name = 'store_operations' and exists (select 1 from public.store_operations o
          where o.id::text = a.row_id and o.account_id = acct)))))
  order by a.id desc limit p_limit) s
 left join public.profiles ap on ap.id = s.actor_user_id
 left join public.profiles mp on mp.id = (case when s.detail->>'user_id' ~ '^[0-9a-f-]{36}$' then (s.detail->>'user_id')::uuid end)
 left join public.profiles rp on rp.id = (case when coalesce(s.detail->>'requested_by', s.detail->>'invited_by') ~ '^[0-9a-f-]{36}$'
                                               then coalesce(s.detail->>'requested_by', s.detail->>'invited_by')::uuid end);
 insert into public.audit_logs (actor_user_id, actor_role, business_id, table_name, action, context)
 values (auth.uid(), 'authenticated', p_business_id, 'audit_logs', 'read_page', jsonb_build_object('fn', 'admin_audit', 'account_id', acct, 'snapshot_id', snapshot_id));
 return jsonb_build_object('rows', result, 'snapshot_id', snapshot_id, 'detail_version', 2);
end $$;

-- Grants are stated again so the migration is self-contained (create or replace keeps them; this is the 0071 model).
revoke all on function public.admin_audit(uuid, integer, bigint, boolean) from public, anon;
grant execute on function public.admin_audit(uuid, integer, bigint, boolean) to authenticated;
revoke all on function public.audit_detail(text, text, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.audit_detail(text, text, jsonb, jsonb) to service_role;

-- Assertions over what this migration touches.
do $$
begin
 if has_function_privilege('anon', 'public.admin_audit(uuid,integer,bigint,boolean)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.audit_detail(text,text,jsonb,jsonb)', 'EXECUTE') then
  raise exception 'CF/0072 ASSERT: privilege leak'; end if;
 if not has_function_privilege('authenticated', 'public.admin_audit(uuid,integer,bigint,boolean)', 'EXECUTE') then
  raise exception 'CF/0072 ASSERT: admin_audit is no longer callable by signed-in users'; end if;
 if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'
    and p.proname in ('admin_audit', 'audit_detail') and not coalesce(p.proconfig @> array['search_path=""'], false)) then
  raise exception 'CF/0072 ASSERT: search_path not pinned'; end if;
 if (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'admin_audit') <> 1 then
  raise exception 'CF/0072 ASSERT: admin_audit overload count is not 1'; end if;
 -- the whitelist never returns a whole row: a field outside it must not come back
 if public.audit_detail('store_operations', 'update', '{"state":"requested","hosted_invoice_url":"x","intent_key":"k"}'::jsonb,
      '{"state":"completed","hosted_invoice_url":"x","intent_key":"k","kind":"store_removal"}'::jsonb) ?| array['hosted_invoice_url', 'intent_key'] then
  raise exception 'CF/0072 ASSERT: audit_detail leaked a non-whitelisted field'; end if;
 if public.audit_detail('checkout_operations', 'update', '{"status":"paid"}'::jsonb,
      '{"status":"provisioned","stripe_customer_id":"cus_x","idempotency_key":"k"}'::jsonb) ?| array['stripe_customer_id', 'idempotency_key'] then
  raise exception 'CF/0072 ASSERT: audit_detail leaked a checkout field'; end if;
end $$;
