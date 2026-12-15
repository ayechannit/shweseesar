import React, { useState, useEffect } from 'react';
import { 
  Package, AlertTriangle, Clock, ArchiveX, Zap, DollarSign, RefreshCw
} from 'lucide-react';

import apiRequest from '../../utils/api';
import { API_BASE } from '../../config';

export default function InventoryDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/dashboard/inventory');
      const result = await res.json();
      setData(result);
    } catch (err) {
      console.error('Failed to fetch inventory dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="modern-loading-container">
        <div className="modern-spinner"></div>
        <p className="modern-loading-text">Loading inventory…</p>
      </div>
    );
  }

  const { metrics = {}, reports = {} } = data || {};
  const { expiry_report = [], dead_stock = [] } = reports;

  return (
    <div className="modern-dashboard">
      <div className="modern-header-row">
        <div className="modern-header-content">
          <div className="modern-badge-indigo">INVENTORY INTELLIGENCE</div>
          <h1 className="modern-main-title">Inventory dashboard</h1>
          <p className="modern-subtitle">Stock value, expiry and items that are not selling</p>
        </div>

        <div className="modern-date-controls">
          <button onClick={fetchDashboardData} className="modern-refresh-btn">
            <RefreshCw size={16} /> Refresh
          </button>
        </div>
      </div>

      <div className="modern-metrics-grid">
        <MetricCard title="Total Stock Value" value={metrics.total_stock_value} icon={<DollarSign />} color="indigo" currency="MMK" highlight />
        <MetricCard title="Expired Items" value={metrics.expiry_stats?.expired?.count} icon={<ArchiveX />} color="rose" />
        <MetricCard title="Expiring (30d)" value={metrics.expiry_stats?.soon_30?.count} icon={<Clock />} color="orange" />
        <MetricCard title="Dead Stock Items" value={dead_stock.length} icon={<AlertTriangle />} color="emerald" />
      </div>

      {/* Senior Analyst View: Expiry Risk Analysis */}
      <div className="modern-card mb-12" style={{ padding: '2rem' }}>
        <div className="modern-card-header">
          <div>
            <h3 className="modern-card-title">Stock by expiry</h3>
            <p className="modern-card-subtitle">Value of stock grouped by how soon it expires</p>
          </div>
        </div>
        
        <div className="expiry-analytics-grid">
          <div className="expiry-box expired">
            <span className="expiry-label">ALREADY EXPIRED</span>
            <div className="expiry-val">{metrics.expiry_stats?.expired?.count} <span className="text-sm opacity-60">Batches</span></div>
            <div className="expiry-subval">{metrics.expiry_stats?.expired?.value?.toLocaleString()} MMK</div>
          </div>
          <div className="expiry-box soon-30">
            <span className="expiry-label">NEXT 30 DAYS</span>
            <div className="expiry-val">{metrics.expiry_stats?.soon_30?.count} <span className="text-sm opacity-60">Batches</span></div>
            <div className="expiry-subval">{metrics.expiry_stats?.soon_30?.value?.toLocaleString()} MMK</div>
          </div>
          <div className="expiry-box soon-60">
            <span className="expiry-label">31 - 60 DAYS</span>
            <div className="expiry-val">{metrics.expiry_stats?.soon_60?.count} <span className="text-sm opacity-60">Batches</span></div>
            <div className="expiry-subval">{metrics.expiry_stats?.soon_60?.value?.toLocaleString()} MMK</div>
          </div>
          <div className="expiry-box soon-90">
            <span className="expiry-label">61 - 90 DAYS</span>
            <div className="expiry-val">{metrics.expiry_stats?.soon_90?.count} <span className="text-sm opacity-60">Batches</span></div>
            <div className="expiry-subval">{metrics.expiry_stats?.soon_90?.value?.toLocaleString()} MMK</div>
          </div>
        </div>
      </div>

      <div className="modern-charts-row">
        <div className="modern-card chart-main">
          <div className="modern-card-header">
            <div>
              <h3 className="modern-card-title">Not selling</h3>
              <p className="modern-card-subtitle">Items not sold in the last 90 days</p>
            </div>
          </div>
          
          <div className="modern-chart-container-table">
            {dead_stock.length === 0 ? (
              <div className="modern-empty-state">No dead stock found</div>
            ) : (
              <table className="modern-table">
                <thead>
                  <tr>
                    <th>Item Code</th>
                    <th>Item Name</th>
                    <th>Current Stock</th>
                    <th>Last Sold Date</th>
                  </tr>
                </thead>
                <tbody>
                  {dead_stock.map((item, idx) => (
                    <tr key={idx}>
                      <td className="font-bold text-slate-700">{item.item_code}</td>
                      <td>{item.name}</td>
                      <td>{item.current_stock} {item.unit}</td>
                      <td>
                        {item.last_sold_date 
                          ? new Date(item.last_sold_date).toLocaleDateString() 
                          : <span className="text-gray-400 italic">Never sold</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <div className="modern-card chart-side">
          <div className="modern-card-header">
            <h3 className="modern-card-title">Expiring soon</h3>
            <p className="modern-card-subtitle">Batches that expire within 30 days</p>
          </div>

          <div className="pending-list-container">
            {expiry_report.length === 0 ? (
              <div className="modern-empty-state">No items expiring soon</div>
            ) : (
              <div className="pending-scroll">
                {expiry_report.map((item, idx) => (
                  <div key={idx} className="pending-item">
                    <div className="pending-item-info">
                      <span className="pending-voucher">{item.name}</span>
                      <span className="pending-lab">Batch: {item.batch_number} | Qty: {item.current_stock}</span>
                    </div>
                    <div className="pending-item-amount text-rose-500 text-sm">
                      {new Date(item.expiry_date).toLocaleDateString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          
          <div className="mt-6">
            <div className="summary-row">
              <span>Total Expiring Batches:</span>
              <span className="text-rose-600 font-black">
                {expiry_report.length}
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
