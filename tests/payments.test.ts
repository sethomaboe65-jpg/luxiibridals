import { createHmac } from 'node:crypto';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { handleWebhook } from '@/lib/payments';
import { validSignature, type Verified } from '@/lib/paystack';
import { openDatabase, type Db } from './db';

const sign = (key: string, text: string) => createHmac('sha512', key).update(text).digest('hex');
afterEach(() => vi.unstubAllEnvs());

describe('webhook signatures', () => {
  const body = '{"event":"charge.success"}';
  const now = 1_800_000_000_000;
  const header = (t: number, sig: string) => new Headers({ 'paystack-signature': `t=${t},v1=whk_old:${'0'.repeat(128)},v1=whk_new:${sig}` });

  it('accepts a fresh, correctly signed event and checks every signature sent', () => {
    vi.stubEnv('PAYSTACK_WEBHOOK_SECRET', 'whsec_test');
    const t = now / 1000;
    expect(validSignature(body, header(t, sign('whsec_test', `${t}.${body}`)), now)).toBe(true);
  });
  it('refuses changed bodies, wrong keys, old events and missing headers', () => {
    vi.stubEnv('PAYSTACK_WEBHOOK_SECRET', 'whsec_test');
    vi.stubEnv('PAYSTACK_SECRET_KEY', 'sk_test');
    const t = now / 1000;
    expect(validSignature(`${body} `, header(t, sign('whsec_test', `${t}.${body}`)), now)).toBe(false);
    expect(validSignature(body, header(t, sign('other', `${t}.${body}`)), now)).toBe(false);
    expect(validSignature(body, header(t - 301, sign('whsec_test', `${t - 301}.${body}`)), now)).toBe(false);
    expect(validSignature(body, new Headers(), now)).toBe(false);
    // The older header has no timestamp, so it is not a way round the newer one.
    expect(validSignature(body, new Headers({ 'x-paystack-signature': sign('sk_test', body) }), now)).toBe(false);
  });
  it('uses the older header only when no signing secret is set', () => {
    vi.stubEnv('PAYSTACK_SECRET_KEY', 'sk_test');
    expect(validSignature(body, new Headers({ 'x-paystack-signature': sign('sk_test', body) }), now)).toBe(true);
    expect(validSignature(body, new Headers({ 'x-paystack-signature': sign('sk_other', body) }), now)).toBe(false);
  });
  it('refuses everything when no key is set', () => {
    expect(validSignature(body, new Headers({ 'x-paystack-signature': sign('', body) }), now)).toBe(false);
  });
});

describe('webhook handling, against the real database rules', () => {
  let db: Db;
  let rpc: Parameters<typeof handleWebhook>[0];
  beforeAll(async () => {
    db = await openDatabase();
    rpc = { rpc: (async (name: string, args: Record<string, unknown>) => {
      const keys = Object.keys(args);
      try {
        const [row] = await db.as<{ r: unknown }>('service_role', null, `select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as r`, Object.values(args));
        return { data: row.r, error: null };
      } catch (e) { return { data: null, error: { message: (e as Error).message } }; }
    }) as never };
  }, 60_000);

  async function pending() {
    const product = await db.product({ price: 150, stock: 4 });
    const o = await db.order([{ product_id: product, quantity: 1 }]);
    return { product, o, ...(await db.pay(o.token)) };
  }
  const event = (reference: string, id: number, amount = 15000) => JSON.stringify({ event: 'charge.success', data: { id, reference, status: 'success', amount, currency: 'GHS', customer: { email: 'private@example.test' } } });
  const paystackSays = (v: Partial<Verified>) => vi.fn(async (reference: string) => ({ reference, status: 'success', amount: 15000, currency: 'GHS', id: '1', channel: 'card', ...v }));

  it('believes Paystack\'s own answer, not the event', async () => {
    const p = await pending();
    const verify = paystackSays({ amount: 100 });
    expect((await handleWebhook(rpc, event(p.reference, 10), verify)).result).toBe('mismatch');
    expect((await db.getOrder(p.o.id)).payment_status).not.toBe('paid');
  });
  it('applies one event once, however often it arrives', async () => {
    const p = await pending();
    const verify = paystackSays({});
    expect((await handleWebhook(rpc, event(p.reference, 11), verify)).result).toBe('paid');
    expect((await handleWebhook(rpc, event(p.reference, 11), verify)).result).toBe('already_handled');
    expect(verify).toHaveBeenCalledTimes(1);
    expect(await db.stock(p.product)).toEqual({ on_hand: 4, reserved: 1 });
  });
  it('lets Paystack deliver again when checking failed', async () => {
    const p = await pending();
    await expect(handleWebhook(rpc, event(p.reference, 12), async () => { throw new Error('offline'); })).rejects.toThrow('offline');
    await expect(handleWebhook(rpc, event(p.reference, 12), paystackSays({ status: 'ongoing' }))).rejects.toThrow('not finished');
    expect((await handleWebhook(rpc, event(p.reference, 12), paystackSays({}))).result).toBe('paid');
  });
  it('ignores other events and other payments on the same Paystack account', async () => {
    const verify = paystackSays({});
    expect((await handleWebhook(rpc, '{"event":"transfer.success","data":{}}', verify)).result).toBe('ignored');
    expect((await handleWebhook(rpc, event('some-other-shop', 13), verify)).result).toBe('ignored');
    expect(verify).not.toHaveBeenCalled();
  });
  it('keeps customer details out of the event log, and handles refunds', async () => {
    const p = await pending();
    await handleWebhook(rpc, event(p.reference, 14), paystackSays({}));
    const refund = JSON.stringify({ event: 'refund.processed', data: { id: 15, transaction_reference: p.reference, amount: '15000', currency: 'GHS' } });
    expect((await handleWebhook(rpc, refund)).result).toBe('refunded');
    expect(await db.getOrder(p.o.id)).toMatchObject({ payment_status: 'refunded', status: 'cancelled' });
    expect(await db.stock(p.product)).toEqual({ on_hand: 4, reserved: 0 });
    expect(JSON.stringify(await db.own('select * from public.payment_events'))).not.toContain('private@example.test');
  });
});
