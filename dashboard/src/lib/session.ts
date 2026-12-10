import { SignJWT, jwtVerify } from 'jose';

/**
 * Console sessions: a short-lived HS256 JWT in an HttpOnly cookie.
 * Kept dependency-light so it also runs in the proxy (edge) runtime.
 */

export const SESSION_COOKIE = 'ab_session';
export const SESSION_TTL_SECONDS = 12 * 60 * 60;

export type Role = 'owner' | 'analyst';

export interface Session {
  email: string;
  name: string;
  role: Role;
}

function secret(): Uint8Array {
  const s = process.env.SESSION_SECRET ?? 'dev_session_secret_change_me_please_32b';
  return new TextEncoder().encode(s);
}

export async function createSessionToken(s: Session): Promise<string> {
  return new SignJWT({ name: s.name, role: s.role })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(s.email)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(secret());
}

export async function readSessionToken(token: string | undefined): Promise<Session | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ['HS256'] });
    const role = payload.role === 'owner' || payload.role === 'analyst' ? payload.role : null;
    if (!role || typeof payload.sub !== 'string') return null;
    return { email: payload.sub, name: String(payload.name ?? payload.sub), role };
  } catch {
    return null;
  }
}

/** Console accounts. Passwords come from the environment; defaults are for local dev and the public demo. */
export function consoleAccounts(): (Session & { password: string })[] {
  return [
    {
      email: process.env.OWNER_EMAIL ?? 'owner@northstar.demo',
      password: process.env.OWNER_PASSWORD ?? 'agentbridge-demo',
      name: 'Store owner',
      role: 'owner',
    },
    {
      email: process.env.ANALYST_EMAIL ?? 'analyst@northstar.demo',
      password: process.env.ANALYST_PASSWORD ?? 'agentbridge-demo',
      name: 'Risk analyst (read-only)',
      role: 'analyst',
    },
  ];
}
