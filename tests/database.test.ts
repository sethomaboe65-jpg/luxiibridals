import { beforeAll, describe, expect, it } from 'vitest';
import { openDatabase, type Db } from './db';

let db: Db;
beforeAll(async () => { db = await openDatabase(); }, 60_000);

describe('prices are worked out on the server', () => {
  it('ignores any price, total or payment state sent by the browser', async () => {
    const id = await db.product({ price: 250 });
    const o = await db.order([{ product_id: id, quantity: 2, unit_price: 1, line_total: 1 }], { total: 1, payment_status: 'paid', status: 'completed' });
    expect(Number(o.total)).toBe(500);
    expect(await db.getOrder(o.id)).toMatchObject({ payment_status: 'unpaid', status: 'pending' });
  });

  it('adds the option price, the stored delivery fee and tax', async () => {
    const id = await db.product({ price: 100, stock: 0 });
    const [v] = await db.own<{ id: string }>(`insert into public.product_variants (product_id, name, price_adjustment_ghs) values ($1, 'Gold', 20) returning id`, [id]);
    await db.as('authenticated', db.admin, `select public.adjust_stock($1, $2, 'stock_received', 4, 'Test stock')`, [id, v.id]);
    const [z] = await db.own<{ id: string }>(`insert into public.delivery_zones (name, fee_ghs) values ('Accra', 35.50) returning id`);
    await db.own(`insert into public.store_settings (key, value) values ('tax', '{"label":"Levy","percent":10}')`);
    const o = await db.order([{ product_id: id, variant_id: v.id, quantity: 2 }], { delivery_zone_id: z.id, delivery_fee: 0 });
    expect(Number(o.total)).toBe(240 + 24 + 35.5);
    await expect(db.order([{ product_id: id, variant_id: v.id, quantity: 1 }])).rejects.toThrow('DELIVERY_REQUIRED');
    await db.own(`delete from public.store_settings where key = 'tax'`);
    await db.own(`update public.delivery_zones set active = false`);
  });

  it('refuses online payment for quote-only pieces but allows a WhatsApp enquiry', async () => {
    const id = await db.product({ price: null });
    await expect(db.order([{ product_id: id, quantity: 1 }])).rejects.toThrow('NEEDS_QUOTE');
    const o = await db.order([{ product_id: id, quantity: 1 }], { method: 'whatsapp' });
    expect(o.needs_pricing).toBe(true);
    await expect(db.pay(o.token)).rejects.toThrow('NEEDS_QUOTE');
  });

  it('refuses drafts, bad quantities, missing options and an empty bag', async () => {
    const draft = await db.product({ status: 'draft' });
    const ok = await db.product();
    await expect(db.order([{ product_id: draft, quantity: 1 }])).rejects.toThrow('UNAVAILABLE');
    await expect(db.order([{ product_id: ok, quantity: 0 }])).rejects.toThrow('BAD_QUANTITY');
    await expect(db.order([{ product_id: ok, quantity: -3 }])).rejects.toThrow('BAD_QUANTITY');
    await expect(db.order([])).rejects.toThrow('EMPTY_BAG');
    const withOptions = await db.product({ stock: 0 });
    await db.own(`insert into public.product_variants (product_id, name) values ($1, 'Red')`, [withOptions]);
    await expect(db.order([{ product_id: withOptions, quantity: 1 }])).rejects.toThrow('VARIANT_REQUIRED');
  });
});

describe('stock', () => {
  it('holds stock at checkout and refuses to oversell', async () => {
    const id = await db.product({ stock: 3 });
    await db.order([{ product_id: id, quantity: 2 }]);
    expect(await db.stock(id)).toEqual({ on_hand: 3, reserved: 2 });
    await expect(db.order([{ product_id: id, quantity: 2 }])).rejects.toThrow('OUT_OF_STOCK');
    // Splitting one piece over two lines must not get round the check.
    await expect(db.order([{ product_id: id, quantity: 1 }, { product_id: id, quantity: 1 }])).rejects.toThrow('OUT_OF_STOCK');
    expect(await db.stock(id)).toEqual({ on_hand: 3, reserved: 2 });
  });

  it('never oversells one option while another is in stock', async () => {
    const id = await db.product({ stock: 0 });
    const v = await db.own<{ id: string }>(`insert into public.product_variants (product_id, name) values ($1, 'Pink'), ($1, 'Gold') returning id`, [id]);
    await db.as('authenticated', db.admin, `select public.adjust_stock($1, $2, 'stock_received', 9, 'Test stock')`, [id, v[1].id]);
    await expect(db.order([{ product_id: id, variant_id: v[0].id, quantity: 1 }])).rejects.toThrow('OUT_OF_STOCK');
    await db.order([{ product_id: id, variant_id: v[1].id, quantity: 9 }]);
    await expect(db.order([{ product_id: id, variant_id: v[1].id, quantity: 1 }])).rejects.toThrow('OUT_OF_STOCK');
  });

  it('releases on cancel, deducts on shipping, restocks if cancelled before it left', async () => {
    const id = await db.product({ stock: 5 });
    const a = await db.order([{ product_id: id, quantity: 2 }]);
    await db.setStatus(a.id, 'cancelled');
    expect(await db.stock(id)).toEqual({ on_hand: 5, reserved: 0 });
    await db.setStatus(a.id, 'confirmed');
    expect(await db.stock(id)).toEqual({ on_hand: 5, reserved: 2 });
    await db.setStatus(a.id, 'shipped');
    expect(await db.stock(id)).toEqual({ on_hand: 3, reserved: 0 });
    await db.setStatus(a.id, 'cancelled');
    expect(await db.stock(id)).toEqual({ on_hand: 3, reserved: 0 });

    await db.own(`insert into public.store_settings (key, value) values ('stock', '{"deduct_on":"paid"}')`);
    const b = await db.order([{ product_id: id, quantity: 1 }]);
    const p = await db.pay(b.token);
    await db.settle(p.reference, 'success', p.amount_pesewas);
    expect(await db.stock(id)).toEqual({ on_hand: 2, reserved: 0 });
    await db.setStatus(b.id, 'cancelled');
    expect(await db.stock(id)).toEqual({ on_hand: 3, reserved: 0 });
    await db.own(`delete from public.store_settings where key = 'stock'`);
  });

  it('frees unpaid holds after the time limit', async () => {
    const id = await db.product({ stock: 1 });
    const o = await db.order([{ product_id: id, quantity: 1 }]);
    await db.own(`update public.orders set reserved_until = now() - interval '1 minute' where id = $1`, [o.id]);
    await db.order([{ product_id: id, quantity: 1 }]);
    expect(await db.getOrder(o.id)).toMatchObject({ status: 'cancelled', stock_state: 'released' });
  });

  it('needs a reason, stays above zero, and keeps a history that adds up', async () => {
    const id = await db.product({ stock: 5 });
    const adjust = (type: string, qty: number, reason = 'Checked shelf') =>
      db.as('authenticated', db.admin, `select public.adjust_stock($1, null, $2, $3, $4)`, [id, type, qty, reason]);
    await expect(adjust('damaged', 1, '')).rejects.toThrow('REASON_REQUIRED');
    await expect(adjust('damaged', 6)).rejects.toThrow('OUT_OF_STOCK');
    await db.order([{ product_id: id, quantity: 4 }]);
    await expect(adjust('manual_decrease', 2)).rejects.toThrow('OUT_OF_STOCK');
    await adjust('stocktake_correction', 7);
    await adjust('damaged', 1);
    expect(await db.stock(id)).toEqual({ on_hand: 6, reserved: 4 });
    const [sum] = await db.own<{ s: number }>(`select sum(quantity_delta)::int s from public.inventory_movements where product_id = $1 and bucket = 'on_hand'`, [id]);
    expect(sum.s).toBe(6);
    await expect(db.own(`update public.inventory_movements set reason = 'x'`)).rejects.toThrow('HISTORY_LOCKED');
    await expect(db.as('service_role', null, `delete from public.inventory_movements`)).rejects.toThrow('HISTORY_LOCKED');
  });
});

describe('payments', () => {
  it('marks paid only for the right amount and currency', async () => {
    const id = await db.product({ price: 80 });
    const o = await db.order([{ product_id: id, quantity: 1 }]);
    const p = await db.pay(o.token);
    expect(p.amount_pesewas).toBe(8000);
    expect(await db.settle(p.reference, 'abandoned', 8000)).toBe('not_complete');
    expect(await db.settle(p.reference, 'success', 80)).toBe('mismatch');
    expect(await db.getOrder(o.id)).toMatchObject({ payment_status: 'pending' });
    const p2 = await db.pay(o.token);
    expect(await db.settle(p2.reference, 'success', 8000, 'NGN')).toBe('mismatch');
    const p3 = await db.pay(o.token);
    expect(await db.settle(p3.reference, 'success', 8000)).toBe('paid');
    expect(await db.getOrder(o.id)).toMatchObject({ payment_status: 'paid', status: 'confirmed' });
    expect(await db.settle('LBunknown', 'success', 8000)).toBe('unknown_reference');
  });

  it('settles one reference once, and flags a genuine second payment', async () => {
    const id = await db.product({ stock: 5 });
    const o = await db.order([{ product_id: id, quantity: 1 }]);
    const p = await db.pay(o.token);
    const p2 = await db.pay(o.token);
    expect(await db.settle(p.reference, 'success', p.amount_pesewas)).toBe('paid');
    expect(await db.settle(p.reference, 'success', p.amount_pesewas)).toBe('already_settled');
    expect(await db.stock(id)).toEqual({ on_hand: 5, reserved: 1 });
    expect((await db.getOrder(o.id)).attention).toBeNull();
    expect(await db.settle(p2.reference, 'success', p2.amount_pesewas)).toBe('duplicate_payment');
    expect((await db.getOrder(o.id)).attention).toContain('more than once');
    // Refunding the extra payment leaves the order paid.
    const [r] = await db.as<{ r: string }>('service_role', null, `select public.settle_refund($1, $2) r`, [p2.reference, p2.amount_pesewas]);
    expect(r.r).toBe('extra_refunded');
    expect((await db.getOrder(o.id)).payment_status).toBe('paid');
    await expect(db.pay(o.token)).rejects.toThrow('ALREADY_PAID');
  });

  it('recognises a repeated webhook event, but lets a failed one be retried', async () => {
    const begin = async () => (await db.as<{ r: boolean }>('service_role', null, `select public.begin_payment_event('charge.success:1', 'charge.success', 'x', '{}') r`))[0].r;
    expect(await begin()).toBe(true);
    expect(await begin()).toBe(true);
    await db.as('service_role', null, `select public.finish_payment_event('charge.success:1', 'paid')`);
    expect(await begin()).toBe(false);
  });

  it('does not accept a payment for a total that has since changed', async () => {
    const id = await db.product({ price: null });
    const o = await db.order([{ product_id: id, quantity: 1 }], { method: 'whatsapp' });
    const [item] = await db.own<{ id: string }>(`select id from public.order_items where order_id = $1`, [o.id]);
    const price = (amount: number) => db.as('authenticated', db.admin, `select public.price_order($1, $2::jsonb, 0, true)`,
      [o.id, JSON.stringify([{ item_id: item.id, unit_price: amount }])]);
    await price(300);
    const p = await db.pay(o.token);
    await price(350);
    expect(await db.settle(p.reference, 'success', 30000)).toBe('total_changed');
    expect((await db.getOrder(o.id)).payment_status).toBe('pending');
  });

  it('handles money that arrives after the hold ended', async () => {
    const id = await db.product({ stock: 1 });
    const late = await db.order([{ product_id: id, quantity: 1 }]);
    const p = await db.pay(late.token);
    await db.own(`update public.orders set reserved_until = now() - interval '1 minute' where id = $1`, [late.id]);
    await db.order([{ product_id: id, quantity: 1 }]);
    expect(await db.settle(p.reference, 'success', p.amount_pesewas)).toBe('paid');
    const row = await db.getOrder(late.id);
    expect(row).toMatchObject({ payment_status: 'paid', status: 'pending' });
    expect(row.attention).toContain('no longer enough stock');
    expect(await db.stock(id)).toEqual({ on_hand: 1, reserved: 1 });
  });

  it('releases stock on refund', async () => {
    const id = await db.product({ stock: 2 });
    const o = await db.order([{ product_id: id, quantity: 2 }]);
    const p = await db.pay(o.token);
    await db.settle(p.reference, 'success', p.amount_pesewas);
    await db.as('service_role', null, `select public.settle_refund($1, $2)`, [p.reference, p.amount_pesewas]);
    expect(await db.getOrder(o.id)).toMatchObject({ payment_status: 'refunded', status: 'cancelled' });
    expect(await db.stock(id)).toEqual({ on_hand: 2, reserved: 0 });
  });

  it('takes payment for a quote only after the customer accepts it', async () => {
    await db.as('service_role', null, `select public.create_enquiry('{"name":"Esi","phone":"0240000001","email":"esi@example.test","description":"Gold fan"}')`);
    const [e] = await db.own<{ id: string }>(`select id from public.custom_enquiries limit 1`);
    const [q] = await db.as<{ id: string }>('authenticated', db.admin, `select public.create_quote($1, 'Gold fan', 1, 420, 30) id`, [e.id]);
    const [o] = await db.own<{ public_token: string }>(`select public_token from public.orders where id = $1`, [q.id]);
    await expect(db.pay(o.public_token)).rejects.toThrow('QUOTE_NOT_ACCEPTED');
    await db.as('service_role', null, `select public.accept_quote($1)`, [o.public_token]);
    const p = await db.pay(o.public_token);
    expect(p.amount_pesewas).toBe(45000);
    expect(await db.settle(p.reference, 'success', 45000)).toBe('paid');
  });
});

describe('access', () => {
  const adminOnlyCalls = [
    `select public.adjust_stock(gen_random_uuid(), null, 'stock_received', 1, 'Testing')`,
    `select public.set_order_status(gen_random_uuid(), 'completed')`,
    `select public.price_order(gen_random_uuid(), '[]', 0, true)`,
    `select public.create_quote(gen_random_uuid(), 'x', 1, 1, 0)`,
    `select public.record_manual_payment(gen_random_uuid(), 'testing')`,
    `select public.record_refund(gen_random_uuid(), 'testing')`,
    `select * from public.best_sellers(30)`,
  ];
  const serverOnlyCalls = [
    `select public.create_order('{}')`, `select public.start_payment(gen_random_uuid())`,
    `select public.settle_payment('x', 'success', 1, 'GHS')`, `select public.settle_refund('x', 1)`,
    `select public.mark_order_paid(gen_random_uuid(), 'x')`, `select public.order_stock(gen_random_uuid(), 'reserve', 'x')`,
    `select public.move_stock(gen_random_uuid(), null, 'on_hand', 1, 'sale', 'x')`, `select public.create_enquiry('{}')`,
    `select public.apply_full_refund(gen_random_uuid(), 'x')`, `select public.rate_limit('x', 1, 1)`,
  ];

  it('ignores an admin role claimed at sign-up', async () => {
    const [p] = await db.own(`select role from public.profiles where id = $1`, [db.customer]);
    expect(p).toEqual({ role: 'customer' });
  });

  it.each(adminOnlyCalls)('blocks shoppers and customers: %s', async (sql) => {
    await expect(db.as('anon', null, sql)).rejects.toThrow('permission denied');
    await expect(db.as('authenticated', db.customer, sql)).rejects.toThrow('NOT_ADMIN');
  });
  it.each(serverOnlyCalls)('is not callable from a browser, even by an admin: %s', async (sql) => {
    await expect(db.as('anon', null, sql)).rejects.toThrow('permission denied');
    await expect(db.as('authenticated', db.admin, sql)).rejects.toThrow('permission denied');
  });

  it('stops customers promoting themselves or writing to the shop', async () => {
    await expect(db.as('authenticated', db.customer, `update public.profiles set role = 'admin'`)).rejects.toThrow('permission denied');
    await expect(db.as('authenticated', db.customer, `insert into public.products (name, slug) values ('x', 'x')`)).rejects.toThrow('row-level security');
    expect(await db.as('authenticated', db.customer, `update public.products set price_ghs = 1 returning id`)).toEqual([]);
    await expect(db.as('anon', null, `insert into public.custom_enquiries (enquiry_number, customer_name, phone, description) values ('a','b','c','d')`)).rejects.toThrow('permission denied');
  });

  it('stops even an admin overwriting stock or payment state directly', async () => {
    for (const sql of [`update public.products set on_hand_quantity = 99`, `update public.product_variants set reserved_quantity = 0`,
      `update public.orders set payment_status = 'paid'`, `insert into public.inventory_movements default values`, `delete from public.audit_logs`]) {
      await expect(db.as('authenticated', db.admin, sql)).rejects.toThrow('permission denied');
    }
  });

  it('shows shoppers published products only, and never private tables', async () => {
    const drafts = await db.as('anon', null, `select id from public.products where status <> 'active'`);
    expect(drafts).toEqual([]);
    for (const t of ['orders', 'order_items', 'profiles', 'product_costs', 'custom_enquiries', 'inventory_movements', 'payment_attempts', 'audit_logs', 'stock_levels', 'customer_directory', 'rate_limits']) {
      await expect(db.as('anon', null, `select * from public.${t}`)).rejects.toThrow('permission denied');
    }
    for (const t of ['product_costs', 'custom_enquiries', 'inventory_movements', 'payment_attempts', 'audit_logs', 'order_events', 'order_notes', 'customer_directory']) {
      expect(await db.as('authenticated', db.customer, `select * from public.${t}`)).toEqual([]);
    }
  });

  it('shows a customer their own orders and nobody else\'s', async () => {
    const id = await db.product();
    const mine = await db.order([{ product_id: id, quantity: 1 }], { customer_id: db.customer });
    const rows = await db.as<{ id: string }>('authenticated', db.customer, `select id from public.orders`);
    expect(rows).toEqual([{ id: mine.id }]);
  });

  it('keeps an audit trail of admin changes', async () => {
    const id = await db.product({ price: 10 });
    await db.as('authenticated', db.admin, `update public.products set price_ghs = 12 where id = $1`, [id]);
    const [log] = await db.own<{ actor: string; changes: Record<string, unknown> }>(
      `select actor, changes from public.audit_logs where entity_id = $1 order by created_at desc limit 1`, [id]);
    expect(log.actor).toBe(db.admin);
    expect(log.changes).toEqual({ price_ghs: { from: 10, to: 12 } });
  });

  it('will not publish a customer photo or testimonial without permission', async () => {
    await expect(db.own(`insert into public.gallery_items (path, alt_text, approved) values ('a', 'a', true)`)).rejects.toThrow('check constraint');
    await expect(db.own(`insert into public.testimonials (customer_name, quote, approved) values ('a', 'a', true)`)).rejects.toThrow('check constraint');
  });

  it('limits repeated requests', async () => {
    const hit = async () => (await db.as<{ r: boolean }>('service_role', null, `select public.rate_limit('t', 2, 60) r`))[0].r;
    expect([await hit(), await hit(), await hit()]).toEqual([true, true, false]);
  });
});
