// Customer feedback repair (CF-01, CF-05; 2 Dec 2026) — the dedicated invitation email. No network and no mail: the Auth
// admin API, the mail API and the database are fakes. What is proven here is wording, escaping, recipient binding, the
// unchanged guard/claim order and that the token never reaches a log. Real delivery is NOT proven by these tests.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { NextRequest } from 'next/server';
import { escapeHtml, invitationEmail, oneLine, type InvitationContext } from '@/server/invitationEmail';
import rehearsal from '@/testdata/customer-feedback/audit-rehearsal.json';

const INVITED = 'new.person+store@rehearsal.invalid';
const TOKEN = 'h'.repeat(56);
type Row = Record<string, unknown> | null;
const tables: Record<string, Row> = {};
const mockRpc = jest.fn(async (): Promise<{ data: unknown; error: unknown }> => ({ data: { attempts_remaining: 3, attempt: 2 }, error: null }));
const mockCreateUser = jest.fn(async () => ({ error: { status: 422, message: 'already registered' } }));
const mockGenerateLink = jest.fn(async (): Promise<{ data: unknown; error: unknown }> => ({ data: { user: { email: INVITED }, properties: { hashed_token: TOKEN } }, error: null }));
const mockOtp = jest.fn(async () => ({ error: null }));
jest.mock('@/server/db', () => ({ admin: () => ({
  from: (table: string) => { const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: tables[table] ?? null, error: null }) }; return q; },
  rpc: mockRpc, auth: { admin: { createUser: mockCreateUser, generateLink: mockGenerateLink } },
}) }));
jest.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth: { signInWithOtp: mockOtp } }) }));
jest.mock('@/utils/supabase/server', () => ({ createClient: async () => ({ auth: { verifyOtp: jest.fn() } }) }));
jest.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined, getAll: () => [] }) }));
import { __setInvitationSenderForTests, dispatchInvitation, invitationTransport, invitationTransportState } from '@/server/invitationMail';
import { GET as buildInfo } from '@/app/api/build-info/route';
import { deliveryText } from '@/components/admin-portal/LiveStaffPanel';
import { confirmEntry } from '@/server/emailLink';

const base: InvitationContext = { pharmacyName: 'Main Street Pharmacy', role: 'member', inviterName: 'Olive Owner', inviterEmail: 'olive@owner.invalid', inviterIsOwner: true,
  expiresAt: '2026-12-09T02:53:00+00:00', link: `http://localhost:3000/api/auth/confirm?token_hash=${TOKEN}&type=magiclink`, appOrigin: 'http://localhost:3000' };

describe('invitation wording', () => {
  it.each([
    ['Member invited by the owner', { role: 'member' as const }, 'Olive Owner (the account owner) invited you to join Main Street Pharmacy on Pharmacy Books as a Member.'],
    ['Store admin invited by the owner', { role: 'admin' as const }, 'Olive Owner (the account owner) invited you to join Main Street Pharmacy on Pharmacy Books as a Store admin.'],
    ['Helper: a Member invited by the store admin', { inviterName: 'Ada Admin', inviterIsOwner: false }, 'Ada Admin (the store admin) invited you to join Main Street Pharmacy on Pharmacy Books as a Member.'],
    ['an inviter with no saved name is shown by the address they are known by, never a made-up name', { inviterName: null }, 'olive@owner.invalid (the account owner) invited you'],
    ['an inviter with no profile is described by role alone', { inviterName: null, inviterEmail: null, inviterIsOwner: false }, 'The store admin invited you to join Main Street Pharmacy'],
  ])('%s', (_n, over, sentence) => {
    const m = invitationEmail({ ...base, ...over });
    expect(m.text).toContain(sentence);
    expect(m.subject).toBe("You're invited to Main Street Pharmacy on Pharmacy Books");
  });

  it('says it is an invitation, not a requested sign-in, and never borrows the sign-in email\'s words', () => {
    const m = invitationEmail(base);
    expect(m.text).toContain('This is an invitation. It is not a sign-in you asked for, and nothing changes unless you accept it.');
    expect(m.subject).not.toMatch(/sign-in link/i);
    expect(m.text).not.toMatch(/If you did not request this email/i);
    expect(m.text).toContain('use the newest: a newer link replaces the older ones');   // CF-05: threaded copies
    expect(m.text).toContain('Your invitation will be waiting until Wed, 09 Dec 2026 02:53 UTC');
  });

  it('carries the one-time link exactly once in each part, and no second link that could sign anyone in', () => {
    const m = invitationEmail(base);
    expect(m.text.split(base.link)).toHaveLength(2);
    expect(m.html.match(/<a /g)).toHaveLength(1);
    expect(m.html).toContain(`href="${base.link.replace('&', '&amp;')}"`);
    expect((m.text + m.html).match(/token_hash=/g)).toHaveLength(2);
    expect(m.subject).not.toContain(TOKEN);
  });

  it('customer-typed names cannot break the subject line or inject markup', () => {
    const m = invitationEmail({ ...base, pharmacyName: 'Rx <b>Best</b>\r\nBcc: victim@x.invalid\u2028 & "Sons"', inviterName: '<img src=x onerror=alert(1)>' });
    expect(m.subject).toBe('You\'re invited to Rx <b>Best</b> Bcc: victim@x.invalid & "Sons" on Pharmacy Books');
    expect(m.subject).not.toMatch(/[\r\n\u2028]/);
    expect(m.html).not.toMatch(/<b>|<img|onerror=alert\(1\)>/);
    expect(m.html).toContain('Rx &lt;b&gt;Best&lt;/b&gt; Bcc: victim@x.invalid &amp; &quot;Sons&quot;');
    expect(m.html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(oneLine('a'.repeat(300)).length).toBe(120);
  });

  // D-10: hostile, address-like and misleading names. Bounded, flattened, escaped. An address-like name is NOT filtered:
  // it stays readable text, and a mail app may still auto-link it. That residual risk is recorded, not hidden.
  it('length bounds: pharmacy name 120 and inviter name 80, so the subject is at most 156 characters', () => {
    const m = invitationEmail({ ...base, pharmacyName: 'P'.repeat(300), inviterName: 'N'.repeat(300) });
    expect(m.subject.length).toBe("You're invited to ".length + 120 + ' on Pharmacy Books'.length);
    expect(m.subject.length).toBe(156);
    expect(m.text.split('\n')[0]).toContain(`${'N'.repeat(79)}… (the account owner)`);
  });
  it('invisible direction and joining marks are removed, so a name cannot be reordered or disguised', () => {
    const m = invitationEmail({ ...base, pharmacyName: 'Main\u202Eycamrahp\u202C \u200BStreet\u2066\u2069\uFEFF', inviterName: 'Olive\u200F Owner' });
    expect(m.subject).toBe("You're invited to Mainycamrahp Street on Pharmacy Books");
    expect(m.text).toContain('Olive Owner (the account owner)');
    expect(m.subject + m.text + m.html).not.toMatch(/[\u061c\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/);
  });
  it('an address-like or instruction-like pharmacy name is carried as plain escaped text: no anchor is created by us, and the one real link is unchanged', () => {
    const name = 'https://evil.example/login Click here to verify your password';
    const m = invitationEmail({ ...base, pharmacyName: name, inviterName: 'Pharmacy Books Support <support@pharmacybooks.com>' });
    expect(m.html.match(/<a /g)).toHaveLength(1);
    expect(m.html).toContain(`href="${base.link.replace('&', '&amp;')}"`);
    expect(m.html).not.toContain('href="https://evil.example');
    expect(m.html).toContain('Pharmacy Books Support &lt;support@pharmacybooks.com&gt; (the account owner)');
    expect(m.subject).toBe(`You're invited to ${name} on Pharmacy Books`);   // readable, unfiltered: the recorded residual risk
    expect((m.text.match(/token_hash=/g) ?? [])).toHaveLength(1);
  });
  it('D-15: one token-bearing link, plus this app\'s own fixed address for recovery and nothing else', () => {
    const m = invitationEmail(base);
    const urls = m.text.match(/https?:\/\/[^\s,]+/g) ?? [];
    expect(urls).toEqual([base.link, 'http://localhost:3000']);
    expect(urls.filter((u) => u.includes('token_hash'))).toHaveLength(1);
    expect(m.text).toContain('On the "Finish signing in" page that opens, press the Sign in button.');   // D-8: the real page and button names
    expect(escapeHtml(`<>&"'`)).toBe('&lt;&gt;&amp;&quot;&#39;');
  });
});

describe('dispatch: dedicated transport', () => {
  const env = { ...process.env };
  const sent: { key: string; from: string; to: string; subject: string; text: string; html: string }[] = [];
  let logs: jest.SpyInstance;
  beforeEach(() => {
    Object.assign(process.env, { MAIL_ALLOWLIST: INVITED, MAIL_RECIPIENT_POLICY: '', NEXT_PUBLIC_SUPABASE_URL: 'https://example.supabase.co', NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
      NEXT_PUBLIC_APP_ENV: 'local', RESEND_API_KEY: 're_test_not_a_real_key', INVITATION_TRANSPORT: 'dedicated' });
    delete process.env.INVITATION_EMAIL_FROM;
    Object.assign(tables, {
      store_invitations: { email: INVITED, status: 'pending', role: 'admin', business_id: 'b1', account_id: 'a1', inviter_user_id: 'u-owner', expires_at: '2026-12-09T02:53:00+00:00' },
      businesses: { pharmacy_name: 'Main Street Pharmacy' }, accounts: { owner_user_id: 'u-owner' }, profiles: { full_name: 'Olive Owner', email: 'olive@owner.invalid' },
    });
    sent.length = 0;
    __setInvitationSenderForTests(async (req) => { sent.push(req); return { status: 200, id: 'msg_1' }; });
    logs = jest.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => { process.env = { ...env }; __setInvitationSenderForTests(null); logs.mockRestore(); jest.clearAllMocks(); });

  it('sends one contextual message to the invited address, with this app\'s own confirm link and a per-attempt key', async () => {
    expect(invitationTransport()).toBe('dedicated');
    expect(await dispatchInvitation('inv-1')).toEqual({ status: 'sent', attemptsRemaining: 3 });
    expect(mockRpc).toHaveBeenCalledWith('invitation_dispatch_claim', { p_invitation: 'inv-1' });
    expect(mockGenerateLink).toHaveBeenCalledWith({ type: 'magiclink', email: INVITED });
    expect(mockOtp).not.toHaveBeenCalled();   // no second, generic sign-in email
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ key: 'invitation/inv-1/2', to: INVITED, from: 'Pharmacy Books <no-reply@cyberizedev.com>', subject: "You're invited to Main Street Pharmacy on Pharmacy Books" });
    expect(sent[0].text).toContain('Olive Owner (the account owner) invited you to join Main Street Pharmacy on Pharmacy Books as a Store admin.');
    expect(sent[0].text).toContain(`http://localhost:3000/api/auth/confirm?token_hash=${TOKEN}&type=magiclink`);
  });

  it('the token and the address never reach a log, even when the mail API refuses', async () => {
    __setInvitationSenderForTests(async () => ({ status: 422 }));
    expect(await dispatchInvitation('inv-1')).toEqual({ status: 'failed', reason: 'rejected', attemptsRemaining: 3 });
    const logged = logs.mock.calls.flat().join(' ');
    expect(logged).toContain('mail api 422');
    expect(logged).not.toContain(TOKEN); expect(logged).not.toContain(INVITED);
  });

  it('recipient binding: a link minted for any other address is never sent', async () => {
    mockGenerateLink.mockResolvedValueOnce({ data: { user: { email: 'someone.else@rehearsal.invalid' }, properties: { hashed_token: TOKEN } }, error: null });
    expect(await dispatchInvitation('inv-1')).toEqual({ status: 'failed', reason: 'link', attemptsRemaining: 3 });
    expect(sent).toHaveLength(0);
    mockGenerateLink.mockResolvedValueOnce({ data: { user: { email: INVITED }, properties: { hashed_token: 'short' } }, error: null });
    expect((await dispatchInvitation('inv-1')).reason).toBe('link');
    expect(sent).toHaveLength(0);
  });

  it('the mail guard still runs first: a blocked address uses no attempt, mints no link and sends nothing', async () => {
    process.env.MAIL_ALLOWLIST = 'other@rehearsal.invalid';
    expect(await dispatchInvitation('inv-1')).toEqual({ status: 'blocked', reason: 'blocked_not_allowlisted' });
    expect(mockRpc).not.toHaveBeenCalled(); expect(mockGenerateLink).not.toHaveBeenCalled(); expect(sent).toHaveLength(0);
  });

  it.each(['too_soon', 'attempts_exhausted', 'expired', 'not_pending'])('the dispatch limits still decide: a claim refused with %s mints no link and sends nothing', async (reason) => {
    mockRpc.mockResolvedValueOnce({ data: { error: reason }, error: null });
    expect(await dispatchInvitation('inv-1')).toEqual({ status: 'refused', reason });
    expect(mockGenerateLink).not.toHaveBeenCalled(); expect(sent).toHaveLength(0);
  });

  it('an invitation that is no longer pending is refused before anything else', async () => {
    tables.store_invitations = { ...tables.store_invitations, status: 'accepted' };
    expect(await dispatchInvitation('inv-1')).toEqual({ status: 'refused', reason: 'not_pending' });
    expect(mockRpc).not.toHaveBeenCalled(); expect(sent).toHaveLength(0);
  });

  it('when the pharmacy cannot be read, nothing vague is sent: the attempt fails and no link is minted', async () => {
    tables.businesses = null;
    expect(await dispatchInvitation('inv-1')).toEqual({ status: 'failed', reason: 'context', attemptsRemaining: 3 });
    expect(mockGenerateLink).not.toHaveBeenCalled(); expect(sent).toHaveLength(0);
  });

  it('a resend is a new claimed attempt with its own key (no duplicate of the same attempt, no reuse across attempts)', async () => {
    await dispatchInvitation('inv-1');
    mockRpc.mockResolvedValueOnce({ data: { attempts_remaining: 2, attempt: 3 }, error: null });
    await dispatchInvitation('inv-1');
    expect(sent.map((s) => s.key)).toEqual(['invitation/inv-1/2', 'invitation/inv-1/3']);
  });

  // EC-2: what the inviter is told for each failure. "Resend" is offered only when nothing can have been sent.
  it.each([
    ['the mail service refuses the message (4xx)', async () => ({ status: 403 }), { status: 'failed', reason: 'rejected' }, 'Invitation saved. The email was not sent; use Resend.'],
    ['the mail service has a server error (5xx)', async () => ({ status: 503 }), { status: 'unconfirmed', reason: 'unconfirmed' }, /could not confirm that the email was sent/],
    ['the mail service says the key was already used (409)', async () => ({ status: 409 }), { status: 'unconfirmed', reason: 'unconfirmed' }, /Ask the person to check their inbox first/],
    ['the mail service is throttling (429)', async () => ({ status: 429 }), { status: 'unconfirmed', reason: 'unconfirmed' }, /Use Resend only if nothing arrived/],
    ['the mail service does not answer in time (timeout)', async () => { throw Object.assign(new Error('The operation was aborted due to timeout'), { name: 'TimeoutError' }); }, { status: 'unconfirmed', reason: 'unconfirmed' }, /a resend replaces the earlier link/],
    ['a success answer without a message id', async () => ({ status: 200 }), { status: 'unconfirmed', reason: 'unconfirmed' }, /could not confirm/],
  ] as const)('%s', async (_n, answer, result, words) => {
    __setInvitationSenderForTests(answer as never);
    const r = await dispatchInvitation('inv-1');
    expect(r).toEqual({ ...result, attemptsRemaining: 3 });
    const shown = deliveryText(r.status);
    if (typeof words === 'string') expect(shown).toBe(words); else expect(shown).toMatch(words);
    expect(logs.mock.calls.flat().join(' ')).not.toContain(TOKEN);
  });
  it('the other failures: unreadable pharmacy and a refused mint both read "was not sent; use Resend", and sent reads sent', async () => {
    tables.businesses = null;
    expect(deliveryText((await dispatchInvitation('inv-1')).status)).toBe('Invitation saved. The email was not sent; use Resend.');
    tables.businesses = { pharmacy_name: 'Main Street Pharmacy' };
    mockGenerateLink.mockResolvedValueOnce({ data: null, error: { status: 429 } });
    const refusedMint = await dispatchInvitation('inv-1');
    expect(refusedMint).toEqual({ status: 'failed', reason: 'link', attemptsRemaining: 3 });
    expect(deliveryText(refusedMint.status)).toBe('Invitation saved. The email was not sent; use Resend.');
    expect(sent).toHaveLength(0);
    expect(deliveryText('sent')).toBe('Invitation email sent.');
    expect(deliveryText('blocked')).toMatch(/Email delivery is disabled for this address/);
  });

  // EC-1: the per-send key comes from the claim's own attempt number; nothing is defaulted.
  it('a claim answer without an attempt number sends nothing (no shared default key)', async () => {
    mockRpc.mockResolvedValueOnce({ data: { attempts_remaining: 3 }, error: null });
    expect(await dispatchInvitation('inv-1')).toEqual({ status: 'failed', reason: 'claim_failed', attemptsRemaining: 3 });
    expect(mockGenerateLink).not.toHaveBeenCalled(); expect(sent).toHaveLength(0);
  });

  // EC-1, against the REAL claim: src/testdata/customer-feedback/audit-rehearsal.json holds what public.invitation_dispatch_claim (0064, unchanged)
  // returned on the local database for one invitation: the first send, an immediate second, and a second after 60 seconds.
  it('two real claims for one invitation give two different mail keys; the refused claim in between sends nothing', async () => {
    const real = (rehearsal as unknown as { dispatchClaims: { invitationId: string; first: { attempt: number; attempts_remaining: number }; immediateSecond: { error: string }; afterSixtySeconds: { attempt: number; attempts_remaining: number } } }).dispatchClaims;
    expect([real.first.attempt, real.afterSixtySeconds.attempt]).toEqual([1, 2]);   // 0064: 'attempt', i.dispatch_attempts + 1
    expect(real.immediateSecond).toEqual({ error: 'too_soon' });
    for (const answer of [real.first, real.immediateSecond, real.afterSixtySeconds]) { mockRpc.mockResolvedValueOnce({ data: answer, error: null }); }
    const results = [await dispatchInvitation(real.invitationId), await dispatchInvitation(real.invitationId), await dispatchInvitation(real.invitationId)];
    expect(results.map((r) => r.status)).toEqual(['sent', 'refused', 'sent']);
    expect(sent.map((m) => m.key)).toEqual([`invitation/${real.invitationId}/1`, `invitation/${real.invitationId}/2`]);
    expect(new Set(sent.map((m) => m.key)).size).toBe(2);
    expect(mockGenerateLink).toHaveBeenCalledTimes(2);   // the refused claim minted no link, so it cancelled nothing
  });

  // EC-3 / D-3: explicit enablement, and a non-secret indicator.
  it('the mail key alone does not switch the transport; the setting alone is reported as misconfigured and stays hosted', async () => {
    delete process.env.INVITATION_TRANSPORT;
    expect(invitationTransportState()).toBe('hosted');
    expect(await dispatchInvitation('inv-1')).toEqual({ status: 'sent', attemptsRemaining: 3 });
    expect(mockOtp).toHaveBeenCalledTimes(1); expect(mockGenerateLink).not.toHaveBeenCalled(); expect(sent).toHaveLength(0);
    process.env.INVITATION_TRANSPORT = 'dedicated'; delete process.env.RESEND_API_KEY;
    expect(invitationTransportState()).toBe('hosted (dedicated requested, mail key missing)');
    expect(invitationTransport()).toBe('hosted');
  });
  it('build information names the selected transport and never contains the key', async () => {
    const body = JSON.stringify(await buildInfo().json());
    expect(JSON.parse(body).invitationTransport).toBe('dedicated');
    expect(body).not.toContain('re_test_not_a_real_key');
    delete process.env.INVITATION_TRANSPORT;
    expect((await buildInfo().json()).invitationTransport).toBe('hosted');
  });
  it('the test seam refuses to work outside a test run', () => {
    const before = process.env.NODE_ENV;
    (process.env as Record<string, string>).NODE_ENV = 'production';
    expect(() => __setInvitationSenderForTests(null)).toThrow('test seam used outside tests');
    (process.env as Record<string, string>).NODE_ENV = before as string;
  });

  it('without the mail key nothing changes: the hosted sign-in email is used and no link is minted here', async () => {
    delete process.env.RESEND_API_KEY;
    expect(invitationTransport()).toBe('hosted');
    expect(await dispatchInvitation('inv-1')).toEqual({ status: 'sent', attemptsRemaining: 3 });
    expect(mockOtp).toHaveBeenCalledWith(expect.objectContaining({ email: INVITED, options: { shouldCreateUser: false, emailRedirectTo: 'http://localhost:3000/api/auth/confirm' } }));
    expect(mockGenerateLink).not.toHaveBeenCalled(); expect(sent).toHaveLength(0);
  });
});

describe('the link lands on the existing confirmation step, which still redeems nothing on GET', () => {
  beforeAll(() => { process.env.NEXT_PUBLIC_SITE_URL = 'http://localhost:3000'; });
  it('GET with the invitation link shape stores the context and goes to the page with the button; no session, no provider call', () => {
    const r = confirmEntry(new NextRequest(`http://localhost:3000/api/auth/confirm?token_hash=${TOKEN}&type=magiclink`));
    expect(r.status).toBe(303);
    expect(r.headers.get('location')).toBe('http://localhost:3000/auth/confirm');
    expect(r.headers.get('location')).not.toContain(TOKEN);
    expect(r.headers.get('set-cookie')).toMatch(/HttpOnly/i);
  });
  it('an ordinary sign-in request does not use the invitation wording module (unrelated mail never claims an invitation)', () => {
    const source = readFileSync(join(__dirname, '..', '..', 'server', 'emailLink.ts'), 'utf8');
    expect(source).not.toMatch(/invitationEmail|invited you/);
  });
});
