import React, { useState, useEffect } from 'react';
import { 
  TrendingUp, Users, DollarSign, Activity, Calendar, PieChart, BarChart3, 
  AlertCircle, ShoppingCart, CreditCard, ArrowUpRight, Receipt, 
  ChevronRight, ArrowRight, Target, Zap, ShieldCheck, RefreshCw
} from 'lucide-react';
import apiRequest from '../../utils/api';

export default function ExecutiveDashboard() {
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
      const res = await apiRequest(`/dashboard/executive?startDate=${startDate}&endDate=${endDate}`);
      if (res && res.ok) {
        const result = await res.json();
        setData(result);
      }
    } catch (err) {
      console.error('Failed to fetch executive dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="modern-loading-container">
        <div className="modern-spinner"></div>
        <p className="modern-loading-text">Loading dashboard…</p>
      </div>
    );
  }

  const { metrics = {}, charts = {} } = data || {};
  const { revenue_trend = [], revenue_stream_split = [] } = charts;

  const streamColors = {
    'PHARMACY': '#6366f1',
    'INVESTIGATION': '#10b981',
    'SERVICE': '#8b5cf6',
    'PACKAGE': '#f59e0b',
    'EXTERNAL_REFERRAL': '#f43f5e',
    'OTHER': '#64748b'
  };

  const streamLabels = {
    'PHARMACY': 'Pharmacy',
    'INVESTIGATION': 'Laboratory',
    'SERVICE': 'Services',
    'PACKAGE': 'Packages',
    'EXTERNAL_REFERRAL': 'Referrals'
  };

  let totalStreamValue = 0;
  const processedStreams = (revenue_stream_split || []).map(item => {
    const val = parseFloat(item.value);
    totalStreamValue += val;
    return { ...item, stream: (item.stream || 'OTHER').toUpperCase(), value: val };
  }).filter(item => item.value > 0);

  let conicString = '';
  let cumulativePercent = 0;
  if (totalStreamValue > 0) {
    conicString = processedStreams.map(item => {
      const percent = (item.value / totalStreamValue) * 100;
      const color = streamColors[item.stream] || streamColors['OTHER'];
      const segment = `${color} ${cumulativePercent}% ${cumulativePercent + percent}%`;
      cumulativePercent += percent;
      return segment;
    }).join(', ');
  } else {
    conicString = '#e2e8f0 0% 100%';
  }

  return (
    <div className="modern-dashboard">
      <div className="modern-header-row">
        <div className="modern-header-content">
          <div className="modern-badge-indigo">SYSTEM COMMAND</div>
          <h1 className="modern-main-title">Dashboard</h1>
          <p className="modern-subtitle">Revenue, patients and money owed for the selected dates</p>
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
        <MetricCard title="Total Revenue" value={metrics.total_revenue} icon={<TrendingUp />} color="indigo" currency="MMK" highlight />
        <MetricCard title="Patient Intake" value={metrics.total_patients} icon={<Users />} color="emerald" unit="Visits" />
        <MetricCard title="Referral Income" value={metrics.external_referral_income} icon={<ArrowUpRight />} color="rose" currency="MMK" />
        <MetricCard title="Laboratory Yield" value={metrics.lab_profit} icon={<PieChart />} color="violet" currency="MMK" />
      </div>

      <div className="modern-charts-row">
        <div className="modern-card chart-main">
          <div className="modern-card-header">
            <div>
              <h3 className="modern-card-title">Daily revenue</h3>
              <p className="modern-card-subtitle">Total sales for each day</p>
            </div>
            <div className="modern-chart-legend">
              <span className="dot indigo"></span> <span className="legend-text">Revenue</span>
            </div>
          </div>
          
          <div className="modern-chart-container">
            {revenue_trend.length === 0 ? (
              <div className="modern-empty-state">No transaction data for this period</div>
            ) : revenue_trend.map((day, idx) => {
              const maxAmount = Math.max(...revenue_trend.map(d => parseFloat(d.total_revenue)), 1);
              const height = (parseFloat(day.total_revenue) / maxAmount) * 100;
              return (
                <div key={idx} className="modern-bar-group">
                  <div className="modern-bar-track">
                    <div className="modern-bar-fill" style={{ height: `${height}%` }}>
                       <div className="modern-bar-tooltip">{parseFloat(day.total_revenue).toLocaleString()}</div>
                    </div>
                  </div>
                  <span className="modern-bar-label">
                    {new Date(day.date).getDate()}/{new Date(day.date).getMonth()+1}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="modern-card chart-side">
          <div className="modern-card-header">
            <h3 className="modern-card-title">Revenue by category</h3>
            <p className="modern-card-subtitle">Share of total sales</p>
          </div>

          <div className="modern-pie-container">
            <div className="modern-pie-chart" style={{ background: `conic-gradient(${conicString})` }}>
              <div className="modern-pie-center">
                <span className="pie-label">TOTAL</span>
                <span className="pie-value">{(totalStreamValue/1000000).toFixed(1)}M</span>
              </div>
            </div>
            
            <div className="modern-pie-legend">
              {processedStreams.map((item, idx) => (
                <div key={idx} className="modern-legend-item">
                  <div className="legend-info">
                    <div className="legend-color" style={{ backgroundColor: streamColors[item.stream] || streamColors['OTHER'] }}></div>
                    <span className="legend-name">{streamLabels[item.stream] || item.stream}</span>
                  </div>
                  <div className="legend-values">
                    <span className="legend-amount">{item.value.toLocaleString()}</span>
                    <span className="legend-pct">{((item.value / totalStreamValue) * 100).toFixed(1)}%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="modern-bottom-grid">
        <OperationalSection title="Activity" icon={<Activity size={18} />}>
           <StatLine label="Avg Revenue / Patient" value={metrics.avg_revenue_per_patient} currency="MMK" color="indigo" />
           <StatLine label="Total Vouchers Issued" value={metrics.total_vouchers} unit="Units" color="emerald" />
           <StatLine label="Direct Pharmacy Sales" value={metrics.voucher_revenue} currency="MMK" color="sky" />
        </OperationalSection>

        <OperationalSection title="Money owed" icon={<AlertCircle size={18} />}>
           <StatLine label="Unpaid Lab Invoices" value={metrics.pending_lab_payable} currency="MMK" isNegative color="rose" />
           <StatLine label="Pending Agent Fees" value={metrics.pending_referral_payable} currency="MMK" isNegative color="orange" />
           <StatLine label="Trade Supplier Balances" value={metrics.supplier_balance} currency="MMK" isNegative color="red" />
        </OperationalSection>

        {/* <div className="modern-ai-card">
          <div className="ai-header">
             <div className="ai-icon-pulse"></div>
             <h3>AI Insights</h3>
          </div>
          <div className="ai-content">
             <div className="ai-bubble">
               <span className="ai-tag">ANALYSIS</span>
               <p>{metrics.total_patients > 0 ? "Clinic profitability is currently stable. High correlation detected between laboratory yields and overall monthly growth. Recommend optimizing pharmacy inventory for top 10 products." : "Insufficient data for detailed AI projections. Start recording vouchers to activate predictive modeling."}</p>
             </div>
             <div className="ai-footer">
               <span>Performance Report Alpha</span>
               <ArrowRight size={16} />
             </div>
          </div>
        </div> */}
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

function OperationalSection({ title, icon, children }) {
  return (
    <div className="modern-op-card">
       <div className="op-header">
         {React.cloneElement(icon, { size: 24, strokeWidth: 3 })}
         <span>{title}</span>
       </div>
       <div className="op-lines">
         {children}
       </div>
    </div>
  );
}

function StatLine({ label, value, currency, unit, isNegative }) {
  return (
    <div className="stat-line">
      <span className="stat-label">{label}</span>
      <div className={`stat-value-group ${isNegative ? 'stat-neg' : ''}`}>
        {currency && <span className="stat-currency">{currency}</span>}
        <span>{Math.round(parseFloat(value || 0)).toLocaleString()}</span>
        {unit && <span className="stat-currency">{unit}</span>}
      </div>
    </div>
  );
}
