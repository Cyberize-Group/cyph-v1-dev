// Customer feedback repair (EC-6, EC-12) — which SOURCE modules may hold the link mint, the mail key and the mail host.
// The rule names the allowed server modules. It is not a count: a third module, or any browser-side module, fails by name.
// (The built browser files are checked separately by scripts/customer-feedback/bundle-scan.mjs.)
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = join(__dirname, '..', '..', '..');
const SRC = join(ROOT, 'src');
const walk = (d: string): string[] => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(n) ? [p] : []; });
type Source = { path: string; text: string };
const real: Source[] = walk(SRC).filter((f) => !f.includes(join('src', '__tests__'))).map((f) => ({ path: relative(ROOT, f), text: readFileSync(f, 'utf8') }));
const code = (s: Source) => s.text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/([^:'"`])\/\/.*$/gm, '$1');   // comments do not count

const ALLOWED: { what: string; pattern: RegExp; modules: string[] }[] = [
  { what: 'mint a one-time link (generateLink)', pattern: /\bgenerateLink\s*\(/, modules: ['src/server/handoff.ts', 'src/server/invitationMail.ts'] },
  { what: 'read the mail key (RESEND_API_KEY)', pattern: /RESEND_API_KEY/, modules: ['src/app/api/build-info/route.ts', 'src/server/invitationMail.ts'] },
  { what: 'name the mail service host', pattern: /api\.resend\.com/, modules: ['src/server/invitationMail.ts'] },
  { what: 'use the invitation sender test seam', pattern: /__setInvitationSenderForTests/, modules: ['src/server/invitationMail.ts'] },
  { what: 'import the invitation wording module', pattern: /from ['"]@\/server\/invitationEmail['"]/, modules: ['src/server/invitationMail.ts'] },
  { what: 'import the invitation mail module', pattern: /from ['"]@\/server\/invitationMail['"]/, modules: ['src/server/staff.ts'] },
];
const browserSide = (s: Source) => /^['"]use client['"]/m.test(s.text) || /^src\/(services|store|types|lib|components)\//.test(s.path);

/** Every breach, by name: a module outside the allowed list, or a browser-side module that touches a server-only thing. */
export function breaches(sources: Source[]): string[] {
  const out: string[] = [];
  for (const rule of ALLOWED) for (const s of sources) {
    if (!rule.pattern.test(code(s))) continue;
    if (!rule.modules.includes(s.path)) out.push(`${s.path}: may not ${rule.what}`);
  }
  for (const s of sources) if (browserSide(s) && /from ['"]@\/server\//.test(code(s))) out.push(`${s.path}: browser-side module imports a server module`);
  return out.sort();
}

describe('server-only boundary for the invitation mail work', () => {
  it('the real source has no breach', () => {
    expect(breaches(real)).toEqual([]);
  });

  it('each allowed module really is a server module, and none is marked for the browser', () => {
    for (const m of new Set(ALLOWED.flatMap((r) => r.modules))) {
      const s = real.find((x) => x.path === m)!;
      expect({ m, found: !!s }).toEqual({ m, found: true });
      expect({ m, server: /^src\/(server|app\/api)\//.test(m) && !/^['"]use client['"]/m.test(s.text) }).toEqual({ m, server: true });
    }
  });

  it('the build-info route reads only whether the key exists; it never returns, logs or passes on its value', () => {
    const route = code(real.find((s) => s.path === 'src/app/api/build-info/route.ts')!);
    expect(route.match(/RESEND_API_KEY/g)).toHaveLength(1);
    expect(route).toMatch(/process\.env\.RESEND_API_KEY \? 'dedicated' : /);
  });

  it('no route or module other than the mail module can reach the test seam, and the seam refuses outside a test run', () => {
    expect(real.filter((s) => /__setInvitationSenderForTests/.test(code(s))).map((s) => s.path)).toEqual(['src/server/invitationMail.ts']);
    expect(code(real.find((s) => s.path === 'src/server/invitationMail.ts')!)).toMatch(/if \(process\.env\.NODE_ENV !== 'test'\) throw new Error\('test seam used outside tests'\)/);
  });

  // S-5: the test data folder (a copy of the certified wording code and a large JSON file) is for tests only.
  it('nothing in the app imports src/testdata', () => {
    const app = real.filter((s) => !s.path.startsWith('src/testdata/'));
    expect(app.filter((s) => /testdata/.test(code(s))).map((s) => s.path)).toEqual([]);
    expect(real.filter((s) => s.path.startsWith('src/testdata/')).map((s) => s.path)).toEqual(['src/testdata/customer-feedback/auditDescribe.main-ebb8c6b.ts']);
  });

  // S-3: build information is a public address; it may say one word about the invitation transport and nothing else new.
  it('build information exposes exactly four fields, and the transport is one of three fixed words', async () => {
    const { GET } = await import('@/app/api/build-info/route');
    const env = { ...process.env };
    const words: string[] = [];
    for (const [transport, key] of [[undefined, undefined], ['dedicated', undefined], ['dedicated', 're_CANARY7f3a9_x'], ['DEDICATED ', 're_CANARY7f3a9_x'], ['hosted', 're_CANARY7f3a9_x'], [undefined, 're_CANARY7f3a9_x']] as const) {
      if (transport === undefined) delete process.env.INVITATION_TRANSPORT; else process.env.INVITATION_TRANSPORT = transport;
      if (key === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = key;
      const res = GET(); const body = await res.json();
      expect(Object.keys(body).sort()).toEqual(['app', 'artifactId', 'invitationTransport', 'revision']);
      expect(JSON.stringify(body)).not.toMatch(/re_CANARY|RESEND|@/);
      words.push(body.invitationTransport);
    }
    process.env = env;
    expect(words).toEqual(['hosted', 'hosted (dedicated requested, mail key missing)', 'dedicated', 'dedicated', 'hosted', 'hosted']);
  });

  // Planted violations: the same checker, given the real source plus one bad file each time.
  it.each([
    ['a third server module that mints a link', { path: 'src/server/profile.ts', text: "export const x = (a: any, e: string) => a.auth.admin.generateLink({ type: 'magiclink', email: e });" }, 'src/server/profile.ts: may not mint a one-time link (generateLink)'],
    ['a browser component that mints a link', { path: 'src/components/admin-portal/Bad.tsx', text: '"use client";\nexport const x = (a: any) => a.auth.admin.generateLink({});' }, 'src/components/admin-portal/Bad.tsx: may not mint a one-time link (generateLink)'],
    ['a route that reads the mail key', { path: 'src/app/api/leak/route.ts', text: 'export const GET = () => Response.json({ k: process.env.RESEND_API_KEY });' }, 'src/app/api/leak/route.ts: may not read the mail key (RESEND_API_KEY)'],
    ['a route that swaps the mail sender', { path: 'src/app/api/hook/route.ts', text: "import { __setInvitationSenderForTests } from '@/server/invitationMail';\nexport const POST = () => { __setInvitationSenderForTests(null); };" }, 'src/app/api/hook/route.ts: may not use the invitation sender test seam'],
    ['a client service that imports the mail module', { path: 'src/services/mail.ts', text: "import { dispatchInvitation } from '@/server/invitationMail';\nexport const send = dispatchInvitation;" }, 'src/services/mail.ts: browser-side module imports a server module'],
    ['a client component that imports the wording module', { path: 'src/components/Preview.tsx', text: "'use client';\nimport { invitationEmail } from '@/server/invitationEmail';\nexport const p = invitationEmail;" }, 'src/components/Preview.tsx: may not import the invitation wording module'],
  ])('planted: %s is caught by name', (_n, planted, expected) => {
    expect(breaches([...real, planted])).toContain(expected);
  });
});
