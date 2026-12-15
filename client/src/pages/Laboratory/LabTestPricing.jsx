import React, { useState, useEffect } from 'react';
import { 
  Search, Save, ChevronLeft, FlaskConical, 
  DollarSign, Percent, Info, RefreshCw, Filter,
  ArrowRight, CheckCircle, AlertCircle, X, Layout
} from 'lucide-react';

import apiRequest from '../../utils/api';

export default function LabTestPricing() {
  const [laboratories, setLaboratories] = useState([]);
  const [selectedLabId, setSelectedLabId] = useState('');
  const [testPrices, setTestPrices] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [notification, setNotification] = useState(null);

  useEffect(() => { fetchLaboratories(); }, []);

  useEffect(() => {
    if (selectedLabId) fetchTestPricing(selectedLabId);
    else setTestPrices([]);
  }, [selectedLabId]);

  const fetchLaboratories = async () => {
    try {
      const res = await apiRequest('/master-data/laboratories?limit=100');
      const result = await res.json();
      setLaboratories(result.data || []);
    } catch (err) { console.error(err); }
  };

  const fetchTestPricing = async (labId) => {
    setLoading(true);
    try {
      const res = await apiRequest(`/laboratories/${labId}/test-pricing`);
      const data = await res.json();
      setTestPrices(data || []);
    } catch (err) {
      console.error(err);
      showNotification('Error fetching data', 'error');
    } finally { setLoading(false); }
  };

  const showNotification = (message, type = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 3000);
  };

  const handleSavePrice = async (item) => {
    try {
      const res = await apiRequest(`/laboratories/${selectedLabId}/test-pricing`, {
        method: 'POST',
        body: JSON.stringify({
          item_id: item.item_id,
          purchase_price: item.purchase_price,
          commission_percentage: item.commission_percentage
        })
      });
      if (res.ok) showNotification(`Agreement Updated: ${item.name}`);
    } catch (err) { showNotification('Save failed', 'error'); }
  };

  const updateLocalValue = (itemId, field, value) => {
    setTestPrices(prev => prev.map(tp => 
      tp.item_id === itemId ? { ...tp, [field]: value } : tp
    ));
  };

  const filteredTests = testPrices.filter(t => 
    t.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    t.item_code?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const selectedLabName = laboratories.find(l => String(l.id) === String(selectedLabId))?.name;

  return (
    <div className="lab-pricing-wrapper">
      {/* Header Area */}
      <div className="pricing-header-modern">
        <div>
          <h1>Lab pricing setup</h1>
          <p>Configure custom cost agreements for your laboratory partners.</p>
        </div>
      </div>

      {/* Lab Selector Bar */}
      <div className="selector-card-modern">
        <div className="selector-grid">
          <div className="input-modern-group">
            <label>Laboratory Partner</label>
            <div className="select-wrapper">
              <FlaskConical size={18} className="select-icon" />
              <select value={selectedLabId} onChange={e => setSelectedLabId(e.target.value)}>
                <option value="">Select a partner lab...</option>
                {laboratories.map(lab => <option key={lab.id} value={lab.id}>{lab.name}</option>)}
              </select>
            </div>
          </div>
          
          <div className="input-modern-group">
            <label>Search Investigations</label>
            <div className="search-wrapper">
              <Search size={18} className="search-icon" />
              <input 
                type="text" placeholder="Filter by test name or code..." 
                value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
                disabled={!selectedLabId}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Content Area */}
      {!selectedLabId ? (
        <div className="empty-state-modern">
          <div className="empty-icon-circle"><FlaskConical size={40} /></div>
          <h3>Select a Lab to Begin</h3>
          <p>Choose a laboratory partner above to manage specific test costs and commission agreements.</p>
        </div>
      ) : (
        <div className="pricing-content-modern">
          <div className="content-header-stats">
            <div className="active-lab-pill">
               <span className="dot online"></span>
               <span>Editing: <strong>{selectedLabName}</strong></span>
            </div>
            <span className="results-count">{filteredTests.length} tests found</span>
          </div>

          <div className="pricing-table-container">
            <table className="modern-pricing-table">
              <thead>
                <tr>
                  <th>Investigation Test</th>
                  <th>Clinic Cost (MMK)</th>
                  <th>Comm %</th>
                  <th className="hide-mobile">Lab Payout</th>
                  <th style={{ textAlign: 'right' }}>Update</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan="5" className="text-center-padding">Analyzing agreement data...</td></tr>
                ) : filteredTests.length === 0 ? (
                  <tr><td colSpan="5" className="text-center-padding">No investigations found matching your search.</td></tr>
                ) : filteredTests.map(test => {
                  const payout = parseFloat(test.purchase_price) - (parseFloat(test.purchase_price) * (parseFloat(test.commission_percentage) / 100));
                  return (
                    <tr key={test.item_id}>
                      <td className="test-info-cell">
                        <span className="test-name">{test.name}</span>
                        <span className="test-code">{test.item_code}</span>
                      </td>
                      <td className="input-cell">
                        <div className="table-input-wrapper">
                           <input 
                             type="number" value={test.purchase_price}
                             onChange={e => updateLocalValue(test.item_id, 'purchase_price', e.target.value)}
                           />
                        </div>
                      </td>
                      <td className="input-cell">
                        <div className="table-input-wrapper pct">
                           <input 
                             type="number" value={test.commission_percentage}
                             onChange={e => updateLocalValue(test.item_id, 'commission_percentage', e.target.value)}
                           />
                           <span className="pct-sign">%</span>
                        </div>
                      </td>
                      <td className="hide-mobile">
                         <div className="payout-amount">
                           {Math.round(payout).toLocaleString()} <small>MMK</small>
                         </div>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button className="btn-action-save" onClick={() => handleSavePrice(test)}>
                          <Save size={18} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Responsive Styles */}
      <style dangerouslySetInnerHTML={{ __html: `
        .lab-pricing-wrapper { font-family: var(--ui-font); }
        .pricing-header-modern h1 { font-size: 1.5rem; font-weight: 700; color: var(--ui-text); margin: 0; letter-spacing: -0.015em; }
        .pricing-header-modern p { color: var(--ui-text-2); margin: 0.25rem 0 1.5rem; font-size: 0.875rem; }
        .selector-card-modern { background: var(--ui-surface); padding: 1.25rem; border-radius: var(--ui-radius-lg); border: 1px solid var(--ui-border); box-shadow: var(--ui-shadow-xs); margin-bottom: 1.25rem; }
        .selector-grid { display: grid; grid-template-columns: 1.5fr 1fr; gap: 1rem; align-items: end; }
        .input-modern-group label { display: block; font-size: 0.8125rem; font-weight: 600; color: var(--ui-text); text-transform: none; letter-spacing: 0; margin-bottom: 0.375rem; }
        .select-wrapper, .search-wrapper { position: relative; }
        .select-icon, .search-icon { position: absolute; left: 0.75rem; top: 50%; transform: translateY(-50%); color: var(--ui-text-3); pointer-events: none; }
        .selector-grid select, .selector-grid input { width: 100%; height: var(--ui-control-h); padding: 0 0.75rem 0 2.25rem; border-radius: var(--ui-radius); border: 1px solid var(--ui-border-strong); background: var(--ui-surface); font: inherit; font-size: 0.875rem; color: var(--ui-text); outline: none; box-shadow: var(--ui-shadow-xs); }
        .selector-grid select:focus, .selector-grid input:focus { border-color: var(--ui-brand); box-shadow: 0 0 0 3px var(--ui-brand-ring); }
        .empty-state-modern { padding: 3.5rem 1.5rem; text-align: center; background: var(--ui-surface); border-radius: var(--ui-radius-lg); border: 1px dashed var(--ui-border-strong); }
        .empty-icon-circle { width: 48px; height: 48px; background: var(--ui-surface-2); border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 1rem; color: var(--ui-text-3); }
        .empty-state-modern h3 { color: var(--ui-text); font-weight: 600; font-size: 0.9375rem; margin-bottom: 0.25rem; }
        .empty-state-modern p { color: var(--ui-text-2); max-width: 400px; margin: 0 auto; font-size: 0.875rem; line-height: 1.5; }
        .content-header-stats { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.75rem; }
        .active-lab-pill { display: inline-flex; align-items: center; gap: 0.5rem; background: var(--ui-surface); padding: 0.25rem 0.75rem; border-radius: 999px; border: 1px solid var(--ui-border); font-size: 0.8125rem; font-weight: 600; color: var(--ui-text-2); }
        .active-lab-pill .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--ui-success); }
        .results-count { font-size: 0.8125rem; font-weight: 500; color: var(--ui-text-2); }
        .pricing-table-container { background: var(--ui-surface); border-radius: var(--ui-radius-lg); border: 1px solid var(--ui-border); box-shadow: var(--ui-shadow-xs); overflow-x: auto; }
        .modern-pricing-table { width: 100%; border-collapse: collapse; }
        .modern-pricing-table th { text-align: left; padding: 0.625rem 1rem; background: var(--ui-surface-2); font-size: 0.75rem; font-weight: 600; text-transform: none; color: var(--ui-text-2); letter-spacing: 0; border-bottom: 1px solid var(--ui-border); }
        .modern-pricing-table td { padding: 0.625rem 1rem; border-bottom: 1px solid #eef0f3; }
        .modern-pricing-table tr:hover td { background: #fafbfc; }
        .test-info-cell { display: flex; flex-direction: column; gap: 0.125rem; }
        .test-name { font-weight: 600; color: var(--ui-text); font-size: 0.875rem; }
        .test-code { font-size: 0.75rem; color: var(--ui-text-3); font-weight: 500; }
        .table-input-wrapper { position: relative; }
        .table-input-wrapper input { width: 100%; height: 2.125rem; border: 1px solid var(--ui-border-strong); border-radius: var(--ui-radius-sm); padding: 0 0.625rem; font: inherit; font-size: 0.875rem; font-weight: 600; color: var(--ui-text); outline: none; background: var(--ui-surface); font-variant-numeric: tabular-nums; }
        .table-input-wrapper input:focus { border-color: var(--ui-brand); box-shadow: 0 0 0 3px var(--ui-brand-ring); }
        .table-input-wrapper.pct input { padding-right: 1.75rem; color: var(--ui-brand); }
        .pct-sign { position: absolute; right: 0.625rem; top: 50%; transform: translateY(-50%); font-weight: 600; color: var(--ui-text-3); pointer-events: none; }
        .payout-amount { font-size: 0.9375rem; font-weight: 700; color: var(--ui-success); font-variant-numeric: tabular-nums; }
        .payout-amount small { font-size: 0.75rem; font-weight: 500; color: var(--ui-text-3); }
        .btn-action-save { background: var(--ui-brand); color: #fff; border: none; width: 2.125rem; height: 2.125rem; border-radius: var(--ui-radius-sm); cursor: pointer; display: inline-flex; align-items: center; justify-content: center; transition: background-color 0.15s; }
        .btn-action-save:hover { background: var(--ui-brand-hover); }
        .btn-action-save:focus-visible { outline: none; box-shadow: 0 0 0 3px var(--ui-brand-ring); }
        .text-center-padding { padding: 3rem; text-align: center; color: var(--ui-text-2); font-weight: 500; }
        .notification-toast { position: fixed; bottom: 1.5rem; right: 1.5rem; background: var(--ui-text); color: #fff; padding: 0.75rem 1.125rem; border-radius: var(--ui-radius); box-shadow: var(--ui-shadow-lg); z-index: 10000; font-size: 0.875rem; font-weight: 600; display: flex; align-items: center; gap: 0.5rem; }
        @media (max-width: 768px) {
          .selector-grid { grid-template-columns: 1fr; }
          .hide-mobile { display: none; }
          .modern-pricing-table th, .modern-pricing-table td { padding: 0.625rem 0.75rem; }
        }
      `}} />

      {/* Notification Toast */}
      {notification && (
        <div className="notification-toast" style={{ background: notification.type === 'error' ? '#ef4444' : '#1e293b' }}>
           {notification.type === 'error' ? <AlertCircle size={20} /> : <CheckCircle size={20} className="text-blue-400" />}
           {notification.message}
        </div>
      )}
    </div>
  );
}
