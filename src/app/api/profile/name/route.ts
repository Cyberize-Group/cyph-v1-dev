// Customer feedback repair (CF-06; Director ruling D-5) — a signed-in person saves their OWN display name.
// The database function public.profile_set_own_name (0074) takes no user id: it writes the caller's row only, with the
// caller's own session. The same name is then stored in the caller's own sign-in profile so the header shows it. Nothing
// here can change an email address, a password, a role or anyone else's record.
import { type NextRequest } from 'next/server';
import { err, ok, sameOrigin } from '@/server/staff';
import { createClient } from '@/utils/supabase/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export const NAME_MAX = 80;
/** Trimmed, inner whitespace collapsed; null when it is not an acceptable name (same rule as the database function). */
export function cleanName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const name = value.replace(/\s+/g, ' ').trim();
  return name.length >= 1 && name.length <= NAME_MAX && !/[\u0001-\u001f\u007f]/.test(name) ? name : null;
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return err(403, 'forbidden', 'Request refused.');
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object' || Object.keys(body).some((k) => k !== 'name')) return err(422, 'invalid_input', 'Check the details and try again.');
  const name = cleanName((body as { name?: unknown }).name);
  if (!name) return err(422, 'invalid_input', `Enter your name (up to ${NAME_MAX} characters).`);
  const supabase = await createClient();
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) return err(401, 'sign_in_required', 'Sign in to continue.');
  const saved = await supabase.rpc('profile_set_own_name', { p_name: name });
  if (saved.error) return saved.error.code === '22023' ? err(422, 'invalid_input', `Enter your name (up to ${NAME_MAX} characters).`) : err(503, 'unavailable', 'Your name could not be saved right now. Try again.');
  // The header reads the name from the person's own sign-in profile; keep it in step. Their own session, their own record.
  const header = await supabase.auth.updateUser({ data: { full_name: name } });
  return ok({ name, headerUpdated: !header.error });
}
