import { afterEach, describe, expect, it, vi } from 'vitest';
import { answerQuestion, facts, writeBrief } from '@/lib/ai';
import { buildInsights, plainBrief, type Extra, type Move, type Sale } from '@/lib/insights';
import type { StockRow } from '@/lib/stock';

const NOW = Date.parse('2027-01-02T12:00:00Z'), ago = (d: number) => new Date(NOW - d * 86_400_000).toISOString();
const row = (id: string, over: Partial<StockRow> = {}): StockRow => ({ product_id: id, variant_id: null, product_name: id, variant_name: null, sku: null, category_id: null, category_name: 'Fans', status: 'active', track_inventory: true, on_hand: 10, reserved: 0, available: 10, low_stock_threshold: 3, low_stock_reviewed_at: null, cost_price_ghs: null, ...over });
const sale = (id: string, d: number, quantity = 1): Sale => ({ product_id: id, variant_id: null, quantity, at: ago(d) });
const move = (id: string, d: number, quantity_delta: number, movement_type = 'stock_received', reason = 'Made'): Move => ({ product_id: id, variant_id: null, movement_type, quantity_delta, reason, created_at: ago(d) });
const build = (s: StockRow[], sales: Sale[] = [], moves: Move[] = [], extras = new Map<string, Extra>()) => buildInsights(s, sales, moves, extras, NOW);
const item = (d: ReturnType<typeof build>, id: string) => d.items.find((i) => i.product_id === id)!;

describe('stock forecasts', () => {
  it('works out pace, days left and how many to make', () => {
    const i = item(build([row('fan', { on_hand: 4, available: 4 })], [sale('fan', 5, 12), sale('fan', 50, 12)]), 'fan');
    expect(i).toMatchObject({ sold30: 12, sold84: 24, perWeek: 2, daysLeft: 14, state: 'soon', make: 8 });
  });
  it('will not forecast from too few sales', () => {
    expect(item(build([row('fan')], [sale('fan', 5, 2)]), 'fan')).toMatchObject({ perWeek: null, daysLeft: null, state: 'good', make: 0 });
  });
  it('judges a new piece on the weeks it has existed', () => {
    expect(item(build([row('new')], [sale('new', 3, 6)], [move('new', 21, 10)]), 'new').perWeek).toBe(2);
  });
  it('counts sales made in person, and no other removals', () => {
    const d = build([row('fan')], [], [move('fan', 2, -3, 'manual_decrease', 'Sold in person: market'), move('fan', 2, -5, 'manual_decrease', 'Gift')]);
    expect(item(d, 'fan').sold30).toBe(3);
    expect(d.totals.sold30).toBe(3);
  });
  it('only calls a piece slow if it has been on the shelf for 60 days', () => {
    const d = build([row('old'), row('fresh')], [], [move('fresh', 10, 10)]);
    expect([item(d, 'old').state, item(d, 'fresh').state]).toEqual(['slow', 'good']);
  });
  it('replaces sold-out stock, covers held pieces, and leaves drafts and archived pieces alone', () => {
    const d = build([row('gone', { on_hand: 2, reserved: 2, available: 0 }), row('draft', { status: 'draft', available: 0, on_hand: 0 }), row('arch', { status: 'archived' })]);
    expect(item(d, 'gone')).toMatchObject({ state: 'out', make: 6 });
    expect(item(d, 'draft')).toMatchObject({ state: 'draft', make: 0 });
    expect(item(d, 'arch')).toMatchObject({ state: 'archived', make: 0 });
    expect(d.totals).toMatchObject({ onHand: 2, act: 1, published: 1 });
  });
  it('puts every sale in exactly one week', () => {
    const d = build([row('fan')], [sale('fan', 0), sale('fan', 7), sale('fan', 30, 4), sale('fan', 83, 2), sale('fan', 90, 50)]);
    expect(d.weeks).toHaveLength(12);
    expect(d.weeks.reduce((n, w) => n + w.units, 0)).toBe(8);
  });
  it('says what it does not know about value', () => {
    expect(build([row('a'), row('b')], [], [], new Map([['a:', { price: 50, image: null }]])).totals).toMatchObject({ retail: 500, unpriced: 1, uncosted: 2 });
  });
  it('writes a summary without AI, even for an empty shop', () => {
    expect(plainBrief(build([row('d', { status: 'draft', on_hand: 0, available: 0 })]))).toMatchObject({ headline: 'Nothing is on sale yet', actions: [] });
    expect(plainBrief(build([row('fan', { on_hand: 0, available: 0 })], [sale('fan', 5, 3)]))).toMatchObject({ headline: '1 design needs restocking', actions: [{ key: 'fan:', advice: 'make' }] });
  });
});

describe('AI summary', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });
  const data = build([row('fan', { on_hand: 0, available: 0 }), row('hat')], [sale('fan', 5, 3)], [move('fan', 3, -1, 'manual_decrease', 'Given to Ama 0244123456')]);
  const answer = (body: object, status = 200) => { vi.stubEnv('ANTHROPIC_API_KEY', 'k'); const f = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => new Response(JSON.stringify(body), { status })); vi.stubGlobal('fetch', f); return f; };
  const said = (o: object, stop_reason = 'end_turn') => ({ stop_reason, content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: JSON.stringify(o) }] });

  it('sends stock figures only, never staff notes', async () => {
    const f = answer(said({ headline: 'H', summary: 'S', actions: [] }));
    await writeBrief(data);
    const sent = String(f.mock.calls[0][1].body);
    expect(sent).toContain('sold_30_days');
    expect(sent).not.toMatch(/Ama|0244123456/);
  });
  it('drops advice about pieces that do not exist, and repeats', async () => {
    const ref = facts(data).refs.indexOf('fan:');
    answer(said({ headline: 'H', summary: 'S', actions: [{ ref, advice: 'Make', why: 'x' }, { ref, advice: 'check', why: 'y' }, { ref: 99, advice: 'make', why: 'z' }, { ref: -1, advice: 'make', why: 'z' }] }));
    expect((await writeBrief(data)).actions).toEqual([{ key: 'fan:', advice: 'make', why: 'x' }]);
  });
  it('explains failures in plain words and never shows a cut-off answer', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    answer({ error: { message: 'bad key' } }, 401); await expect(writeBrief(data)).rejects.toThrow('key was refused');
    answer({ error: { message: 'Your credit balance is too low' } }, 400); await expect(writeBrief(data)).rejects.toThrow('out of credit');
    answer(said({ answer: 'half' }, 'max_tokens')); await expect(answerQuestion(data, 'What?')).rejects.toThrow('did not finish');
    answer(said({ wrong: 1 })); await expect(answerQuestion(data, 'What?')).rejects.toThrow('could not be read');
  });
});
