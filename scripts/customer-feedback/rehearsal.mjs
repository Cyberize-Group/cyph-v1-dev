#!/usr/bin/env node
// Customer feedback repair — isolated rehearsal of migrations 0072 (audit requester), 0073 (added-pharmacy details) and
// 0074 (own profile name). cwd: OwedBook repository root.
//
//   node scripts/customer-feedback/rehearsal.mjs --db <local url> [--fixture <file>] [--skip-wait]
//
// LOCAL disposable database only: the target must be 127.0.0.1/localhost; SCRATCH, DEV and every remote host are refused.
// Precondition: the chain is applied through 0071 with the rehearsal seed
//   (node scripts/apbm007b/migrate-rehearsal.mjs fresh --db <local url> --through 71 --seed).
//
// Everything here is DATABASE-LEVEL. Store operations are driven through the database's own lifecycle functions with
// synthetic provider ids; no payment provider is contacted. A row labelled "activated" below is NOT a payment journey.
//
// What it does, in order:
//   1. on 0071: writes synthetic history the way the apps write it; reads the audit with the 0071 function;
//   2. proves each of 0072, 0073, 0074 rolls back whole under an injected fault, applies them, re-runs forward;
//   3. keeps a renamed copy of the two 0071 audit functions IN THIS LOCAL DATABASE ONLY, proves the copy answers exactly
//      as the real 0071 function did, so "with" and "without" 0072 can be read side by side for later history;
//   4. more history: an added pharmacy with details, one without (older Portal build), a second store admin, the real
//      period-end removal on the account's billing clock, a paid re-add of the removed pharmacy;
//   5. checks: stored audit rows byte-identical; tenancy and refusals; exact returned fields per viewer; paging; actor and
//      requester; details storage and refusals; support correction (dry run and apply, synthetic pharmacy); own-name rule;
//      the dispatch claim's attempt numbers.
// --fixture writes the audit pages (synthetic data only) for the unit test that applies the page's own wording code.
// Prints a JSON receipt (no credentials exist for the local database). Exit code 1 on any failed check.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const args = process.argv.slice(2);
const arg = (n) => { const i = args.indexOf(n); return i < 0 ? undefined : args[i + 1]; };
if (!args.length || args.includes('--help')) { console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter((l) => l.startsWith('//')).map((l) => l.slice(3)).join('\n')); process.exit(0); }
const db = arg('--db');
let host; try { host = new URL(db).hostname; } catch { host = null; }
if (!db || !['127.0.0.1', 'localhost'].includes(host)) { console.error('FAIL-CLOSED: --db must be the local rehearsal database (127.0.0.1/localhost)'); process.exit(2); }

const OWNER_A = 'aaaaaaaa-0000-4000-8000-000000000001', ADMIN_A2 = 'aaaaaaaa-0000-4000-8000-000000000002', MEMBER_A = 'aaaaaaaa-0000-4000-8000-000000000003';
const OWNER_B = 'bbbbbbbb-0000-4000-8000-000000000001', FOREIGN = 'cccccccc-0000-4000-8000-000000000001';
const NEW_ADMIN = 'dddddddd-0000-4000-8000-000000000001', ADMIN_A3 = 'dddddddd-0000-4000-8000-000000000003', NO_PROFILE = 'dddddddd-0000-4000-8000-000000000009';
const ACCT_A = 'a0000000-0000-4000-8000-00000000000a', ACCT_B = 'b0000000-0000-4000-8000-00000000000b';
const A1 = 'a1000000-0000-4000-8000-0000000000a1', A2 = 'a2000000-0000-4000-8000-0000000000a2', B1 = 'b1000000-0000-4000-8000-0000000000b1';
const M72 = '0072_customer_feedback_audit_requester.sql', M73 = '0073_customer_feedback_store_details.sql', M74 = '0074_customer_feedback_profile_name.sql';

const client = new pg.Client({ connectionString: db });
const checks = []; const check = (name, ok, detail) => { checks.push({ name, ok: !!ok, ...(detail !== undefined ? { detail } : {}) }); };
const q = (text, params) => client.query(text, params);
/** One request, one transaction, as PostgREST does it. role: 'service_role', 'anon', or a user id (authenticated). */
async function as(role, fn) {
  await q('begin');
  try {
    const claims = role === 'service_role' ? { role: 'service_role' } : role === 'anon' ? { role: 'anon' } : { role: 'authenticated', sub: role };
    await q(`set local role ${role === 'service_role' ? 'service_role' : role === 'anon' ? 'anon' : 'authenticated'}`);
    await q("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
    const r = await fn();
    await q('commit');
    return r;
  } catch (e) { await q('rollback'); throw e; }
}
const one = async (text, params) => (await q(text, params)).rows[0];
let intentN = 0; const intent = () => `rehearsal_intent_${String(++intentN).padStart(4, '0')}`;
const luhnNpi = (nine) => { const d = ('80840' + nine).split('').map(Number); let s = 0; d.reverse().forEach((x, i) => { let v = i % 2 === 0 ? x * 2 : x; if (v > 9) v -= 9; s += v; }); return nine + String((10 - (s % 10)) % 10); };
const auditWith = (fn) => (user, business, limit = 100, before = null, reads = false) => as(user, async () => (await one(`select public.${fn}($1,$2,$3,$4) r`, [business, limit, before, reads])).r);
const audit = auditWith('admin_audit'), audit71 = auditWith('admin_audit_0071');
const refused = async (fn) => { try { await fn(); return null; } catch (e) { return e.code ?? 'error'; } };
const svc = (text, params) => as('service_role', async () => (await one(text, params)));
const ACCOUNTS = { A: { id: ACCT_A, owner: OWNER_A, cus: 'cus_rehearsalA', sub: 'sub_rehearsalA', si: 'si_rehearsalA' }, B: { id: ACCT_B, owner: OWNER_B, cus: 'cus_rehearsalB', sub: 'sub_rehearsalB', si: 'si_rehearsalB' } };
const period = (acct = 'A') => one('select current_period_start ps, current_period_end pe from public.subscriptions where account_id = $1', [ACCOUNTS[acct].id]);
const billable = async (acct = 'A') => (await one('select public.account_billable_count($1) n', [ACCOUNTS[acct].id])).n;

const reAdd = async (business, npi, name, details, invoice) => {
  const authz = (await svc('select public.store_reactivation_authorize($1,$2) r', [business, `CF-REHEARSAL-${invoice}`])).r;
  const add = await startAdd(name, npi, details);
  const act = await payAndActivate(add.op, invoice);
  const row = await one('select status, ownership_ended_at is null live, address, city, state, zip, phone, pharmacy_software_system s from public.businesses where id = $1', [business]);
  return { authz, add, act, row, same: act.activate.business_id === business && act.activate.reactivated === true && (await one('select count(*)::int n from public.businesses where npi = $1', [npi])).n === 1 };
};
async function lifecycle(kind, business) {
  const sub = await period(); const n = await billable();
  const r = (await svc('select public.store_lifecycle_request($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) r', [kind, ACCT_A, OWNER_A, business, intent(), 'cus_rehearsalA', 'sub_rehearsalA', 'si_rehearsalA', 4900, n, sub.ps, sub.pe])).r;
  if (r.error) throw new Error(`${kind} refused: ${r.error}`);
  const op = r.operation.id, owner = `rehearsal-${op.slice(0, 8)}`;
  const epoch = (await svc('select public.store_operation_lease($1,$2,60) e', [op, owner])).e;
  const c = (await svc('select public.store_lifecycle_commit($1,$2,$3,$4,$5,$6) r', [op, owner, epoch, r.operation.target_quantity, sub.ps, sub.pe])).r;
  if (c.outcome !== 'completed') throw new Error(`${kind} commit: ${JSON.stringify(c)}`);
  return op;
}
/** Quote and claim an Add pharmacy. Returns ids; the caller decides how it ends. */
const quoteFor = async (name, npi, acct = 'A') => { const A = ACCOUNTS[acct]; const sub = await period(acct); const n = await billable(acct);
  return (await svc('select public.store_quote_create($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) r', [A.id, A.owner, name, npi, null, A.cus, A.sub, A.si, 'price_rehearsal', 4900, n, sub.ps, sub.pe, 'rehearsal-terms'])).r; };
async function startAdd(name, npi, details, acct = 'A') {
  const A = ACCOUNTS[acct];
  const quote = await quoteFor(name, npi, acct);
  if (quote.error) throw new Error(`quote refused: ${quote.error}`);
  let saved = null;
  if (details) saved = (await svc('select public.store_quote_set_details($1,$2,$3,$4,$5,$6,$7,$8) r', [quote.quote.id, A.owner, ...details])).r;
  const key = intent();
  const claim = (await svc('select public.store_operation_claim($1,$2,$3,$4) r', [quote.quote.id, A.owner, key, 'rehearsal-terms'])).r;
  if (claim.error) throw new Error(`claim refused: ${claim.error}`);
  return { quote: quote.quote, op: claim.operation.id, key, saved };
}
async function leased(op, fn) {
  const owner = `rehearsal-${op.slice(0, 8)}-${intentN++}`;
  const epoch = (await svc('select public.store_operation_lease($1,$2,60) e', [op, owner])).e;
  return fn(owner, epoch);
}
/** Database-level "paid and activated": synthetic invoice id, the database's own mapping, paid-time and activation rules. */
async function payAndActivate(op, invoice, acct = 'A') {
  const o = await one('select amount_cents, target_quantity, period_start, period_end from public.store_operations where id = $1', [op]);
  const steps = {};
  await leased(op, async (owner, epoch) => {
    steps.map = (await svc('select public.store_operation_map_invoice($1,$2,$3,$4,$5,$6) r', [op, owner, epoch, invoice, ACCOUNTS[acct].cus, o.amount_cents])).r;
    steps.pending = (await svc('select public.store_operation_transition($1,$2,$3,$4,$5,$6,$7) r', [op, owner, epoch, 'payment_pending', null, invoice, null])).r;
    steps.observed = (await svc('select public.store_operation_payment_observed($1,$2,$3,$4,$5,$6,$7) r', [op, owner, epoch, invoice, o.amount_cents, 'usd', new Date().toISOString()])).r;
  });
  steps.activate = (await svc('select public.store_add_activate($1,$2,$3,$4,$5,$6,$7) r', [op, invoice, o.amount_cents, 'usd', o.target_quantity, o.period_start, o.period_end])).r;
  return steps;
}
const tool = ['scripts/apbm007b/migrate-rehearsal.mjs', 'forward', '--db', db];
const runTool = (extra = []) => { try { return JSON.parse(execFileSync('node', [...tool, ...extra], { encoding: 'utf8' })); } catch (e) { return JSON.parse(e.stdout || '{}'); } };
const ids = (page) => page.rows.map((r) => Number(r.id));
const keysByTable = (pages) => { const out = {}; for (const p of pages) for (const r of p.rows) { (out[r.table_name] ??= new Set()); for (const k of Object.keys(r.detail ?? {})) out[r.table_name].add(k); } return Object.fromEntries(Object.entries(out).map(([t, s]) => [t, [...s].sort()])); };
const rowKeys = (pages) => [...new Set(pages.flatMap((p) => p.rows.flatMap((r) => Object.keys(r))))].sort();

const receipt = { target: 'local-rehearsal', level: 'database-level; no payment provider contacted', startedAt: new Date().toISOString() };
const fixture = { note: 'Synthetic local rehearsal data. Audit pages as returned by the database, per viewer, with the 0071 read (v1) and the 0072 read (v2).', checkpoints: {} };
try {
  await client.connect();
  const ledger = await one('select count(*)::int n, max(name) last from apbm_migrations.ledger');
  if (ledger.n !== 71) throw new Error(`precondition: ledger must be at 0071 with the seed (found ${ledger.n}, ${ledger.last})`);

  // ================= 1. history on 0071
  await q(`insert into public.profiles (id, full_name, email) values ($1,'Olive Owner','owner-a@rehearsal.invalid'), ($2,'Ada Admin','admin-a2@rehearsal.invalid'), ($3,'Bo Owner','owner-b@rehearsal.invalid'), ($4, null, 'member-a@rehearsal.invalid')
           on conflict (id) do update set full_name = excluded.full_name, email = excluded.email`, [OWNER_A, ADMIN_A2, OWNER_B, MEMBER_A]);
  for (const [id, email] of [[NEW_ADMIN, 'new-admin@rehearsal.invalid'], [ADMIN_A3, 'admin-a3@rehearsal.invalid'], [NO_PROFILE, 'no-profile@rehearsal.invalid']]) {
    await q(`insert into auth.users (id, email, aud, role, instance_id, email_confirmed_at, created_at, updated_at) values ($1,$2,'authenticated','authenticated','00000000-0000-0000-0000-000000000000', now(), now(), now()) on conflict (id) do nothing`, [id, email]);
  }
  await q(`insert into public.profiles (id, full_name, email) values ($1, null, 'new-admin@rehearsal.invalid'), ($2, null, 'admin-a3@rehearsal.invalid') on conflict (id) do nothing`, [NEW_ADMIN, ADMIN_A3]);
  await q('delete from public.profiles where id = $1', [NO_PROFILE]);

  const life = [await lifecycle('store_removal', A2), await lifecycle('store_removal_undo', A2), await lifecycle('store_removal', A2), await lifecycle('store_removal_undo', A2)];
  // an Add pharmacy the owner abandons, and one the scheduler expires at the deadline: neither ever has a pharmacy
  const abandoned = await startAdd('A Abandoned', luhnNpi('100300091'));
  await leased(abandoned.op, (owner, epoch) => svc('select public.store_operation_transition($1,$2,$3,$4,$5,$6,$7) r', [abandoned.op, owner, epoch, 'expired_unpaid', 'abandoned', null, null]));
  const expired = await startAdd('A Expired', luhnNpi('100300092'));
  await leased(expired.op, (owner, epoch) => svc('select public.store_operation_transition($1,$2,$3,$4,$5,$6,$7) r', [expired.op, owner, epoch, 'expired_unpaid', 'deadline_passed', null, null]));
  // delegation on A One
  const inv = await as(OWNER_A, async () => (await one('select public.invitation_create($1,$2,$3,$4) r', [A1, 'new-admin@rehearsal.invalid', 'admin', 'member'])).r);
  const acc = await as(NEW_ADMIN, async () => (await one('select public.invitation_accept($1) r', [inv.invitation.id])).r);
  if (acc.status !== 'accepted') throw new Error(`accept: ${JSON.stringify(acc)}`);
  // registration checkout for account B: provisioned, then two later passes that each take and release the lease
  const draft = (await one(`insert into public.registration_drafts (secret_hash, npi, status) values ('\\x00', '1003000027', 'provisioned') returning id`)).id;
  const co = (await svc(`insert into public.checkout_operations (idempotency_key, draft_id, draft_revision, npi, expected_total_cents, expected_currency, expected_price_id, status)
     values ('rehearsal_checkout_0001', $1, 1, '1003000027', 9900, 'usd', 'price_rehearsal', 'provisioning') returning id`, [draft])).id;
  await as('service_role', () => q(`update public.checkout_operations set status = 'provisioned', owner_user_id = $2, account_id = $3, business_id = $4 where id = $1`, [co, OWNER_B, ACCT_B, B1]));
  for (const pass of [1, 2]) {
    await as('service_role', () => q('select public.operation_lease($1,$2,60)', [co, `pp-${pass}`]));
    await as('service_role', () => q('update public.checkout_operations set lease_owner = null, lease_expires_at = null where id = $1 and lease_owner = $2', [co, `pp-${pass}`]));
  }

  const mark = (await one('select max(id)::bigint m from public.audit_logs')).m;
  const fingerprint = async () => one(`select count(*)::int n, md5(string_agg(md5(a::text), '' order by a.id)) sum from public.audit_logs a where a.id <= $1`, [mark]);
  const historyBefore = await fingerprint();
  const real71 = { ownerA: await audit(OWNER_A, A1), adminA2: await audit(ADMIN_A2, A2), ownerB: await audit(OWNER_B, B1) };
  check('on 0071: the read has no requester and no detail_version', real71.ownerA.detail_version === undefined && real71.ownerA.rows.every((r) => !('requester' in r)));
  check('on 0071: a foreign owner is refused (42501)', (await refused(() => audit(FOREIGN, A2))) === '42501');

  // ================= 2. fault injection and apply, one migration at a time
  for (const [file, n] of [[M72, 71], [M73, 72], [M74, 73]]) {
    const fault = runTool(['--through', String(n + 1), '--fault-at', file]);
    check(`${file}: an injected fault rolls it back whole (ledger stays at ${n})`, fault.status === 'FAULT_INJECTED_ROLLED_BACK' && fault.ledger?.n === n, { status: fault.status, ledger: fault.ledger });
    if (file === M72) check('after the 0072 fault the 0071 read still answers', (await audit(OWNER_A, A1)).detail_version === undefined);
    if (file === M73) check('after the 0073 fault store_quotes has no details columns and store_add_activate is the 0070 body', (await one("select count(*)::int n from information_schema.columns where table_schema='public' and table_name='store_quotes' and column_name='address'")).n === 0
      && !(await one("select pg_get_functiondef('public.store_add_activate(uuid,text,integer,text,integer,timestamptz,timestamptz)'::regprocedure) d")).d.includes('q.address'));
    if (file === M74) {
      // RB-5a, BEFORE the fix: what the table allows a signed-in person to do to their own row, around any function.
      receipt.profilesAccess = { policies: (await q("select policyname, cmd, roles::text roles, qual, with_check from pg_policies where schemaname = 'public' and tablename = 'profiles' order by policyname")).rows,
        tableGrants: (await q("select grantee, string_agg(privilege_type, ', ' order by privilege_type) privileges from information_schema.role_table_grants where table_schema = 'public' and table_name = 'profiles' and grantee in ('anon','authenticated','service_role') group by grantee order by grantee")).rows,
        columnGrants: (await q("select grantee, column_name, privilege_type from information_schema.column_privileges where table_schema = 'public' and table_name = 'profiles' and grantee = 'authenticated' and privilege_type = 'UPDATE' order by column_name")).rows,
        triggersBefore: (await q("select tgname from pg_trigger where tgrelid = 'public.profiles'::regclass and not tgisinternal order by 1")).rows.map((r) => r.tgname) };
      const emailBefore = (await one('select email from public.profiles where id = $1', [MEMBER_A])).email;
      const spoof = await as(MEMBER_A, async () => (await q("update public.profiles set email = 'spoofed@rehearsal.invalid', full_name = repeat('X', 500) where id = $1", [MEMBER_A])).rowCount);
      const after = await one('select email, length(full_name) n from public.profiles where id = $1', [MEMBER_A]);
      check('RB-5a, BEFORE 0074 (the gap, demonstrated): a signed-in person can rewrite their own profile email and store a 500-character name directly', spoof === 1 && after.email === 'spoofed@rehearsal.invalid' && after.n === 500, { rowsChanged: spoof });
      await q('update public.profiles set email = $2, full_name = null where id = $1', [MEMBER_A, emailBefore]);   // put the synthetic row back
    }
    const applied = runTool(['--through', String(n + 1)]);
    check(`${file}: applies forward (ledger ${n + 1})`, applied.status === 'PASS' && applied.ledger?.n === n + 1 && applied.committed?.join() === file, { status: applied.status, ledger: applied.ledger, message: applied.message });
  }
  const again = runTool();
  check('running forward again changes nothing (ledger 74)', again.status === 'PASS' && again.committed?.length === 0 && again.ledger?.n === 74);
  const historyAfter = await fingerprint();
  check('stored audit history is byte-identical after all three migrations (same count and checksum up to the pre-migration mark)', historyBefore.n === historyAfter.n && historyBefore.sum === historyAfter.sum, { rows: historyAfter.n });

  // ================= 3. a renamed copy of the 0071 read, local database only
  const sql71 = readFileSync('supabase/migrations/0071_007b_owner_settings_audit.sql', 'utf8');
  const cut = (start) => { const a = sql71.indexOf(start); const b = sql71.indexOf('$$;', sql71.indexOf('$$', a) + 2) + 3; return sql71.slice(a, b); };
  const detail71 = cut('create function public.audit_detail(').replace('public.audit_detail(', 'public.audit_detail_0071(');
  const audit71sql = cut('create function public.admin_audit(').replace('public.admin_audit(', 'public.admin_audit_0071(').replace('public.audit_detail(a.table_name', 'public.audit_detail_0071(a.table_name');
  await q(detail71); await q(audit71sql);
  await q('grant execute on function public.admin_audit_0071(uuid, integer, bigint, boolean) to authenticated');
  const copy71 = { ownerA: await audit71(OWNER_A, A1), adminA2: await audit71(ADMIN_A2, A2), ownerB: await audit71(OWNER_B, B1) };
  const strip = (p) => JSON.stringify(p.rows.filter((r) => Number(r.id) <= Number(mark)));
  check('the local 0071 copy answers exactly as the real 0071 function did (rows, order and every field), for all three viewers', ['ownerA', 'adminA2', 'ownerB'].every((v) => strip(copy71[v]) === strip(real71[v])));

  // ================= 4. history that needs 0073, and the period-end cases
  // 4a. details: refusals first, on a quote that is then used
  const DETAILS = ['12 River Rd', 'Plano', 'tx', '75001', '(555) 010-0146', 'RxWorks'];
  // S-1: the details are saved by a second call. If that call fails, the quote it was for is simply never used.
  const npiS1 = luhnNpi('100300097');
  const lostQuote = (await quoteFor('A Lost Details', npiS1)).quote;
  const holdsS1 = (await one("select count(*)::int n from public.npi_reservations where npi = $1", [npiS1])).n;
  const life1 = await one("select extract(epoch from (expires_at - computed_at))::int secs from public.store_quotes where id = $1", [lostQuote.id]);
  const retryQuote = await quoteFor('A Lost Details', npiS1);
  check('S-1: a quote whose details were never saved holds nothing: no NPI reservation exists for it, it expires 15 minutes after it was priced, and no operation exists', holdsS1 === 0 && life1.secs === 900
    && (await one('select count(*)::int n from public.store_operations where quote_id = $1', [lostQuote.id])).n === 0, { npiReservations: holdsS1, quoteLifeSeconds: life1.secs });
  check('S-1: the Owner can ask again at once: a second quote for the same pharmacy is given immediately, and its details can be saved', !retryQuote.error && retryQuote.quote.id !== lostQuote.id
    && (await svc('select public.store_quote_set_details($1,$2,$3,$4,$5,$6,$7,$8) r', [retryQuote.quote.id, OWNER_A, ...DETAILS])).r.saved === true);
  check('S-1: another account is not blocked by the unused quote either (it is refused only for its own reasons, never npi_held)', (await quoteFor('B Same Npi', npiS1, 'B')).error !== 'npi_held');
  const sub0 = await period();
  const q3 = (await svc('select public.store_quote_create($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) r', [ACCT_A, OWNER_A, 'A Three', luhnNpi('100300093'), null, 'cus_rehearsalA', 'sub_rehearsalA', 'si_rehearsalA', 'price_rehearsal', 4900, await billable(), sub0.ps, sub0.pe, 'rehearsal-terms'])).r.quote;
  const priced = (id) => one('select amount_cents, next_renewal_cents, npi, period_start, period_end, expires_at, terms_version, billable_before, billable_after from public.store_quotes where id = $1', [id]);
  const pricedBefore = JSON.stringify(await priced(q3.id));
  const setDetails = (quote, actor, d) => svc('select public.store_quote_set_details($1,$2,$3,$4,$5,$6,$7,$8) r', [quote, actor, ...d]).then((x) => x.r);
  check('details: another account\'s owner cannot write to this quote', (await setDetails(q3.id, OWNER_B, DETAILS)).error === 'quote_not_found');
  check('details: a member of the same account cannot either', (await setDetails(q3.id, MEMBER_A, DETAILS)).error === 'quote_not_found');
  const bad = { address: ['x', ...DETAILS.slice(1)], state: [DETAILS[0], DETAILS[1], 'Texas', ...DETAILS.slice(3)], zip: [...DETAILS.slice(0, 3), '7500', ...DETAILS.slice(4)], phone: [...DETAILS.slice(0, 4), '555', DETAILS[5]], software: [...DETAILS.slice(0, 5), ''] };
  const verdicts = {}; for (const [field, d] of Object.entries(bad)) verdicts[field] = (await setDetails(q3.id, OWNER_A, d)).field;
  check('details: each signup rule is enforced by the database, naming the field', Object.entries(verdicts).every(([k, v]) => k === v), verdicts);
  check('details: the owner\'s valid details are saved (state upper-cased, values trimmed)', (await setDetails(q3.id, OWNER_A, DETAILS)).saved === true
    && JSON.stringify(await one('select address, city, state, zip, phone, pharmacy_software_system s from public.store_quotes where id = $1', [q3.id])) === JSON.stringify({ address: '12 River Rd', city: 'Plano', state: 'TX', zip: '75001', phone: '(555) 010-0146', s: 'RxWorks' }));
  check('details: saving them changes nothing about the price, the NPI, the period, the expiry or the terms', JSON.stringify(await priced(q3.id)) === pricedBefore);
  check('details: customers cannot call the function or read quotes', (await refused(() => as(OWNER_A, () => q('select public.store_quote_set_details($1,$2,$3,$4,$5,$6,$7,$8)', [q3.id, OWNER_A, ...DETAILS])))) === '42501'
    && (await refused(() => as(OWNER_A, () => q('select 1 from public.store_quotes limit 1')))) === '42501');
  const key3 = intent();
  const claim3 = (await svc('select public.store_operation_claim($1,$2,$3,$4) r', [q3.id, OWNER_A, key3, 'rehearsal-terms'])).r;
  const claim3again = (await svc('select public.store_operation_claim($1,$2,$3,$4) r', [q3.id, OWNER_A, key3, 'rehearsal-terms'])).r;
  check('idempotency unchanged: the same confirmation key returns the same operation', claim3.operation?.id && claim3again.operation?.id === claim3.operation.id);
  check('details: a quote that has been used can no longer be edited', (await setDetails(q3.id, OWNER_A, DETAILS)).error === 'quote_used');
  check('NPI uniqueness unchanged: a second quote for the same NPI is refused while the first is in progress', !!(await svc('select public.store_quote_create($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) r', [ACCT_B, OWNER_B, 'B Copy', luhnNpi('100300093'), null, 'cus_rehearsalB', 'sub_rehearsalB', 'si_rehearsalB', 'price_rehearsal', 4900, 1, sub0.ps, sub0.pe, 'rehearsal-terms'])).r.error);
  const act3 = await payAndActivate(claim3.operation.id, 'in_rehearsalA3');
  const A3 = act3.activate.business_id;
  const b3 = await one('select pharmacy_name, npi, address, city, state, zip, phone, pharmacy_software_system s, status from public.businesses where id = $1', [A3]);
  check('added pharmacy (database-level activation): the new pharmacy carries the details entered with the quote', act3.activate.outcome === 'activated' && JSON.stringify(b3) === JSON.stringify({ pharmacy_name: 'A Three', npi: luhnNpi('100300093'), address: '12 River Rd', city: 'Plano', state: 'TX', zip: '75001', phone: '(555) 010-0146', s: 'RxWorks', status: 'active' }), { steps: act3 });
  const twice = (await svc('select public.store_add_activate($1,$2,$3,$4,$5,$6,$7) r', [claim3.operation.id, 'in_rehearsalA3', q3.amount_cents, 'usd', 3, sub0.ps, sub0.pe])).r;
  check('activation is still exactly-once: a second call answers already_activated and creates no second pharmacy', twice.outcome === 'already_activated' && (await one('select count(*)::int n from public.businesses where npi = $1', [luhnNpi('100300093')])).n === 1);
  check('the subscription quantity follows the activation, as before', (await one('select quantity from public.subscriptions where account_id = $1', [ACCT_A])).quantity === 3);
  check('store_profile (the Settings read) returns the details to the owner', JSON.stringify((await as(OWNER_A, async () => (await one('select public.store_profile($1) r', [A3])).r)).address) === '"12 River Rd"');
  // 4b. an older Portal build never sends details: activation still works and stores nulls, exactly as 0070 did
  const old = await startAdd('A Four', luhnNpi('100300094'));
  const act4 = await payAndActivate(old.op, 'in_rehearsalA4');
  const A4 = act4.activate.business_id;
  const b4 = await one('select address, city, state, zip, phone, pharmacy_software_system s from public.businesses where id = $1', [A4]);
  check('compatibility: an add without details (older Portal build) activates and stores no details, as before', act4.activate.outcome === 'activated' && Object.values(b4).every((v) => v === null));
  // 4c. support correction, on the synthetic incomplete pharmacy A Four
  const correct = (apply, d = DETAILS, business = A4) => svc('select public.store_profile_support_correct($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) r', [business, ...d, 'rehearsal operator', 'customer asked to add address', 'CF-REHEARSAL-1', apply]).then((x) => x.r);
  const rowOf = async () => { const r = await one('select to_jsonb(b) j from public.businesses b where b.id = $1', [A4]); const j = r.j; for (const k of ['address', 'city', 'state', 'zip', 'phone', 'pharmacy_software_system', 'updated_at']) delete j[k]; return JSON.stringify(j); };
  const untouchedBefore = await rowOf();
  const dry = await correct(false);
  check('support correction: a dry run plans the change and writes nothing to the pharmacy', dry.result === 'planned' && Object.values(await one('select address, phone from public.businesses where id = $1', [A4])).every((v) => v === null));
  check('support correction: an invalid value is refused and recorded', (await correct(true, bad.zip)).code === 'invalid_zip');
  const applied4 = await correct(true);
  check('support correction: apply fills the six fields and only those', applied4.result === 'applied' && (await one('select address from public.businesses where id = $1', [A4])).address === '12 River Rd' && (await rowOf()) === untouchedBefore);
  const opActions = (await q("select phase, result, error_code, declared_actor, ticket from public.operator_actions where action = 'store-profile-correct' order by id")).rows;
  check('support correction: every attempt is in the operator record with operator, ticket and result', JSON.stringify(opActions.map((r) => `${r.phase}:${r.result}:${r.error_code ?? ''}`)) === JSON.stringify(['dry_run:planned:', 'apply:refused:invalid_zip', 'apply:applied:']) && opActions.every((r) => r.declared_actor === 'rehearsal operator' && r.ticket === 'CF-REHEARSAL-1'));
  check('support correction: no customer can call it', (await refused(() => as(OWNER_A, () => q('select public.store_profile_support_correct($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)', [A4, ...DETAILS, 'x y', 'abc', 'T-1', true])))) === '42501');

  // 4c-2. R-1 and transfers: A Four is transferred to account B (operator-authorized, database functions only). The
  // seller's record stays in account A as 'transferred'; the buyer gets a NEW record in account B.
  const npiA4 = luhnNpi('100300094');
  const effective = new Date(Date.now() + 3000).toISOString();
  const transfer = (await svc('select public.store_transfer_authorize($1,$2,$3,$4,$5,$6) r', [A4, ACCT_B, null, effective, 48, 'CF-REHEARSAL-TRANSFER'])).r;
  if (transfer.error) throw new Error(`transfer refused: ${transfer.error}`);
  await new Promise((r) => setTimeout(r, 4000));
  const handed = (await svc('select public.store_removal_finalize($1) r', [A4])).r;
  const bought = await startAdd('B Bought', npiA4, ['7 Buyer Ave', 'Newark', 'NJ', '07101', '(555) 010-0177', 'Pioneer'], 'B');
  const actB = await payAndActivate(bought.op, 'in_rehearsalB2', 'B');
  const BX = actB.activate.business_id;
  const sold = await one('select status, account_id, pharmacy_id from public.businesses where id = $1', [A4]);
  const got = await one('select status, account_id, pharmacy_id, address from public.businesses where id = $1', [BX]);
  check('transfer (database-level): the seller\'s record stays in the seller\'s account as transferred; the buyer has a NEW record in the buyer\'s account for the same pharmacy identity, with the buyer\'s own details', handed === 'transferred' && sold.status === 'transferred' && sold.account_id === ACCT_A
    && actB.activate.outcome === 'activated' && BX && BX !== A4 && got.account_id === ACCT_B && got.pharmacy_id === sold.pharmacy_id && got.address === '7 Buyer Ave', { handed, steps: actB });
  // 4c-3. two more pharmacies for the re-add cases (RB-1): one added by an older build (no details), one added with details
  const five = await startAdd('A Five', luhnNpi('100300095'));
  const A5 = (await payAndActivate(five.op, 'in_rehearsalA5')).activate.business_id;
  const six = await startAdd('A Six', luhnNpi('100300096'), ['6 Sixth St', 'Austin', 'TX', '73301', '(555) 010-0166', 'Liberty']);
  const A6 = (await payAndActivate(six.op, 'in_rehearsalA6')).activate.business_id;

  // 4d. a store admin on the ADDED pharmacy (real invitation path), then checkpoint 1
  const inv3 = await as(OWNER_A, async () => (await one('select public.invitation_create($1,$2,$3,$4) r', [A3, 'admin-a3@rehearsal.invalid', 'admin', 'member'])).r);
  await as(ADMIN_A3, async () => (await one('select public.invitation_accept($1) r', [inv3.invitation.id])).r);
  const capture = async (name, viewers) => {
    const cp = {};
    for (const [v, user, business] of viewers) {
      const r72 = await refused(() => audit(user, business, 100, null, true)); const r71 = await refused(() => audit71(user, business, 100, null, true));
      // every page, joined: the unit test must see a viewer's whole history, not only the newest 100 rows
      const all = async (read) => { const first = await read(user, business, 100, null, true); const rows = [...first.rows]; let cur = rows.length === 100 ? Math.min(...ids(first)) : null;
        while (cur !== null) { const p = await read(user, business, 100, cur, true); rows.push(...p.rows); cur = p.rows.length === 100 ? Math.min(...ids(p)) : null; }
        return { ...first, rows }; };
      cp[v] = { v2: r72 ? { refused: r72 } : await all(audit), v1: r71 ? { refused: r71 } : await all(audit71) };
    }
    fixture.checkpoints[name] = cp; return cp;
  };
  const cp1 = await capture('cp1_before_period_end', [['ownerA', OWNER_A, A1], ['adminA2', ADMIN_A2, A2], ['adminA3', ADMIN_A3, A3], ['ownerB', OWNER_B, B1]]);

  // 4e. the real period-end removal of three pharmacies on the account's billing clock, then three paid re-adds (RB-1)
  const removal3 = await lifecycle('store_removal', A3);
  await lifecycle('store_removal', A5); await lifecycle('store_removal', A6);
  const subEnd = await period();
  await q("select public.billing_deployment_bind(public.billing_test_project_ref())");
  const after = new Date(new Date(subEnd.pe).getTime() + 3600_000).toISOString();
  await q('select public.billing_test_context_enable($1,$2,$3,$4)', [ACCT_A, 'cf-rehearsal', 'clock_rehearsal', after]);
  const finalize = (await svc('select public.store_removal_finalize($1) r', [A3])).r;
  for (const b of [A5, A6]) await svc('select public.store_removal_finalize($1) r', [b]);
  const gone = await one('select status, removal_effective_at is not null scheduled, ownership_ended_at is not null ended from public.businesses where id = $1', [A3]);
  check('period-end removal: the scheduler step marks the pharmacy removed at the stored cutoff and keeps the removal date', finalize === 'removed' && gone.status === 'removed' && gone.scheduled && gone.ended, { finalize, gone });
  const cp2 = await capture('cp2_after_period_end', [['ownerA', OWNER_A, A1], ['adminA3', ADMIN_A3, A3], ['ownerB', OWNER_B, B1]]);
  // a renewal is simulated by moving the mirrored period forward (labelled: no provider event exists here)
  await as('service_role', () => q("update public.subscriptions set current_period_start = current_period_end, current_period_end = current_period_end + interval '30 days' where account_id = $1", [ACCT_A]));
  // RB-1 (a): a re-add of a pharmacy that HAS stored details, with new details typed by the Owner: the new ones are kept
  const NEW3 = ['99 New St', 'Dallas', 'TX', '75201', '(555) 010-0199', 'Liberty'];
  const r3 = await reAdd(A3, luhnNpi('100300093'), 'A Three', NEW3, 'in_rehearsalA3b');
  const readd = r3.add;
  const asList = (row) => [row.address, row.city, row.state, row.zip, row.phone, row.s];
  check('paid re-add (database-level): the SAME pharmacy record returns, not a second record', r3.authz.outcome === 'authorized' && r3.act.activate.outcome === 'activated' && r3.same && r3.row.status === 'active' && r3.row.live, { steps: r3.act });
  check('RB-1 (a): re-add of a pharmacy WITH stored details: every detail the Owner typed is stored (nothing typed is dropped)', JSON.stringify(asList(r3.row)) === JSON.stringify(NEW3), { stored: asList(r3.row) });
  // RB-1 (b): a pharmacy that had NO stored details (added before details existed), re-added with details: it ends complete
  const before5 = asList(await one('select address, city, state, zip, phone, pharmacy_software_system s from public.businesses where id = $1', [A5]));
  const NEW5 = ['5 Fifth Ave', 'Houston', 'TX', '77001', '(555) 010-0155', 'RxWorks'];
  const r5 = await reAdd(A5, luhnNpi('100300095'), 'A Five', NEW5, 'in_rehearsalA5b');
  check('RB-1 (b): re-add of a pharmacy with NO stored details: it does not end as "Not provided"; the six typed values are stored', before5.every((v) => v === null) && r5.same && JSON.stringify(asList(r5.row)) === JSON.stringify(NEW5), { before: before5, after: asList(r5.row) });
  // RB-1 (c): a re-add from an older build that sends no details: the stored values are preserved, none overwritten with nothing
  const before6 = asList(await one('select address, city, state, zip, phone, pharmacy_software_system s from public.businesses where id = $1', [A6]));
  const r6 = await reAdd(A6, luhnNpi('100300096'), 'A Six', null, 'in_rehearsalA6b');
  check('RB-1 (c): re-add from an older build (no details sent): the stored details are preserved exactly', r6.same && before6.every((v) => v !== null) && JSON.stringify(asList(r6.row)) === JSON.stringify(before6), { stored: asList(r6.row) });
  check('RB-1: the Settings read shows the re-added pharmacies\' details to the Owner', (await as(OWNER_A, async () => (await one('select public.store_profile($1) r', [A5])).r)).address === '5 Fifth Ave'
    && (await as(OWNER_A, async () => (await one('select public.store_profile($1) r', [A3])).r)).address === '99 New St');
  const cp3 = await capture('cp3_after_readd', [['ownerA', OWNER_A, A1], ['ownerB', OWNER_B, B1]]);
  fixture.ids = { removal3, readd: readd.op, expired: expired.op, abandoned: abandoned.op, addA3: claim3.operation.id, addA4: old.op, A1, A2, A3, A4, A5, A6, B1, BX, lifecycleA2: life, checkout: co, transferAdd: bought.op };

  // ================= 5. checks on the audit read
  const v2 = cp1; const ownerPages = [cp1.ownerA.v2, cp2.ownerA.v2, cp3.ownerA.v2], adminPages = [cp1.adminA2.v2, cp1.adminA3.v2];
  check('detail_version 2 is reported to every viewer', [cp1.ownerA.v2, cp1.adminA2.v2, cp1.adminA3.v2, cp1.ownerB.v2].every((p) => p.detail_version === 2));
  // tenancy and scope
  const before = (p) => p.rows.filter((r) => Number(r.id) <= Number(mark));
  const first72 = { ownerA: await audit(OWNER_A, A1), adminA2: await audit(ADMIN_A2, A2), ownerB: await audit(OWNER_B, B1) };
  const sameIds = (a, b) => JSON.stringify(before(a).map((r) => r.id)) === JSON.stringify(before(b).map((r) => r.id));
  check('store admin scope: exactly the same ROWS as on 0071, same order (fields are checked separately below)', sameIds(real71.adminA2, first72.adminA2), { rows: before(first72.adminA2).length });
  check('owner B scope: exactly the same rows as on 0071 for everything written before the migrations, same order', sameIds(real71.ownerB, first72.ownerB));
  const pre = (p) => before(p).filter((r) => Number(r.id) <= Number(mark));
  const full72 = await audit(OWNER_A, A1, 100, null, false);
  const allOwner72 = []; { let cur = null; for (let i = 0; i < 40; i++) { const p = await audit(OWNER_A, A1, 100, cur, false); allOwner72.push(...p.rows); if (p.rows.length < 100) break; cur = Math.min(...ids(p)); } }
  const allOwner71 = []; { let cur = null; for (let i = 0; i < 40; i++) { const p = await audit71(OWNER_A, A1, 100, cur, false); allOwner71.push(...p.rows); if (p.rows.length < 100) break; cur = Math.min(...ids(p)); } }
  const lost = allOwner71.map((r) => Number(r.id)).filter((i) => !allOwner72.some((r) => Number(r.id) === i));
  const gained = allOwner72.filter((r) => !allOwner71.some((x) => Number(x.id) === Number(r.id)) && r.action !== 'read_page');
  const ownAccountBusinesses = (await q('select id from public.businesses where account_id = $1', [ACCT_A])).rows.map((r) => r.id);
  const notLive = [A4];   // at the end of the run: transferred away
  check('owner A scope: nothing lost; the only additions are this account\'s own pharmacy-less store operations and the rows of its own no-longer-live pharmacy records (R-1)', lost.length === 0 && gained.length > 0
    && gained.every((r) => (r.table_name === 'store_operations' && r.business_id === null) || notLive.includes(r.business_id)) && gained.every((r) => r.business_id === null || ownAccountBusinesses.includes(r.business_id)), { added: gained.length });
  // R-1 at the moment three pharmacies are removed (cp2): the Owner sees them, with the read that has 0072; not without it
  const ownerCp2 = cp2.ownerA.v2.rows, ownerCp2Old = cp2.ownerA.v1.rows;
  const removedRows = ownerCp2.filter((r) => r.table_name === 'businesses' && r.detail.status_to === 'removed');
  check('R-1: while removed, each pharmacy\'s "removed" row is visible to its Owner, once each; the 0071 read shows none of their rows', removedRows.length === 3 && new Set(removedRows.map((r) => r.business_id)).size === 3
    && [A3, A5, A6].every((b) => removedRows.some((r) => r.business_id === b)) && !ownerCp2Old.some((r) => [A3, A5, A6].includes(r.business_id)), { removedRows: removedRows.length });
  check('R-1: the early steps of the add that created a removed pharmacy AND its outcome row are in view together', ownerCp2.some((r) => r.table_name === 'store_operations' && r.row_id === claim3.operation.id && r.business_id === null)
    && ownerCp2.some((r) => r.table_name === 'store_operations' && r.row_id === claim3.operation.id && r.detail.state_to === 'activated'));
  // R-1 and transfers: neither side gains the other's events
  const ownerAEnd = allOwner72, ownerBEnd = []; { let cur = null; for (let i = 0; i < 40; i++) { const p = await audit(OWNER_B, B1, 100, cur, false); ownerBEnd.push(...p.rows); if (p.rows.length < 100) break; cur = Math.min(...ids(p)); } }
  const bBusinesses = (await q('select id from public.businesses where account_id = $1', [ACCT_B])).rows.map((r) => r.id);
  check('transfer and R-1: the former Owner (A) sees the old record\'s history, including the hand-over, and NO row of the buyer\'s new record or account', ownerAEnd.some((r) => r.business_id === A4 && r.detail?.status_to === 'transferred')
    && !ownerAEnd.some((r) => bBusinesses.includes(r.business_id)) && !ownerAEnd.some((r) => r.row_id === bought.op) && !JSON.stringify(ownerAEnd).includes('7 Buyer Ave'), { rowsOfOldRecord: ownerAEnd.filter((r) => r.business_id === A4).length });
  check('transfer and R-1: the new Owner (B) sees the new record\'s rows and NO row of the seller\'s old record or account', ownerBEnd.some((r) => r.business_id === BX) && !ownerBEnd.some((r) => ownAccountBusinesses.includes(r.business_id))
    && ownerBEnd.every((r) => r.business_id === null || bBusinesses.includes(r.business_id)) && !ownerBEnd.some((r) => r.table_name === 'store_operations' && r.business_id === null && r.row_id !== bought.op), { rowsOfNewRecord: ownerBEnd.filter((r) => r.business_id === BX).length });
  check('transfer: calling the audit THROUGH the old record is refused for everyone, the former Owner included (entry is by a live pharmacy only)', (await refused(() => audit(OWNER_A, A4))) === '42501' && (await refused(() => audit(OWNER_B, A4))) === '42501');
  check('R-1 does not widen a store admin: the admin of A Two still sees only A Two\'s rows, and none of a removed or transferred pharmacy', (await audit(ADMIN_A2, A2, 100, null, true)).rows.every((r) => r.business_id === A2));
  const restored = cp3.ownerA.v2.rows.find((r) => r.table_name === 'businesses' && r.business_id === A3 && r.detail.status_from === 'removed' && r.detail.status_to === 'active');
  check('the restored pharmacy\'s own row is marked via_operation (same transaction as the re-add outcome) and carries no requester', restored?.detail.via_operation === true && restored?.requester === null);
  check('the abandoned and the scheduler-expired Add pharmacy are now reachable by their owner', [abandoned.op, expired.op].every((o) => gained.some((r) => r.row_id === o && r.detail.state_to === 'expired_unpaid')));
  check('no other viewer sees a pharmacy-less operation of account A: owner B sees only the early steps of its OWN add; store admins see none', ![...cp1.ownerB.v2.rows, ...cp3.ownerB.v2.rows].some((r) => r.table_name === 'store_operations' && r.business_id === null && r.row_id !== bought.op)
    && !adminPages.flatMap((p) => p.rows).some((r) => r.table_name === 'store_operations' && r.business_id === null));
  check('owner B sees no row of account A', [cp1.ownerB.v2, cp2.ownerB.v2, cp3.ownerB.v2].every((p) => p.rows.every((r) => r.business_id === B1 || r.business_id === BX || r.business_id === null) && !JSON.stringify(p.rows).includes('rehearsalA')));
  check('refusals unchanged: foreign owner, a store admin on another pharmacy, a member, and anon (all 42501)', (await refused(() => audit(FOREIGN, A2))) === '42501' && (await refused(() => audit(ADMIN_A2, B1))) === '42501'
    && (await refused(() => audit(ADMIN_A2, A1))) === '42501' && (await refused(() => audit(MEMBER_A, A1))) === '42501' && (await refused(() => audit('anon', A1))) === '42501');
  check('a store admin whose pharmacy was removed at the period end is refused, with and without 0072', cp2.adminA3.v2.refused === '42501' && cp2.adminA3.v1.refused === '42501');
  check('privileges: anon cannot execute admin_audit; signed-in users cannot execute audit_detail', (await one("select has_function_privilege('anon','public.admin_audit(uuid,integer,bigint,boolean)','EXECUTE') a, has_function_privilege('authenticated','public.audit_detail(text,text,jsonb,jsonb)','EXECUTE') b")).a === false
    && (await one("select has_function_privilege('authenticated','public.audit_detail(text,text,jsonb,jsonb)','EXECUTE') b")).b === false);
  // ordering and paging
  const big = await audit(OWNER_A, A1, 100, null, true);
  check('newest first', JSON.stringify(ids(big)) === JSON.stringify([...ids(big)].sort((x, y) => y - x)));
  const paged = []; let cursor = null;
  for (let i = 0; i < 80; i++) { const p = await audit(OWNER_A, A1, 7, cursor, true); paged.push(...p.rows.filter((r) => Number(r.id) <= Number(big.rows[0].id))); if (p.rows.length < 7) break; cursor = Math.min(...ids(p)); }
  const bigAll = []; { let cur = null; for (let i = 0; i < 40; i++) { const p = await audit(OWNER_A, A1, 100, cur, true); bigAll.push(...p.rows.filter((r) => Number(r.id) <= Number(big.rows[0].id))); if (p.rows.length < 100) break; cur = Math.min(...ids(p)); } }
  check('paging by p_before (pages of 7) returns every row once, in the same order as pages of 100', JSON.stringify(paged.map((r) => Number(r.id))) === JSON.stringify(bigAll.map((r) => Number(r.id))), { rows: bigAll.length });
  check('limits are still enforced (0 and 101 refused with 22023)', (await refused(() => audit(OWNER_A, A1, 0))) === '22023' && (await refused(() => audit(OWNER_A, A1, 101))) === '22023');

  // exact returned fields per viewer (EC-7, D-11)
  const ADMIN_ALLOWED = { store_invitations: ['email', 'reason', 'role', 'sent', 'status_from', 'status_to'], user_businesses: ['person_email', 'person_name', 'role_from', 'role_to', 'user_id'],
    businesses: ['removal_changed', 'removal_from', 'removal_to', 'status_from', 'status_to', 'store', 'via_operation'], store_operations: ['effective_at', 'kind', 'state_from', 'state_to', 'store'], checkout_operations: [], audit_logs: [], user_data: [], report_files: [] };
  const adminKeys = keysByTable(adminPages), ownerKeys = keysByTable(ownerPages), admin71Keys = keysByTable([cp1.adminA2.v1, cp1.adminA3.v1]);
  const adminStray = Object.entries(adminKeys).flatMap(([t, ks]) => ks.filter((k) => !(ADMIN_ALLOWED[t] ?? []).includes(k)).map((k) => `${t}.${k}`));
  check('STORE ADMIN: every detail field returned is on the ruled list; none of error, requested_by, invited_by or any checkout field', adminStray.length === 0, { adminKeys, stray: adminStray });
  const newForAdmin = Object.entries(adminKeys).flatMap(([t, ks]) => ks.filter((k) => !(admin71Keys[t] ?? []).includes(k)).map((k) => `${t}.${k}`)).sort();
  check('STORE ADMIN: the only detail fields added by 0072 are the cutoff on store operations and the via_operation mark', JSON.stringify(newForAdmin) === JSON.stringify(['businesses.via_operation', 'store_operations.effective_at']), { newForAdmin });
  const adminRows = adminPages.flatMap((p) => p.rows);
  check('STORE ADMIN: a requester is given by name only; the email is null on every row', adminRows.some((r) => r.requester) && adminRows.every((r) => !r.requester || (r.requester.email === null && Object.keys(r.requester).sort().join() === 'email,name')));
  check('STORE ADMIN: the owner\'s email appears nowhere in a requester, and no provider id, key or billing code anywhere', !JSON.stringify(adminRows.map((r) => r.requester)).includes('@') && !JSON.stringify(adminRows.map((r) => r.detail)).match(/cus_|sub_|in_rehearsal|rehearsal_intent|deadline_passed|abandoned|payment_/));
  const adminCheckout = (await audit(NEW_ADMIN, A1, 100, null, false)).rows;
  check('STORE ADMIN: top-level fields are the 0071 fields plus requester', JSON.stringify(rowKeys(adminPages)) === JSON.stringify(['action', 'actor', 'actor_kind', 'actor_user_id', 'business_id', 'context', 'detail', 'id', 'occurred_at', 'requester', 'row_id', 'table_name']), { rowKeys: rowKeys(adminPages) });
  // registration checkout rows inside a store admin's scope: make B One's owner appoint a store admin and read as them
  const invB = await as(OWNER_B, async () => (await one('select public.invitation_create($1,$2,$3,$4) r', [B1, 'new-admin@rehearsal.invalid', 'admin', 'member'])).r);
  await as(NEW_ADMIN, async () => (await one('select public.invitation_accept($1) r', [invB.invitation.id])).r);
  const adminB = { v2: await audit(NEW_ADMIN, B1, 100, null, false), v1: await audit71(NEW_ADMIN, B1, 100, null, false) };
  fixture.checkpoints.cp3_after_readd.adminB1 = adminB;
  const coAdmin = adminB.v2.rows.filter((r) => r.table_name === 'checkout_operations'), coAdmin71 = adminB.v1.rows.filter((r) => r.table_name === 'checkout_operations');
  const upToMark = (rows) => rows.filter((r) => Number(r.id) <= Number(mark));
  check('R-2: registration checkout rows are no longer returned to a store admin at all (the 0071 read returned 5 for the first pharmacy); every other row is the same, in the same order', coAdmin.length === 0 && coAdmin71.length === 5
    && JSON.stringify(upToMark(adminB.v2.rows).map((r) => r.id)) === JSON.stringify(upToMark(adminB.v1.rows).filter((r) => r.table_name !== 'checkout_operations').map((r) => r.id)), { before: coAdmin71.length, after: coAdmin.length });
  const addedForAdmin = adminB.v2.rows.filter((r) => r.table_name === 'businesses' && r.action === 'insert' && r.business_id === B1);
  check('R-2: the store admin of the first pharmacy still gets its "Pharmacy added" row, unmarked, so it stays the listed event', addedForAdmin.length === 1 && addedForAdmin[0].detail.via_operation === undefined);
  const ownerBCheckout = cp3.ownerB.v2.rows.filter((r) => r.table_name === 'checkout_operations');
  check('R-2: the Owner\'s view of the same checkout rows is unchanged: five rows, with status and requester', ownerBCheckout.length === 5 && ownerBCheckout.some((r) => r.detail.status_to === 'provisioned') && ownerBCheckout.every((r) => r.requester?.name === 'Bo Owner'));
  check('R-2: nothing was deleted: the five checkout rows are still stored', (await one("select count(*)::int n from public.audit_logs where table_name = 'checkout_operations' and business_id = $1", [B1])).n === 5);
  check('OWNER: receives the requester name and email, the error code and the checkout status', ownerKeys.store_operations.includes('error') && ownerKeys.store_operations.includes('requested_by') && cp1.ownerB.v2.rows.some((r) => r.table_name === 'checkout_operations' && r.detail.status_to === 'provisioned' && r.requester?.email === 'owner-b@rehearsal.invalid'), { ownerKeys });
  const OWNER_ALLOWED = new Set(['email', 'role', 'status_from', 'status_to', 'reason', 'sent', 'invited_by', 'user_id', 'role_from', 'role_to', 'person_name', 'person_email', 'store', 'removal_from', 'removal_to', 'removal_changed', 'via_operation',
    'cancel_from', 'cancel_to', 'quantity_from', 'quantity_to', 'kind', 'state_from', 'state_to', 'requested_by', 'effective_at', 'error']);
  const everything = [...ownerPages, ...adminPages, cp1.ownerB.v2, cp3.ownerB.v2, adminB.v2].flatMap((p) => p.rows);
  const stray = [...new Set(everything.flatMap((r) => Object.keys(r.detail ?? {})).filter((k) => !OWNER_ALLOWED.has(k)))];
  check('ANY VIEWER: only whitelisted detail fields; no stored row, key, URL or provider id', stray.length === 0 && !JSON.stringify(everything).match(/cus_rehearsal|sub_rehearsal|rehearsal_intent|rehearsal_checkout|hosted_invoice|in_rehearsal/), { stray });
  receipt.fieldsByViewer = { owner: { rowKeys: rowKeys(ownerPages), detail: ownerKeys }, storeAdmin: { rowKeys: rowKeys(adminPages), detail: adminKeys }, storeAdminOn0071: { rowKeys: rowKeys([cp1.adminA2.v1, cp1.adminA3.v1]), detail: admin71Keys } };

  // actor and requester
  const opRows = allOwner72.filter((r) => r.table_name === 'store_operations');
  check('OWNER: every store-operation row names the requesting owner from its own stored column, and its writer is still the system', opRows.length > 0 && opRows.every((r) => r.requester?.name === 'Olive Owner' && r.detail.requested_by === OWNER_A && r.actor === null && r.actor_kind === 'system'), { rows: opRows.length });
  const pharm = allOwner72.filter((r) => r.table_name === 'businesses');
  check('pharmacy rows never carry a requester', pharm.length > 0 && pharm.every((r) => r.requester === null));
  const accepted = allOwner72.find((r) => r.table_name === 'store_invitations' && r.detail.status_to === 'accepted' && r.business_id === A1);
  check('accepted invitation: actor is the person who accepted; requester is the inviter recorded on the invitation', accepted?.actor?.email === 'new-admin@rehearsal.invalid' && accepted?.requester?.name === 'Olive Owner' && accepted?.detail.invited_by === OWNER_A);
  const handover = allOwner72.find((r) => r.table_name === 'user_businesses' && r.business_id === A1 && r.detail.role_from === 'admin' && r.detail.role_to === 'member');
  check('delegation row: actor is the accepting person and NO requester is attached, because the membership row records none', handover?.actor?.email === 'new-admin@rehearsal.invalid' && handover?.requester === null && handover?.detail.user_id === OWNER_A);

  // ================= own profile name (0074)
  const others = () => one("select md5(string_agg(p.id::text || coalesce(p.full_name,'~') || coalesce(p.email,'~'), '|' order by p.id)) s from public.profiles p where p.id <> $1", [MEMBER_A]);
  const othersBefore = (await others()).s;
  const named = await as(MEMBER_A, async () => (await one('select public.profile_set_own_name($1) r', ['  Mia   Member '])).r);
  check('own name: saved trimmed and collapsed on the caller\'s own row; every other profile is byte-identical', named.name === 'Mia Member' && (await one('select full_name from public.profiles where id = $1', [MEMBER_A])).full_name === 'Mia Member' && (await others()).s === othersBefore);
  check('own name: empty, over 80 characters and control characters are refused (22023)', (await refused(() => as(MEMBER_A, () => q('select public.profile_set_own_name($1)', ['   '])))) === '22023' && (await refused(() => as(MEMBER_A, () => q('select public.profile_set_own_name($1)', ['N'.repeat(81)])))) === '22023'
    && (await refused(() => as(MEMBER_A, () => q('select public.profile_set_own_name($1)', ['Mia\tMember\u0007'])))) !== null);
  check('own name: anon is refused (42501)', (await refused(() => as('anon', () => q('select public.profile_set_own_name($1)', ['x'])))) === '42501');
  const created = await as(NO_PROFILE, async () => (await one('select public.profile_set_own_name($1) r', ['Nora Noprofile'])).r);
  check('own name: a person with no profile row gets one, with the email Auth holds for them', created.name === 'Nora Noprofile' && JSON.stringify(await one('select full_name, email from public.profiles where id = $1', [NO_PROFILE])) === JSON.stringify({ full_name: 'Nora Noprofile', email: 'no-profile@rehearsal.invalid' }));
  const direct = await as(MEMBER_A, async () => (await q("update public.profiles set full_name = 'Hacked' where id = $1", [OWNER_A])).rowCount);
  check('cross-user refusal: a direct write to another person\'s profile changes no row, and the name is unchanged', direct === 0 && (await one('select full_name from public.profiles where id = $1', [OWNER_A])).full_name === 'Olive Owner');
  check('own name: email, roles and memberships are untouched by saving a name', (await one('select email from auth.users where id = $1', [MEMBER_A])).email === 'member-a@rehearsal.invalid' && (await one('select count(*)::int n from public.user_businesses where user_id = $1', [MEMBER_A])).n === 2);
  // RB-5a, AFTER 0074: direct writes to one's OWN row, around the function
  const SUPER = 'dddddddd-0000-4000-8000-000000000007';
  await q(`insert into auth.users (id, email, aud, role, instance_id, email_confirmed_at, created_at, updated_at) values ($1,'super@rehearsal.invalid','authenticated','authenticated','00000000-0000-0000-0000-000000000000', now(), now(), now()) on conflict (id) do nothing`, [SUPER]);
  await q(`insert into public.profiles (id, full_name, email) values ($1, 'Sue Super', 'super@rehearsal.invalid') on conflict (id) do nothing`, [SUPER]);
  await q(`insert into public.user_roles (user_id, role) values ($1, 'superadmin') on conflict do nothing`, [SUPER]);
  await q(`update public.user_roles set role = 'superadmin' where user_id = $1`, [SUPER]);   // the sign-up trigger may have created the row as a member
  const direct1 = (sql, params, user = MEMBER_A) => refused(() => as(user, () => q(sql, params)));
  const ownRow = () => one('select full_name, email from public.profiles where id = $1', [MEMBER_A]);
  const ownBefore = JSON.stringify(await ownRow());
  const emailWrite = await direct1("update public.profiles set email = 'spoofed@rehearsal.invalid' where id = $1", [MEMBER_A]);
  const idWrite = await direct1('update public.profiles set id = $2 where id = $1', [MEMBER_A, 'dddddddd-0000-4000-8000-0000000000ff']);
  const longName = await direct1("update public.profiles set full_name = repeat('X', 81) where id = $1", [MEMBER_A]);
  const controlName = await direct1("update public.profiles set full_name = E'Mia\\x07Member' where id = $1", [MEMBER_A]);
  const emptyName = await direct1("update public.profiles set full_name = '   ' where id = $1", [MEMBER_A]);
  const nullName = await direct1('update public.profiles set full_name = null where id = $1', [MEMBER_A]);
  check('RB-5a: a direct write of EMAIL (or id) to one\'s own profile row is refused (42501); the row is unchanged', emailWrite === '42501' && idWrite === '42501' && JSON.stringify(await ownRow()) === ownBefore, { emailWrite, idWrite });
  check('RB-5a: a direct write of FULL_NAME to one\'s own row cannot bypass the name rule: 81 characters, a control character, blank and null are each refused (22023)', [longName, controlName, emptyName, nullName].every((c) => c === '22023') && JSON.stringify(await ownRow()) === ownBefore, { longName, controlName, emptyName, nullName });
  const othersNow = (await others()).s;
  const validDirect = await as(MEMBER_A, async () => (await q("update public.profiles set full_name = 'Mia M. Member' where id = $1", [MEMBER_A])).rowCount);
  check('RB-5a: a direct own-row write of a VALID name is still allowed (existing behaviour kept), and changes only that person\'s row', validDirect === 1 && (await ownRow()).full_name === 'Mia M. Member' && (await others()).s === othersNow);
  const superEmail = await as(SUPER, async () => (await q("update public.profiles set email = 'member-a@rehearsal.invalid' where id = $1", [MEMBER_A])).rowCount);
  const svcEmail = await as('service_role', async () => (await q("update public.profiles set email = 'member-a@rehearsal.invalid' where id = $1", [MEMBER_A])).rowCount).catch((e) => e.code);
  check('RB-5a: unrelated authorized behaviour is preserved: a superadmin may still edit a profile under the existing policy, and the trigger does not restrict a non-customer session', superEmail === 1, { superadminRows: superEmail, serviceRole: svcEmail });
  check('RB-5a: a superadmin\'s name edits obey the same name rule', (await direct1("update public.profiles set full_name = repeat('X', 81) where id = $1", [MEMBER_A], SUPER)) === '22023');
  await q(`insert into auth.users (id, email, aud, role, instance_id, raw_user_meta_data, created_at, updated_at) values ('dddddddd-0000-4000-8000-000000000008','signup@rehearsal.invalid','authenticated','authenticated','00000000-0000-0000-0000-000000000000','{"full_name":"Sam Signup"}', now(), now()) on conflict (id) do nothing`);
  const signup = await one("select full_name, email from public.profiles where id = 'dddddddd-0000-4000-8000-000000000008'");
  receipt.signupTriggerProfile = signup ?? 'no sign-up trigger on this local database (not checked)';
  if (signup) check('RB-5a: sign-up still creates the profile row (the guard is on updates by customer sessions only)', signup.email === 'signup@rehearsal.invalid');
  receipt.profilesAccess = { ...(receipt.profilesAccess ?? {}), triggersAfter: (await q("select tgname from pg_trigger where tgrelid = 'public.profiles'::regclass and not tgisinternal order by 1")).rows.map((r) => r.tgname) };
  // RB-5c: is a rename recorded, and how do past rows read afterwards?
  const auditCount = async () => (await one('select count(*)::int n from public.audit_logs')).n;
  const n0 = await auditCount();
  const pastRow = () => audit(OWNER_A, A1, 100, null, false).then((p) => p.rows.find((r) => r.table_name === 'store_invitations' && r.detail.status_to === 'accepted' && r.business_id === A1));
  const readBefore = (await pastRow())?.requester?.name; const n1 = await auditCount();
  await as(OWNER_A, async () => (await one('select public.profile_set_own_name($1) r', ['Olivia Renamed'])).r);
  const n2 = await auditCount();
  const readAfter = (await pastRow())?.requester?.name;
  check('RB-5c (behaviour, stated): a rename writes NO audit row, and past rows then read with the NEW name, because names are looked up when the page is read', n2 === n1 && readBefore === 'Olive Owner' && readAfter === 'Olivia Renamed', { auditRowsAddedByRename: n2 - n1, pastRowReadBefore: readBefore, pastRowReadAfter: readAfter });
  await as(OWNER_A, async () => (await one('select public.profile_set_own_name($1) r', ['Olive Owner'])).r);
  void n0;
  const namedInAudit = (await audit(OWNER_A, A1, 100, null, false)).rows.length >= 0;
  check('the audit read still answers after a name change', namedInAudit);

  // ================= the dispatch claim's attempt numbers (EC-1)
  const invM = await as(OWNER_A, async () => (await one('select public.invitation_create($1,$2,$3,$4) r', [A1, 'claim-probe@rehearsal.invalid', 'member', null])).r);
  const claim = () => svc('select public.invitation_dispatch_claim($1) r', [invM.invitation.id]).then((x) => x.r);
  const c1 = await claim(); const tooSoon = await claim();
  let c2 = null;
  if (!args.includes('--skip-wait')) { await new Promise((r) => setTimeout(r, 61_000)); c2 = await claim(); }
  fixture.dispatchClaims = { invitationId: invM.invitation.id, first: c1, immediateSecond: tooSoon, afterSixtySeconds: c2 };
  check('dispatch claim (0064, unchanged): the first claim returns attempt 1; an immediate second is refused too_soon and returns no attempt', c1.attempt === 1 && c1.attempts_remaining === 4 && tooSoon.error === 'too_soon' && tooSoon.attempt === undefined, { c1, tooSoon });
  if (c2) check('dispatch claim: after 60 seconds the second send is attempt 2, so the two sends have two different mail keys', c2.attempt === 2 && c2.attempts_remaining === 3 && `invitation/${invM.invitation.id}/${c1.attempt}` !== `invitation/${invM.invitation.id}/${c2.attempt}`, { c2 });
  else check('dispatch claim: the 61-second second send was SKIPPED (--skip-wait)', false);

  receipt.counts = { historyRowsAtMark: historyAfter.n, ownerA_all: allOwner72.length, adminA2: cp1.adminA2.v2.rows.length, adminA3: cp1.adminA3.v2.rows.length, ownerB: cp3.ownerB.v2.rows.length };
  void v2; void pre; void full72; void adminCheckout;
} catch (e) {
  check('rehearsal ran to the end', false, String(e.message).slice(0, 500));
} finally {
  await client.end().catch(() => {});
  receipt.finishedAt = new Date().toISOString();
  receipt.checks = checks; receipt.passed = checks.filter((c) => c.ok).length; receipt.failed = checks.filter((c) => !c.ok).length;
  receipt.status = receipt.failed === 0 && checks.length > 0 ? 'PASS' : 'FAIL';
  if (arg('--fixture')) writeFileSync(arg('--fixture'), JSON.stringify(fixture, null, 1));
  console.log(JSON.stringify(receipt, null, 1));
  if (receipt.status !== 'PASS') process.exitCode = 1;
}
