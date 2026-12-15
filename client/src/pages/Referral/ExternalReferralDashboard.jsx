import React, { useState, useEffect } from 'react';
import { 
  Users, DollarSign, AlertCircle, Calendar, Zap, Award, Activity, RefreshCw
} from 'lucide-react';

import apiRequest from '../../utils/api';

export default function ExternalReferralDashboard() {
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
      const res = await apiRequest(`/dashboard/external-referral?startDate=${startDate}&endDate=${endDate}`);
      const result = await res.json();
      setData(result);
    } catch (err) {
      console.error('Failed to fetch external referral dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="modern-loading-container">
        <div className="modern-spinner"></div>
        <p className="modern-loading-text">Loading external referrals…</p>
      </div>
    );
  }

  const { metrics = {}, reports = {} } = data || {};
  const { by_clinic = [], by_visit_type = [] } = reports;

  return (
    <div className="modern-dashboard">
      <div className="modern-header-row">
        <div className="modern-header-content">
          <div className="modern-badge-indigo">EXTERNAL REFERRALS</div>
          <h1 className="modern-main-title">Clinic referral income</h1>
          <p className="modern-subtitle">Commission earned from patients referred to partner clinics</p>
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
        <MetricCard title="Total Referrals Out" value={metrics.total_referrals_out} icon={<Users />} color="indigo" highlight />
        <MetricCard title="Total Income" value={metrics.total_income} icon={<DollarSign />} color="emerald" currency="MMK" />
        <MetricCard title="Pending Income" value={metrics.pending_income} icon={<AlertCircle />} color="orange" currency="MMK" />
      </div>

      <div className="modern-charts-row">
        <div className="modern-card chart-main">
          <div className="modern-card-header">
            <div>
              <h3 className="modern-card-title">Income by clinic</h3>
              <p className="modern-card-subtitle">Commission earned from partner clinics</p>
            </div>
          </div>
          
          <div className="modern-chart-container-table">
            {by_clinic.length === 0 ? (
              <div className="modern-empty-state">No referral data for this period</div>
            ) : (
              <table className="modern-table">
                <thead>
                  <tr>
                    <th>Clinic Name</th>
                    <th>Total Referrals</th>
                    <th>Total Income (MMK)</th>
                    <th>Contribution</th>
                  </tr>
                </thead>
                <tbody>
                  {by_clinic.map((clinic, idx) => {
                    const contribution = metrics.total_income > 0 
                      ? (clinic.total_income / metrics.total_income * 100) 
                      : 0;
                    return (
                      <tr key={idx}>
                        <td className="font-bold text-slate-700">
                          <div className="flex items-center gap-2">
                            {idx < 3 && <Award size={16} className={idx === 0 ? "text-yellow-500" : idx === 1 ? "text-gray-400" : "text-amber-700"} />}
                            {clinic.clinic_name || 'Unknown'}
                          </div>
                        </td>
                        <td className="font-bold">{clinic.total_referrals}</td>
                        <td className="text-emerald-600 font-bold">{Math.round(clinic.total_income).toLocaleString()}</td>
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
            <h3 className="modern-card-title">By visit type</h3>
            <p className="modern-card-subtitle">OPD, OT, admission, ultrasound and X-ray</p>
          </div>

          <div className="pending-list-container">
            {by_visit_type.length === 0 ? (
              <div className="modern-empty-state">No visit type data</div>
            ) : (
              <div className="pending-scroll">
                {by_visit_type.map((vt, idx) => (
                  <div key={idx} className="pending-item">
                    <div className="pending-item-info">
                      <span className="pending-voucher flex items-center gap-2">
                        <Activity size={14} className="text-indigo-500" /> 
                        {vt.visit_type}
                      </span>
                      <span className="pending-lab">{vt.total_referrals} Referrals</span>
                    </div>
                    <div className="pending-item-amount text-emerald-600">
                      {Math.round(vt.total_income).toLocaleString()} MMK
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
