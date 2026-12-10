import { cookies } from 'next/headers';
import { SESSION_COOKIE, readSessionToken } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = await readSessionToken((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session) return Response.json({ error: { code: 'unauthorized', message: 'Not signed in' } }, { status: 401 });
  return Response.json(session);
}
