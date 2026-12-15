import React, { useState, useEffect } from 'react';
import { 
  DollarSign, Activity, Calendar, PieChart, BarChart3, 
  TrendingDown, TrendingUp, ShieldCheck, Calculator, ArrowRight, Target, RefreshCw
} from 'lucide-react';

import apiRequest from '../../utils/api';
import { API_BASE } from '../../config';

export default function RevenueProfitDashboard() {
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
      const res = await apiRequest(`/dashboard/revenue-profit?startDate=${startDate}&endDate=${endDate}`);
      const result = await res.json();
      setData(result);
    } catch (err) {
      console.error('Failed to fetch revenue/profit data:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="modern-loading-container">
        <div className="modern-spinner"></div>
        <p className="modern-loading-text">Loading revenue…</p>
      </div>
    );
  }

  const { metrics = {}, charts = {} } = data || {};
  const { revenue_vs_cost = [], lab_profit_analysis = {}, revenue_breakdown = [] } = charts;

  // Stream Split Colors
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
  const processedStreams = (revenue_breakdown || []).map(item => {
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
    <div className="rp-dashboard">
      <div className="rp-header-row">
        <div className="rp-header-content">
          <div className="rp-badge-emerald">FINANCIAL INTELLIGENCE</div>
          <h1 className="rp-main-title">Revenue &amp; profit</h1>
          <p className="rp-subtitle">Sales, costs and profit for the selected dates</p>
        </div>

        <div className="rp-date-controls">
          <div className="rp-input-group">
            <Calendar size={16} />
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div className="rp-divider-small"></div>
          <div className="rp-input-group">
            <Calendar size={16} />
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>
          <button onClick={fetchDashboardData} className="rp-refresh-btn">
            <RefreshCw size={16} /> Refresh
          </button>
        </div>
      </div>

      {/* KPI METRICS */}
      <div className="rp-metrics-grid">
        <MetricCard title="Gross Revenue" value={metrics.total_revenue} icon={<TrendingUp />} color="emerald" isCurrency highlight />
        <MetricCard title="Total Cost (COGS + Referrals)" value={metrics.total_cost} icon={<TrendingDown />} color="rose" isCurrency />
        <MetricCard title="Net Profit" value={metrics.net_profit} icon={<DollarSign />} color="indigo" isCurrency highlight />
        <MetricCard title="Lab Profit Margin" value={metrics.lab_profit} icon={<Activity />} color="violet" isCurrency />
      </div>

      {/* CHARTS LAYER 1: REVENUE VS COST */}
      <div className="rp-charts-row">
        <div className="rp-card chart-main">
          <div className="rp-card-header">
            <div>
              <h3 className="rp-card-title">Revenue and cost by day</h3>
              <p className="rp-card-subtitle">Daily sales compared with daily costs</p>
            </div>
            <div className="rp-chart-legend">
              <span className="dot emerald"></span> <span className="legend-text">Revenue</span>
              <span className="dot rose"></span> <span className="legend-text">Cost</span>
            </div>
          </div>
          
          <div className="rp-chart-container dual-bar">
            {revenue_vs_cost.length === 0 ? (
              <div className="rp-empty-state">No financial data for this period</div>
            ) : revenue_vs_cost.map((day, idx) => {
              const maxVal = Math.max(
                ...revenue_vs_cost.map(d => Math.max(parseFloat(d.total_revenue), parseFloat(d.total_cost))), 
                1
              );
              const revHeight = (parseFloat(day.total_revenue) / maxVal) * 100;
              const costHeight = (parseFloat(day.total_cost) / maxVal) * 100;
              return (
                <div key={idx} className="rp-bar-group">
                  <div className="rp-bar-track-dual">
                    <div className="rp-bar-fill-dual emerald" style={{ height: `${revHeight}%` }}>
                       <div className="rp-bar-tooltip">Rev: {parseFloat(day.total_revenue).toLocaleString()}</div>
                    </div>
                    <div className="rp-bar-fill-dual rose" style={{ height: `${costHeight}%` }}>
                       <div className="rp-bar-tooltip">Cost: {parseFloat(day.total_cost).toLocaleString()}</div>
                    </div>
                  </div>
                  <span className="rp-bar-label">
                    {new Date(day.date).getDate()}/{new Date(day.date).getMonth()+1}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* CHARTS LAYER 2: BREAKDOWN & LAB ANALYSIS */}
      <div className="rp-split-row">
        {/* Lab Profit Breakdown */}
        <div className="rp-card flex flex-col">
          <div className="rp-card-header">
            <div>
              <h3 className="rp-card-title">Lab profit</h3>
              <p className="rp-card-subtitle">Lab revenue, lab cost and what is left</p>
            </div>
          </div>

          <div className="lab-analysis-grid">
            <div className="lab-stat-box revenue">
              <span className="lab-stat-label">Gross Revenue</span>
              <span className="lab-stat-val">{Math.round(lab_profit_analysis.revenue || 0).toLocaleString()}</span>
            </div>
            <div className="lab-stat-box cost">
              <span className="lab-stat-label">Lab Cost (Payouts + Items)</span>
              <span className="lab-stat-val">{Math.round(lab_profit_analysis.cost || 0).toLocaleString()}</span>
            </div>
            <div className="lab-stat-box profit">
              <span className="lab-stat-label">Net Profit</span>
              <span className="lab-stat-val">{Math.round(lab_profit_analysis.profit || 0).toLocaleString()}</span>
            </div>
          </div>
          
          {/* Visual Bar */}
          <div className="lab-visual-bar-container">
            {lab_profit_analysis.revenue > 0 ? (
              <div className="lab-visual-bar">
                <div className="bar-segment cost-segment" style={{ width: `${(lab_profit_analysis.cost / lab_profit_analysis.revenue) * 100}%` }}></div>
                <div className="bar-segment profit-segment" style={{ width: `${(lab_profit_analysis.profit / lab_profit_analysis.revenue) * 100}%` }}></div>
              </div>
            ) : (
              <div className="lab-visual-bar bg-slate-100"></div>
            )}
            <div className="lab-visual-legend">
              <span>Cost ({(lab_profit_analysis.revenue > 0 ? (lab_profit_analysis.cost / lab_profit_analysis.revenue * 100) : 0).toFixed(1)}%)</span>
              <span>Profit ({(lab_profit_analysis.revenue > 0 ? (lab_profit_analysis.profit / lab_profit_analysis.revenue * 100) : 0).toFixed(1)}%)</span>
            </div>
          </div>
        </div>

        {/* Revenue Sources (Pie) */}
        <div className="rp-card chart-side flex flex-col items-center">
          <div className="w-full mb-6">
            <h3 className="rp-card-title">Revenue by category</h3>
            <p className="rp-card-subtitle">Share of total sales</p>
          </div>

          <div className="rp-pie-container">
            <div className="rp-pie-chart" style={{ background: `conic-gradient(${conicString})` }}>
              <div className="rp-pie-center">
                <span className="pie-label">TOTAL</span>
                <span className="pie-value">{(totalStreamValue/1000000).toFixed(1)}M</span>
              </div>
            </div>
            
            <div className="rp-pie-legend">
              {processedStreams.map((item, idx) => (
                <div key={idx} className="rp-legend-item">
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

    </div>
  );
}

function MetricCard({ title, value, icon, color, isCurrency, highlight }) {
  return (
    <div className={`metric-card ${highlight ? 'highlight ' + color : ''}`}>
      <div className={`metric-icon-box ${color}`}>
        {React.cloneElement(icon, { size: 24, strokeWidth: 2.5 })}
      </div>
      <div>
        <div className="metric-title">{title}</div>
        <div className="metric-value-row">
          {isCurrency && <span className="metric-unit">MMK</span>}
          <span className="metric-value">{Math.round(parseFloat(value || 0)).toLocaleString()}</span>
        </div>
      </div>
    </div>
  );
}
