import { timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { SESSION_COOKIE, SESSION_TTL_SECONDS, consoleAccounts, createSessionToken } from '@/lib/session';

function same(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { email?: string; password?: string };
  const email = (body.email ?? '').trim().toLowerCase();
  const account = consoleAccounts().find((a) => a.email.toLowerCase() === email);
  // Compare even when the account is unknown, so timing doesn't reveal which emails exist.
  const ok = same(body.password ?? '', account?.password ?? '\u0000invalid') && !!account;
  if (!ok || !account) {
    await new Promise((r) => setTimeout(r, 400));
    return Response.json({ error: { code: 'invalid_credentials', message: 'Email or password is incorrect' } }, { status: 401 });
  }
  const token = await createSessionToken({ email: account.email, name: account.name, role: account.role });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
  return Response.json({ ok: true, role: account.role });
}
