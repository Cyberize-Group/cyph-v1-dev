// Display formatters for the Admin Portal screens.
//
// Customer feedback repair (CF-03, Director ruling 2 Dec 2026): a billing or removal INSTANT is shown in the viewer's own
// timezone, the same in both apps, and the timezone is named wherever the exact cutoff matters. The stored timestamp is
// never changed and nothing here decides access or billing: the database's cutoff instant stays the only authority.
// (Before this repair the charge date was the UTC calendar day, which disagreed with the audit log for the same instant.)
// `timeZone` is for tests and explicit callers; left out, the browser's zone is used.
const valid = (iso: string): Date | null => { const d = new Date(iso); return isNaN(d.getTime()) ? null : d; };

// "2027-01-02T02:53:00Z" → "Jan 1, 2027" for a viewer in America/Chicago. Day precision: renewal and paid-through dates.
export const formatInstantDate = (iso: string, timeZone?: string): string => {
  const d = valid(iso);
  return d ? new Intl.DateTimeFormat("en-US", { year: "numeric", month: "short", day: "numeric", ...(timeZone ? { timeZone } : {}) }).format(d) : "";
};

// "2027-01-02T02:53:00Z" → "Jan 1, 2027, 8:53 PM CST". The exact cutoff with its timezone: scheduled removals.
export const formatInstantCutoff = (iso: string, timeZone?: string): string => {
  const d = valid(iso);
  return d ? new Intl.DateTimeFormat("en-US", { year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short", ...(timeZone ? { timeZone } : {}) }).format(d) : "";
};

// Kept name for the billing rows: now the viewer's-timezone date of the instant (see above).
export const formatChargeDate = (iso: string, timeZone?: string): string => formatInstantDate(iso, timeZone);

// "2026-06-22T14:32:00.000Z" → "2026-06-22 14:32" (raw ISO slice — TZ-stable)
export const formatAuditTime = (iso: string): string =>
  `${iso.slice(0, 10)} ${iso.slice(11, 16)}`;
