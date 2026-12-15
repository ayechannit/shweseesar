import React, { useState, useEffect } from 'react';
import { 
  Users, DollarSign, AlertCircle, Calendar, Zap, TrendingUp, Award, RefreshCw
} from 'lucide-react';

import apiRequest from '../../utils/api';

export default function ReferralDashboard() {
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
      const res = await apiRequest(`/dashboard/referral?startDate=${startDate}&endDate=${endDate}`);
      const result = await res.json();
      setData(result);
    } catch (err) {
      console.error('Failed to fetch referral dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="modern-loading-container">
        <div className="modern-spinner"></div>
        <p className="modern-loading-text">Loading referrals…</p>
      </div>
    );
  }

  const { metrics = {}, reports = {} } = data || {};
  const { top_referrers = [] } = reports;

  return (
    <div className="modern-dashboard">
      <div className="modern-header-row">
        <div className="modern-header-content">
          <div className="modern-badge-indigo">REFERRAL INTELLIGENCE</div>
          <h1 className="modern-main-title">Referral commission</h1>
          <p className="modern-subtitle">Commission owed to people who refer patients, and what is still unpaid</p>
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
        <MetricCard title="Total Referrals" value={metrics.total_referrals} icon={<Users />} color="indigo" highlight />
        <MetricCard title="Total Commission Cost" value={metrics.total_commission_cost} icon={<DollarSign />} color="rose" currency="MMK" />
        <MetricCard title="Pending Commission" value={metrics.pending_commission} icon={<AlertCircle />} color="orange" currency="MMK" />
      </div>

      <div className="modern-charts-row">
        <div className="modern-card chart-main">
          <div className="modern-card-header">
            <div>
              <h3 className="modern-card-title">Top referrers</h3>
              <p className="modern-card-subtitle">Patients and commission by referrer</p>
            </div>
          </div>
          
          <div className="modern-chart-container-table">
            {top_referrers.length === 0 ? (
              <div className="modern-empty-state">No referral data for this period</div>
            ) : (
              <table className="modern-table">
                <thead>
                  <tr>
                    <th>Referrer Name</th>
                    <th>Organization</th>
                    <th>Total Referrals</th>
                    <th>Total Commission (MMK)</th>
                    <th>Contribution</th>
                  </tr>
                </thead>
                <tbody>
                  {top_referrers.map((ref, idx) => {
                    const contribution = metrics.total_commission_cost > 0 
                      ? (ref.total_commission / metrics.total_commission_cost * 100) 
                      : 0;
                    return (
                      <tr key={idx}>
                        <td className="font-bold text-slate-700">
                          <div className="flex items-center gap-2">
                            {idx < 3 && <Award size={16} className={idx === 0 ? "text-yellow-500" : idx === 1 ? "text-gray-400" : "text-amber-700"} />}
                            {ref.referrer_name || 'Unknown'}
                          </div>
                        </td>
                        <td className="text-gray-600">{ref.organization || 'N/A'}</td>
                        <td className="font-bold">{ref.total_referrals}</td>
                        <td className="text-rose-600 font-bold">{Math.round(ref.total_commission).toLocaleString()}</td>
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
