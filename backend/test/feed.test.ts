import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ADMIN, mcpCall, setup } from './helpers.js';

let t: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  t = await setup();
});
afterAll(() => t.close());

describe('live change feed', () => {
  it('returns a cursor, then only events after it', async () => {
    const first = await t.http.get('/admin/feed').set(ADMIN).expect(200);
    expect(first.body.events).toEqual([]);
    const cursor = first.body.cursor as number;

    const { data } = await mcpCall(t.http, 'checkout', { items: [{ product_id: 'prd_dry_milk_1', quantity: 1 }], mandate_token: t.mandate.token });
    const next = await t.http.get(`/admin/feed?after=${cursor}`).set(ADMIN).expect(200);
    const types = next.body.events.map((e: { type: string; order_id?: string }) => `${e.type}:${e.order_id === data.order_id}`);
    expect(types).toContain('order.created:true');
    expect(next.body.cursor).toBeGreaterThan(cursor);

    const again = await t.http.get(`/admin/feed?after=${next.body.cursor}`).set(ADMIN).expect(200);
    expect(again.body.events).toEqual([]);
  });

  it('is not readable without the admin key', async () => {
    await t.http.get('/admin/feed').expect(401);
  });
});
