# Recovery State

> **3-second recovery doc.** Open this first after any crash or new session.
> Updated after every plan completion. If this file is stale, the session log in
> `agent_docs/SESSIONS/` is the fallback source of truth.

## ▶ CUSTOMER_FEEDBACK_RWO_01 — GATE D PASS WITH FOLLOW-UP; ENGINEERING CLOSEOUT RECORDS WRITTEN (updated 2026-12-05, Asia/Dhaka) — read this first
- **Last action:**
  - The Engineer wrote the closeout records, records only.
  - The Gate D sheet is installed byte for byte in `agent_docs/ACTIONS/CUSTOMER_FEEDBACK_RWO_01/` (SHA-256 `d2688dfb…179c05ad`).
  - The closeout entry is in that folder's `JOURNAL.md`, and `README.md` is updated.
  - The DEV apply receipts for 0072–0074 were verified: three migrations committed, ledger 74, 108 functions, every preservation comparison equal. The QA Lead accepted these as the closeout confirmation.
- **Running on alpha:** OwedBook `2c1ee17bacd5b8adb130997b50bf54288190acae` (invitation transport `dedicated`), Account & Billing `fabfaea11d73a418d010aa19c555dca3fd7677c4`. Source: the QA Lead's build-information reads of 5 December. Revision names, times and deploy commands are unverified.
- **Standing warning:** a plain OwedBook deploy clears the dedicated invitation settings until the deploy file carries them. After every OwedBook deploy, reapply the settings step and read the build information.
- **Pending:**
  - The QA Executor installs the verdict, the Gate Q certificate and Amendment 01.
  - Then the Director makes the closeout commit on `qa/customer-feedback-01` in each repository. Its receipts, records and session and response files are uncommitted.
  - The `main` route differs between Amendment 01 and verdict revision 2 §6 item 6; that is the Director's decision.
  - Follow-ups open: GD-1 to GD-4, GD-6, T1-F-03, W-D1, R-2, L-1, N-1, P-1, P-3. GD-2 holds before any real customer data.
- **Session file:** `agent_docs/SESSIONS/session_2026-12-05.md`. Return: `~/Downloads/CUSTOMER_FEEDBACK_RWO_01_CLOSEOUT_ENGINEER.md`.
- **Note:** the blocks below are history and were not changed.

**Last updated:** 2026-11-24 07:52 — **Session opened and closed here with no work done; ABM007_FINAL engineering starts from the Portal repository** · `abm007-final` @ `9597699` (OwedBook, no commits of its own), `cb4decd` (Portal) · External handoff ready **NO**
**State:** nothing changed in the product. The canonical module pack is in the Portal at `cyph-payment-portal-dev-v1/agent_docs/ACTIONS/ABM007_FINAL/` (entry: `ABM_ENTRY.md`); this repository holds only the pointer `agent_docs/ACTIONS/ABM007_FINAL/README.md`. Work for this repository is listed in the pack's `CONTRACTS/NO_BREAK_AND_PATHS.md` section 2. The pack has not been read by Claudy yet.
**Next step:** Tony opens a session in the Portal repository; the engineer reads `ABM_ENTRY.md` there. Nothing is pending approval. Uncommitted here: `RECOVERY.md`, `CHANGELOG.md`, `agent_docs/SESSIONS/session_2026-11-23.md`, `agent_docs/SESSIONS/session_2026-11-24.md`, and the untracked pointer `agent_docs/ACTIONS/ABM007_FINAL/README.md`.
**Record:** session `agent_docs/SESSIONS/session_2026-11-24.md`.

**Prior block (2026-11-23 15:31):** **Last updated:** 2026-11-23 15:31 — **ABM007_FINAL pre-ABM reconnaissance DELIVERED (read-only; no product change in either repo)** · `abm007-final` @ `9597699` (OwedBook), `cb4decd` (Portal) · External handoff ready **NO**
**Result:** consolidated report, command-evidence appendix, index and ZIP in `/home/moose/Downloads/ABM007_FINAL_PRE_RECON/` (ZIP `ABM007_FINAL_PRE_RECON_2026-11-23.zip`, SHA-256 `2c90269888a1e1ba7b8789b1794af810933bb9785ef01ca2d0055d5099789524`). Jest baseline: OwedBook 374/374, Portal 572/572. Not run: typecheck, lint, builds, Playwright.
**Key facts for the ABM:** both apps are token-driven; radius and shadow need per-component work (mostly Portal); Portal defaults to dark; no Help page exists; one Supabase Magic Link template serves all sign-in mail and its live body is not in the repos; Stripe sandbox branding is empty. Estimate 9 to 12.5 engineering days (proposal).
**Correction to the 15:17 block below:** the Portal alpha is deployed (2026-11-21, per the Portal's records). Still open on alpha: Supabase Auth allow-list and templates, sign-in check, two-app flows.
**Next step:** Friday authors the ABM from the report; JARVIS reviews; Director closes the gaps in report §11 (Supabase and Stripe dashboard reads). Nothing is pending approval. Uncommitted in OwedBook: `RECOVERY.md`, `CHANGELOG.md`, `agent_docs/SESSIONS/session_2026-11-23.md`.
**Record:** session `agent_docs/SESSIONS/session_2026-11-23.md`; the report itself lives outside the repo by instruction.

**Prior block (2026-11-23 15:17):** **Last updated:** 2026-11-23 15:17 — **Session opened on `abm007-final` @ `9597699` (clean, no commits of its own); PR #14 merged, `main` = `origin/main` = `9597699`; OwedBook alpha deployed 20 Nov, sign-in NOT verified, manual acceptance PENDING** · External handoff ready **NO**
**Since 2026-11-20 18:00:** Tony committed the deployment records as `2fec846` and merged PR #14 (`deploy/owedbook-alpha-prep` → `main`) as `9597699b404afdbcd792a9b4da61c21abb10cdf8` on 2026-11-21. Local `main` and `origin/main` full SHAs match (remote refs as of the last fetch). New branch `abm007-final` tracks `origin/abm007-final` at the same commit; its task has not been stated yet.
**Not re-verified today:** the alpha service and domain (last checked 2026-11-20 18:00, revision from `ef4cebc`; `main` is now two commits ahead of the deployed revision). Anything done outside the repo since then is unknown here.
**Open:** Supabase Auth (DEV) allow-list for the alpha origin (Tony) → sign-in check → final manual retest on Next.js 16.4.5 → Portal mirror origins and Portal alpha (`DEPLOYMENT_CHECKLIST.md` Stages B and C). KIP-3 (zod) open, required before production.
**Next step:** Tony states the task for `abm007-final`. Uncommitted: `RECOVERY.md`, `CHANGELOG.md`, `agent_docs/SESSIONS/session_2026-11-23.md`.
**Record:** session `agent_docs/SESSIONS/session_2026-11-23.md`.

**Prior block (2026-11-20 18:00):** **Last updated:** 2026-11-20 18:00 — **OwedBook alpha DEPLOYED; `https://cyph-v1-owedbook-alpha.cyberizedev.com` answers over HTTPS (certificate issued); sign-in NOT verified; manual acceptance PENDING** · External handoff ready **NO**
**Result:** service `cyph-v1-owedbook-alpha` (`cyberize-nextjs-staging`, us-east1, public), revision `cyph-v1-owedbook-alpha-00001-qrp`, from commit `ef4cebc` on `deploy/owedbook-alpha-prep` (local only, not pushed). Build `5d840fee-51cc-4c9f-ab03-9b9f97c191e4`. Image digest `sha256:db2d37b4…8348`. run.app `https://cyph-v1-owedbook-alpha-hr465ynfuq-ue.a.run.app`: `/` 200, `/api/build-info` shows the commit. Mapping `cyph-v1-owedbook-alpha.cyberizedev.com` created; DNS matches.
**Next step:** confirm the certificate and HTTPS on the alpha domain → Tony adds the alpha origin to Supabase Auth (DEV) → sign-in check → manual retest → Portal mirror origins and Portal alpha. Uncommitted: records since `ef4cebc` (`DEPLOYMENT_CHECKLIST.md`, `RECOVERY.md`, `CHANGELOG.md`, `agent_docs/`).
**Record:** `agent_docs/RESPONSES/response_2026-11-20_173800_owedbook-alpha-deployed.md`.

**Prior block (2026-11-20 16:00):** **Last updated:** 2026-11-20 16:00 — **OwedBook alpha: pre-commit review READY TO COMMIT on `deploy/owedbook-alpha-prep` (uncommitted, nothing staged); NOTHING deployed** · External handoff ready **NO**
**Decisions (Director):** zod 4 deferred for alpha, advisory stays OPEN (`agent_docs/KIP_REGISTRY.md` KIP-3, required before production); `ALLOW_SYNTHETIC_SUBSCRIPTIONS` unset (Portal-purchased test stores).
**Next step:** Tony runs the four commits in `agent_docs/RESPONSES/response_2026-11-20_160040_owedbook-alpha-precommit.md` → final manual retest (PENDING) → deployment approval → init (agent) → `upload-secrets.sh` (Tony) → deploy.

**Prior block (2026-11-20 15:53):** **Last updated:** 2026-11-20 15:53 — **OwedBook alpha preparation ROUND 2 done (JARVIS items 1–10) on `deploy/owedbook-alpha-prep`, uncommitted; NOTHING deployed, no cloud change** · External handoff ready **NO**
**Result:** alpha origins in `src/lib/appIdentity.ts` (+ `alpha-origins.test.ts`); `next`/`eslint-config-next` 16.4.5 (0 advisories, verified); deploy files revised (bind `0.0.0.0:3000`, unique image tag, deploy by digest, dirty-source abort, act-as check, `MAIL_RECIPIENT_POLICY=open`, nested and case-insensitive ignore rules). Checks: typecheck clean, jest 374/374, local Docker build and container smoke test PASS, canary ignore test clean.
**Open:** JARVIS round-2 review → zod 4 decision → seeded-store decision → Tony commits → final manual retest → deployment approval → init (agent) → `upload-secrets.sh` (Tony) → deploy → domain mapping, Supabase allow-list → Portal mirror and Portal alpha.
**Record:** `agent_docs/RESPONSES/response_2026-11-20_155313_owedbook-alpha-prep-round2.md`.

**Prior block (2026-11-20 15:29):** **Last updated:** 2026-11-20 15:29 — **OwedBook alpha deployment PREPARED (files generated, uncommitted on `main` @ `0b12191`); NOTHING deployed, no cloud change** · External handoff ready **NO**
**Result:** `stark-deploy.yaml`, `Dockerfile`, `cloudbuild.yaml`, `deploy.sh`, `init-app.sh`, `upload-secrets.sh`, `.gcloudignore`, `DEPLOYMENT_CHECKLIST.md` new; `.dockerignore` appended. Target: service `cyph-v1-owedbook-alpha`, project `cyberize-nextjs-staging`, us-east1, public. Checks: scripts parse, upload list clean (389 files). No Docker build run.
**Pending before deploy:** Tony creates the branch → JARVIS review → alpha origins in `src/lib/appIdentity.ts` (and the Portal mirror) → Next.js advisory (proposed 16.4.5) → mail flag decision → final manual retest → deployment approval → init (agent) → `upload-secrets.sh` (Tony) → deploy → domain mapping.
**Record:** `agent_docs/RESPONSES/response_2026-11-20_152916_owedbook-alpha-deploy-prep.md`.

**Prior block (2026-11-20 13:31):** **Session closed:** 2026-11-20 13:31 (Director closeout). Nothing is running (no apps, Stripe listener or scheduler); nothing is committed by Claudy. Both repos are on `repair/apbm-007b-manual-qa`, uncommitted (OwedBook 54 paths, Portal 41). The full end-of-session state, lessons and the changed-file list are in `agent_docs/SESSIONS/session_2026-11-20.md`.
**First action next session:** Tony commits both repos (commands in the 13:03 response) → rebuild and start both apps → tester plan section F.

**Last updated:** 2026-11-20 13:03 — **Final consolidated manual-QA repair batch IMPLEMENTED (F1–F6, both repos, uncommitted on `repair/apbm-007b-manual-qa`); targeted retest PENDING (Tony/JARVIS); campaign NOT certified** · DEV at 71 (unchanged) · External handoff ready **NO**
**Result:**
- **Repairs:**
  - Portal `/stores/add` server owner guard, with an authorization test of every Add Store and removal operation (31 tests);
  - owner-managed billing for store admins (no false warnings);
  - access-denied state with Back to My Stores;
  - audit wording (scheduled vs removed, owner-safe handover, system actor);
  - navbar name and role badge in both apps;
  - auth scope unchanged.
- **Checks:** jest OwedBook 370/370 and Portal 568/568; typecheck clean; builds PASS (isolated copies).

**Next step:** rebuild and restart both apps → Tony runs Portal `MANUAL_QA/TESTER_PLAN.md` section F → Tony commits both repos → deployment decisions (`MANUAL_QA/2026-11-20/STAGING_INVENTORY.md` §8).
**Open inputs:**
- Portal domain;
- Next.js 16.4.5 upgrade approval (both versions have advisories);
- Portal kit refresh and OwedBook recipe;
- Terms URL, Privacy URL, support mailbox.
**Record:** `agent_docs/RESPONSES/response_2026-11-20_130324_final-qa-repair-batch.md`.

**Prior block (2026-11-20 09:40):** **Last updated:** 2026-11-20 09:40 — **DEV migration 0071 APPLIED (Director release); DEV ledger 71 = manifest; local `MAIL_RECIPIENT_POLICY=open` set in both apps** · both repos on `repair/apbm-007b-manual-qa` (uncommitted; OwedBook `64295a7`, Portal `0443fda`) · External handoff ready **NO**
**Result:**
- Receipt `agent_docs/ACTIONS/APBM-007B-CYBER-PHARMA/EVIDENCE/apply/dev-apply-0071/forward-apply-1795145858189.json` PASS.
- Catalogue `849b7699…` (103 functions).
- Guard post: every preservation check equal; DEV test clock refused 42501.
- Compatibility (rolled back): no scope diffs.
- Against SCRATCH: no differences except `defaultACLs`.

**Next step:** start both apps, the Stripe listener and (time-based tests only) the scheduler → Tony/JARVIS retest per the Portal `MANUAL_QA/TESTER_PLAN.md` → Tony commits both repos.
**Open inputs:** Terms URL, Privacy URL, support mailbox check, alpha-domain decision.
**Record:** `agent_docs/RESPONSES/response_2026-11-20_093957_dev-0071-apply-result.md`.

**Prior block (2026-11-20 08:25):** **Last updated:** 2026-11-20 08:25 — **Manual QA repair round R1–R10 IMPLEMENTED (both repos, uncommitted on `main`); 0071 on SCRATCH only; retest PENDING (Tony/JARVIS)** · OwedBook `main` `64295a7` · Portal `main` `0443fda` · External handoff ready **NO**
**Result:**
- **Tests:** jest OwedBook 355/355, Portal 533/533; typecheck clean in both; `next build` PASS for both (isolated copies; running servers untouched).
- **SCRATCH:** 0071 apply PASS; `sql-proof --scratch` 180/180.
- **DEV:** at 70. 0071 is NOT applied; that needs a separate release (`MANUAL_QA/2026-11-19/DEV_APPLY_0071_PREPARED.md` in the Portal module).
- **R3 root cause:** the add-store charge ignored the card saved on the subscription. Fixed.

**Uncommitted:**
- **OwedBook:** product changes (17 modified, 12 new incl. `supabase/migrations/0071_007b_owner_settings_audit.sql`), evidence lane `EVIDENCE/apply/manual-qa-0071-scratch/`, plus all 19 Nov records.
- **Portal:** product changes (17 modified, 4 new) and module records (`MANUAL_QA/`, journal, state, rulings, amendments, Gate D note, CHANGELOG).
- **Branch:** Tony creates a repair branch (`git switch -c` carries everything).

**Open inputs:** Terms URL, Privacy URL, support mailbox check, alpha-domain decision (`appIdentity.ts`), DEV 0071 release. The Next.js security advisory shown by the Portal build has not been acted on (no upgrade made).
**Next step:** Tony branches and commits both repos → DEV 0071 release → restart both apps (optionally with `MAIL_RECIPIENT_POLICY=open`) → Tony/JARVIS retest per the Portal `MANUAL_QA/TESTER_PLAN.md`.
**Record:** `agent_docs/RESPONSES/response_2026-11-20_082500_manual-qa-repair-report.md` · plan `response_2026-11-19_173752_manual-qa-repair-plan.md` · session `agent_docs/SESSIONS/session_2026-11-20.md`.

**Prior block (2026-11-19 12:01):** **Last updated:** 2026-11-19 12:01 — **APBM-007B DEV migration 0070 APPLIED (Director release); DEV ledger 70 = manifest; DEV ready for the manual walkthrough** · `main` = `origin/main` = `64295a7` · External handoff ready **NO**
**Result:** receipt `agent_docs/ACTIONS/APBM-007B-CYBER-PHARMA/EVIDENCE/apply/dev-apply-0070/forward-apply-1795067652247.json` PASS (0070 `de0b51c6…edce81` only). Sheet steps 1–7 PASS: preservation all equal, 007A compat identical to r05, DEV test clock refused 42501, SCRATCH reference differing sections none. OwedBook `main` `64295a7` and Portal `main` `0443fda` both carry 007B code. 007B records (state, closeout, release sheet) live in the Portal repo under `agent_docs/ACTIONS/APBM-007B-CYBER-PHARMA/`.
**Uncommitted (records only):** `RECOVERY.md`, `agent_docs/SESSIONS/session_2026-11-19.md`, three `agent_docs/RESPONSES/response_2026-11-19_*` files, `EVIDENCE/apply/dev-preflight-0070/`, `EVIDENCE/apply/dev-apply-0070/`. `main` is protected → PR.
**Open:** Portal 007B records still say "DEV at 69 / 0070 prepared, not applied" — update to reflect the apply. 007A `CLOSEOUT_REPORT.md` merge SHAs not recorded. `Known Good State` below is stale (BIM-003 era).
**Next step:** Director manual walkthrough on DEV → Tony commits today's records via PR.
**Record:** `agent_docs/RESPONSES/response_2026-11-19_115622_dev-0070-apply-result.md` (preflight: `response_2026-11-19_114015_dev-0070-preflight.md`).

**Prior block (2026-11-19 11:36):** **Last updated:** 2026-11-19 11:36 — **`main` = `origin/main` = `64295a7` (PR #12, VIK startup-router fix merged and synced 2026-11-19)** · External handoff ready **NO**
**Since 2026-10-22:** PR #7 guest contribution kit (`7de7b4d`) and PR #8 `guest/frank-2026-10-22` (`af2c7e5`) merged 2026-10-22 · APBM-003 OwedBook database integration (#9, `bc4e433`, 2026-11-10) · APBM-007A subscription access and billing (#10, `0b78552`, 2026-11-16; Gate Q PASS WITH KNOWN RISK; Payment Portal merge not verifiable from this clone) · APBM-007B store lifecycle and invitations (#11, `5a61cb6`, 2026-11-18; migrations 0061–0070 DEV-applied per commit messages) · VIK startup-router fix (#12, `64295a7`, 2026-11-19; commit `51dad71`; fresh-session Hi → 2 test passed).
**Uncommitted:** `agent_docs/SESSIONS/session_2026-11-19.md`, `agent_docs/RESPONSES/response_2026-11-19_112946_recovery-refresh-plan.md`, `RECOVERY.md`.
**Open:** 007A's `CLOSEOUT_REPORT.md` still says "Director merge/push pending" — merge SHAs not yet recorded. No 007B state or closeout record exists in this repo (only `EVIDENCE/`). `Known Good State` below is from the BIM-003 era and is stale.
**Next step:** Tony commits the session records + this file; then pick the next task (candidates: 007A closeout SHAs, 007B records, board re-run for `Known Good State`).
**Record:** `agent_docs/RESPONSES/response_2026-11-19_112946_recovery-refresh-plan.md` · session `agent_docs/SESSIONS/session_2026-11-19.md`.

**Prior block (2026-10-22 11:17):** **Last updated:** 2026-10-22 11:17 — **Guest contribution kit update on `pilot/vik-guest-contribution`; PR for Director merge** · Stage 4 merged (PR #6, `764e396`) · External handoff ready **NO**
**Record:** `agent_docs/RESPONSES/response_2026-10-22_111700_guest-contribution.md`. The guest's explicit request → `vibe_docs/vibe-gh.sh` sign-in inside the clone → repo-local identity and credentials → commit → push the guest branch → VPR PR. Merging is Director-only. Incident 2026-10-22: global gh token exposed in session output, revoked by Tony.
**Next step:** Tony's manual test with a real guest GitHub account → Director merge → sync `main`. Still pending: preview/login, Windows/Cursor, `CLAUDE.local.md` refresh.

**Prior block (2026-10-21 16:34):** **Last updated:** 2026-10-21 16:34 — **Stage 4 manual onboarding test PASSED (Tony); commit block issued** · branch `pilot/vik-stage4-onboarding` @ `697d8f3` (uncommitted) · External handoff ready **NO**
**Record:** `agent_docs/RESPONSES/response_2026-10-21_163400_stage4-test-pass-commit.md`. Polish: default suggestion `guest/frank-<date>`. Preview/login and Windows/Cursor still untested.
**Next step:** Tony runs blocks A (commit, push, PR) → B (merge) → C (sync local `main`, tree check). Then refresh `CLAUDE.local.md`; Frank Windows run.

**Prior block (2026-10-21 16:07):** **Last updated:** 2026-10-21 16:07 — **Stage 4 IMPLEMENTED (uncommitted), awaiting Tony's manual Hi → 1 test** · factory tree on `main` @ `697d8f3` · External handoff ready **NO**
**Record:** `agent_docs/RESPONSES/response_2026-10-21_160700_stage4-implementation.md`. No assignment file or starter. The AI proposes, validates and creates a `guest/` branch from `origin/main`, then asks "What would you like to change?". Local frontend proposal work is authorized; publishing is closed.
**Test copy:** `/home/moose/VIK_TEST/stage4_2026-10-21_160542/cyph-v1-dev` → `claude`.
**Next step:** Tony: `git switch -c pilot/vik-stage4-onboarding` → manual test → on a pass, README evidence update + commit/push/PR/merge/sync commands.

**Prior block (2026-10-21 14:55):** **Last updated:** 2026-10-21 14:55 — **Stage 4 (onboarding simplification) PLAN pending Director decisions D1–D8** · `main` = `origin/main` = `697d8f3bc0f6b2a44d98c4bf8acefe39b77fd25f` (Stage 3 closure merged via PR #5) · External handoff ready **NO**
**Plan:** `agent_docs/RESPONSES/response_2026-10-21_144856_stage4-onboarding-recon-plan.md`: no assignment file or pasted starter; baseline = `origin/main` at setup, recorded in local branch config; `guest/<handle>/<topic>` names; entry-state table preserves work; roster-driven transition to proposal work; Zorin fixture tests L1–L10. Exploratory Windows event W01 recorded in today's session log.
**Next step:** Director answers D1–D8 and approves → Tony creates `pilot/vik-stage4-onboarding` (block supplied then) → implementation → E1–E3 → independent L1–L10 → JARVIS → Director integration → fresh Windows clone run.

**Prior block (2026-10-21 10:15):** **Last updated:** 2026-10-21 10:15 — **Stage 3 COMPLETE**: PR #4 merged `386ec443fb544035016457a580c19f4738f0a3d6` (Tony, authorized admin bypass), JARVIS PASS WITH FINDINGS, Q5 PASS, local/remote `main` synced · External handoff ready **NO**
**Records:** post-merge ledger/status uncommitted on `main` working tree; Tony moves them to `records/vik-stage3-closure` with the block in `agent_docs/RESPONSES/response_2026-10-21_100335_stage3-closure-records.md`. Open: evidence limits, Node 24 vs 22, 33 dependency findings; `CLAUDE.local.md` refresh.
**Next stages:** (1) Coach — Cowork compatibility trial, rehearsal only if supported · (2) Frank — Cursor T01, awaiting setup answers · (3) GitHub P01/P02 after the contribution-lifecycle check · (4) R01 release readiness.

**Prior block (2026-10-21 09:40):** **Last updated:** 2026-10-21 09:40 — **Stage 3 Engineering closeout: READY FOR DIRECTOR MERGE REVIEW** · tested HEAD `6f4e004c8a1278458230fc6359844408f841956d` = Draft PR #4 head · External handoff ready **NO**
**Results:** Bibo Zorin rehearsal 20 Oct, V3-a…g + V4 PASS (**Director-supplied**; no transcripts in records). Notes: runtime Node 24 and 33 audit findings = open follow-ups needing a decision (block the handoff flip, not the merge); demo marker Admin-Portal-only = intended; effort unverified = evidence limit. Record: `agent_docs/RESPONSES/response_2026-10-21_093116_stage3-closeout.md`.
**Next step:** Tony runs the records commit block (report §7) → JARVIS QA recommendation → Director: evidence limits + follow-ups, `gh pr ready 4`, review or admin bypass, merge commit → Q5 → post-merge sync (refresh `CLAUDE.local.md` first). Pending later: T01 Cursor, GitHub contribution rehearsal (check VIK contribution lifecycle first), R01.

**Prior block (2026-10-19 14:30):** **Last updated:** 2026-10-19 14:30 — **Stage 3 candidate FROZEN `6f4e004c8a1278458230fc6359844408f841956d` (Draft PR #4); Bibo VM V3/V4 handoff delivered** · Stage 3 not certified · External handoff ready **NO**
**Handoff:** `/home/moose/Downloads/CYPH_STAGE3_BIBO_VM_HANDOFF_2026-10-19_142745.zip` (`c079aa65…f0f3`): case matrix (V3-a…g one clone each, V4 in `cyph-v1-dev-r3`), fail-closed clone block, frozen fixtures. Record: `agent_docs/RESPONSES/response_2026-10-19_143000_stage3-bibo-vm-handoff.md`.
**Next step:** Tony runs the V3-a clone block on the VM → `S3 CLONE OK` → fixture placement command → fresh session Hi → 1 → transcript back → next case. After V3-a…g and V4: JARVIS review → Tony merge → Q5 → post-merge sync rule. Tony also refreshes `CLAUDE.local.md`.

**Prior block (2026-10-19 13:45):** **Last updated:** 2026-10-19 13:45 — **JARVIS corrections 1–5 applied; ONE combined commit awaits Tony** on `pilot/vik-stage3-assignment-file` @ `f4341c2` · Stage 3 not certified · External handoff ready **NO**
**Record:** `agent_docs/RESPONSES/response_2026-10-19_134500_stage3-jarvis-corrections.md` (diff + commit/push/Draft PR block). Commit guidance: one combined reviewed commit (JARVIS-accepted); the earlier two-commit plan in the records below is historical.
**Next step:** Tony runs the commit block → push → Draft PR → that commit SHA is the frozen Stage 3 candidate → Engineering fills it into the V3/V4 fixtures → V3 (seven cases) + V4 on the Bibo VM → JARVIS → Tony merge → Q5 → post-merge sync rule. Tony also refreshes `CLAUDE.local.md`.

**Prior block (2026-10-19 12:15):** **Last updated:** 2026-10-19 12:15 — **Stage 3 review package delivered to JARVIS; implementation uncommitted** on `pilot/vik-stage3-assignment-file` @ `f4341c2` · External handoff ready **NO**
**ZIP:** `~/Downloads/CYPH_STAGE3_REVIEW_2026-10-19.zip` (`3b3be356…9ae1`). Grouping: one combined commit recommended. Record: `agent_docs/RESPONSES/response_2026-10-19_121543_stage3-review-package.md`.
**Next step:** JARVIS review → Tony "approved for commit" + grouping choice → commit block → Draft PR → frozen candidate → V3/V4 on the Bibo VM.

**Prior block (2026-10-19 12:05):** **Last updated:** 2026-10-19 12:05 — **Stage 3 IMPLEMENTED, uncommitted, on `pilot/vik-stage3-assignment-file` @ `f4341c2`** · V3/V4 PENDING (Tony) · External handoff ready **NO**
**Report:** `agent_docs/RESPONSES/response_2026-10-19_120500_stage3-implementation.md`. Evidence: `agent_docs/VIK/stage3-evidence/`. Ledger T1–T9.
**Next step:** Tony reviews the diff → "approved for commit" → two-commit block + Draft PR → frozen candidate → V3 fresh-session cases + V4 rehearsal on the Bibo VM → JARVIS → merge → Q5 → post-merge sync. Tony also refreshes `CLAUDE.local.md` (new Post-Merge Sync Rule). Stage 4 = Cursor T01.

**Prior block (2026-10-19 10:45):** **Last updated:** 2026-10-19 10:45 — **Stage 3 plan v2 accepted in direction (JARVIS); awaiting Tony's branch prep** · `origin/main` = `f4341c2` · External handoff ready **NO**
**Plan v2:** `agent_docs/RESPONSES/response_2026-10-19_104500_stage3-plan-v2.md` (source rules, V1–V4, fail-closed prep block). Stage 4 = Cursor T01.
**Next step:** Tony runs the prep block → `PREP OK` → implementation on `pilot/vik-stage3-assignment-file` (commit 1 = pending records + stale docs).

**Prior block (2026-10-19 10:08):** **Last updated:** 2026-10-19 10:08 — **Stage 3 plan PENDING_APPROVAL** (assignment file auto-load) · `origin/main` = `f4341c2`; local main unsynced · External handoff ready **NO**
**Plan:** `agent_docs/RESPONSES/response_2026-10-19_100810_stage3-assignment-file-plan.md` · branch `pilot/vik-stage3-assignment-file` to carry Q5 records + stale docs + Stage 3 · Stage 4 = Cursor T01.
**Next step:** Tony approves D1–D5 and runs the sync/branch block (§6).

**Prior block (2026-10-18 14:18):** **Last updated:** 2026-10-18 14:18 — **PR #3 MERGED, Q5 PASS, Stage 2 COMPLETE** · `main` = merge commit `f4341c24559830d8488f9cf435f311c06a041d60` (Tony, authorized admin bypass; merge commit) · External handoff ready **NO**
**Q5:** candidate `0de7303` vs merge commit, excluding RECOVERY/CHANGELOG/SESSIONS/RESPONSES/round2-rehearsal → empty. Record: `agent_docs/RESPONSES/response_2026-10-18_141848_q5-result.md`.
**Uncommitted:** this file, session_2026-10-18, 00_STATUS.md, the Q5 record — need a records branch + PR (main is PR-only).
**Next step:** Tony syncs local main → post-merge cycle: ADAPTATIONS ledger + README evidence line (plan) · onboarding-improvement plan · T01 Cursor later · dependency/runtime disposition · P01/P02 · R01 with baseline `f4341c24559830d8488f9cf435f311c06a041d60`.

**Prior block (2026-10-18 13:36):** **Last updated:** 2026-10-18 13:36 — **Stage 2 prep COMPLETE; merge + Q5 with Tony** · JARVIS **PASS WITH FINDINGS** for candidate `0de7303` (limits recorded in `agent_docs/VIK/round2-rehearsal/00_STATUS.md`) · PR #3 Draft head `eda63ff` · External handoff ready **NO**
**Blocker:** ruleset PROTECT MAIN needs 1 approving review (author can't self-approve) or Admin bypass; merge-commit only. Commands: `agent_docs/RESPONSES/response_2026-10-18_133628_stage2-merge-prep.md` §5.
**Next step:** Tony commits/pushes records → `gh pr ready` → approval/bypass → merge commit → Q5 diff (exclude record paths + round2-rehearsal) → sends `origin/main` SHA + Q5 line. Then: ledger/README update, onboarding-improvement plan, T01 Cursor later stage.

**Prior block (2026-10-18 12:45):** **Last updated:** 2026-10-18 12:45 — **G05 PASS ×3 recorded (supplied); final review package delivered** · candidate `0de7303`, PR #3 Draft head `eda63ff` (non-record diff empty) · External handoff ready **NO**
**Package:** `~/Downloads/CYPH_PR3_FINAL_REVIEW_2026-10-18.zip` (SHA-256 `f3db3624…aea419`). Report: `agent_docs/RESPONSES/response_2026-10-18_124500_g05-consolidation-final-review-package.md`. Evidence: `agent_docs/VIK/round2-rehearsal/` (exemption accepted, sanitized only, diff review pending).
**Recorded requirement:** auto-loaded Engineering assignment replaces the pasted starter — implementation pending.
**Open:** JARVIS recommendation → Tony merge decision (Q4) → Q5 · missing raw evidence list in the package §3 · dependency/runtime disposition · sandbox deferred · P01/P02/T01/R01.
**Next step:** JARVIS reviews the package; Tony decides on merge. Uncommitted records await Tony's diff review (no commit requested).

**Prior block (2026-10-15 15:15):** **Last updated:** 2026-10-15 15:15 — **Bibo setup/login rehearsal at `0de7303` COMPLETE, closeout PASS recorded · G05 fixture clone pending** · PR #3 Draft, head `eda63ff` · External handoff ready **NO**
**Closeout:** `agent_docs/RESPONSES/response_2026-10-15_151505_r1-closeout-CYPH-R2-BIBO-SETUP-01.md` (verbatim). Notes + command: `agent_docs/RESPONSES/response_2026-10-15_151505_r1-closeout-recorded-fx-clone.md`.
**Open:** Q3 evidence gaps (G01/G02 observations, E3/E4 outputs, E5 grep, R2) · Node 24.16.0 acceptance · dependency finding (guest 33 vs factory 34; different peer conflict) · effort confirmation · evidence-folder exemption.
**Issued to Tony:** fixture-clone command only (fingerprints of both existing clones + fail-stop clone to `~/NEXT.JS/cyph-v1-dev-r2-fx`).
**Next step:** Tony sends the output → F-a → check → F-b → check → F-c → final comparison → JARVIS → Tony's merge decision.

**Prior block (2026-10-15 14:46):** **Last updated:** 2026-10-15 14:46 — **Setup/login rehearsal at `0de7303` recorded SUCCESSFUL (Director adjudication) · G05 fixture prep IN PROGRESS** · PR #3 Draft, head `eda63ff` · External handoff ready **NO**
**Evidence gap:** the run's evidence (E3 output, clone output, closeout, observations, R2 checks) has not reached the factory; not evaluated here; requested for `agent_docs/VIK/round2-rehearsal/` + JARVIS Q3.
**Open:** 34 advisories + react-remove-scroll peer warning · evidence-folder record-path exemption (Director) · `vibe_docs/README.md` still says round-two rehearsal pending (update after Q4).
**Issued to Tony:** fixture-clone command only (read-only fingerprint of `~/NEXT.JS/cyph-v1-dev-r2` + fail-stop clone to `~/NEXT.JS/cyph-v1-dev-r2-fx`). Messages F-a/F-b/F-c prepared. Report: `agent_docs/RESPONSES/response_2026-10-15_144616_g05-fixture-prep.md`.
**Next step:** Tony sends the command output → F-a session → state check → F-b → check → F-c → final check → JARVIS → Tony's merge decision.

**Prior block (2026-10-15 13:08):** **Last updated:** 2026-10-15 13:08 — **PR #3 pre-merge rehearsal APPROVED → IN PROGRESS (preparation)** · candidate `0de73039d312ff49b2a61120f79c0d05521c1522` · PR #3 Draft, head `eda63ff` (records-only) · External handoff ready **NO**
**Decisions (13:02):** candidate `0de7303` · baseline disclosure kept · `CYPH-R2-BIBO-SETUP-01` · G05 F-a–F-c · JARVIS gives the QA recommendation on independent evidence; Tony makes the final merge decision.
**Done:** factory checks pass (Draft; `guest/bibo-rehearsal-r2` absent; ancestry proven with `merge-base --is-ancestor`; tip = candidate + records only; Q1 evidence covers the candidate, no rerun). E4 corrected to fail-stop and tested in the scratchpad (5 stops + 1 pass).
**Issued to Tony:** E3 only — Bibo VM read-only snapshot. Report: `agent_docs/RESPONSES/response_2026-10-15_130824_pr3-rehearsal-factory-checks-e3.md`. Plan: `agent_docs/RESPONSES/_OLD/response_2026-10-15_115917_pr3-premerge-rehearsal-plan.md`.
**Pending:** Tony's E3 output → E4 fresh clone → E5/E6 private → fixture messages → separate go for R1. Director: exempt `agent_docs/VIK/round2-rehearsal/` as a record path for E1/Q5?
**Next step:** Tony runs E3 on the Bibo VM and sends the output.

**Prior block (2026-10-15 11:59):** **Last updated:** 2026-10-15 11:59 — **PR #3 pre-merge rehearsal plan PENDING_APPROVAL** · candidate `0de73039d312ff49b2a61120f79c0d05521c1522` · PR #3 Draft, head now `eda63ff` (records-only diff from candidate) · External handoff ready **NO**
**Plan:** `agent_docs/RESPONSES/response_2026-10-15_115917_pr3-premerge-rehearsal-plan.md`.
- Pre-merge candidate rehearsal = System Test, not a release.
- Fresh clone `~/NEXT.JS/cyph-v1-dev-r2`, positioned (detached) at the candidate by Engineering.
- New three-value `.env.local`, never copied from round one.
- Starter filled (`CYPH-R2-BIBO-SETUP-01`, plus a "Baseline status" line).
- Gate Q1–Q5: JARVIS independent review + G01–G04/G06 (G05 fixtures recommended) → Director adjudication → leave Draft/merge → post-merge tree check.

**Pending (Director):** D1 candidate stays `0de7303` · D2 disclosure line · D3 gate + JARVIS designation · D4 G05 fixtures · D5 assignment ID · then E1–E7 · separate go for R1.
**Next step:** Tony's review. Nothing run on the VM.

**Prior block (2026-10-15 11:29):** **Last updated:** 2026-10-15 11:29 — **PR #3 (Draft) review package delivered for JARVIS** · External handoff ready **NO**
**PR #3:** base `main` @ `d2a0d13c8d3644a3171db4539ee0e59978381858` · head `pilot/vik-round2-onboarding` @ `0de73039d312ff49b2a61120f79c0d05521c1522` (2 commits: `08bfa11` round two, `0de7303` Stage A) · 42 files.
**ZIP:** `/home/moose/Downloads/CYPH_PR3_REVIEW_2026-10-15.zip` (SHA-256 `0037f010…6d97d85`) · report `agent_docs/RESPONSES/response_2026-10-15_112948_pr3-review-package.md`.
**Pending (Director):** JARVIS review · QA-gate decision for PR #3 (installed System Test unmet until G04; Gate Q by analogy for the code) · merge · final SHA → starter → G01–G06 · advisories disposition · sandbox proposals + D1–D4.
**Next step:** JARVIS review.

**Prior block (2026-10-14):** **Last updated:** 2026-10-14 18:58 — **Stage A startup fix COMPLETE (uncommitted)** on `pilot/vik-round2-onboarding` @ `08bfa11` · External handoff ready **NO**
**Done:** `SUPABASE_SECRET_KEY` removed from the boot list (`src/instrumentation.ts`); `createAdminClient` rejects blank or whitespace values; 14 regression tests. A disposable clone with three nonsecret public values boots (control at HEAD fails); secret absent from the file and the process environment; jest 36/178, lint 0 errors, tsc, build OK. Report: `agent_docs/RESPONSES/response_2026-10-14_185835_stageA-startup-fix-result.md`.
**Not authorized / pending review:** sandbox development (approved in principle only). Stage B, migration runner, provisioning runbook, fourth readiness field, expanded guest rules, D1–D4.
**Round one (corrected):** startup indicates only that a nonempty value may have been available under the reported conditions; contents unknown; VM untouched.
**Next step:** Tony reviews and commits Stage A (commands in the report §6) → round-two merge → final SHA → G01–G06 (G04 = first real three-value login).

**Prior block (2026-10-14 18:29):** **Last updated:** 2026-10-14 18:29 — **Feature-scope + sandbox DB plan PENDING_APPROVAL** on `pilot/vik-round2-onboarding` @ `08bfa11` (pushed; `origin/main` = `d2a0d13`) · External handoff ready **NO**
**Director decision 18:20:** guests may build complete feature proposals incl. tables/migrations in their designated sandbox; no `SUPABASE_SECRET_KEY`/service-role key (earlier permission withdrawn).
**Plan:** `agent_docs/RESPONSES/response_2026-10-14_182943_feature-scope-sandbox-db-plan.md` — boot-list fix in `src/instrumentation.ts` · per-guest sandbox + least-privilege role · rule changes C1–C11 + 4th README field (NO) · guest migrations under `vibe_proposals/<id>/migrations/` via new guarded script · Stage C cloud steps separate.
**Pending (Director):** approve plan · D1 sandbox per guest? · D2 role vs `postgres` password · D3 new script · D4 round-one VM key value (rotate if real).
**Next step:** Tony's approval. Nothing implemented.

**Prior block (2026-10-14 13:33):** **Last updated:** 2026-10-14 13:33 — **Round-two VIK amendment COMPLETE (uncommitted) on `pilot/vik-round2-onboarding` @ `d2a0d13`** · External handoff ready **NO**
**Done:** `CLAUDE.md` §2 narrow AI branch-prep authorization · guest README/START_HERE/GUEST_AI_RULES rewritten from the round-two pack (+ Director corrections) · starter template verbatim · VPR template contact/tool line · `next.config.js` `agentRules:false` (F04-proven in a disposable checkout; control run reproduces the generated block) · ledger R1–R8 + supersessions · evidence in `agent_docs/VIK/round2-evidence/`. Report: `agent_docs/RESPONSES/response_2026-10-14_133319_round2-vik-result.md`.
**Findings for Tony:** (1) `src/instrumentation.ts` requires `SUPABASE_SECRET_KEY` → a three-value guest `.env.local` cannot start the app; decide before the next rehearsal · (2) 34 advisories, disposition pending, repairs = separate task · (3) dev-server must be stopped as a process tree (rules §5 updated).
**Uncommitted:** 7 modified + `vibe_docs/STARTER_MESSAGE_TEMPLATE.txt` + `agent_docs/VIK/round2-evidence/` + today's log + report + CHANGELOG + this file. Director's 12:59 `_OLD/` moves (6 files) untouched, outside the amendment.
**Pending:** Tony review → commit/PR/merge/sync → final SHA → fill starter → fresh-session G01–G06 → P01/P02/T01/R01.
**Next step:** Tony's review.

**Prior block (2026-10-12 17:15):** **Last updated:** 2026-10-12 17:15 — **Review ACCEPTED, cleanup COMPLETE, awaiting Tony's commit** on `vibe-pilot-setup` @ `2c9fd65`
**Done:** four cleanup edits (isolation status honest, `npm ci` wording, handoff-NO permits setup/login, env comment "Tony"); ledger A18–A21. Commit/push commands in `agent_docs/RESPONSES/response_2026-10-12_171557_vik-cleanup-and-commit.md` §3 (19 paths; excludes `package-lock.json` and the six `_OLD/` archive moves; no `git add -A`).
**Status fields:** Kit installed YES · Guest rehearsal authorized YES (setup/login) · External handoff ready **NO**.
**Next step:** Tony stages, commits, pushes (`git push -u origin vibe-pilot-setup`), opens the PR to `main`, merges; rehearsals; readiness flip committed and merged; only then the baseline SHA and the handoff message.

**Prior block (2026-10-12 16:58):** **Last updated:** 2026-10-12 16:58 — **VIK v0.3 INSTALLED (uncommitted) on `vibe-pilot-setup` @ `2c9fd65` (preparation checkpoint, not the handoff baseline)**
**Done:** `vibe_docs/START_HERE.md` + `GUEST_AI_RULES.md` (adapted), `.github/PULL_REQUEST_TEMPLATE/vibe_proposal.md`, `.env.pilot.example` + `agent_docs/VIK/00_PACKAGE_NOTE.md` (verbatim), `agent_docs/VIK/ADAPTATIONS.md` (17 adaptations), `vibe_docs/README.md` = guest entry with status fields, `CLAUDE.md` §2 reading order + three-field gate. Report: `agent_docs/RESPONSES/response_2026-10-12_165824_vik-install-result.md`.
**Status fields:** Kit installed YES · Guest rehearsal authorized YES (setup/login only) · External handoff ready **NO**.
**Uncommitted, for the onboarding commit:** `CLAUDE.md`, `CHANGELOG.md`, `RECOVERY.md`, `.cursor/`, `.github/`, `.env.pilot.example`, `vibe_docs/`, `agent_docs/VIK/`, today's log, four reports. **Keep separate:** `package-lock.json` refresh and the `_OLD/` archive moves.
**Pending (Director):** review adapted text · commit + merge to `main` (template only active there) · Cursor live test · Bibo clone setup/login · protected-`main` rejection tests · flip "External handoff ready" and **commit + merge that change first** · only then record the final handoff baseline SHA · send handoff message (baseline, branch, assignment, env lines privately).
**Next step:** Tony's review.

**Prior block (2026-10-12 16:45):** **Last updated:** 2026-10-12 16:45 — **VIK v0.3 inspected, revised install plan PENDING_APPROVAL** (`vibe-pilot-setup` @ `2c9fd65` + uncommitted Track A)
**Source:** `~/Downloads/VIK_v0.3.zip` (outside the repo), SHA-256 `840d46c98e666faa2af74edb06b6a96766271a141873cce6314b5cefdebe998e`. Nothing installed. Report: `agent_docs/RESPONSES/response_2026-10-12_164541_vik-install-plan.md`.
**Key deltas:** public repo · Bibo is admin · Cursor, no pasted kickoff, no obsolete model names · shared pilot DB, isolation evidence-based · kit `AGENTS.md` must not sit at root (→ `vibe_docs/GUEST_AI_RULES.md`) · PR template to `.github/PULL_REQUEST_TEMPLATE/vibe_proposal.md` · Node floor 20.9 (next 16.3.7) · `src/proxy.ts` not `src/middleware.ts` · no CODEOWNERS · handoff SHA ≠ `2c9fd65`, recorded after the kit commit is on `main`.
**Pending (Director):** approve §4 (A1 rename, A9 template location, `.env.pilot.example` at root) · then install → review → flip Kit status → commit/merge → record handoff SHA.
**Next step:** Tony's approval of the revised plan.

**Prior block (2026-10-12 Track A):** **Last updated:** 2026-10-12 16:34 — **Guest onboarding Track A COMPLETE (uncommitted) on `vibe-pilot-setup` @ `2c9fd65`**
**Done:** `CLAUDE.md` §2 → `vibe_docs/README.md` (PILOT SETUP GUIDE, not the VIK; Kit status **NOT INSTALLED** gates proposal work) · branch check + guest scope + enforcement sentence · `.cursor/rules/workflow-entry.mdc` (always-apply pointer to `CLAUDE.md`; live Cursor behaviour untested). Report: `agent_docs/RESPONSES/response_2026-10-12_163426_guest-onboarding-impl.md`.
**Uncommitted, for the onboarding commit:** `CLAUDE.md`, `.cursor/rules/workflow-entry.mdc`, `vibe_docs/README.md`, `CHANGELOG.md`, `RECOVERY.md`, today's log and two reports. **Keep separate:** `package-lock.json` (npm install refresh) and the `_OLD/` archive moves.
**Still blocked:** approved VIK v0.3 — Tony supplies; factory installs verbatim and flips Kit status.
**Pending (Director):** commit · supply VIK · live Cursor test · Bibo's clone setup + login · protected-`main` rejection tests from Bibo's account (PR #1 merged after protection per Director; ruleset not agent-verified).
**Next step:** Tony commits, then VIK handoff.

**Prior block (2026-10-12 15:50):** **Last updated:** 2026-10-12 15:50 — **Guest onboarding plan PENDING_APPROVAL on `vibe-pilot-setup` @ `2c9fd65`** (= `origin/main`, PR #1 merged; branch has no upstream)
**Report:** `agent_docs/RESPONSES/response_2026-10-12_155046_guest-onboarding-plan.md` · log `agent_docs/SESSIONS/session_2026-10-12.md`.
**Pilot state (Director-reported, not agent-tested):** Supabase preview branch `vibe-pilot` created · this clone's `.env.local` set for the pilot (app host `cwdzijswchlwfvxxrlzb.supabase.co`, ignored + untracked) · Bibo's Auth user / admin role / profile provisioned · local login + Admin Portal access observed · Admin Portal "Demo · mock data" is by design (service-layer fixtures) · GitHub↔Supabase sync not configured · `main` protection unverified from this machine (`gh` unauthenticated).
**Blocked:** approved VIK v0.3 still not found anywhere locally — Tony must supply the files.
**Uncommitted (preserved, untouched):** six 10 Oct response records moved to `agent_docs/RESPONSES/_OLD/` · `package-lock.json` transitive refresh from an `npm install` at 15:27 today (`package.json` unchanged; Director decides: restore + `npm ci`, or commit separately) · today's log, report and this block.
**Pending (Director):** approve Track A (CLAUDE.md §2 wiring + branch/scope rules, `.cursor/rules/workflow-entry.mdc`, thin `vibe_docs/README.md` yes/no) · supply VIK · lockfile decision · live Cursor test · GitHub protection + Bibo access · rehearsal per the report §7.
**Next step:** Tony's plan approval, then execute Track A.

**Prior block (2026-10-10 15:35):** **Last updated:** 2026-10-10 15:35 — **End-of-day checkpoint committed by Tony as `d80991c` and pushed to `origin/pilot-setup`; 15:35 Cursor amendment committed and pushed as `4e2391b` · 15:39 guest-rehearsal amendment COMMIT/PUSH PENDING (Tony)**
**Verified:** origin `Cyberize-Group/cyph-v1-dev`, HEAD `66140fa`, no upstream yet (`pilot-setup` not on origin). `CLAUDE.local.md` ignored + untracked, body == `CLAUDE.eng.md`, keep it in this clone.
**Proven today (Claude Code path only, not full pilot certification):** boxed numbered choice first → `2` → ACTIVE with "Guest mode" escape → Step 0 · "Guest mode" with local file present → pause + manual move-out guidance, file not moved. Choice-first stays mandatory every fresh session.
**Checkpoint files (in `d80991c` and `4e2391b`; 15:39 amendment uncommitted):** this file, `CHANGELOG.md`, `agent_docs/SESSIONS/session_2026-10-10.md`, `agent_docs/RESPONSES/response_2026-10-10_153048_eod-checkpoint.md`.
**Tomorrow:** resume on `pilot-setup` with option 2 → Cursor compatibility + startup demo (**Tony tests it himself on a free Cursor Hobby account, in a separate guest test clone; live check pending; no install or account setup on 10 Oct**; replaces the earlier plan for Frank to run the first test) → Windsurf entry (only if used) → install the actual approved VIK into `vibe_docs/` (no reconstruction) → guest onboarding and pilot setup step by step with Tony.
**Guest rehearsal (15:39, pending, not started):** Bibo is the guest proposer (stands in for Frank's workflow); Tony is admin, reviewer and merger. Order: protect `main` → show the protection works → give Bibo write access → Git login as Bibo → separate guest clone → Cursor free-account test. **Open:** whose Cursor account (Tony's Hobby account per 15:35, or Bibo's)? No invitations or account changes on 10 Oct.
**Separate pending (not complete):** GitHub protections · guest permissions · Supabase setup. The BIM/RRM backlog below is historical, not authorized work.

**Prior block (15:11):** **Last updated:** 2026-10-10 15:11 — **Choice-first startup correction COMPLETE (uncommitted) on `pilot-setup` @ `77ab0d2`**
**Uncommitted:** `CLAUDE.md`, `CLAUDE.eng.md`, `agent_docs/FACTORY_SESSION_SETUP.md`, session log (session 5), `response_2026-10-10_151100_choice-first-startup.md`, this file, `CHANGELOG.md`.
**Live evidence E (session 5):** boxed ACTIVE banner rendered; choice-first behavior failed (auto-selected factory, Step 0 ran, record written). Corrected in docs only; not yet live-verified.
**Pending (Director):** review and commit · manual refresh of `CLAUDE.local.md` with the new declaration (steps in the report) · fresh-session checks 1–4 in the report.
**Next step:** Director refreshes the local file, commits, then runs a fresh session and says "hi".

**Prior block (14:54):** **Last updated:** 2026-10-10 14:54 — **Pilot status · banner boxes COMPLETE (uncommitted) on `pilot-setup` @ `f865ecd`**
**Committed checkpoint:** `f865ecd` (startup rules in the shared `CLAUDE.md`).
**Uncommitted:** the ASCII-boxed startup banners in `CLAUDE.md`, the session 3 and session 4 log entries, two RESPONSES records (`…142050_startup-check.md`, `…145357_banner-boxes-evidence.md`), this file and `CHANGELOG.md`.
**Launch evidence (Director-observed, not agent-run, pre-boxes):** factory active with records written (A) · temporary clone "hi" → question (B) · option 2 → setup required, paused, no local file created per the AI (C) · "Guest mode" → guest banner, paused because the kit is missing (D).
**Pending (Director):** review and commit · remaining live checks: filesystem verification of the temporary clone, return-to-guest with the local file present, Cursor behavior, completed guest onboarding (needs `vibe_docs/`), the new boxes rendered live.
**Next step:** Director commits, then runs the remaining live checks. The copied project backlog below (BIM-004 etc.) is historical. It is not authorized pilot work.

**Prior block (14:12):** **Last updated:** 2026-10-10 14:12 — **Workflow startup rules · COMPLETE (uncommitted) on `pilot-setup` @ `297a011`**
**Last action:** the shared `CLAUDE.md` now establishes the workflow at startup (banners, the two-option question, "Guest mode" handling, zero-write diagnostics), and `FACTORY_SESSION_SETUP.md` now covers a fresh session and leaving factory mode. `CLAUDE.eng.md`, `CLAUDE.local.md` and `.gitignore` are unchanged. Report: `agent_docs/RESPONSES/response_2026-10-10_141203_workflow-startup-rules.md`.
**Pending (Director):** review and commit · six fresh-session launch checks (listed in the report) · `vibe_docs/` guest kit.
**Next step:** Director runs the launch checks in fresh sessions.

**Prior block (12:24):** **Last updated:** 2026-10-10 12:24 — **Guest/factory instruction split · COMPLETE (uncommitted) on `pilot-setup` @ `297a011`**
**Last action:** root `CLAUDE.md` is now the shared entry. `CLAUDE.eng.md` is the tracked engineering master. `CLAUDE.local.md` is the git-ignored factory copy with a role declaration. Also added `/CLAUDE.local.md` to the restored `.gitignore` (12:52), and added `agent_docs/FACTORY_SESSION_SETUP.md`. Report: `agent_docs/RESPONSES/response_2026-10-10_122343_guest-factory-split.md`. Session log: `agent_docs/SESSIONS/session_2026-10-10.md`.
**Pending (Director):** commit · live launch checks (factory and guest) per the report · VIK v0.3 / `vibe_docs/` guest handoff (not available locally).
**Next step:** Director runs the two launch checks. Guest onboarding stays pending until the handoff files land.

**Prior state (2026-10-02, source repo):** **Last updated:** 2026-10-02 11:16 — **RRM-004-CYBER-PHARMA · CLOSED — GATE Q PASS (QA Lead JARVIS, 2026-10-02, 31/31 product ACs, zero repair rounds) · MERGED TO `main` · RRM CAMPAIGN COMPLETE**
**Branch:** `main` @ `a474a19` (`--no-ff` merge of `qa/phase-3-rrm004`, pushed). **Certified candidate:** `2fbc72f1f514049255f2b94054bd11cc77cbd158` · QA HEAD `6b6cad6` · evidence `0463086` · closeout `2e3eac9` · merge `a474a19` · baseline `649c36d` · pack `d3ea7f7`. Product diff `2fbc72f..a474a19` empty.
**Last action:** SHA-recording touch on `main` (docs only): closeout/merge SHAs written to map scoreboard + v1.0.6 status, ledger R-009, RRM-004 `EXECUTION_LOG.md` Closeout, README, DC-7. Session log: `agent_docs/SESSIONS/session_2026-10-02.md`.
**Pilot:** QAM **PARTIAL SUCCESS** (Q1 recorded Q-stop → A-15); Q2 one-shot succeeded (10m08s body, 0 Director touches). Certificate `agent_docs/ACTIONS/RRM-004-CYBER-PHARMA/QAM/QAM_CERTIFICATION.md`.
**⚠️ UNCOMMITTED on `main`:** this SHA-recording touch (map, ledger, EXECUTION_LOG, README, DIRECTOR_CHECKPOINTS, RECOVERY, CHANGELOG, session log, one RESPONSES record).
**Pending (Director):**
1. Commit this touch.
2. **DC-7 adopt/amend/drop** of the QAM shape (`QAM_PILOT_RESULTS.md` §5).
3. **QC-5** rotate the two QA passwords and record the date (§5).
4. **DA-2** Supabase signup OFF — still NOT YET.
5. Retire `phase-3-rrm004` / `qa/phase-3-rrm004` — your call; per the QA Lead, the QA branch is the forward certification line.

**Pending (seats):**
- RRM-003 QA-logged journal entry is still a placeholder (QA Lead).
- QC-1 / QC-2 / DC-3 status cells still read "pending" although done (cosmetic).

**Next step:** **Backend campaign resumes at BIM-004** (seed factory). The Architect authors the pack. Per the RRM-004 lessons, `QAM/` ships in the pack from day one and scope exceptions are resolved before Q1.

**Prior state (2026-09-30):** **RRM-003-CYBER-PHARMA · CLOSED — GATE Q PASS (QA Lead SOL, 2026-09-29, 26/26 ACs, zero repair rounds) · MERGED TO `main`**
**Branch:** `main` @ `649c36d` (`--no-ff` merge of `qa/phase-3-rrm003`, pushed). **Certified candidate:** `21ea108bb27b965ddc5edae29dc3b1d6971ae576` · QA HEAD `1a94277` · closeout `7309a2f` · merge `649c36d` · code baseline `3d2e655` · pack `a59f069`.
**Last action:** SHA-recording touch (2026-09-30, docs only): RRM-003 closeout/merge SHAs in map §0 + scoreboard, ledger R-006/010/013/014/017/018, RRM-003 `EXECUTION_LOG.md` Closeout; RRM-002 leftovers (`9cb56e9` / `3d2e655`) in its `EXECUTION_LOG.md` + `README.md`. Session log: `agent_docs/SESSIONS/session_2026-09-30.md`.
**⚠️ UNCOMMITTED on `main`:** only this SHA-recording touch — commit it with the RRM-004 opening commit.
**Pending (seats):** RRM-003 Architect journal entry + friction log (Fable) · QA-logged entry (SOL) — placeholders on disk. **Pending (Director):** DA-2 (carried) · retire `phase-3-rrm003` / `qa/phase-3-rrm003` (your call).
**Next step:** **RRM-004 pack authoring (Architect)** — dependency bump, last module of the RRM campaign; then BIM-004.

**Prior state (2026-09-28):** **RRM-002-CYBER-PHARMA · CLOSED — GATE Q PASS (QA Lead, 2026-09-28, zero defects, zero repair rounds) · PENDING MERGE**
**Branch:** `qa/phase-3-rrm002` @ `cb9f7b7e707f206f019b40c7079487888cc14d03` (QA evidence HEAD) + uncommitted P5 closeout. **Certified candidate:** `34e6fb6fd8c4e5c6610f4b0f49177abcb6cc0731` · code baseline `1cd6e46` · closeout commit and merge SHA: recorded by Director at merge.
**Last action:** P5 closeout (docs, evidence, bounded QA cleanup): ledger R-015/R-020 RESOLVED + E-15 · map §0 v1.0.2 · journal (Architect, QA Lead verbatim, friction log) · EXECUTION_LOG Closeout · pack README · QA cleanup (18 never-committed helper/harness files removed, archived outside the repo first; inventory rebuilt; citations resolve). Session log: `agent_docs/SESSIONS/session_2026-09-28.md`.
**Pending (Director):** commit the closeout · `--no-ff` merge `qa/phase-3-rrm002` → `main` · paste `git log --oneline -1` back for the map/ledger on the RRM-003 opening commit · carried from RRM-001: DA-2 Supabase signup OFF (AC-206 NOT YET).
**Next step:** Director merges `qa/phase-3-rrm002` → `main`; **RRM-003 DA-1** (pack authored as a one-shot pilot, mandatory environment preflight).

**Prior state (2026-09-23):** **RRM-001-CYBER-PHARMA · CLOSED — GATE Q PASS (QA Lead, 2026-09-22, zero rework rounds) · MERGED TO `main`**
**Branch:** `main` @ `1cd6e465ebbfeb0842738fcbab1ffbe65e2dbe6b` (`1cd6e46`, `--no-ff` merge of `qa/phase-3-rrm001`, pushed to `origin/main`). **Certified implementation:** `cad164d62a623a115541c0441302de01ff74da5b` · evidence successor `9ab95e5` · closeout commit `2ccf450` · code baseline `5f45fb3` · pack commit `88e2c33`.
**Last action:** merge SHA recorded (2026-09-23) in campaign map §0, ledger resolution rows, `EXECUTION_LOG.md` Closeout, pack README, `QA_CERTIFICATION.md` § QA Cleanup release, `CLOSEOUT_CHECKLIST.md`. The nine deleted `.cjs` QA helpers: removal accepted by the Director (committed as staged in `2ccf450`). Session log: `agent_docs/SESSIONS/session_2026-09-23.md`.
**Pending (Director):** (1) commit this SHA-recording touch with the RRM-002 opening commit · (2) DA-2 Supabase signup OFF + `evidence/DA-2_SUPABASE_SIGNUP_DISABLED.md` (AC-206 stays NOT YET) · (3) doc-repo sync of the Phase 3 map errata · (4) `qa/phase-3-rrm001` retirement is the Director's call.
**Next step:** **RRM-002 pack authoring (Architect)** — RRM-002 branches from `main` @ `1cd6e46`. QA Lead's "QA-logged" journal entry for RRM-001 still owed (SOL).
**⚠️ UNCOMMITTED:** only this SHA-recording touch (map, ledger, execution log, README, certification, checklist, RECOVERY, CHANGELOG, session log, one RESPONSES record). Dev backend still at the 2-table baseline (LIVE APPLY DEFERRED through BIM-004).

**Prior state (2026-09-18):** **RRM-001 RECON AUGMENT delivered** (read-only) on `phase-3-rrm-ffm` @ `5f45fb3` (== `main`). Report: `agent_docs/RECON/RRM001_RECON_2026-09-18.md`. Session log: `agent_docs/SESSIONS/session_2026-09-18.md`.
**Pending:** Director — (1) live `handle_new_user` body: run `select pg_get_functiondef('public.handle_new_user()'::regprocedure);` in the Supabase SQL editor (settles A-002/A-008) · (2) later Phase-2.1 spec versions — on-disk copies are v1.0, code cites v1.3/v1.4 · (3) email-confirmation setting (F11/A-007). Recon **Revision 2** done: F1..F13 + A-001..A-008 mapped; deploy facts waived.
**Next step:** Architect reviews the recon → RRM-001 packet authoring. No source touched; nothing approved for implementation. **Session closed for restart** — full write-up in the session log's "End of Session State".
**⚠️ UNCOMMITTED:** `RECOVERY.md` · `agent_docs/RECON/RRM001_RECON_2026-09-18.md` · `agent_docs/SESSIONS/session_2026-09-18.md` · Operator-dropped `agent_docs/FABLE_CODE_REVIEW.md`, `ASTRA_CODE_REVIEW.md`, `PHASE_2.1/`, `PHASE_2.2/`. HEAD still `5f45fb3`.

**Prior state (2026-09-16):** **BIM-003-CYBER-PHARMA · CLOSED — GATE Q PASS (Sol, 2026-09-15) · MERGED TO `main`**
**Certified SHA:** **`c45949ece1a17f1a3fbb299f5551f911f869c21e`** (`c45949e`) — zero implementation defects across QA Stages A–I; engineering S1 `011eada` · S2 `c2d9348` · S3 `c45949e`.
**Branch:** **`main`** @ **`f7a1d4c`** — the J-19 merge commit ("16sep2026 - merge qa/phase-3-bim003 - BIM-003 CLOSED (Gate Q PASS @ c45949e)"), pushed. **Close batch `60ce6bd`** on `qa/phase-3-bim003` (QA package + closeout docs), pushed. Certified specimen `c45949e` is an ancestor of both. `qa/phase-3-bim003` retirement is the Director's call (as `qa/bim002`).
**Session log:** `agent_docs/SESSIONS/session_2026-09-16.md` (QA day: `session_2026-09-15.md` · engineering: `session_2026-09-14.md`)

**Last action:** **BIM-003 repository closeout** (docs only, 2026-09-16): RECOVERY final · session entry · CHANGELOG close entry · `RULINGS_ADDENDUM.md` + ratified CF-10 (Sol D-1) and E-8 note. Implementation diff vs `c45949e` re-verified **EMPTY** after the edits. No standalone Gate Q report file exists in `QA/` — verdict recorded in `QA/QA_WORK_JOURNAL.md` row 15 + campaign position; Director may paste Sol's text for verbatim filing.

**Module delivered:** `audit_logs` reshaped to Brief §3 (0028; immutability guard incl. R-6a TRUNCATE; FORCE RLS; UPDATE/DELETE revoked from anon+authenticated) · one admin SELECT policy (0029) · `audit_write()` SECURITY DEFINER trigger fn (0030) · thirteen write stamps (0031–0043, E-0) · four `owedbook_*` read wrappers (0044–0047, A-3 mapping) · `npm run audit:prove` (audit-prove/seed/session + symbolic golden, E-2/E-4/R-10) · README + `RUN_NOTES.md` · `RETROSPECTIVE.md` · `src/types/supabase.ts` regenerated (E-7). Errata E-0…E-8 in the spec lane; rulings R-6a/R-8a/R-10 + CF-8/9/10 in `RULINGS_ADDENDUM.md`.

**Campaign board:** BIM-000 ✅ · FIX-001 ✅ · BIM-001 ✅ · PROTO 06 ✅ · BIM-002 ✅ · **BIM-003 ✅** → **next: BIM-004 (seed factory)** → **Phase 3 APPLY SESSION** (Director applies chains 001→002→003→004 to the dev backend with `db:apply`, catalog check after each, harness run after 002) → BIM-005 (CRV).

**Carried flags (owners):** **CF-10** direct member SELECT on `user_data` is unaudited at the DB layer → BIM-005 routes every app read through `owedbook_*`; DB-layer closure = later permissions ruling · **CF-9** `db-verify.mjs` AC7 red since BIM-002 → QA Cleanup re-baseline · **CF-8** (+ additions) harness evidence root by module, `prove.mjs` "18 policies" text, real env prefix for scratch → BIM-005 · **CF-1…CF-7** as recorded in BIM-002's manager §10a · E-8 hygiene: add `supabase/.temp/` to `.gitignore` in a later module · Director: credential rotation on throwaways, `qa/bim002` / `phase-3-proto-6` deletion.

**LIVE APPLY: STILL DEFERRED.** Dev backend remains at the 2-table baseline; the BIM-001→003 chain (`0001–0047`) has been proven from scratch only on throwaways. Applied to the dev backend only in the named Phase 3 APPLY SESSION, after BIM-004.

**⚠️ UNCOMMITTED:** only this SHA-recording touch (RECOVERY, session log, one RESPONSES record). Everything else — QA lane, cleanup, closeout — is in `60ce6bd`, merged at `f7a1d4c`, on `origin/main`.

_(prior module: BIM-002 CLOSED · Gate Q PASS @ `dfc8a6a`, close batch `6171c54`, proto-06 landing zone removed `5c51fff` — preserved below)_
---

**Last action:** **BIM-001-CYBER-PHARMA CLOSED — GATE Q PASS** (Sol, 2026-08-31:
"CLEARED FOR CLOSE-OUT · ENGINEERING REWORK: ZERO", certified SHA `9f8c80d`). Close-out
batch executed: spec AC3/AC12 wording patched per ratified ERRATUM-Q1/Q2 → lifecycle
**QA-VERIFIED** with SHA pinned; manager → **CLOSED** with deliverables map + verdict;
retrospective completed (FLAG-C note + Gate Q addendum + spec-wording process lesson);
QA/ verified holding Sol's report + Cody's full battery (first live QA-execution-agent
run). Board certified green at close: build 22 · tsc · jest 28/128/0. **Live DB still
untouched — live apply is the Director's, post-close.**

**Module history:** BIM-000 CLOSED (`432cf5a`) · FIX-001 CLOSED (`70b38ef`, KIP-2 dead) ·
BIM-001 CLOSED (`9f8c80d`, 16-table schema).

**Also closed since:** **PROTO 06 rig lane** (R1–R5 green: 8 policies, 80-cell matrix,
32-case attack battery, reproducible from empty DB ×2). TRANSFERS.md + FINDINGS.md
consumed by the Architect and copied forward to `agent_docs/ACTIONS/PROTO06/`; policies
and harness on main. Headline: **F-1 — a write policy without a paired SELECT policy
silently no-ops** (binding on BIM-002).

**Pending (Director, carried — status unconfirmed):** **LIVE apply of the BIM-001 chain**
(`db:apply` path, Director only, at the Phase 3 APPLY SESSION) · DATA_CONTRACT §3
amendment staging (**BIM-001's** ERRATUM E-2 — not to be confused with BIM-002's E-2,
which concerns helper grants) · throwaway-credential rotation · delete `phase-3-proto-6`
and `proto-06/` now that BIM-002's harness port is complete.

**Last action (2026-09-01):** **BIM-002 ENGINEERING COMPLETE — all gates X0–X7 GREEN.**
15 RLS policies across 11 tables + 4 helpers (`0016–0027`), isolation harness at
`scripts/rls-harness/` with `npm run rls:prove`. Proven three times from empty on two
throwaway projects: 320-cell matrix, exact row-scoping, 28-case attack battery with every
mutation ground-truthed, and **live-session revocation proven with a byte-identical
token**. Board 28/128/0, types diff vs certified `9f8c80d` EMPTY, zero `src/**` writes.
Errata E-1…E-5; new findings F-10…F-13 in `ACTIONS/PROTO06/TRANSFERS_ADDENDUM_BIM-002.md`.
Templates at `AUTHORITY/RLS_TEMPLATES.md`. Spec ENGINEER EVIDENCE-FILLED (AC13 struck).

**Current state (2026-09-02): PRE-Q COMPLETE — ZERO IMPLEMENTATION DEFECTS, ZERO REWORK.**
Independent QA executed PRE-Q on the disposable `qa/bim002` branch against the throwaway
targets; the specimen cleared with **one spec-prose defect and one generalised finding,
no implementation or harness change**. One-Walk proven on attempt 3 with a byte-identical
token and **no `TOKEN_REFRESHED` event**.

Doc-only bookkeeping applied on this branch: **ERRATUM E-6** (AC3(b) denial-shape wording)
· **F-14** (denial shape depends on which clause denies) · **CF-8** (six QA harness
candidates, owner BIM-005, recorded not executed) · retrospective § PRE-Q. Spec lifecycle
deliberately remains **ENGINEER EVIDENCE-FILLED** — the QA-VERIFIED flip belongs to
certification.

**BIM-002 CLOSED — GATE Q PASS** (Sol, 2026-09-02), certified at **`dfc8a6a`**. Spec
**QA-VERIFIED** with the SHA pinned; manager **CLOSED** with deliverables map; Gate Q
report filed in `ACTIONS/BIM-002-CYBER-PHARMA/QA/`; errata **E-1…E-6** all ruled and
applied; findings **F-10…F-14** in the PROTO06 addendum.
Campaign board: BIM-000 ✅ · FIX-001 ✅ · BIM-001 ✅ · PROTO 06 ✅ · **BIM-002 ✅** →
next: **BIM-003 (audit)**.

**Post-close Director duties (carried, CF-1…CF-8):** credential rotation on **four**
throwaway projects · delete `proto-06/`, `phase-3-proto-6`, and `qa/bim002` · **APPLY
SESSION: re-verify E-4's premise on the dev backend** (CF-2) · CF-1 `owner_user_id`
delete behaviour → BIM-004/Phase 4 · CF-8 harness candidates → BIM-005.

**Next step:** Gate Q → BIM-002 close → **BIM-003 (audit)**. Dev backend remains at the
2-table baseline through BIM-004 (LIVE APPLY DEFERRED). Older carries: numbered-color
predicate rebuild · QA-FINDING-001 · report_files fidelity (CF-3).

**⚠️ UNCOMMITTED:** only this end-of-day RECOVERY/session-log update. Everything else —
implementation, harness, QA package, close-out docs — is committed and merged at
`dfc8a6a`. Operator commits — agent never does.

---

## Where Things Live

| Artifact | Path |
| --- | --- |
| Recovery state (this file) | `RECOVERY.md` — project root |
| Session logs | `agent_docs/SESSIONS/session_YYYY-MM-DD.md` |
| Response artifacts | `agent_docs/RESPONSES/response_<date>_<time>_<slug>.md` |
| Known issues / pitfalls | `agent_docs/KIP_REGISTRY.md` |
| Recon reports | `agent_docs/RECON/` (Operator renamed from `recon/` 2026-08-11) |
| Phase-3 DB starting truth | `agent_docs/DB_BASELINE.md` |
| Module managers | `agent_docs/ACTIONS/<module>/CLAUDE.md` + `ACCEPTANCE_SPEC.md` |
| Protocols | `CLAUDE.md` — project root (sole authority; `WINDSURF.md` deleted 2026-08-11) |

## Standing Rules

- **Git is Operator-only.** The agent runs no mutating git command — ever. It reminds; you decide.

## Known Good State

- **HEAD:** `c45949e` on **`qa/phase-3-bim003`** — the BIM-003 certified SHA (Gate Q PASS 2026-09-15). `main` = `5c51fff` until the J-19 merge. Prior certified: `dfc8a6a` (BIM-002), `9f8c80d` (BIM-001).
- **Working:** Everything — board last certified **22 routes · tsc clean · jest 28/128/0** (BIM-002; S3 re-runs the triad); chain now `0001–0047` (16 tables, **19** RLS policies, 4 helpers, `audit_write()` on 13 tables, immutable `audit_logs`, 4 `owedbook_*` read wrappers); `npm run rls:prove` and `npm run audit:prove` both GREEN on 2026-09-14 after the 47-file chain; board re-certified 22 routes · tsc clean · jest 28/128/0.
- **Broken:** Nothing known. KIP-2 is CLOSED (FIX-001). KIP-1 remains parked. CF-9/CF-10 are carried flags, not breaks.
- **Dev backend:** untouched, still at the 2-table baseline (LIVE APPLY DEFERRED through
  BIM-004).
