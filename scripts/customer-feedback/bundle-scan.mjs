#!/usr/bin/env node
// Customer feedback repair (EC-12) — browser-bundle scan for an ALREADY BUILT app. No install, no build, no network.
//
//   node scripts/customer-feedback/bundle-scan.mjs --self-test
//   node scripts/customer-feedback/bundle-scan.mjs --app ob|pp --static <path to .next/static> [--plant]
//
// It reads every file the browser can download (.next/static) and fails if any contains a server-only fact: a canary
// secret value, a secret NAME, a privileged SQL function, a provider host, or the link-minting call. Build the app with
// the canary values below as its server secrets, so a leaked VALUE is visible too.
//
// The rule set is the APBM-007B one (Portal scripts/apbm007b/build-check.mjs) plus the names this repair introduced.
// The single documented exception is UNCHANGED and is not a count that was raised: in OwedBook, at most ONE browser file
// may contain the text `generateLink`, and only if that file is recognisably the auth library (it also contains
// `inviteUserByEmail`); the browser Supabase client ships that class. A second file, any file that is not the library, or
// any hit at all in Account & Billing fails. Our own modules that call generateLink (src/server/handoff.ts and
// src/server/invitationMail.ts) are server modules: they must not appear in a browser file at all, and the source-level
// test src/__tests__/customer-feedback/server-boundary.test.ts names them as the only allowed callers.
//
// --plant copies the given static folder to a temporary folder, adds three browser files that break the rule, and shows
// the scan failing on exactly those. The real build is not modified.
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';

export const CANARY = { SUPABASE_SECRET_KEY: 'SERVERKEY_CANARY_7f3a9', STRIPE_SECRET_KEY: 'sk_test_CANARY7f3a9', STRIPE_WEBHOOK_SECRET: 'whsec_CANARY7f3a9', RESEND_API_KEY: 're_CANARY7f3a9_x' };
export const PATTERNS = ['SERVERKEY_CANARY', 'sk_test_CANARY', 'whsec_CANARY', 're_CANARY7f3a9', 'SUPABASE_SECRET_KEY', 'STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET', 'RESEND_API_KEY',
  'MAIL_ALLOWLIST', 'handoff_issue', 'handoff_claim', 'provision_paid_registration', 'store_add_activate', 'store_operation_claim', 'invitation_dispatch_claim', 'notice_claim',
  'owner_replace', 'billing_test_context_enable', 'billing_deployment_bind', 'generateLink', 'createAdminClient', 'api.stripe.com', 'api.resend.com',
  // added by this repair
  'INVITATION_TRANSPORT', 'INVITATION_EMAIL_FROM', 'store_quote_set_details', 'store_profile_support_correct', 'setInvitationSenderForTests', 'invitation/'];
const LIBRARY_EXCEPTION = { ob: { generateLink: { maxFiles: 1, mustAlsoContain: 'inviteUserByEmail' } } };

const files = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? files(p) : [p]; });
export function scan(dir) {
  const hits = {};
  for (const f of files(dir)) { const t = readFileSync(f, 'latin1'); for (const p of PATTERNS) if (t.includes(p)) (hits[p] ??= []).push(relative(dir, f)); }
  return hits;
}
export function classify(app, dir, hits) {
  const unexpected = {}, excused = {};
  for (const [p, list] of Object.entries(hits)) {
    const ex = LIBRARY_EXCEPTION[app]?.[p];
    const ok = ex && list.length <= ex.maxFiles && list.every((f) => readFileSync(join(dir, f), 'latin1').includes(ex.mustAlsoContain));
    (ok ? excused : unexpected)[p] = list;
  }
  return { unexpected, excused };
}
const run = (app, dir) => { const hits = scan(dir); const c = classify(app, dir, hits); return { files: files(dir).length, clean: Object.keys(c.unexpected).length === 0, unexpected: c.unexpected, excused: c.excused }; };

const args = process.argv.slice(2);
const arg = (n) => { const i = args.indexOf(n); return i < 0 ? undefined : args[i + 1]; };
if (!args.length || args.includes('--help')) { console.log(readFileSync(new URL(import.meta.url)).toString().split('\n').filter((l) => l.startsWith('//')).map((l) => l.slice(3)).join('\n')); process.exit(0); }

if (args.includes('--self-test')) {
  const base = mkdtempSync(join(tmpdir(), 'cf-scan-selftest-'));
  const mk = (name, entries) => { mkdirSync(join(base, name), { recursive: true }); for (const [f, text] of Object.entries(entries)) writeFileSync(join(base, name, f), text); return join(base, name); };
  const library = 'class GoTrueAdminApi{async generateLink(e){} async inviteUserByEmail(e){}}';
  const results = {
    every_pattern_in_a_browser_file_is_caught: (() => { const d = mk('poison', Object.fromEntries(PATTERNS.map((p, i) => [`chunk-${i}.js`, `var x="${p}";`]))); const r = run('pp', d); return PATTERNS.every((p) => r.unexpected[p]?.length === 1); })(),
    public_text_only_is_clean: run('ob', mk('clean', { 'chunk.js': 'var x="public text only";' })).clean,
    ob_one_library_file_is_the_only_excuse: (() => { const r = run('ob', mk('lib', { 'lib.js': library })); return r.clean && r.excused.generateLink?.length === 1; })(),
    pp_library_file_is_not_excused: !run('pp', mk('lib-pp', { 'lib.js': library })).clean,
    ob_a_second_file_is_not_excused_even_beside_the_library: (() => { const r = run('ob', mk('two', { 'lib.js': library, 'our-code.js': 'admin().auth.admin.generateLink({type:"magiclink"})' })); return !r.clean && r.unexpected.generateLink?.length === 2; })(),
    ob_a_single_non_library_file_is_not_excused: !run('ob', mk('ours', { 'our-code.js': 'admin().auth.admin.generateLink({type:"magiclink"})' })).clean,
    ob_the_library_excuse_covers_nothing_else: (() => { const r = run('ob', mk('mixed', { 'lib.js': `${library};fetch("https://api.resend.com/emails",{headers:{Authorization:"Bearer "+process.env.RESEND_API_KEY}})` })); return !r.clean && !!r.unexpected['api.resend.com'] && !!r.unexpected.RESEND_API_KEY; })(),
  };
  rmSync(base, { recursive: true, force: true });
  const ok = Object.values(results).every(Boolean);
  console.log(JSON.stringify({ self_test: ok ? 'PASS' : 'FAIL', patterns: PATTERNS.length, results }, null, 1));
  process.exit(ok ? 0 : 1);
}

const app = arg('--app'), dir = arg('--static');
if (!['ob', 'pp'].includes(app) || !dir) { console.error('FAIL-CLOSED: --app ob|pp and --static <.next/static> are required'); process.exit(2); }
const real = run(app, dir);
const report = { app, static: dir, browser_files: real.files, patterns: PATTERNS.length, clean: real.clean, unexpected: real.unexpected, excused_library_file: real.excused };
if (args.includes('--plant')) {
  const copy = mkdtempSync(join(tmpdir(), 'cf-scan-plant-'));
  cpSync(dir, copy, { recursive: true });
  mkdirSync(join(copy, 'chunks'), { recursive: true });
  writeFileSync(join(copy, 'chunks', 'PLANTED-invitation-mail.js'), 'async function send(){return fetch("https://api.resend.com/emails",{headers:{Authorization:"Bearer "+process.env.RESEND_API_KEY}})}');
  writeFileSync(join(copy, 'chunks', 'PLANTED-third-module.js'), 'export const mint=(a,e)=>a.auth.admin.generateLink({type:"magiclink",email:e})');
  writeFileSync(join(copy, 'chunks', 'PLANTED-leaked-value.js'), `var k="${CANARY.RESEND_API_KEY}"`);
  const planted = run(app, copy);
  rmSync(copy, { recursive: true, force: true });
  const caught = [...new Set(Object.values(planted.unexpected).flat())].filter((f) => f.includes('PLANTED-')).sort();
  report.planted = { added: ['chunks/PLANTED-invitation-mail.js', 'chunks/PLANTED-leaked-value.js', 'chunks/PLANTED-third-module.js'], clean: planted.clean, caught_files: caught, unexpected: planted.unexpected };
  report.planted_violations_caught = !planted.clean && caught.length === 3 && !!planted.unexpected.generateLink && !!planted.unexpected['api.resend.com'] && !!planted.unexpected.re_CANARY7f3a9;
}
console.log(JSON.stringify(report, null, 1));
process.exit(report.clean && (report.planted_violations_caught ?? true) ? 0 : 1);
