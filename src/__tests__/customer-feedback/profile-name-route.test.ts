// Customer feedback repair (CF-06; Director ruling D-5) — POST /api/profile/name. The caller's own name, through the
// caller's own session. The database function takes no user id, so the route cannot name anyone else; these tests pin
// that the route never sends one either, and that email and password are out of reach. Database behaviour (own row only,
// other rows untouched, anon refused) is proven on a real local database by the rehearsal, not here.
import { NextRequest } from 'next/server';

const mock = { user: { id: 'user-a', email: 'a@x.invalid' } as { id: string; email: string } | null, rpc: [] as { fn: string; args: unknown }[], updates: [] as unknown[],
  rpcResult: { data: { name: 'x' }, error: null } as { data: unknown; error: null | { code: string } }, updateError: null as null | { message: string } };
jest.mock('@/utils/supabase/server', () => ({ createClient: async () => ({
  auth: { getUser: async () => ({ data: { user: mock.user } }), updateUser: async (u: unknown) => { mock.updates.push(u); return { error: mock.updateError }; } },
  rpc: async (fn: string, args: unknown) => { mock.rpc.push({ fn, args }); return mock.rpcResult; },
}) }));
jest.mock('@/server/invitationMail', () => ({ dispatchInvitation: jest.fn() }));
import { POST } from '@/app/api/profile/name/route';
import { cleanName } from '@/server/profileName';

const OWN = 'http://localhost:3000';
const post = (body: unknown, origin: string | null = OWN) => POST(new NextRequest(`${OWN}/api/profile/name`, { method: 'POST', headers: { 'content-type': 'application/json', ...(origin ? { origin } : {}) }, body: JSON.stringify(body) }));
beforeAll(() => { process.env.NEXT_PUBLIC_SITE_URL = OWN; process.env.NEXT_PUBLIC_APP_ENV = 'local'; });
beforeEach(() => { Object.assign(mock, { user: { id: 'user-a', email: 'a@x.invalid' }, rpc: [], updates: [], rpcResult: { data: { name: 'x' }, error: null }, updateError: null }); });

describe('cleanName', () => {
  it.each([['  Olive   Owner ', 'Olive Owner'], ['Zoë O\'Neil-Smith', 'Zoë O\'Neil-Smith'], ['<b>Olive</b>', '<b>Olive</b>'], ['N'.repeat(80), 'N'.repeat(80)]])('%j is accepted as %j', (input, out) => expect(cleanName(input)).toBe(out));
  it.each([[''], ['   '], ['N'.repeat(81)], ['Olive\u0007Owner'], [null], [42], [{ name: 'x' }]])('%j is refused', (input) => expect(cleanName(input)).toBeNull());
});

describe('POST /api/profile/name', () => {
  it('saves the caller\'s own name: the database call carries the name and nothing that identifies a user', async () => {
    const r = await post({ name: '  Olive   Owner ' });
    expect(r.status).toBe(200);
    expect((await r.json()).data).toEqual({ name: 'Olive Owner', headerUpdated: true });
    expect(mock.rpc).toEqual([{ fn: 'profile_set_own_name', args: { p_name: 'Olive Owner' } }]);
    expect(mock.updates).toEqual([{ data: { full_name: 'Olive Owner' } }]);   // only the name: never email or password
  });

  it.each([
    ['another user\'s id', { name: 'Mallory', userId: 'user-b' }], ['an email change', { name: 'Olive', email: 'new@x.invalid' }],
    ['a password change', { name: 'Olive', password: 'hunter2hunter2' }], ['an id in place of the name', { id: 'user-b' }],
  ])('a body that tries %s is refused whole; nothing is written', async (_n, body) => {
    expect((await post(body)).status).toBe(422);
    expect(mock.rpc).toEqual([]); expect(mock.updates).toEqual([]);
  });

  it('a request from another site, or with no origin, is refused before anything is read', async () => {
    expect((await post({ name: 'Olive' }, 'https://evil.example')).status).toBe(403);
    expect((await post({ name: 'Olive' }, null)).status).toBe(403);
    expect(mock.rpc).toEqual([]);
  });

  it('signed out: 401, nothing written', async () => {
    mock.user = null;
    expect((await post({ name: 'Olive' })).status).toBe(401);
    expect(mock.rpc).toEqual([]); expect(mock.updates).toEqual([]);
  });

  it('an unacceptable name is refused with words; the database\'s own refusal is passed on the same way', async () => {
    const r = await post({ name: 'N'.repeat(81) });
    expect(r.status).toBe(422); expect((await r.json()).error.message).toBe('Enter your name (up to 80 characters).');
    mock.rpcResult = { data: null, error: { code: '22023' } };
    expect((await post({ name: 'Olive' })).status).toBe(422);
    expect(mock.updates).toEqual([]);   // the header copy is never written when the profile was not
  });

  it('a database failure is reported, and the header copy is not written', async () => {
    mock.rpcResult = { data: null, error: { code: '08006' } };
    expect((await post({ name: 'Olive' })).status).toBe(503);
    expect(mock.updates).toEqual([]);
  });

  it('when only the header copy fails, the saved name is still reported, with the truth about the header', async () => {
    mock.updateError = { message: 'offline' };
    expect((await (await post({ name: 'Olive' })).json()).data).toEqual({ name: 'Olive', headerUpdated: false });
  });
});
