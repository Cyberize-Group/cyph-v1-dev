// Customer feedback repair (CF-01, CF-05; Director scope amendment 2 Dec 2026) — the wording of a store invitation
// email. Pure: no database, no network, no environment. Every value is server-authoritative (read from the invitation's
// own row by src/server/invitationMail.ts); nothing here comes from the browser.
//
// What the message must do: say it is an INVITATION (not a sign-in the reader asked for), name Pharmacy Books, the
// pharmacy, the role and who invited them, and carry exactly ONE link. That link opens the existing confirmation page;
// only the button there signs anyone in (AUTH_HANDOFF_CONTRACT §11), so a mail scanner that opens it uses nothing up.
// Free text typed by customers (the pharmacy's and the inviter's names) is flattened for the subject and escaped for HTML.
//
// Director rulings, 2 Dec 2026:
//   D-10  customer-typed names are allowed under the alpha mail guard, with length bounds, HTML escaping and subject
//         safety. Escaping does not stop a pharmacy NAMED like a web address or an instruction: a mail app may still turn
//         such a name into a link. That residual content-abuse risk is a production-readiness item, not solved here.
//   D-15  exactly one token-bearing link, plus this app's own public address as plain text for recovery. The address is
//         the build's fixed origin (src/lib/appIdentity.ts), never customer text and never a second credential.
//   D-8   the page is titled "Finish signing in" and its button is "Sign in"; the email uses those exact words.
import { BRAND } from '@/components/global/brand';

export interface InvitationContext {
  pharmacyName: string;
  role: 'admin' | 'member';
  /** The inviter's saved name, when there is one. Never derived from an email address. */
  inviterName: string | null;
  inviterEmail: string | null;
  /** True when the inviter is the account owner at send time; otherwise they are the pharmacy's store admin. */
  inviterIsOwner: boolean;
  /** When the invitation itself lapses (a stored instant). Shown in UTC, labelled: the server cannot know the reader's zone. */
  expiresAt: string;
  /** The one-time link to this app's own confirmation page. */
  link: string;
  /** This app's origin, for the fallback instruction when the link has expired. */
  appOrigin: string;
}

const ROLE_WORD = { admin: 'Store admin', member: 'Member' } as const;
const ROLE_MEANS = {
  admin: 'A Store admin can see this pharmacy\'s data and manage the people who have access to it. It does not include billing or ownership.',
  member: 'A Member can see this pharmacy\'s data. It does not include managing people, billing or ownership.',
} as const;

/** One line of plain text: control characters and line breaks removed, runs of space collapsed, bounded length. */
export const oneLine = (value: string, max = 120): string => {
  // Control characters and line/paragraph separators become a space (no header or layout break). Invisible direction
  // and joining marks are removed: they can reorder or disguise how a name reads in a subject line.
  const flat = value.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ').replace(/[\u061c\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max - 1).trimEnd()}…` : flat;
};
export const escapeHtml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const utc = (iso: string): string => { const d = new Date(iso); return isNaN(d.getTime()) ? '' : d.toUTCString().replace(/:\d\d GMT$/, ' UTC'); };

export function invitationEmail(c: InvitationContext): { subject: string; text: string; html: string } {
  const pharmacy = oneLine(c.pharmacyName) || 'a pharmacy';
  const role = ROLE_WORD[c.role];
  const position = c.inviterIsOwner ? 'the account owner' : 'the store admin';
  // Truthful and minimal: the saved name if there is one, otherwise the address they are known by; otherwise the role alone.
  const named = c.inviterName ? oneLine(c.inviterName, 80) : c.inviterEmail ? oneLine(c.inviterEmail, 254) : '';
  const inviter = named ? `${named} (${position})` : `${position[0].toUpperCase()}${position.slice(1)}`;
  const until = utc(c.expiresAt);
  const subject = `You're invited to ${pharmacy} on ${BRAND.name}`;
  const lines = [
    `${inviter} invited you to join ${pharmacy} on ${BRAND.name} as a ${role}.`,
    '',
    ROLE_MEANS[c.role],
    '',
    'This is an invitation. It is not a sign-in you asked for, and nothing changes unless you accept it.',
    '',
    'To respond:',
    '1. Open this link. It works once and expires soon.',
    `   ${c.link}`,
    '2. On the "Finish signing in" page that opens, press the Sign in button. (That button is there so an email scanner cannot use your link.)',
    '3. Accept or decline on the Invitations page.',
    '',
    `If the link no longer works, go to ${c.appOrigin}, choose "Email me a sign-in link" and use this email address. Your invitation will be waiting${until ? ` until ${until}` : ''}.`,
    'If you get more than one of these emails, use the newest: a newer link replaces the older ones.',
    '',
    `If you were not expecting this, you can ignore this email. Questions: ${BRAND.supportEmail}`,
  ];
  const e = escapeHtml;
  const html = [
    '<!doctype html><html><body style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;color:#1f2937;background:#ffffff">',
    `<h2 style="font-size:20px;margin:0 0 12px">You're invited to ${e(pharmacy)}</h2>`,
    `<p>${e(inviter)} invited you to join <strong>${e(pharmacy)}</strong> on ${e(BRAND.name)} as a <strong>${e(role)}</strong>.</p>`,
    `<p>${e(ROLE_MEANS[c.role])}</p>`,
    '<p>This is an invitation. It is not a sign-in you asked for, and nothing changes unless you accept it.</p>',
    `<p><a href="${e(c.link)}" style="display:inline-block;padding:10px 16px;background:#288472;color:#ffffff;text-decoration:none;border-radius:8px">Open your invitation</a></p>`,
    '<p>The link works once and expires soon. On the &quot;Finish signing in&quot; page that opens, press the Sign in button, then accept or decline on the Invitations page. (That button is there so an email scanner cannot use your link.)</p>',
    `<p>If the link no longer works, go to ${e(c.appOrigin)}, choose &quot;Email me a sign-in link&quot; and use this email address. Your invitation will be waiting${until ? ` until ${e(until)}` : ''}.</p>`,
    '<p>If you get more than one of these emails, use the newest: a newer link replaces the older ones.</p>',
    `<p style="font-size:13px;color:#6b7280">If you were not expecting this, you can ignore this email. Questions: ${e(BRAND.supportEmail)}</p>`,
    '</body></html>',
  ].join('\n');
  return { subject, text: lines.join('\n'), html };
}
