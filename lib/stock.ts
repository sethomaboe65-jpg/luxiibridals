export type StockRow = {
  product_id: string; variant_id: string | null; product_name: string; variant_name: string | null; sku: string | null;
  category_id: string | null; category_name: string | null; status: string; track_inventory: boolean;
  on_hand: number; reserved: number; available: number; low_stock_threshold: number; low_stock_reviewed_at: string | null; cost_price_ghs: number | null;
};
export const stockLevel = (s: StockRow) => (s.available <= 0 ? 'Out of stock' : s.available <= s.low_stock_threshold ? 'Low stock' : 'In stock');
/** Enough to reach twice the low stock level, once held pieces have gone. */
export const reorderQuantity = (s: StockRow) => Math.max(0, s.low_stock_threshold * 2 - s.available);

export const movementNames: Record<string, string> = {
  opening_balance: 'Opening count', stock_received: 'Stock received', manual_increase: 'Added by hand', manual_decrease: 'Removed by hand', sale: 'Sold',
  reservation: 'Held for an order', reservation_release: 'Hold ended', customer_return: 'Customer return', damaged: 'Damaged', stocktake_correction: 'Stocktake', order_restock: 'Put back after an order',
};

export const inventoryTabs: [string, string][] = [['/admin/inventory', 'Stock'], ['/admin/inventory/count', 'Count sheet'], ['/admin/inventory/history', 'History'], ['/admin/inventory/reports', 'Reports']];
