import React, { useState, useEffect, useMemo } from 'react';
import { Plus, Edit2, Trash2, X, ChevronLeft, ChevronRight, Filter, Wallet, Receipt, CalendarDays, Download } from 'lucide-react';

import apiRequest from '../../utils/api';
import { saveCsv } from '../../utils/csv';
import SavingOverlay from '../../components/SavingOverlay';

const pad = (n) => String(n).padStart(2, '0');
const toYmd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayYmd = () => toYmd(new Date());
const monthStartYmd = () => { const d = new Date(); return toYmd(new Date(d.getFullYear(), d.getMonth(), 1)); };
const fmt = (n) => (parseFloat(n) || 0).toLocaleString('en-US');
const fmtDate = (ymd) => {
  if (!ymd) return '';
  const [y, m, d] = String(ymd).slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
};

const emptyRow = () => ({ category: '', description: '', paid_to: '', amount: '' });

export default function DailyExpenses() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState({ total_amount: 0, by_category: [], by_day: [] });
  // active: categories from Master Data (for entry); used: every category on an expense (for the filter)
  const [categoryLists, setCategoryLists] = useState({ active: [], used: [] });

  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const itemsPerPage = 20;

  const [filters, setFilters] = useState({ from_date: monthStartYmd(), to_date: todayYmd(), category: '', search: '' });

  // Add (several lines for one date) and edit (one line)
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [addDate, setAddDate] = useState(todayYmd());
  const [addRows, setAddRows] = useState([emptyRow()]);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);

  const categories = categoryLists.active;
  const filterCategories = useMemo(
    () => Array.from(new Set([...categoryLists.active, ...categoryLists.used])).sort((a, b) => a.localeCompare(b)),
    [categoryLists]
  );

  const queryString = (extra = {}, f = filters) => new URLSearchParams({
    ...Object.fromEntries(Object.entries(f).filter(([, v]) => v !== '')),
    ...extra,
  }).toString();

  const fetchData = async (page = currentPage, f = filters) => {
    setLoading(true);
    try {
      const res = await apiRequest(`/expenses?${queryString({ page, limit: itemsPerPage }, f)}`);
      if (!res) return;
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Failed to load expenses');
      setRows(result.data || []);
      setTotalPages(result.totalPages || 1);
      setTotalItems(result.total || 0);
      setSummary(result.summary || { total_amount: 0, by_category: [], by_day: [] });
    } catch (err) {
      console.error('Failed to fetch expenses', err);
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await apiRequest('/expenses/categories');
      if (res && res.ok) setCategoryLists(await res.json());
    } catch (err) {
      console.error('Failed to fetch expense categories', err);
    }
  };

  useEffect(() => {
    fetchData(1);
    fetchCategories();
  }, []);

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters(prev => ({ ...prev, [name]: value }));
  };

  const applyFilters = (f = filters) => {
    setFilters(f);
    setCurrentPage(1);
    fetchData(1, f);
  };

  const quickRange = (range) => {
    const today = todayYmd();
    if (range === 'today') applyFilters({ ...filters, from_date: today, to_date: today });
    if (range === 'month') applyFilters({ ...filters, from_date: monthStartYmd(), to_date: today });
  };

  const clearFilters = () => applyFilters({ from_date: '', to_date: '', category: '', search: '' });

  const paginate = (page) => {
    setCurrentPage(page);
    fetchData(page);
  };

  // --- Add ---
  const openAdd = () => {
    setAddDate(todayYmd());
    setAddRows([emptyRow()]);
    setIsAddOpen(true);
  };

  const updateAddRow = (index, field, value) => {
    setAddRows(prev => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
  };

  const removeAddRow = (index) => {
    setAddRows(prev => (prev.length === 1 ? [emptyRow()] : prev.filter((_, i) => i !== index)));
  };

  const addTotal = addRows.reduce((s, r) => s + (parseFloat(r.amount) || 0), 0);

  const afterSave = (expenseDate) => {
    // Show the saved date if it is outside the current filter range
    const outside = (filters.from_date && expenseDate < filters.from_date) || (filters.to_date && expenseDate > filters.to_date);
    const f = outside ? { ...filters, from_date: expenseDate, to_date: expenseDate } : filters;
    applyFilters(f);
    fetchCategories();
  };

  const submitAdd = async (e) => {
    e.preventDefault();
    // Ignore completely empty lines
    const items = addRows.filter(r => r.category || r.description || r.paid_to || r.amount);
    if (items.length === 0) {
      alert('Please enter at least one expense.');
      return;
    }
    setSaving(true);
    try {
      const res = await apiRequest('/expenses', {
        method: 'POST',
        body: JSON.stringify({ expense_date: addDate, items }),
      });
      if (!res) return;
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Failed to save expenses');
      setIsAddOpen(false);
      afterSave(addDate);
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  // --- Edit ---
  const openEdit = (row) => {
    setEditing({
      id: row.id,
      expense_date: String(row.expense_date).slice(0, 10),
      category: row.category || '',
      description: row.description || '',
      paid_to: row.paid_to || '',
      amount: row.amount,
      notes: row.notes || '',
    });
  };

  const submitEdit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiRequest(`/expenses/${editing.id}`, {
        method: 'PUT',
        body: JSON.stringify(editing),
      });
      if (!res) return;
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Failed to update expense');
      const date = editing.expense_date;
      setEditing(null);
      afterSave(date);
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (row) => {
    if (!window.confirm(`Delete this expense?\n\n${fmtDate(row.expense_date)} · ${row.category} · ${fmt(row.amount)} MMK`)) return;
    try {
      const res = await apiRequest(`/expenses/${row.id}`, { method: 'DELETE' });
      if (!res) return;
      if (!res.ok) {
        const result = await res.json().catch(() => ({}));
        throw new Error(result.error || 'Failed to delete expense');
      }
      fetchData(rows.length === 1 && currentPage > 1 ? currentPage - 1 : currentPage);
    } catch (err) {
      alert(err.message);
    }
  };

  // --- Export ---
  const handleExport = async () => {
    setExporting(true);
    try {
      const res = await apiRequest(`/expenses?${queryString({ limit: 'all' })}`);
      if (!res) return;
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Export failed');
      const headers = ['Date', 'Category', 'Description', 'Paid To', 'Amount (MMK)', 'Notes', 'Entered By'];
      const data = (result.data || []).map(r => [
        String(r.expense_date).slice(0, 10), r.category, r.description, r.paid_to,
        parseFloat(r.amount) || 0, r.notes, r.created_by_name,
      ]);
      data.push(['', '', '', 'Total', result.summary?.total_amount || 0, '', '']);
      const range = [filters.from_date, filters.to_date].filter(Boolean).join('_to_') || 'all';
      saveCsv(`daily_expenses_${range}.csv`, headers, data);
    } catch (err) {
      alert(err.message);
    } finally {
      setExporting(false);
    }
  };

  const topCategory = summary.by_category[0];
  const dayCount = summary.by_day.length;

  return (
    <div>
      <SavingOverlay show={saving} />

      <div className="page-header">
        <div>
          <h1 className="page-title">Daily Expenses</h1>
          <p className="page-subtitle">Clinic spending that is not a stock purchase: clinic-use items, CF fees, utilities and so on.</p>
        </div>
        <div className="header-actions">
          <button className="btn btn-outline" style={{ backgroundColor: 'white' }} onClick={handleExport} disabled={exporting}>
            <Download size={16} /> {exporting ? 'Exporting...' : 'Export CSV'}
          </button>
          <button className="btn btn-primary" onClick={openAdd}>
            <Plus size={16} /> Add Expenses
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <div className="filter-grid">
          <div>
            <label className="form-label">From Date</label>
            <input type="date" className="form-control" name="from_date" value={filters.from_date} onChange={handleFilterChange} />
          </div>
          <div>
            <label className="form-label">To Date</label>
            <input type="date" className="form-control" name="to_date" value={filters.to_date} onChange={handleFilterChange} />
          </div>
          <div>
            <label className="form-label">Category</label>
            <select className="form-control" name="category" value={filters.category} onChange={handleFilterChange}>
              <option value="">All Categories</option>
              {filterCategories.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Search</label>
            <input
              type="text" className="form-control" name="search" placeholder="Description, paid to, notes..."
              value={filters.search} onChange={handleFilterChange}
              onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
            />
          </div>
          <div className="filter-grid-actions">
            <button className="btn btn-primary" onClick={() => applyFilters()}><Filter size={16} /> Filter</button>
            <button className="btn btn-outline" onClick={() => quickRange('today')}>Today</button>
            <button className="btn btn-outline" onClick={() => quickRange('month')}>This Month</button>
            <button className="btn btn-outline" onClick={clearFilters}>Clear</button>
          </div>
        </div>
      </div>

      {/* Totals */}
      <div className="stat-grid">
        <div className="stat-card">
          <span className="stat-icon"><Wallet size={18} /></span>
          <span>
            <span className="stat-label">Total Spent</span>
            <span className="stat-value">{fmt(summary.total_amount)}<span className="stat-unit">MMK</span></span>
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-icon"><Receipt size={18} /></span>
          <span>
            <span className="stat-label">Entries</span>
            <span className="stat-value">{totalItems.toLocaleString('en-US')}</span>
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-icon"><CalendarDays size={18} /></span>
          <span>
            <span className="stat-label">Average per Day</span>
            <span className="stat-value">{fmt(dayCount ? Math.round(summary.total_amount / dayCount) : 0)}<span className="stat-unit">MMK</span></span>
            <span className="stat-note">{dayCount} day{dayCount === 1 ? '' : 's'} with expenses</span>
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-icon warning"><Wallet size={18} /></span>
          <span>
            <span className="stat-label">Top Category</span>
            <span className="stat-value" style={{ fontSize: '1.05rem' }}>{topCategory ? topCategory.category : '—'}</span>
            {topCategory && <span className="stat-note">{fmt(topCategory.total)} MMK</span>}
          </span>
        </div>
      </div>

      {/* Breakdown by day and by category */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem', marginBottom: '1.5rem' }}>
        <div className="card">
          <div className="card-header"><h2 className="card-title">By Day</h2></div>
          <div className="table-responsive" style={{ maxHeight: '320px', overflowY: 'auto' }}>
            <table>
              <thead><tr><th>Date</th><th className="num">Entries</th><th className="num">Total (MMK)</th></tr></thead>
              <tbody>
                {summary.by_day.length === 0 ? (
                  <tr><td colSpan={3} className="cell-muted" style={{ textAlign: 'center', padding: '1.5rem' }}>No expenses in this range.</td></tr>
                ) : summary.by_day.map(d => (
                  <tr key={d.expense_date}>
                    <td>
                      <button
                        type="button" className="action-btn" title="Show only this day"
                        onClick={() => applyFilters({ ...filters, from_date: String(d.expense_date).slice(0, 10), to_date: String(d.expense_date).slice(0, 10) })}
                      >
                        {fmtDate(d.expense_date)}
                      </button>
                    </td>
                    <td className="num">{d.count}</td>
                    <td className="num cell-strong">{fmt(d.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="card">
          <div className="card-header"><h2 className="card-title">By Category</h2></div>
          <div className="table-responsive" style={{ maxHeight: '320px', overflowY: 'auto' }}>
            <table>
              <thead><tr><th>Category</th><th className="num">Entries</th><th className="num">Total (MMK)</th><th className="num">Share</th></tr></thead>
              <tbody>
                {summary.by_category.length === 0 ? (
                  <tr><td colSpan={4} className="cell-muted" style={{ textAlign: 'center', padding: '1.5rem' }}>No expenses in this range.</td></tr>
                ) : summary.by_category.map(c => (
                  <tr key={c.category}>
                    <td>{c.category}</td>
                    <td className="num">{c.count}</td>
                    <td className="num cell-strong">{fmt(c.total)}</td>
                    <td className="num cell-muted">{summary.total_amount ? Math.round((c.total / summary.total_amount) * 100) : 0}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Entries */}
      <div className="card">
        <div className="card-header"><h2 className="card-title">Expense Entries</h2></div>
        <div className="table-responsive">
          {loading ? (
            <div style={{ padding: '2rem', textAlign: 'center' }}>Loading...</div>
          ) : (
            <>
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Category</th>
                    <th>Description</th>
                    <th>Paid To</th>
                    <th className="num">Amount (MMK)</th>
                    <th>Notes</th>
                    <th>Entered By</th>
                    <th><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr><td colSpan={8} style={{ textAlign: 'center', padding: '2rem' }}>No expenses found.</td></tr>
                  ) : rows.map(row => (
                    <tr key={row.id}>
                      <td>{fmtDate(row.expense_date)}</td>
                      <td><span className="badge badge-info">{row.category}</span></td>
                      <td>{row.description || <span className="cell-muted">—</span>}</td>
                      <td>{row.paid_to || <span className="cell-muted">—</span>}</td>
                      <td className="num cell-strong">{fmt(row.amount)}</td>
                      <td className="cell-muted">{row.notes || '—'}</td>
                      <td className="cell-muted">{row.created_by_name || '—'}</td>
                      <td>
                        <div className="actions" style={{ justifyContent: 'flex-end' }}>
                          <button className="action-btn edit-btn" onClick={() => openEdit(row)} title="Edit"><Edit2 size={14} /></button>
                          <button className="action-btn delete-btn" onClick={() => handleDelete(row)} title="Delete"><Trash2 size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {totalItems > itemsPerPage && (
                <div className="pagination-container">
                  <div className="page-summary">
                    Showing {(currentPage - 1) * itemsPerPage + 1} to {Math.min(currentPage * itemsPerPage, totalItems)} of {totalItems} entries
                  </div>
                  <div className="pagination-controls">
                    <button className="btn btn-outline" onClick={() => paginate(currentPage - 1)} disabled={currentPage === 1}>
                      <ChevronLeft size={16} /> Prev
                    </button>
                    <span className="page-info">Page {currentPage} of {totalPages}</span>
                    <button className="btn btn-outline" onClick={() => paginate(currentPage + 1)} disabled={currentPage === totalPages}>
                      Next <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Add modal: several expenses for one date */}
      {isAddOpen && (
        <div className="modal-overlay">
          <div className="modal" style={{ maxWidth: '960px', width: '95%' }}>
            <div className="modal-header">
              <h2 className="modal-title">Add Expenses</h2>
              <button className="close-btn" onClick={() => setIsAddOpen(false)}><X size={24} /></button>
            </div>
            <form onSubmit={submitAdd}>
              <div className="form-group" style={{ maxWidth: '220px' }}>
                <label className="form-label">Date *</label>
                <input type="date" className="form-control" required value={addDate} onChange={(e) => setAddDate(e.target.value)} />
              </div>

              <div className="table-responsive">
                <table>
                  <thead>
                    <tr>
                      <th style={{ minWidth: '190px' }}>Category *</th>
                      <th style={{ minWidth: '220px' }}>Description</th>
                      <th style={{ minWidth: '160px' }}>Paid To</th>
                      <th className="num" style={{ minWidth: '130px' }}>Amount (MMK) *</th>
                      <th><span className="sr-only">Remove</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {addRows.map((r, i) => (
                      <tr key={i}>
                        <td>
                          <select
                            className="form-control"
                            value={r.category} onChange={(e) => updateAddRow(i, 'category', e.target.value)}
                            required={!!(r.description || r.paid_to || r.amount)}
                          >
                            <option value="">Select category</option>
                            {categories.map(c => <option key={c} value={c}>{c}</option>)}
                          </select>
                        </td>
                        <td>
                          <input className="form-control" placeholder="e.g. Gloves, CF fee for Dr..." value={r.description} onChange={(e) => updateAddRow(i, 'description', e.target.value)} />
                        </td>
                        <td>
                          <input className="form-control" placeholder="Shop / person" value={r.paid_to} onChange={(e) => updateAddRow(i, 'paid_to', e.target.value)} />
                        </td>
                        <td>
                          <input
                            type="number" min="0" step="any" className="form-control" style={{ textAlign: 'right' }}
                            value={r.amount} onChange={(e) => updateAddRow(i, 'amount', e.target.value)}
                            required={!!(r.category || r.description || r.paid_to)}
                          />
                        </td>
                        <td>
                          <button type="button" className="action-btn delete-btn" onClick={() => removeAddRow(i)} title="Remove line"><Trash2 size={14} /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={3}>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => setAddRows(prev => [...prev, emptyRow()])}>
                          <Plus size={14} /> Add line
                        </button>
                      </td>
                      <td className="num cell-strong">{fmt(addTotal)}</td>
                      <td></td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              <p className="form-hint" style={{ marginTop: '0.75rem' }}>
                Category not in the list? An admin can add it in Master Data → Expense Categories.
              </p>
              <div className="form-actions">
                <button type="button" className="btn btn-outline" onClick={() => setIsAddOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>Save Expenses</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit modal */}
      {editing && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <h2 className="modal-title">Edit Expense</h2>
              <button className="close-btn" onClick={() => setEditing(null)}><X size={24} /></button>
            </div>
            <form onSubmit={submitEdit}>
              <div className="form-group">
                <label className="form-label">Date *</label>
                <input type="date" className="form-control" required value={editing.expense_date} onChange={(e) => setEditing({ ...editing, expense_date: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Category *</label>
                <select className="form-control" required value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })}>
                  <option value="">Select category</option>
                  {/* keep an entry's old category selectable even if it was removed from Master Data */}
                  {(categories.includes(editing.category) || !editing.category ? categories : [editing.category, ...categories]).map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Description</label>
                <input className="form-control" value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Paid To</label>
                <input className="form-control" value={editing.paid_to} onChange={(e) => setEditing({ ...editing, paid_to: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Amount (MMK) *</label>
                <input type="number" min="0" step="any" className="form-control" required value={editing.amount} onChange={(e) => setEditing({ ...editing, amount: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Notes</label>
                <textarea className="form-control" rows="2" value={editing.notes} onChange={(e) => setEditing({ ...editing, notes: e.target.value })} />
              </div>
              <div className="form-actions">
                <button type="button" className="btn btn-outline" onClick={() => setEditing(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>Save Changes</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
