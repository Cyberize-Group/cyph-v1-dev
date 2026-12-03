// APBM-007B — read-only served-build identity (ENGINEERING_COMMANDS.md "Build identity"): app, revision, artifact id only.
import { NextResponse } from 'next/server';
import { APP_ID } from '@/lib/appIdentity';

// Customer feedback repair (Director ruling D-3): which invitation transport this running build selected, as a word.
// Read from two environment names only; no secret value, address or key fragment is ever returned.
const invitationTransport = (): string => ((process.env.INVITATION_TRANSPORT || '').trim().toLowerCase() !== 'dedicated' ? 'hosted'
  : process.env.RESEND_API_KEY ? 'dedicated' : 'hosted (dedicated requested, mail key missing)');

export const dynamic = 'force-dynamic';

export function GET() {
  return NextResponse.json({ app: APP_ID, revision: process.env.APBM_BUILD_REVISION ?? 'unrecorded', artifactId: process.env.APBM_BUILD_ARTIFACT_ID ?? 'unlabelled-build',
    invitationTransport: invitationTransport() },
    { headers: { 'Cache-Control': 'no-store' } });
}
