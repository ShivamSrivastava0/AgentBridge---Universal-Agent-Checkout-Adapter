import { cookies } from 'next/headers';
import { SESSION_COOKIE, readSessionToken } from '@/lib/session';
import { forward, serverConfig } from '@/lib/server-config';

/** Merchant console → AgentBridge admin API. The admin key is added here, server-side. */
async function handler(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  // Role check: read-only analysts may look but not change anything.
  if (req.method !== 'GET') {
    const session = await readSessionToken((await cookies()).get(SESSION_COOKIE)?.value);
    if (session?.role !== 'owner') {
      return Response.json({ error: { code: 'forbidden', message: 'Your role is read-only' } }, { status: 403 });
    }
  }
  return forward(req, `/admin/${path.map(encodeURIComponent).join('/')}`, { 'x-admin-key': serverConfig.adminKey });
}

export const dynamic = 'force-dynamic';
export { handler as GET, handler as POST, handler as PATCH };
