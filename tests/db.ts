import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';

export type Role = 'anon' | 'authenticated' | 'service_role';

/** A real Postgres (in memory) with the project's own migrations applied. */
export async function openDatabase() {
  const pg = new PGlite();
  const root = join(__dirname, '..');
  await pg.exec(readFileSync(join(root, 'tests/supabase-stub.sql'), 'utf8'));
  const dir = join(root, 'supabase/migrations');
  for (const file of readdirSync(dir).sort()) await pg.exec(readFileSync(join(dir, file), 'utf8'));

  /** Runs SQL the way the API would: as a role, with a signed-in user. */
  async function as<T = Record<string, unknown>>(role: Role, user: string | null, sql: string, params: unknown[] = []) {
    return pg.transaction(async (tx) => {
      await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user ?? '']);
      await tx.exec(`set local role ${role}`);
      return (await tx.query<T>(sql, params)).rows;
    });
  }
  const own = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await pg.query<T>(sql, params)).rows;

  const admin = (await own<{ id: string }>(`insert into auth.users (email) values ('owner@example.test') returning id`))[0].id;
  await own(`update public.profiles set role = 'admin' where id = $1`, [admin]);
  const customer = (await own<{ id: string }>(
    `insert into auth.users (email, raw_user_meta_data) values ('ama@example.test', '{"full_name":"Ama","role":"admin"}') returning id`))[0].id;

  let n = 0;
  async function product(opts: { price?: number | null; stock?: number; track?: boolean; status?: string } = {}) {
    const { price = 100, stock = 5, track = true, status = 'active' } = opts;
    n += 1;
    const [row] = await own<{ id: string }>(
      `insert into public.products (name, slug, price_ghs, price_on_request, track_inventory, status)
       values ($1, $2, $3, $4, $5, $6) returning id`,
      [`Test piece ${n}`, `test-piece-${n}`, price, price === null, track, status]);
    if (stock > 0 && track) await as('authenticated', admin, `select public.adjust_stock($1, null, 'opening_balance', $2, 'Test stock')`, [row.id, stock]);
    return row.id;
  }

  type Created = { id: string; token: string; total: number; subtotal: number; needs_pricing: boolean; order_number: string };
  async function order(items: object[], extra: object = {}) {
    const [row] = await as<{ r: Created }>('service_role', null, `select public.create_order($1::jsonb) as r`, [JSON.stringify({
      method: 'online', name: 'Ama', phone: '0240000000', email: 'ama@example.test', address: '1 Test Street',
      accept_policies: true, items, ...extra,
    })]);
    return row.r;
  }
  async function pay(token: string) {
    const [row] = await as<{ r: { reference: string; amount_pesewas: number } }>('service_role', null, `select public.start_payment($1) as r`, [token]);
    return row.r;
  }
  async function settle(reference: string, status: string, amount: number, currency = 'GHS') {
    const [row] = await as<{ r: { result: string } }>('service_role', null,
      `select public.settle_payment($1, $2, $3, $4, '991', 'mobile_money') as r`, [reference, status, amount, currency]);
    return row.r.result;
  }
  const stock = async (id: string) =>
    (await own<{ on_hand: number; reserved: number }>(`select on_hand_quantity on_hand, reserved_quantity reserved from public.products where id = $1`, [id]))[0];
  const getOrder = async (id: string) =>
    (await own<{ status: string; payment_status: string; stock_state: string; attention: string | null; total: string }>(`select * from public.orders where id = $1`, [id]))[0];
  const setStatus = (id: string, status: string) => as('authenticated', admin, `select public.set_order_status($1, $2)`, [id, status]);

  return { pg, as, own, admin, customer, product, order, pay, settle, stock, getOrder, setStatus };
}
export type Db = Awaited<ReturnType<typeof openDatabase>>;
