// APBM-007B — OwedBook's narrow privileged invitation module (Director ruling 5). The ONLY 007B use of the service key in
// OwedBook: invited-identity creation and invitation sign-in delivery, called only AFTER the user-authorized SQL check
// (invitation_create / invitation_resend_check) succeeded for the caller. No public signup; an existing identity is
// reused with no password reset. The mail guard runs BEFORE the dispatch claim, so a blocked address consumes no attempt.
// Logs carry fixed text and provider codes only, never an address or token.
//
// Customer feedback repair (CF-01, CF-05; Director scope amendment 2 Dec 2026): a DEDICATED invitation email that names
// the pharmacy, the role and the inviter. Everything before the send is unchanged (pending check, mail guard, dispatch
// claim with its 5-attempt / 60-second limits, identity). Only the last step differs, and only when this app has its own
// mail key (INVITATION_TRANSPORT below):
//   hosted     (default) the provider's generic sign-in email, exactly as before;
//   dedicated  a one-time link is minted for the INVITED address with the Auth admin API (no email is sent by that call),
//              checked to belong to that address, and sent in our own message through the mail API.
// Dedicated needs BOTH an explicit setting, INVITATION_TRANSPORT=dedicated, AND the mail key (Director ruling D-3). A key
// that merely happens to be present changes nothing; the setting without a key is reported as misconfigured and falls
// back to hosted. /api/build-info reports the selected transport (a word, never a secret).
// The link is this app's existing confirmation address with the token hash: opening it signs nobody in; only the button's
// same-origin POST does (src/server/emailLink.ts). The token is single use and is never logged, stored or returned.
// Verified on the provider's own image (local, 2 Dec 2026): generating a link sends no mail, a newer link for the same
// person replaces an older one, and a used link is refused. The email says so ("use the newest").
import { admin } from '@/server/db';
import { invitationEmail, type InvitationContext } from '@/server/invitationEmail';
import { createClient as createPlainClient } from '@supabase/supabase-js';
import { ownOrigin } from '@/lib/appIdentity';
import { guardDecision } from '@/server/mailGuard';

const log = (step: string, reason: string): void => console.error(`[invitation-mail:${step}] ${reason}`);

export type DispatchResult = { status: 'sent' | 'blocked' | 'refused' | 'failed' | 'unconfirmed'; reason?: string; attemptsRemaining?: number };

export const INVITATION_EMAIL_FROM_DEFAULT = 'Pharmacy Books <no-reply@cyberizedev.com>';
const MAIL_API_URL = 'https://api.resend.com/emails';
const TOKEN_HASH = /^[A-Za-z0-9_-]{20,200}$/;   // the same shape src/server/emailLink.ts accepts
export type InvitationTransportState = 'dedicated' | 'hosted' | 'hosted (dedicated requested, mail key missing)';
/** The transport this running build uses, as a non-secret word. Only "dedicated" sends our own message. */
export function invitationTransportState(): InvitationTransportState {
  if ((process.env.INVITATION_TRANSPORT || '').trim().toLowerCase() !== 'dedicated') return 'hosted';
  return process.env.RESEND_API_KEY ? 'dedicated' : 'hosted (dedicated requested, mail key missing)';
}
export const invitationTransport = (): 'dedicated' | 'hosted' => (invitationTransportState() === 'dedicated' ? 'dedicated' : 'hosted');

type MailSender = (req: { key: string; from: string; to: string; subject: string; text: string; html: string }) => Promise<{ status: number; id?: string }>;
const apiSender: MailSender = async ({ key, from, to, subject, text, html }) => {
  const res = await fetch(MAIL_API_URL, {
    method: 'POST', signal: AbortSignal.timeout(15_000),
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': key },
    body: JSON.stringify({ from, to: [to], subject, text, html }),
  });
  const body = (await res.json().catch(() => ({}))) as { id?: string };
  return { status: res.status, id: body.id };
};
let sender: MailSender = apiSender;
/** Test seam only: it refuses to do anything outside a test run, and no route or other module imports it. */
export function __setInvitationSenderForTests(s: MailSender | null): void {
  if (process.env.NODE_ENV !== 'test') throw new Error('test seam used outside tests');
  sender = s ?? apiSender;
}

/** The invitation's own facts, read with the service role AFTER the caller's SQL authority check. Null if anything is missing. */
async function invitationContext(invitationId: string): Promise<Omit<InvitationContext, 'link' | 'appOrigin'> | null> {
  const i = await admin().from('store_invitations').select('role,business_id,account_id,inviter_user_id,expires_at').eq('id', invitationId).maybeSingle();
  const inv = i.data as { role: 'admin' | 'member'; business_id: string; account_id: string; inviter_user_id: string; expires_at: string } | null;
  if (i.error || !inv || (inv.role !== 'admin' && inv.role !== 'member')) return null;
  const [b, a, p] = await Promise.all([
    admin().from('businesses').select('pharmacy_name').eq('id', inv.business_id).maybeSingle(),
    admin().from('accounts').select('owner_user_id').eq('id', inv.account_id).maybeSingle(),
    admin().from('profiles').select('full_name,email').eq('id', inv.inviter_user_id).maybeSingle(),
  ]);
  const pharmacyName = (b.data as { pharmacy_name: string | null } | null)?.pharmacy_name;
  if (b.error || a.error || !pharmacyName) return null;
  const who = p.error ? null : (p.data as { full_name: string | null; email: string | null } | null);
  return { pharmacyName, role: inv.role, inviterName: who?.full_name?.trim() || null, inviterEmail: who?.email?.trim() || null,
    inviterIsOwner: (a.data as { owner_user_id: string | null } | null)?.owner_user_id === inv.inviter_user_id, expiresAt: inv.expires_at };
}

/** Mint a one-time link for exactly this address and send our own message. Never logs or returns the token. */
// Outcomes. 'rejected' = the mail service answered and refused (nothing was sent). 'unconfirmed' = no answer or a
// server-side error: the message MAY have been sent. They are kept apart because the right next step differs: after a
// rejection a Resend is safe; after an unconfirmed send a Resend mints a new link that cancels the one possibly delivered.
type DedicatedOutcome = 'sent' | 'context' | 'link' | 'rejected' | 'unconfirmed';
async function sendDedicated(invitationId: string, email: string, attempt: number): Promise<DedicatedOutcome> {
  const context = await invitationContext(invitationId);
  if (!context) { log('context', 'invitation facts unavailable'); return 'context'; }
  const link = await admin().auth.admin.generateLink({ type: 'magiclink', email });
  const hash = link.data?.properties?.hashed_token ?? '';
  // Recipient binding: the token must belong to the invited address and to nobody else.
  if (link.error || (link.data?.user?.email ?? '').toLowerCase() !== email.toLowerCase() || !TOKEN_HASH.test(hash)) {
    log('link', `mint refused ${link.error?.status ?? ''}`.trim());
    return 'link';
  }
  const message = invitationEmail({ ...context, appOrigin: ownOrigin(), link: `${ownOrigin()}/api/auth/confirm?token_hash=${hash}&type=magiclink` });
  try {
    // One key per claimed attempt: a network retry of the same attempt cannot send twice; a Resend is a new attempt.
    const r = await sender({ key: `invitation/${invitationId}/${attempt}`, from: process.env.INVITATION_EMAIL_FROM || INVITATION_EMAIL_FROM_DEFAULT, to: email, ...message });
    if (r.status >= 200 && r.status < 300 && r.id) return 'sent';
    log('send', `mail api ${r.status}`);
    // 4xx (but not 408/409/429): a definite refusal. Everything else, including a 2xx without a message id, is unknown.
    return r.status >= 400 && r.status < 500 && ![408, 409, 429].includes(r.status) ? 'rejected' : 'unconfirmed';
  } catch { log('send', 'mail api no answer'); return 'unconfirmed'; }
}

async function invitedEmail(invitationId: string): Promise<string | null> {
  const r = await admin().from('store_invitations').select('email,status').eq('id', invitationId).maybeSingle();
  if (r.error || !r.data || (r.data as { status: string }).status !== 'pending') return null;
  return (r.data as { email: string }).email;
}

async function ensureIdentity(email: string): Promise<'existing' | 'created' | 'failed'> {
  const created = await admin().auth.admin.createUser({ email, email_confirm: true });
  if (!created.error) return 'created';
  // Already registered: reuse it, nothing about the identity is changed (no password reset).
  if (created.error.status === 422 || /already/i.test(created.error.message)) return 'existing';
  log('identity', `create refused ${created.error.status ?? ''}`.trim());
  return 'failed';
}

/** Dispatch one invitation email after the caller's SQL authority check passed. */
export async function dispatchInvitation(invitationId: string): Promise<DispatchResult> {
  const email = await invitedEmail(invitationId);
  if (!email) return { status: 'refused', reason: 'not_pending' };
  const guard = guardDecision(email);
  if (!guard.allowed) { log('guard', 'blocked: recipient not allowlisted'); return { status: 'blocked', reason: guard.reason }; }
  const claim = await admin().rpc('invitation_dispatch_claim', { p_invitation: invitationId });
  if (claim.error) { log('claim', `rpc ${claim.error.code}`); return { status: 'failed', reason: 'claim_failed' }; }
  const c = claim.data as { error?: string; attempts_remaining?: number; attempt?: number };
  if (c.error) return { status: 'refused', reason: c.error };
  const identity = await ensureIdentity(email);
  if (identity === 'failed') return { status: 'failed', reason: 'identity', attemptsRemaining: c.attempts_remaining };
  if (invitationTransport() === 'dedicated') {
    // The attempt number comes from the claim itself (0064: 'attempt', i.dispatch_attempts + 1). It is the per-send part
    // of the mail key, so a claim without a whole positive number is refused here rather than given a shared default.
    const attempt = c.attempt;
    if (typeof attempt !== 'number' || !Number.isInteger(attempt) || attempt < 1) { log('claim', 'no attempt number'); return { status: 'failed', reason: 'claim_failed', attemptsRemaining: c.attempts_remaining }; }
    const outcome = await sendDedicated(invitationId, email, attempt);
    if (outcome === 'sent') return { status: 'sent', attemptsRemaining: c.attempts_remaining };
    if (outcome === 'unconfirmed') return { status: 'unconfirmed', reason: outcome, attemptsRemaining: c.attempts_remaining };
    return { status: 'failed', reason: outcome, attemptsRemaining: c.attempts_remaining };
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return { status: 'failed', reason: 'configuration' };
  const anon = createPlainClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  // The EXACT allowlisted confirm address with nothing appended: the approved magic-link template builds
  // `{{ .RedirectTo }}?token_hash=…`, so any query here would break the link (APBM-007A template rule). The invitee
  // reaches /invitations because confirmSubmit sends a person with pending invitations there after sign-in.
  const sent = await anon.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: `${ownOrigin()}/api/auth/confirm` } });
  if (sent.error) { log('send', `provider ${sent.error.status ?? sent.error.code ?? 'error'}`); return { status: 'failed', reason: 'provider', attemptsRemaining: c.attempts_remaining }; }
  return { status: 'sent', attemptsRemaining: c.attempts_remaining };
}
