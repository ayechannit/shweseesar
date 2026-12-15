import React, { useState, useEffect } from 'react';
import { 
  ShoppingCart, DollarSign, AlertCircle, Calendar, Zap, Truck, FileText, RefreshCw
} from 'lucide-react';

import apiRequest from '../../utils/api';

export default function PurchaseDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const today = new Date();
  const firstDay = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().split('T')[0];
  const currentDay = today.toISOString().split('T')[0];
  
  const [startDate, setStartDate] = useState(firstDay);
  const [endDate, setEndDate] = useState(currentDay);

  useEffect(() => {
    fetchDashboardData();
  }, [startDate, endDate]);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const res = await apiRequest(`/dashboard/purchase?startDate=${startDate}&endDate=${endDate}`);
      const result = await res.json();
      setData(result);
    } catch (err) {
      console.error('Failed to fetch purchase dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="modern-loading-container">
        <div className="modern-spinner"></div>
        <p className="modern-loading-text">Loading purchases…</p>
      </div>
    );
  }

  const { metrics = {}, reports = {} } = data || {};
  const { supplier_summary = [], unpaid_invoices = [] } = reports;

  return (
    <div className="modern-dashboard">
      <div className="modern-header-row">
        <div className="modern-header-content">
          <div className="modern-badge-indigo">PURCHASE INTELLIGENCE</div>
          <h1 className="modern-main-title">Purchase dashboard</h1>
          <p className="modern-subtitle">Spending by supplier and invoices still to pay</p>
        </div>

        <div className="modern-date-controls">
          <div className="modern-input-group">
            <Calendar size={16} />
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div className="modern-divider-small"></div>
          <div className="modern-input-group">
            <Calendar size={16} />
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>
          <button onClick={fetchDashboardData} className="modern-refresh-btn">
            <RefreshCw size={16} /> Refresh
          </button>
        </div>
      </div>

      <div className="modern-metrics-grid">
        <MetricCard title="Total Purchases" value={metrics.total_purchases} icon={<ShoppingCart />} color="indigo" currency="MMK" highlight />
        <MetricCard title="Total Paid" value={metrics.total_paid} icon={<DollarSign />} color="emerald" currency="MMK" />
        <MetricCard title="Total Balance" value={metrics.total_balance} icon={<AlertCircle />} color="rose" currency="MMK" />
      </div>

      <div className="modern-charts-row">
        <div className="modern-card chart-main">
          <div className="modern-card-header">
            <div>
              <h3 className="modern-card-title">Spending by supplier</h3>
              <p className="modern-card-subtitle">Purchases in the selected dates</p>
            </div>
          </div>
          
          <div className="modern-chart-container-table">
            {supplier_summary.length === 0 ? (
              <div className="modern-empty-state">No purchase data for this period</div>
            ) : (
              <table className="modern-table">
                <thead>
                  <tr>
                    <th>Supplier Name</th>
                    <th>Invoices</th>
                    <th>Total Purchased (MMK)</th>
                    <th>Total Paid (MMK)</th>
                    <th>Balance (MMK)</th>
                  </tr>
                </thead>
                <tbody>
                  {supplier_summary.map((sup, idx) => (
                    <tr key={idx}>
                      <td className="font-bold text-slate-700">
                        <div className="flex items-center gap-2">
                          <Truck size={16} className="text-indigo-500" />
                          {sup.supplier_name || 'Unknown'}
                        </div>
                      </td>
                      <td className="font-bold">{sup.total_invoices}</td>
                      <td className="text-indigo-600 font-bold">{Math.round(sup.total_purchased).toLocaleString()}</td>
                      <td className="text-emerald-600">{Math.round(sup.total_paid).toLocaleString()}</td>
                      <td className="text-rose-600 font-bold">{Math.round(sup.total_balance).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <div className="modern-card chart-side">
          <div className="modern-card-header">
            <h3 className="modern-card-title">Unpaid invoices</h3>
            <p className="modern-card-subtitle">Invoices with outstanding balances</p>
          </div>

          <div className="pending-list-container">
            {unpaid_invoices.length === 0 ? (
              <div className="modern-empty-state">No unpaid invoices</div>
            ) : (
              <div className="pending-scroll">
                {unpaid_invoices.map((inv, idx) => (
                  <div key={idx} className="pending-item">
                    <div className="pending-item-info">
                      <span className="pending-voucher flex items-center gap-2">
                        <FileText size={14} className="text-indigo-500" /> 
                        {inv.invoice_number}
                      </span>
                      <span className="pending-lab">{inv.supplier_name || 'Unknown'}</span>
                      <span className="text-xs text-slate-400">{new Date(inv.invoice_date).toLocaleDateString()}</span>
                    </div>
                    <div className="pending-item-amount text-rose-600">
                      {Math.round(inv.balance_amount).toLocaleString()} MMK
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

    </div>
  );
}

function MetricCard({ title, value, icon, color, currency, unit, highlight }) {
  return (
    <div className={`metric-card ${highlight ? 'highlight' : ''}`}>
      <div className={`metric-icon-box ${color}`}>
        {React.cloneElement(icon, { size: 24, strokeWidth: 2.5 })}
      </div>
      <div>
        <div className="metric-title">{title}</div>
        <div className="metric-value-row">
          {currency && <span className="metric-unit">{currency}</span>}
          <span className="metric-value">{Math.round(parseFloat(value || 0)).toLocaleString()}</span>
          {unit && <span className="metric-unit">{unit}</span>}
        </div>
      </div>
    </div>
  );
}
