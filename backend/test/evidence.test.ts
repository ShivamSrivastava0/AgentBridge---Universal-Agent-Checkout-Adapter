import { afterEach, describe, expect, it } from 'vitest';
import { buildEvidencePack, signEvidencePack, verifyEvidencePack, type SignedEvidencePack } from '../src/services/evidence.js';
import { ADMIN, mcpCall, setup } from './helpers.js';

let t: Awaited<ReturnType<typeof setup>> | undefined;
afterEach(async () => {
  await t?.close();
  t = undefined;
});

const buyMilk = () => mcpCall(t!.http, 'checkout', { items: [{ product_id: 'prd_dry_milk_1', quantity: 1 }], mandate_token: t!.mandate.token });

describe('dispute evidence pack', () => {
  it('proves a paid, auto-approved order end to end', async () => {
    t = await setup();
    const { data } = await buyMilk();
    expect(data.status).toBe('paid');

    const res = await t.http.get(`/admin/orders/${data.order_id}/evidence`).set(ADMIN).expect(200);
    const signed = res.body as SignedEvidencePack;
    const { pack } = signed;

    expect(pack.format).toBe('agentbridge.evidence');
    expect(pack.verdict).toEqual({ signatures_valid: 'pass', cart_unchanged: 'pass', within_mandate_limits: 'pass', shopper_authorised: 'pass' });
    expect(pack.cart.matches).toBe(true);
    expect(pack.intent_mandate?.signature_valid).toBe(true);
    expect(pack.cart_mandate?.signature_valid).toBe(true);
    expect(pack.cart_mandate?.authorized_by).toMatchObject({ type: 'intent_mandate' });
    expect(pack.timeline.map((e) => e.type)).toContain('payment.captured');
    expect(pack.narrative.join(' ')).toMatch(/signed spending rule/);
    expect(pack.verification.jwks.keys[0]).not.toHaveProperty('d'); // never leak the private key

    // A third party can verify the downloaded file against the published JWKS.
    const jwks = (await t.http.get('/.well-known/jwks.json').expect(200)).body;
    expect(await verifyEvidencePack(JSON.parse(JSON.stringify(signed)), jwks)).toBe(true);
  });

  it('serves the pack as a download when asked', async () => {
    t = await setup();
    const { data } = await buyMilk();
    const res = await t.http.get(`/admin/orders/${data.order_id}/evidence?download=1`).set(ADMIN).expect(200);
    expect(res.headers['content-disposition']).toContain(`evidence-${data.order_id}.json`);
  });

  it('detects any edit to the pack', async () => {
    t = await setup();
    const { data } = await buyMilk();
    const signed = await signEvidencePack(await buildEvidencePack(t.ctx, data.order_id));
    expect(await verifyEvidencePack(signed)).toBe(true);

    const edited: SignedEvidencePack = JSON.parse(JSON.stringify(signed));
    edited.pack.order.total_paise += 100;
    expect(await verifyEvidencePack(edited)).toBe(false);
  });

  it('flags a cart that changed after it was authorised', async () => {
    t = await setup();
    const { data } = await buyMilk();
    await t.ctx.db.query('UPDATE order_items SET quantity = 5 WHERE order_id = $1', [data.order_id]);
    const pack = await buildEvidencePack(t.ctx, data.order_id);
    expect(pack.cart.matches).toBe(false);
    expect(pack.verdict.cart_unchanged).toBe('fail');
    expect(pack.narrative.join(' ')).toMatch(/NO LONGER matches/);
  });

  it('still produces a pack for an order with no mandate, and says so', async () => {
    t = await setup();
    const { data } = await mcpCall(t.http, 'checkout', { items: [{ product_id: 'prd_dry_milk_1', quantity: 1 }] });
    expect(data.status).not.toBe('paid');
    const pack = await buildEvidencePack(t.ctx, data.order_id);
    expect(pack.intent_mandate).toBeNull();
    expect(pack.verdict.within_mandate_limits).toBe('not_applicable');
    expect(pack.narrative.join(' ')).toMatch(/No spending rule/);
  });

  it('requires the admin key', async () => {
    t = await setup();
    const { data } = await buyMilk();
    await t.http.get(`/admin/orders/${data.order_id}/evidence`).expect(401);
  });
});
