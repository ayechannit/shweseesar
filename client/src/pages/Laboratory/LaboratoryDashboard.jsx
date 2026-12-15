import React, { useState, useEffect } from 'react';
import { 
  TrendingUp, Activity, Calendar, PieChart, BarChart3, 
  AlertCircle, CreditCard, ArrowUpRight, Receipt, 
  ChevronRight, ArrowRight, Target, Zap, FlaskConical, DollarSign, Percent, RefreshCw
} from 'lucide-react';

import apiRequest from '../../utils/api';

export default function LaboratoryDashboard() {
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
      const res = await apiRequest(`/dashboard/laboratory?startDate=${startDate}&endDate=${endDate}`);
      const result = await res.json();
      setData(result);
    } catch (err) {
      console.error('Failed to fetch laboratory dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="modern-loading-container">
        <div className="modern-spinner"></div>
        <p className="modern-loading-text">Loading lab figures…</p>
      </div>
    );
  }

  const { metrics = {}, reports = {} } = data || {};
  const { pending_lab_payments = [], profit_by_lab = [] } = reports;

  return (
    <div className="modern-dashboard">
      <div className="modern-header-row">
        <div className="modern-header-content">
          <div className="modern-badge-indigo">LABORATORY INTELLIGENCE</div>
          <h1 className="modern-main-title">Lab dashboard</h1>
          <p className="modern-subtitle">Lab revenue, cost and payments to partner labs</p>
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
        <MetricCard title="Lab Revenue" value={metrics.lab_revenue} icon={<TrendingUp />} color="indigo" currency="MMK" highlight />
        <MetricCard title="Lab Cost" value={metrics.lab_cost} icon={<DollarSign />} color="rose" currency="MMK" />
        <MetricCard title="Lab Profit" value={metrics.lab_profit} icon={<PieChart />} color="emerald" currency="MMK" />
        <MetricCard title="Margin %" value={metrics.lab_margin_pct} icon={<Percent />} color="violet" unit="%" />
      </div>

      <div className="modern-charts-row">
        <div className="modern-card chart-main">
          <div className="modern-card-header">
            <div>
              <h3 className="modern-card-title">Profit by laboratory</h3>
              <p className="modern-card-subtitle">Revenue, cost and profit for each partner lab</p>
            </div>
          </div>
          
          <div className="modern-chart-container-table">
            {profit_by_lab.length === 0 ? (
              <div className="modern-empty-state">No laboratory data for this period</div>
            ) : (
              <table className="modern-table">
                <thead>
                  <tr>
                    <th>Laboratory</th>
                    <th>Revenue (MMK)</th>
                    <th>Profit (MMK)</th>
                    <th>Margin (%)</th>
                    <th>Contribution</th>
                  </tr>
                </thead>
                <tbody>
                  {profit_by_lab.map((lab, idx) => {
                    const margin = lab.revenue > 0 ? (lab.profit / lab.revenue * 100) : 0;
                    const contribution = metrics.lab_profit > 0 ? (lab.profit / metrics.lab_profit * 100) : 0;
                    return (
                      <tr key={idx}>
                        <td className="font-bold text-slate-700">{lab.laboratory_name || 'Unassigned'}</td>
                        <td>{Math.round(lab.revenue).toLocaleString()}</td>
                        <td className="text-emerald-600 font-bold">{Math.round(lab.profit).toLocaleString()}</td>
                        <td>{margin.toFixed(1)}%</td>
                        <td>
                          <div className="contribution-bar-container">
                            <div className="contribution-bar" style={{ width: `${contribution}%` }}></div>
                            <span className="contribution-text">{contribution.toFixed(1)}%</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <div className="modern-card chart-side">
          <div className="modern-card-header">
            <h3 className="modern-card-title">Unpaid lab invoices</h3>
            <p className="modern-card-subtitle">Amounts still owed to labs</p>
          </div>

          <div className="pending-list-container">
            {pending_lab_payments.length === 0 ? (
              <div className="modern-empty-state">All lab payments cleared</div>
            ) : (
              <div className="pending-scroll">
                {pending_lab_payments.slice(0, 10).map((pay, idx) => (
                  <div key={idx} className="pending-item">
                    <div className="pending-item-info">
                      <span className="pending-voucher">{pay.voucher_number}</span>
                      <span className="pending-lab">{pay.laboratory_name}</span>
                    </div>
                    <div className="pending-item-amount">
                      {Math.round(pay.lab_cost_price).toLocaleString()}
                    </div>
                  </div>
                ))}
                {pending_lab_payments.length > 10 && (
                   <div className="pending-more-link">
                      +{pending_lab_payments.length - 10} more pending
                   </div>
                )}
              </div>
            )}
          </div>
          
          <div className="mt-6">
            <div className="summary-row">
              <span>Total Outstanding:</span>
              <span className="text-rose-600 font-black">
                {pending_lab_payments.reduce((acc, curr) => acc + parseFloat(curr.lab_cost_price || 0), 0).toLocaleString()} MMK
              </span>
            </div>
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
