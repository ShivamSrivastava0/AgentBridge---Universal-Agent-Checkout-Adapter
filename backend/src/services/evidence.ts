import * as jose from 'jose';
import type { AppContext } from '../context.js';
import { env } from '../config/env.js';
import { canonicalJson } from '../lib/ids.js';
import { formatPaise } from '../lib/money.js';
import { MANDATE_ALG, publicJwks, signingKey } from '../trust/keys.js';
import { cartHash } from './catalog.js';
import { getOrderEvents, getOrderWithItems } from './orders.js';

/**
 * Dispute evidence pack.
 *
 * Everything a merchant needs to answer "my agent did it, not me": the signed
 * permission the shopper gave, the exact cart that was authorised, every rule
 * that was checked, the timeline, and the public key to re-verify it all.
 * The pack itself is signed (detached ES256 JWS over its canonical JSON), so
 * any edit after download is detectable.
 */

export const EVIDENCE_FORMAT = 'agentbridge.evidence';
export const EVIDENCE_VERSION = 1;

type Verdict = 'pass' | 'fail' | 'not_applicable';

export interface TokenEvidence {
  token: string;
  header: jose.ProtectedHeaderParameters | null;
  claims: jose.JWTPayload | null;
  /** Signature checked against the issuer's public key. Expiry is reported separately: an expired mandate was still valid when it was used. */
  signature_valid: boolean;
  signature_error: string | null;
  expired_now: boolean;
}

export interface EvidencePack {
  format: typeof EVIDENCE_FORMAT;
  version: typeof EVIDENCE_VERSION;
  generated_at: string;
  merchant_id: string;
  verdict: {
    signatures_valid: Verdict;
    cart_unchanged: Verdict;
    within_mandate_limits: Verdict;
    shopper_authorised: Verdict;
  };
  narrative: string[];
  order: {
    id: string;
    status: string;
    protocol: string;
    currency: string;
    subtotal_paise: number;
    total_paise: number;
    buyer_ref: string | null;
    created_at: string;
    paid_at: string | null;
    payment: { provider: string | null; reference: string | null; payment_id: string | null };
  };
  items: { line_no: number; product_id: string; name: string; category: string; quantity: number; unit_price_paise: number; line_total_paise: number }[];
  cart: { stored_hash: string; recomputed_hash: string; mandate_hash: string | null; matches: boolean };
  agent: { id: string; name: string; platform: string; protocol: string } | null;
  intent_mandate: (TokenEvidence & { id: string; label: string; revoked_at: string | null; scope: string[] }) | null;
  cart_mandate: (TokenEvidence & { authorized_by: unknown }) | null;
  decision: unknown;
  timeline: { at: string; type: string; actor: string; data: Record<string, unknown> }[];
  verification: { issuer: string; alg: string; jwks: { keys: jose.JWK[] }; how_to_verify: string };
}

export interface SignedEvidencePack {
  pack: EvidencePack;
  /** Detached compact JWS: base64url(header) + '..' + base64url(signature). Payload = UTF-8 canonical JSON of `pack`. */
  signature: { alg: string; kid: string; jws: string };
}

const iso = (d: Date | string | null) => (d ? new Date(d).toISOString() : null);

async function inspectSigned(token: string): Promise<TokenEvidence> {
  let header: jose.ProtectedHeaderParameters | null = null;
  let claims: jose.JWTPayload | null = null;
  try {
    header = jose.decodeProtectedHeader(token);
    claims = jose.decodeJwt(token);
  } catch {
    /* malformed: reported below */
  }
  let signature_valid = false;
  let signature_error: string | null = null;
  try {
    // Signature only. Claims like exp are judged by the reader, not by "now".
    await jose.compactVerify(token, signingKey().jwks, { algorithms: [MANDATE_ALG] });
    signature_valid = true;
  } catch (err) {
    signature_error = err instanceof jose.errors.JOSEError ? err.code : 'malformed token';
  }
  const exp = (claims as jose.JWTPayload | null)?.exp;
  const expired_now = typeof exp === 'number' && exp * 1000 < Date.now();
  return { token, header, claims, signature_valid, signature_error, expired_now };
}

function describeScope(claims: jose.JWTPayload | null): string[] {
  if (!claims) return [];
  const c = claims as Record<string, unknown>;
  const out: string[] = [];
  if (typeof c.max_order_paise === 'number') out.push(`Up to ${formatPaise(c.max_order_paise)} per order`);
  if (typeof c.budget_paise === 'number') out.push(`Up to ${formatPaise(c.budget_paise)} in total`);
  const rules = (c.category_rules ?? {}) as Record<string, string>;
  const auto = Object.entries(rules).filter(([, v]) => v === 'auto').map(([k]) => k);
  const blocked = Object.entries(rules).filter(([, v]) => v === 'block').map(([k]) => k);
  if (auto.length) out.push(`May buy without asking: ${auto.join(', ')}`);
  if (blocked.length) out.push(`Never allowed: ${blocked.join(', ')}`);
  if (typeof c.default_level === 'string') out.push(`Anything else: ${c.default_level}`);
  if (Array.isArray(c.blocked_tags) && c.blocked_tags.length) out.push(`Blocked tags: ${(c.blocked_tags as string[]).join(', ')}`);
  if (c.escalate_new_items === true) out.push('Asks the shopper before buying something new');
  if (typeof c.exp === 'number') out.push(`Valid until ${new Date(c.exp * 1000).toISOString()}`);
  return out;
}

function describeAuthoriser(a: unknown, mandateLabel: string | undefined): string {
  const t = (a as { type?: string } | null)?.type;
  if (t === 'user') return 'the shopper approved this exact cart themselves';
  if (t === 'intent_mandate') return `it fell inside the shopper's signed spending rule${mandateLabel ? ` "${mandateLabel}"` : ''}`;
  if (t === 'merchant_review') return 'the merchant approved it after a manual review';
  return 'no authorisation was recorded';
}

export async function buildEvidencePack(ctx: AppContext, orderId: string): Promise<EvidencePack> {
  const { order, items } = await getOrderWithItems(ctx.db, orderId);
  const events = await getOrderEvents(ctx.db, order.id);
  const [agent] = await ctx.db.query<{ id: string; name: string; platform: string; protocol: string }>(
    'SELECT id, name, platform, protocol FROM agents WHERE id = $1',
    [order.agent_id],
  );
  const [mandateRow] = order.intent_mandate_id
    ? await ctx.db.query<{ id: string; label: string; token: string; revoked_at: Date | null }>(
        'SELECT id, label, token, revoked_at FROM mandates WHERE id = $1',
        [order.intent_mandate_id],
      )
    : [];

  const intent = mandateRow ? await inspectSigned(mandateRow.token) : null;
  const cartM = order.cart_mandate ? await inspectSigned(order.cart_mandate) : null;

  const recomputed = cartHash(order.merchant_id, order.currency, items, order.total_paise);
  const mandateHash = (cartM?.claims?.cart_hash as string | undefined) ?? null;
  const cartMatches =
    recomputed === order.cart_hash &&
    (mandateHash === null || (mandateHash === recomputed && cartM?.claims?.total_paise === order.total_paise && cartM?.claims?.order_id === order.id));

  const ic = (intent?.claims ?? {}) as Record<string, unknown>;
  const decision = order.decision;
  const blocked = decision.checks.some((c) => c.result === 'block');
  const withinLimits: Verdict = !intent
    ? 'not_applicable'
    : typeof ic.max_order_paise === 'number' && order.total_paise <= ic.max_order_paise && !blocked
      ? 'pass'
      : 'fail';

  const authorizedBy = (cartM?.claims?.authorized_by ?? null) as { type?: string } | null;
  const sigsPresent = [intent, cartM].filter(Boolean) as TokenEvidence[];
  const verdict: EvidencePack['verdict'] = {
    signatures_valid: sigsPresent.length === 0 ? 'not_applicable' : sigsPresent.every((s) => s.signature_valid) ? 'pass' : 'fail',
    cart_unchanged: cartMatches ? 'pass' : 'fail',
    within_mandate_limits: withinLimits,
    shopper_authorised: authorizedBy?.type === 'user' || authorizedBy?.type === 'intent_mandate' ? 'pass' : cartM ? 'fail' : 'not_applicable',
  };

  // ── Plain-English story, for a dispute analyst who will not read JWTs ──
  const narrative: string[] = [];
  const when = (d: Date | string) => new Date(d).toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
  narrative.push(
    `${agent?.name ?? 'An AI agent'} (${agent?.platform ?? 'unknown platform'}, via ${order.protocol.toUpperCase()}) placed order ${order.id} for ${formatPaise(order.total_paise)} on ${when(order.created_at)}${order.buyer_ref ? ` on behalf of ${order.buyer_ref}` : ''}.`,
  );
  if (mandateRow && intent) {
    narrative.push(
      `The shopper had granted a signed spending rule "${mandateRow.label}" (${mandateRow.id}): ${describeScope(intent.claims).slice(0, 2).join('; ').toLowerCase()}. Its signature is ${intent.signature_valid ? 'valid' : 'NOT valid'}.`,
    );
    if (mandateRow.revoked_at) narrative.push(`That rule was revoked on ${when(mandateRow.revoked_at)}.`);
  } else {
    narrative.push('No spending rule (mandate) was presented with this order, so it could not be bought automatically.');
  }
  narrative.push(`AgentBridge ran ${decision.checks.length} checks and decided: ${decision.summary}`);
  if (cartM) {
    narrative.push(
      `Payment was authorised for this exact cart because ${describeAuthoriser(authorizedBy, mandateRow?.label)}. The authorisation is bound to the cart's fingerprint and ${cartMatches ? 'the cart has not changed since' : 'the cart NO LONGER matches it'}.`,
    );
  }
  if (order.paid_at) {
    narrative.push(`It was paid on ${when(order.paid_at)}${order.payment_id ? ` (payment ${order.payment_id})` : ''}. Each payment authorisation can be used once, so this cart cannot be charged again.`);
  } else {
    narrative.push(`The order was not paid. Its current status is "${order.status}".`);
  }

  return {
    format: EVIDENCE_FORMAT,
    version: EVIDENCE_VERSION,
    generated_at: new Date().toISOString(),
    merchant_id: order.merchant_id,
    verdict,
    narrative,
    order: {
      id: order.id,
      status: order.status,
      protocol: order.protocol,
      currency: order.currency,
      subtotal_paise: order.subtotal_paise,
      total_paise: order.total_paise,
      buyer_ref: order.buyer_ref,
      created_at: iso(order.created_at)!,
      paid_at: iso(order.paid_at),
      payment: { provider: order.payment_provider, reference: order.payment_ref, payment_id: order.payment_id },
    },
    items: items.map((i) => ({
      line_no: i.line_no,
      product_id: i.product_id,
      name: i.name,
      category: i.category,
      quantity: i.quantity,
      unit_price_paise: i.unit_price_paise,
      line_total_paise: i.line_total_paise,
    })),
    cart: { stored_hash: order.cart_hash, recomputed_hash: recomputed, mandate_hash: mandateHash, matches: cartMatches },
    agent: agent ?? null,
    intent_mandate:
      mandateRow && intent
        ? { id: mandateRow.id, label: mandateRow.label, revoked_at: iso(mandateRow.revoked_at), scope: describeScope(intent.claims), ...intent }
        : null,
    cart_mandate: cartM ? { authorized_by: authorizedBy, ...cartM } : null,
    decision,
    timeline: events.map((e) => ({ at: iso(e.created_at)!, type: e.type, actor: e.actor, data: e.data })),
    verification: {
      issuer: env.MANDATE_ISSUER,
      alg: MANDATE_ALG,
      jwks: publicJwks(),
      how_to_verify:
        'Each mandate token is an ES256 JWT; verify it with the key in jwks. To check this pack, serialise `pack` as canonical JSON (keys sorted, no whitespace), base64url it, insert it between the two dots of signature.jws, and verify that compact JWS with the same key.',
    },
  };
}

const enc = new TextEncoder();

export async function signEvidencePack(pack: EvidencePack): Promise<SignedEvidencePack> {
  const key = signingKey();
  const jws = await new jose.CompactSign(enc.encode(canonicalJson(pack)))
    .setProtectedHeader({ alg: MANDATE_ALG, kid: key.kid, typ: 'evidence-pack+jws' })
    .sign(key.privateKey);
  const [h, , s] = jws.split('.');
  return { pack, signature: { alg: MANDATE_ALG, kid: key.kid, jws: `${h}..${s}` } };
}

/** Re-verifies a downloaded pack. `jwks` defaults to the key embedded in the pack, but a disputer should pass the issuer's published JWKS. */
export async function verifyEvidencePack(signed: SignedEvidencePack, jwks: { keys: jose.JWK[] } = signed.pack.verification.jwks): Promise<boolean> {
  const [h, , s] = signed.signature.jws.split('.');
  const payload = jose.base64url.encode(enc.encode(canonicalJson(signed.pack)));
  try {
    await jose.compactVerify(`${h}.${payload}.${s}`, jose.createLocalJWKSet(jwks), { algorithms: [MANDATE_ALG] });
    return true;
  } catch {
    return false;
  }
}
