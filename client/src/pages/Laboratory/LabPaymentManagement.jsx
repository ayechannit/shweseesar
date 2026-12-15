import React, { useState, useEffect } from 'react';
import { 
  Search, Filter, CheckCircle, Clock, Calendar, 
  DollarSign, FileText, FlaskConical, ChevronRight, 
  ArrowRight, CreditCard, History
} from 'lucide-react';

import apiRequest from '../../utils/api';

export default function LabPaymentManagement() {
  const [investigations, setInvestigations] = useState([]);
  const [laboratories, setLaboratories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState(new Set());
  
  // Filters
  const [filters, setFilters] = useState({
    laboratory_id: '',
    payment_status: 'Pending',
    from_date: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0],
    to_date: new Date().toISOString().split('T')[0]
  });

  useEffect(() => {
    fetchLaboratories();
    fetchLabPayments();
  }, []);

  const fetchLaboratories = async () => {
    try {
      const res = await apiRequest('/master-data/laboratories?limit=100');
      const data = await res.json();
      setLaboratories(data.data || []);
    } catch (err) {
      console.error('Failed to fetch laboratories:', err);
    }
  };

  const fetchLabPayments = async () => {
    setLoading(true);
    try {
      const queryParams = new URLSearchParams(filters);
      const res = await apiRequest(`/lab-payments?${queryParams.toString()}`);
      const data = await res.json();
      setInvestigations(data || []);
      setSelectedIds(new Set()); // Clear selection
    } catch (err) {
      console.error('Failed to fetch payments:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleBulkPay = async () => {
    if (selectedIds.size === 0) return;
    if (!window.confirm(`Mark ${selectedIds.size} investigations as paid to laboratory?`)) return;

    try {
      const res = await apiRequest('/lab-payments/bulk-pay', {
        method: 'POST',
        body: JSON.stringify({ ids: Array.from(selectedIds) })
      });
      if (res.ok) {
        alert('Payments recorded successfully');
        fetchLabPayments();
      } else {
        alert('Failed to process bulk payment');
      }
    } catch (err) {
      console.error('Payment error:', err);
      alert('Error processing lab payment');
    }
  };

  const toggleSelectAll = (e) => {
    if (e.target.checked) {
      const pendingIds = investigations.filter(i => i.lab_payment_status === 'Pending').map(i => i.id);
      setSelectedIds(new Set(pendingIds));
    } else {
      setSelectedIds(new Set());
    }
  };

  const toggleSelectRow = (id) => {
    const newSelected = new Set(selectedIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedIds(newSelected);
  };

  const pendingList = investigations.filter(i => i.lab_payment_status === 'Pending');
  
  // Logic: Cost - (Cost * Percentage / 100)
  const getNetPayable = (cost, percentage) => {
    const c = parseFloat(cost) || 0;
    const p = parseFloat(percentage) || 0;
    return c - (c * (p / 100));
  };

  const totalNetPayable = investigations.reduce((sum, i) => sum + getNetPayable(i.lab_cost_price, i.lab_commission_pct), 0);
  const selectedCost = investigations.filter(i => selectedIds.has(i.id)).reduce((sum, i) => sum + getNetPayable(i.lab_cost_price, i.lab_commission_pct), 0);

  return (
    <div className="lab-payment-page" style={{ paddingBottom: '3rem' }}>
      <div className="page-header-responsive">
        <div>
          <h1 className="page-title">External lab payments</h1>
          <p style={{ color: '#64748b', marginTop: '0.25rem' }}>Track and settle discounted balances with partner laboratories.</p>
        </div>
        {selectedIds.size > 0 && (
          <button className="btn-modern-primary" onClick={handleBulkPay}>
            <CheckCircle size={18} />
            <span>Pay Selected ({selectedIds.size}) - {selectedCost.toLocaleString()} MMK</span>
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="card-modern" style={{ padding: '2rem', marginBottom: '2rem' }}>
        <div className="filters-grid-modern">
          <div className="form-group-modern">
            <label>Partner Laboratory</label>
            <select value={filters.laboratory_id} onChange={e => setFilters({...filters, laboratory_id: e.target.value})}>
              <option value="">All Laboratories</option>
              {laboratories.map(lab => <option key={lab.id} value={lab.id}>{lab.name}</option>)}
            </select>
          </div>
          <div className="form-group-modern">
            <label>Payment Status</label>
            <select value={filters.payment_status} onChange={e => setFilters({...filters, payment_status: e.target.value})}>
              <option value="Pending">Pending</option>
              <option value="Paid">Paid (History)</option>
              <option value="">All Status</option>
            </select>
          </div>
          <div className="form-group-modern">
            <label>Date Range</label>
            <div className="date-input-group">
               <input type="date" value={filters.from_date} onChange={e => setFilters({...filters, from_date: e.target.value})} />
               <ArrowRight size={14} color="#94a3b8" />
               <input type="date" value={filters.to_date} onChange={e => setFilters({...filters, to_date: e.target.value})} />
            </div>
          </div>
          <button className="btn btn-primary w-full" onClick={fetchLabPayments} style={{ height: '46px', borderRadius: '12px' }}>
            <Search size={18} />
            <span>Search</span>
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="summary-grid-modern">
        <div className="card-modern metric-box" style={{ borderLeft: '3px solid #3b82f6' }}>
          <span className="metric-label">Total Net Payable</span>
          <div className="metric-value">{totalNetPayable.toLocaleString()} <small>MMK</small></div>
        </div>
        <div className="card-modern metric-box" style={{ borderLeft: '3px solid #f59e0b' }}>
          <span className="metric-label">Pending Records</span>
          <div className="metric-value">{pendingList.length}</div>
        </div>
      </div>

      {/* Main Table */}
      <div className="card-modern overflow-hidden">
        <div className="table-responsive">
          <table className="table-modern">
            <thead>
              <tr>
                <th style={{ width: '50px', textAlign: 'center' }}>
                  <input 
                    type="checkbox" 
                    checked={investigations.length > 0 && selectedIds.size === pendingList.length && pendingList.length > 0} 
                    onChange={toggleSelectAll} 
                  />
                </th>
                <th>Voucher / Date</th>
                <th>Patient</th>
                <th>Investigation Item</th>
                <th>Laboratory</th>
                <th style={{ textAlign: 'right' }}>Cost Price</th>
                <th style={{ textAlign: 'center' }}>Lab %</th>
                <th style={{ textAlign: 'right' }}>Net Payable</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="9" style={{ textAlign: 'center', padding: '4rem' }}>Loading data...</td></tr>
              ) : investigations.length === 0 ? (
                <tr><td colSpan="9" style={{ textAlign: 'center', padding: '4rem', color: '#94a3b8' }}>No investigations found for the selected filters.</td></tr>
              ) : investigations.map(inv => (
                <tr key={inv.id} className={selectedIds.has(inv.id) ? 'selected-row' : ''}>
                  <td style={{ textAlign: 'center' }}>
                    {inv.lab_payment_status === 'Pending' && (
                      <input 
                        type="checkbox" 
                        checked={selectedIds.has(inv.id)} 
                        onChange={() => toggleSelectRow(inv.id)} 
                      />
                    )}
                  </td>
                  <td>
                    <div style={{ fontWeight: 650, color: '#2563eb' }}>{inv.voucher_number}</div>
                    <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{new Date(inv.voucher_date).toLocaleDateString()}</div>
                  </td>
                  <td style={{ fontWeight: 600 }}>{inv.patient_name}</td>
                  <td style={{ fontWeight: 700 }}>{inv.name}</td>
                  <td><span className="lab-badge">{inv.laboratory_name}</span></td>
                  <td style={{ textAlign: 'right', fontWeight: 600, color: '#64748b' }}>{parseFloat(inv.lab_cost_price).toLocaleString()}</td>
                  <td style={{ textAlign: 'center' }}>
                    <span style={{ fontWeight: 700, color: '#3b82f6' }}>{inv.lab_commission_pct}%</span>
                  </td>
                  <td style={{ textAlign: 'right', fontWeight: 700, color: '#059669' }}>
                    {getNetPayable(inv.lab_cost_price, inv.lab_commission_pct).toLocaleString()}
                  </td>
                  <td>
                    <span className={`status-pill ${inv.lab_payment_status.toLowerCase()}`}>
                      {inv.lab_payment_status}
                    </span>
                    {inv.lab_paid_at && <div style={{ fontSize: '0.7rem', color: '#94a3b8', marginTop: '2px' }}>{new Date(inv.lab_paid_at).toLocaleDateString()}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        .lab-payment-page { font-family: var(--ui-font); }
        .card-modern { background: var(--ui-surface); border-radius: var(--ui-radius-lg); border: 1px solid var(--ui-border); box-shadow: var(--ui-shadow-xs); overflow: hidden; }
        .page-header-responsive { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 1.5rem; flex-wrap: wrap; gap: 1rem 1.5rem; }
        .page-header-responsive h1 { font-size: 1.5rem !important; font-weight: 700 !important; letter-spacing: -0.015em !important; color: var(--ui-text) !important; }
        .page-header-responsive p { font-size: 0.875rem !important; color: var(--ui-text-2) !important; }
        .filters-grid-modern { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 1rem; align-items: end; }
        .summary-grid-modern { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 1rem; margin-bottom: 1.25rem; }
        .form-group-modern label { font-size: 0.8125rem; font-weight: 600; color: var(--ui-text); text-transform: none; letter-spacing: 0; display: block; margin-bottom: 0.375rem; }
        .form-group-modern select { width: 100%; height: var(--ui-control-h); background: var(--ui-surface); border: 1px solid var(--ui-border-strong); border-radius: var(--ui-radius); padding: 0 0.75rem; font: inherit; font-size: 0.875rem; color: var(--ui-text); outline: none; box-shadow: var(--ui-shadow-xs); }
        .form-group-modern select:focus { border-color: var(--ui-brand); box-shadow: 0 0 0 3px var(--ui-brand-ring); }
        .date-input-group { display: flex; align-items: center; gap: 0.5rem; background: var(--ui-surface); border: 1px solid var(--ui-border-strong); border-radius: var(--ui-radius); padding: 0 0.75rem; height: var(--ui-control-h); box-shadow: var(--ui-shadow-xs); color: var(--ui-text-3); }
        .date-input-group:focus-within { border-color: var(--ui-brand); box-shadow: 0 0 0 3px var(--ui-brand-ring); }
        .date-input-group input { border: none; background: none; font: inherit; font-size: 0.875rem; color: var(--ui-text); outline: none; cursor: pointer; min-width: 0; }
        .btn-modern-primary { display: inline-flex; align-items: center; justify-content: center; gap: 0.45rem; min-height: var(--ui-control-h); padding: 0 1rem; background: var(--ui-brand); color: #fff; border-radius: var(--ui-radius); border: 1px solid var(--ui-brand); font: inherit; font-size: 0.875rem; font-weight: 600; cursor: pointer; box-shadow: var(--ui-shadow-xs); transition: background-color 0.15s; }
        .btn-modern-primary:hover { background: var(--ui-brand-hover); }
        .btn-modern-primary:disabled { opacity: 0.5; cursor: not-allowed; }
        .btn-modern.secondary { display: inline-flex; align-items: center; gap: 0.45rem; min-height: var(--ui-control-h); padding: 0 0.95rem; background: var(--ui-surface); border: 1px solid var(--ui-border-strong); border-radius: var(--ui-radius); font: inherit; font-size: 0.875rem; font-weight: 600; color: var(--ui-text); cursor: pointer; box-shadow: var(--ui-shadow-xs); }
        .btn-modern.secondary:hover { background: var(--ui-surface-2); }
        .metric-box { padding: 1rem 1.25rem; }
        .metric-label { font-size: 0.8125rem; font-weight: 500; color: var(--ui-text-2); text-transform: none; letter-spacing: 0; display: block; margin-bottom: 0.25rem; }
        .metric-value { font-size: 1.375rem; font-weight: 700; color: var(--ui-text); margin: 0; line-height: 1.3; letter-spacing: -0.01em; font-variant-numeric: tabular-nums; }
        .table-modern { width: 100%; border-collapse: collapse; }
        .table-modern th { text-align: left; padding: 0.625rem 1rem; background: var(--ui-surface-2); font-size: 0.75rem; font-weight: 600; text-transform: none; letter-spacing: 0; color: var(--ui-text-2); border-bottom: 1px solid var(--ui-border); white-space: nowrap; }
        .table-modern td { padding: 0.75rem 1rem; border-bottom: 1px solid #eef0f3; font-size: 0.875rem; }
        .table-modern tr:hover td { background: #fafbfc; }
        .selected-row td { background: var(--ui-brand-soft) !important; }
        .lab-badge { background: #f2f4f7; color: var(--ui-text-2); padding: 2px 8px; border-radius: 999px; font-size: 0.75rem; font-weight: 600; border: 1px solid var(--ui-border); }
        .status-pill { padding: 2px 8px; border-radius: 999px; font-size: 0.75rem; font-weight: 600; text-transform: none; border: 1px solid transparent; }
        .status-pill.pending { background: var(--ui-warning-soft); color: var(--ui-warning); border-color: var(--ui-warning-line); }
        .status-pill.paid { background: var(--ui-success-soft); color: var(--ui-success); border-color: var(--ui-success-line); }
        .lab-payment-page input[type="checkbox"] { width: 16px; height: 16px; cursor: pointer; accent-color: var(--ui-brand); }
        @media (max-width: 768px) {
          .page-header-responsive { align-items: stretch; }
          .page-header-responsive button { justify-content: center; }
        }
      `}} />
    </div>
  );
}
