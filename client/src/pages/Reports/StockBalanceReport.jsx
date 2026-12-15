import React, { useState, useEffect, useMemo } from 'react';
import {
  Package, Search, Download, Printer, History, BarChart3, Wallet, AlertTriangle, PackageX,
  ArrowDownToLine, ArrowUpFromLine, ListOrdered, CalendarClock
} from 'lucide-react';

import apiRequest from '../../utils/api';
import { saveCsv } from '../../utils/csv';
import { stockState, STATE_LABEL } from '../Stock/stockState';

// Today as YYYY-MM-DD in the browser's local time zone
const todayLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const firstOfMonth = () => `${todayLocal().slice(0, 8)}01`;

const fmt = (n) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
// Date and time; sales entered for a past day have no time (midnight), so show the date only
const fmtDateTime = (d) => {
  const dt = new Date(d);
  const opts = { day: '2-digit', month: 'short', year: 'numeric' };
  if (dt.getHours() || dt.getMinutes()) Object.assign(opts, { hour: '2-digit', minute: '2-digit' });
  return dt.toLocaleString('en-GB', opts);
};
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
const longDate = (ymd) => new Date(`${ymd}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

const STATE_BADGE = { ok: 'badge-success', low: 'badge-warning', out: 'badge-danger', na: '' };

function StatCard({ icon, tone = '', label, value, unit, note, pressed, onClick }) {
  const content = (
    <>
      <span className={`stat-icon ${tone}`}>{React.createElement(icon, { size: 18 })}</span>
      <span>
        <span className="stat-label">{label}</span>
        <span className="stat-value">{value}{unit && <span className="stat-unit">{unit}</span>}</span>
        {note && <span className="stat-note">{note}</span>}
      </span>
    </>
  );
  return onClick
    ? <button type="button" className="stat-card" aria-pressed={pressed} onClick={onClick}>{content}</button>
    : <div className="stat-card">{content}</div>;
}

function SkeletonRows({ cols, rows = 8 }) {
  return Array.from({ length: rows }).map((_, r) => (
    <tr key={r}>
      {Array.from({ length: cols }).map((__, c) => (
        <td key={c}><span className="skeleton-line" style={{ width: `${40 + ((r * 7 + c * 13) % 50)}%` }} /></td>
      ))}
    </tr>
  ));
}

function EmptyRow({ cols, title, children }) {
  return (
    <tr><td colSpan={cols}>
      <div className="empty-state"><span className="empty-state-title">{title}</span>{children}</div>
    </td></tr>
  );
}

const TABS = [
  { id: 'balance', label: 'Stock balance', icon: Package },
  { id: 'movement', label: 'Movement history', icon: History },
  { id: 'analytics', label: 'Inventory analytics', icon: BarChart3 },
];

export default function StockBalanceReport() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('pharmacy');
  const [stateFilter, setStateFilter] = useState('all'); // all | low | out
  // Stock Balance tab: show the balance as of the end of this day
  const [balanceDate, setBalanceDate] = useState(todayLocal());

  const [activeTab, setActiveTab] = useState('balance');
  const [historyData, setHistoryData] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [startDate, setStartDate] = useState(firstOfMonth());
  const [endDate, setEndDate] = useState(todayLocal());

  // Movement filters
  const [movementSearch, setMovementSearch] = useState('');
  const [movementType, setMovementType] = useState('all');

  const isPastBalance = balanceDate < todayLocal();

  useEffect(() => {
    fetchStockItems();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [balanceDate]);

  useEffect(() => {
    if (activeTab === 'movement' || activeTab === 'analytics') {
      fetchHistoryData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, startDate, endDate]);

  const fetchStockItems = async () => {
    setLoading(true);
    try {
      const asOf = isPastBalance ? `?as_of=${balanceDate}` : '';
      const res = await apiRequest(`/reports/stock-balance${asOf}`);
      if (res.ok) {
        const data = await res.json();
        setItems(data || []);
      }
    } catch (err) {
      console.error('Failed to fetch stock balance data:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchHistoryData = async () => {
    setHistoryLoading(true);
    try {
      const res = await apiRequest(`/reports/stock?start_date=${startDate}&end_date=${endDate}`);
      if (res.ok) {
        setHistoryData(await res.json());
      }
    } catch (err) {
      console.error('Failed to fetch stock history data:', err);
    } finally {
      setHistoryLoading(false);
    }
  };

  const categories = useMemo(
    () => [...new Set(items.map(i => i.category_name).filter(Boolean))].sort(),
    [items]
  );

  // Items after category + search (before the status filter), used for the stat cards
  const scopedItems = useMemo(() => items.filter(item => {
    const q = searchQuery.toLowerCase();
    const matchesSearch = !q || (item.name || '').toLowerCase().includes(q) || (item.item_code || '').toLowerCase().includes(q);
    const matchesCategory = filterCategory === 'all' || (item.category_name || '').toLowerCase() === filterCategory;
    return matchesSearch && matchesCategory;
  }), [items, searchQuery, filterCategory]);

  const counts = useMemo(() => {
    const c = { low: 0, out: 0, value: 0 };
    scopedItems.forEach(i => {
      const s = stockState(i);
      if (s === 'low') c.low++;
      if (s === 'out') c.out++;
      c.value += parseFloat(i.total_value || 0);
    });
    return c;
  }, [scopedItems]);

  const filteredItems = stateFilter === 'all' ? scopedItems : scopedItems.filter(i => stockState(i) === stateFilter);
  const totalValuation = filteredItems.reduce((sum, item) => sum + parseFloat(item.total_value || 0), 0);

  const filteredMovement = useMemo(() => (historyData?.stockMovement || []).filter(m => {
    const q = movementSearch.toLowerCase();
    const matchesText = !q || (m.item_code || '').toLowerCase().includes(q) || (m.item_name || '').toLowerCase().includes(q) || (m.reason || '').toLowerCase().includes(q);
    const matchesType = movementType === 'all' || m.type === movementType;
    return matchesText && matchesType;
  }), [historyData, movementSearch, movementType]);

  const movementTotals = useMemo(() => {
    let inQty = 0, outQty = 0;
    filteredMovement.forEach(m => {
      const q = parseInt(m.quantity) || 0;
      if (q > 0) inQty += q; else outQty += -q;
    });
    return { inQty, outQty };
  }, [filteredMovement]);

  const toggleState = (s) => setStateFilter(prev => (prev === s ? 'all' : s));
  // The category column only adds information when several categories are listed
  const showCategory = filterCategory === 'all';
  const colCount = showCategory ? 8 : 7;

  const handleExport = () => {
    if (activeTab === 'balance') {
      saveCsv(
        `stock_balance_${balanceDate}.csv`,
        ['Item Code', 'Item Name', 'Category', 'Unit', `Balance Qty (as of ${balanceDate})`, 'Min Stock Level', 'Avg. Cost', 'Total Value', 'Status'],
        [
          ...filteredItems.map(item => [
            item.item_code, item.name, item.category_name || '', item.unit || '',
            parseInt(item.total_quantity) || 0, parseInt(item.min_stock_level) || 0,
            parseFloat(item.avg_cost) || 0, parseFloat(item.total_value) || 0,
            STATE_LABEL[stockState(item)]
          ]),
          [],
          ['', 'Total', '', '', '', '', '', totalValuation, '']
        ]
      );
    } else if (activeTab === 'movement') {
      saveCsv(
        `stock_movement_${startDate}_to_${endDate}.csv`,
        ['Date', 'Stock Code', 'Item Name', 'Type', 'Qty', 'Reason'],
        filteredMovement.map(m => [fmtDateTime(m.date), m.item_code || '', m.item_name, m.type, m.quantity, m.reason || ''])
      );
    } else if (activeTab === 'analytics' && historyData) {
      // One file, one section per analytics table
      const rows = [
        ['Inventory Analytics', `${startDate} to ${endDate}`],
        [],
        ['Asset Valuation today (MMK)', historyData.valuation || 0],
        ['Low Stock Items', historyData.lowStock?.length || 0],
        ['Batches Expiring in 30 Days', historyData.expiringSoon?.length || 0],
        [],
        ['Stock Added in Period'],
        ['Source', 'Qty Added', 'Value Added (MMK)'],
        ...(historyData.additionBreakdown || []).map(b => [b.source, parseInt(b.total_qty) || 0, parseFloat(b.total_value) || 0]),
        [],
        ['Profit Margins (Top 20 Items)'],
        ['Item', 'Purchase Price', 'Sale Price', 'Margin Amt', 'Margin %'],
        ...(historyData.itemProfitability || []).map(p => [p.name, parseFloat(p.p_price) || 0, parseFloat(p.s_price) || 0, parseFloat(p.margin_amt) || 0, p.margin_pct]),
        [],
        ['Low Stock Items'],
        ['Item', 'Unit', 'Min Stock Level', 'Current Qty'],
        ...(historyData.lowStock || []).map(l => [l.name, l.unit || '', l.min_stock_level, l.current_qty]),
        [],
        ['Batches Expiring in 30 Days'],
        ['Item', 'Batch Number', 'Expiry Date', 'Qty'],
        ...(historyData.expiringSoon || []).map(e => [e.item_name, e.batch_number || '', e.expiry_date ? String(e.expiry_date).split('T')[0] : '', e.quantity]),
      ];
      saveCsv(`inventory_analytics_${startDate}_to_${endDate}.csv`, rows[0], rows.slice(1));
    }
  };

  const exportDisabled = activeTab === 'balance' ? loading || filteredItems.length === 0 : (historyLoading || !historyData);

  const subtitle = activeTab === 'balance'
    ? (isPastBalance ? `Stock balance at the end of ${longDate(balanceDate)}` : 'Current stock balance and value')
    : `From ${longDate(startDate)} to ${longDate(endDate)}`;

  const dateRange = (
    <>
      <label className="field-inline">
        From
        <input type="date" className="form-control" value={startDate} max={endDate} onChange={(e) => e.target.value && setStartDate(e.target.value)} />
      </label>
      <label className="field-inline">
        To
        <input type="date" className="form-control" value={endDate} min={startDate} max={todayLocal()} onChange={(e) => e.target.value && setEndDate(e.target.value)} />
      </label>
    </>
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Stock &amp; inventory reports</h1>
          <p className="page-subtitle">{subtitle}</p>
        </div>
        <div className="header-actions">
          <button type="button" className="btn btn-outline" onClick={handleExport} disabled={exportDisabled}>
            <Download size={16} /> Export CSV
          </button>
          <button type="button" className="btn btn-outline" onClick={() => window.print()}>
            <Printer size={16} /> Print
          </button>
        </div>
      </div>

      <div className="tabs no-print" role="tablist" aria-label="Report views">
        {TABS.map(({ id, label, icon }) => (
          <button key={id} type="button" role="tab" className="tab-btn" aria-selected={activeTab === id} onClick={() => setActiveTab(id)}>
            {React.createElement(icon, { size: 16 })} {label}
          </button>
        ))}
      </div>

      {/* ================= Stock balance ================= */}
      {activeTab === 'balance' && (
        <>
          <div className="stat-grid">
            <StatCard icon={Wallet} label={isPastBalance ? 'Stock value on date' : 'Stock value'} value={fmt(counts.value)} unit="MMK" />
            <StatCard icon={Package} tone="neutral" label="Items" value={scopedItems.length} note="Click a card to filter" pressed={stateFilter === 'all'} onClick={() => setStateFilter('all')} />
            <StatCard icon={AlertTriangle} tone="warning" label="Running low" value={counts.low} pressed={stateFilter === 'low'} onClick={() => toggleState('low')} />
            <StatCard icon={PackageX} tone="danger" label="Out of stock" value={counts.out} pressed={stateFilter === 'out'} onClick={() => toggleState('out')} />
          </div>

          <div className="card">
            <div className="toolbar no-print">
              <label className="field-inline">
                As of
                <input type="date" className="form-control" value={balanceDate} max={todayLocal()} onChange={(e) => setBalanceDate(e.target.value || todayLocal())} />
              </label>
              {isPastBalance && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setBalanceDate(todayLocal())}>Today</button>}
              <select className="form-control" style={{ width: 'auto' }} aria-label="Category" value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}>
                <option value="all">All categories</option>
                {categories.map(cat => <option key={cat} value={cat.toLowerCase()}>{cat}</option>)}
              </select>
              <div className="search-field">
                <Search size={16} />
                <input className="form-control" type="search" placeholder="Search by name or code" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} aria-label="Search items" />
              </div>
              <span className="toolbar-end">
                {stateFilter !== 'all' && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStateFilter('all')}>Show all</button>}
                {' '}{filteredItems.length} of {items.length} items
              </span>
            </div>

            <div className="table-responsive">
              <table>
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Item</th>
                    {showCategory && <th>Category</th>}
                    <th className="num">Balance</th>
                    <th className="num">Minimum</th>
                    <th className="num">Avg. cost</th>
                    <th className="num">Value (MMK)</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? <SkeletonRows cols={colCount} /> : filteredItems.length === 0 ? (
                    <EmptyRow cols={colCount} title="No items match these filters">
                      Try another category or clear the search.
                      <div><button type="button" className="btn btn-outline btn-sm" onClick={() => { setSearchQuery(''); setStateFilter('all'); setFilterCategory('all'); }}>Clear filters</button></div>
                    </EmptyRow>
                  ) : filteredItems.map(item => {
                    const qty = parseInt(item.total_quantity) || 0;
                    const state = stockState(item);
                    return (
                      <tr key={item.id}>
                        <td className="cell-muted">{item.item_code}</td>
                        <td className="cell-strong">{item.name}</td>
                        {showCategory && <td className="cell-muted">{item.category_name || '—'}</td>}
                        <td className="num cell-strong" style={{ color: qty < 0 ? 'var(--ui-danger)' : undefined }}>
                          {fmt(qty)} <span className="stat-unit" style={{ marginLeft: 0 }}>{item.unit}</span>
                        </td>
                        <td className="num cell-muted">{fmt(item.min_stock_level)}</td>
                        <td className="num cell-muted">{fmt(item.avg_cost)}</td>
                        <td className="num cell-strong">{fmt(item.total_value)}</td>
                        <td><span className={`badge ${STATE_BADGE[state]}`}>{STATE_LABEL[state]}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
                {!loading && filteredItems.length > 0 && (
                  <tfoot>
                    <tr>
                      <td colSpan={colCount - 2}>Total ({filteredItems.length} items)</td>
                      <td className="num">{fmt(totalValuation)}</td>
                      <td />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </>
      )}

      {/* ================= Movement history ================= */}
      {activeTab === 'movement' && (
        <>
          <div className="stat-grid">
            <StatCard icon={ListOrdered} tone="neutral" label="Transactions" value={historyLoading ? '…' : fmt(filteredMovement.length)} />
            <StatCard icon={ArrowDownToLine} tone="success" label="Units received" value={historyLoading ? '…' : fmt(movementTotals.inQty)} pressed={movementType === 'IN'} onClick={() => setMovementType(t => (t === 'IN' ? 'all' : 'IN'))} />
            <StatCard icon={ArrowUpFromLine} tone="danger" label="Units issued" value={historyLoading ? '…' : fmt(movementTotals.outQty)} pressed={movementType === 'OUT'} onClick={() => setMovementType(t => (t === 'OUT' ? 'all' : 'OUT'))} />
          </div>

          <div className="card">
            <div className="toolbar no-print">
              {dateRange}
              <div className="search-field">
                <Search size={16} />
                <input className="form-control" type="search" placeholder="Search item, code or voucher" value={movementSearch} onChange={(e) => setMovementSearch(e.target.value)} aria-label="Search movements" />
              </div>
              <select className="form-control" style={{ width: 'auto' }} aria-label="Movement type" value={movementType} onChange={(e) => setMovementType(e.target.value)}>
                <option value="all">Received and issued</option>
                <option value="IN">Received only</option>
                <option value="OUT">Issued only</option>
              </select>
              <span className="toolbar-end">{fmt(filteredMovement.length)} transactions</span>
            </div>

            <div className="table-responsive table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Code</th>
                    <th>Item</th>
                    <th>Type</th>
                    <th className="num">Qty</th>
                    <th>Reference</th>
                  </tr>
                </thead>
                <tbody>
                  {historyLoading ? <SkeletonRows cols={6} /> : !historyData ? (
                    <EmptyRow cols={6} title="Movements could not be loaded">
                      Check the connection, then try again.
                      <div><button type="button" className="btn btn-outline btn-sm" onClick={fetchHistoryData}>Try again</button></div>
                    </EmptyRow>
                  ) : filteredMovement.length === 0 ? (
                    <EmptyRow cols={6} title="No movements in this range">Pick a wider date range or clear the search.</EmptyRow>
                  ) : filteredMovement.map((m, i) => {
                    const q = parseInt(m.quantity) || 0;
                    const badge = m.type === 'IN' ? 'badge-success' : m.type === 'OUT' ? 'badge-danger' : 'badge-info';
                    const label = m.type === 'IN' ? 'Received' : m.type === 'OUT' ? 'Issued' : m.type;
                    return (
                      <tr key={i}>
                        <td className="cell-muted" style={{ whiteSpace: 'nowrap' }}>{fmtDateTime(m.date)}</td>
                        <td className="cell-muted">{m.item_code || '—'}</td>
                        <td className="cell-strong">{m.item_name}</td>
                        <td><span className={`badge ${badge}`}>{label}</span></td>
                        <td className="num cell-strong" style={{ color: q < 0 ? 'var(--ui-danger)' : 'var(--ui-success)' }}>{q > 0 ? `+${fmt(q)}` : `−${fmt(-q)}`}</td>
                        <td className="cell-muted" style={{ whiteSpace: 'nowrap' }}>{m.reason}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ================= Inventory analytics ================= */}
      {activeTab === 'analytics' && (
        <>
          <div className="card" style={{ marginBottom: '1.25rem' }}>
            <div className="toolbar no-print" style={{ borderBottom: 'none' }}>
              {dateRange}
              <span className="toolbar-end">Stock added uses this range; the other figures are as of today.</span>
            </div>
          </div>

          {historyLoading && !historyData ? (
            <div className="card"><div className="empty-state">Loading analytics…</div></div>
          ) : !historyData ? (
            <div className="card">
              <div className="empty-state">
                <span className="empty-state-title">Analytics could not be loaded</span>
                Check the connection, then try again.
                <div><button type="button" className="btn btn-outline btn-sm" onClick={fetchHistoryData}>Try again</button></div>
              </div>
            </div>
          ) : (
            <div style={{ opacity: historyLoading ? 0.6 : 1, transition: 'opacity 0.15s' }}>
              <div className="stat-grid">
                <StatCard icon={Wallet} label="Stock value today" value={fmt(historyData.valuation)} unit="MMK" />
                <StatCard icon={AlertTriangle} tone="warning" label="At or under minimum" value={historyData.lowStock?.length || 0} />
                <StatCard icon={CalendarClock} tone="danger" label="Expiring within 30 days" value={historyData.expiringSoon?.length || 0} note="Includes batches already expired" />
              </div>

              <div className="analytics-grid">
                <AdditionCard rows={historyData.additionBreakdown || []} />

                <div className="card">
                  <div className="card-header">
                    <div>
                      <h2 className="card-title">Profit margins</h2>
                      <p className="card-subtitle">Top 20 items by margin, from default prices</p>
                    </div>
                  </div>
                  <div className="table-responsive table-scroll" style={{ maxHeight: 420 }}>
                    <table>
                      <thead><tr><th>Item</th><th className="num">Cost</th><th className="num">Sale price</th><th className="num">Margin</th><th className="num">%</th></tr></thead>
                      <tbody>
                        {(historyData.itemProfitability || []).map((p, i) => (
                          <tr key={i}>
                            <td className="cell-strong">{p.name}</td>
                            <td className="num cell-muted">{fmt(p.p_price)}</td>
                            <td className="num">{fmt(p.s_price)}</td>
                            <td className="num cell-strong" style={{ color: 'var(--ui-success)' }}>{fmt(p.margin_amt)}</td>
                            <td className="num">{p.margin_pct}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="card">
                  <div className="card-header">
                    <div>
                      <h2 className="card-title">Reorder list</h2>
                      <p className="card-subtitle">Items at or under their minimum level today</p>
                    </div>
                    <span className="badge badge-warning">{historyData.lowStock?.length || 0}</span>
                  </div>
                  <div className="table-responsive table-scroll" style={{ maxHeight: 420 }}>
                    <table>
                      <thead><tr><th>Item</th><th className="num">On hand</th><th className="num">Minimum</th></tr></thead>
                      <tbody>
                        {(historyData.lowStock || []).length === 0 ? (
                          <EmptyRow cols={3} title="Nothing to reorder">Every item is above its minimum level.</EmptyRow>
                        ) : historyData.lowStock.map((l, i) => {
                          const q = parseInt(l.current_qty) || 0;
                          return (
                            <tr key={i}>
                              <td className="cell-strong">{l.name}</td>
                              <td className="num cell-strong" style={{ color: q <= 0 ? 'var(--ui-danger)' : 'var(--ui-warning)' }}>
                                {fmt(q)} <span className="stat-unit" style={{ marginLeft: 0 }}>{l.unit}</span>
                              </td>
                              <td className="num cell-muted">{fmt(l.min_stock_level)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="card">
                  <div className="card-header">
                    <div>
                      <h2 className="card-title">Expiring soon</h2>
                      <p className="card-subtitle">Batches with stock that expire within 30 days</p>
                    </div>
                    <span className="badge badge-danger">{historyData.expiringSoon?.length || 0}</span>
                  </div>
                  <div className="table-responsive table-scroll" style={{ maxHeight: 420 }}>
                    <table>
                      <thead><tr><th>Item</th><th>Batch</th><th>Expires</th><th className="num">Qty</th></tr></thead>
                      <tbody>
                        {(historyData.expiringSoon || []).length === 0 ? (
                          <EmptyRow cols={4} title="Nothing expiring">No batches expire in the next 30 days.</EmptyRow>
                        ) : historyData.expiringSoon.map((e, i) => {
                          const expired = e.expiry_date && new Date(e.expiry_date) < new Date();
                          return (
                            <tr key={i}>
                              <td className="cell-strong">{e.item_name}</td>
                              <td className="cell-muted">{e.batch_number || '—'}</td>
                              <td style={{ whiteSpace: 'nowrap' }}>
                                {fmtDate(e.expiry_date)}{' '}
                                {expired && <span className="badge badge-danger">Expired</span>}
                              </td>
                              <td className="num cell-strong">{fmt(e.quantity)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      <style>{`
        .analytics-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 460px), 1fr)); gap: 1.25rem; align-items: start; }
        .analytics-grid .card + .card { margin-top: 0; }
        .share-bar { height: 6px; border-radius: 3px; background: #eef0f3; overflow: hidden; min-width: 80px; }
        .share-bar > span { display: block; height: 100%; background: var(--ui-brand); border-radius: 3px; }
        @media print { .tabs, .stat-card[aria-pressed] { break-inside: avoid; } }
      `}</style>
    </div>
  );
}

// How stock entered the inventory in the period, with a bar for each source's share of value
function AdditionCard({ rows }) {
  const maxValue = Math.max(...rows.map(r => parseFloat(r.total_value) || 0), 1);
  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h2 className="card-title">Stock added in this period</h2>
          <p className="card-subtitle">By source, at purchase price</p>
        </div>
      </div>
      <div className="table-responsive">
        <table>
          <thead><tr><th>Source</th><th className="num">Units</th><th className="num">Value (MMK)</th><th style={{ width: '30%' }}><span className="sr-only">Share of value</span></th></tr></thead>
          <tbody>
            {rows.length === 0 ? (
              <EmptyRow cols={4} title="No stock added">Nothing was received in this period.</EmptyRow>
            ) : rows.map((b, i) => {
              const v = parseFloat(b.total_value) || 0;
              return (
                <tr key={i}>
                  <td className="cell-strong">{b.source}</td>
                  <td className="num">{fmt(b.total_qty)}</td>
                  <td className="num cell-strong">{fmt(v)}</td>
                  <td><div className="share-bar" aria-hidden="true"><span style={{ width: `${(v / maxValue) * 100}%` }} /></div></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
