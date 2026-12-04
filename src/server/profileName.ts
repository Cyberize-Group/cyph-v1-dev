// Customer feedback repair (CF-06; Director ruling D-5) — the display-name rule used by POST /api/profile/name.
// Kept out of the route file: a Next.js route file may export only its handlers and route settings (T1-F-01).
export const NAME_MAX = 80;
/** Trimmed, inner whitespace collapsed; null when it is not an acceptable name (same rule as the database function). */
export function cleanName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const name = value.replace(/\s+/g, ' ').trim();
  return name.length >= 1 && name.length <= NAME_MAX && !/[\u0001-\u001f\u007f]/.test(name) ? name : null;
}
