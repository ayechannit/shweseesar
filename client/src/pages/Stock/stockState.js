// Stock state of one item, shared by the Inventory page and the stock reports.
//   'na'  : not a stocked item (lab tests, services...) with nothing on hand
//   'out' : stocked item with zero or negative balance
//   'low' : at or under its minimum level
//   'ok'  : above minimum
export const stockState = (item) => {
  const qty = parseInt(item.total_quantity) || 0;
  const min = parseInt(item.min_stock_level) || 0;
  const stocked = (item.category_name || '').toUpperCase() === 'PHARMACY';
  if (!stocked && qty === 0) return 'na';
  if (qty <= 0) return 'out';
  if (qty <= min) return 'low';
  return 'ok';
};

export const STATE_LABEL = { ok: 'In stock', low: 'Running low', out: 'Out of stock', na: 'Not stocked' };
