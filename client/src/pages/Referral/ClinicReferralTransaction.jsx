import React, { useState, useEffect } from 'react';
import { Plus, Edit2, Trash2, X, ChevronLeft, ChevronRight, Search, Filter, CheckCircle2, Clock } from 'lucide-react';

import apiRequest from '../../utils/api';
import { API_BASE } from '../../config';

export default function ClinicReferralTransaction() {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState(false);
  
  const [formData, setFormData] = useState({
    patient_id: '',
    refer_clinic_id: '',
    notes: ''
  });

  const [updateForm, setUpdateForm] = useState({ visit_type: [] });
  const [selectedTx, setSelectedTx] = useState(null);

  const [patients, setPatients] = useState([]);
  const [clinics, setClinics] = useState([]);
  
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const itemsPerPage = 10;
  
  const [summary, setSummary] = useState({ paid: 0, unpaid: 0 });

  // Filters state
  const [filters, setFilters] = useState({
    refer_clinic_id: '',
    patient_name: '',
    from_date: '',
    to_date: '',
    visit_type: '',
    payment_status: ''
  });

  const fetchData = async (page = currentPage) => {
    setLoading(true);
    try {
      const queryParams = new URLSearchParams({
        page,
        limit: itemsPerPage,
        ...Object.fromEntries(Object.entries(filters).filter(([_, v]) => v !== ''))
      });

      const res = await apiRequest(`/clinic-referral-transactions?${queryParams}`);
      const result = await res.json();
      setTransactions(result.data || []);
      setTotalPages(result.totalPages || 1);
      setTotalItems(result.total || 0);
      setSummary(result.summary || { paid: 0, unpaid: 0 });
    } catch (error) {
      console.error('Failed to fetch transactions', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchDropdownData = async () => {
    try {
      const [patientsRes, clinicsRes] = await Promise.all([
        apiRequest('/master-data/patients?limit=1000'),
        apiRequest('/master-data/refer_clinics?limit=1000')
      ]);
      const patientsData = await patientsRes.json();
      const clinicsData = await clinicsRes.json();
      setPatients(patientsData.data || []);
      setClinics(clinicsData.data || []);
    } catch (error) {
      console.error('Failed to fetch dropdown data', error);
    }
  };

  useEffect(() => {
    fetchData(1);
    fetchDropdownData();
  }, []);

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters(prev => ({ ...prev, [name]: value }));
  };

  const applyFilters = () => {
    setCurrentPage(1);
    fetchData(1);
  };

  const clearFilters = () => {
    setFilters({
      refer_clinic_id: '',
      patient_name: '',
      from_date: '',
      to_date: '',
      visit_type: '',
      payment_status: ''
    });
    setCurrentPage(1);
    // fetchData will be called via useEffect on filters change or we can call it directly. 
    // It's better to call it directly after clearing state to avoid race conditions if not using effect on filters.
    setTimeout(() => fetchData(1), 0);
  };

  const handleOpenModal = () => {
    setFormData({
      patient_id: '',
      refer_clinic_id: '',
      notes: ''
    });
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/clinic-referral-transactions', {
        method: 'POST',
        body: JSON.stringify(formData)
      });

      if (res.ok) {
        handleCloseModal();
        fetchData(1);
        setCurrentPage(1);
      } else {
        const errorData = await res.json();
        alert('Failed to save record: ' + (errorData.error || 'Unknown error'));
      }
    } catch (error) {
      console.error('Error saving record', error);
      alert('Error saving record');
    }
  };

  const handleOpenUpdateModal = (tx) => {
    setSelectedTx(tx);
    setUpdateForm({ visit_type: [] });
    setIsUpdateModalOpen(true);
  };

  const handleUpdateVisitType = async (e) => {
    e.preventDefault();
    if (!updateForm.visit_type || updateForm.visit_type.length === 0) {
      alert('Please select at least one visit type.');
      return;
    }
    try {
      const res = await apiRequest(`/clinic-referral-transactions/${selectedTx.id}/visit-type`, {
        method: 'PUT',
        body: JSON.stringify(updateForm)
      });
      if (res.ok) {
        setIsUpdateModalOpen(false);
        fetchData(currentPage);
      } else {
        const errorData = await res.json();
        alert('Failed to update visit type: ' + (errorData.error || 'Unknown error'));
      }
    } catch (error) {
      console.error('Error updating visit type', error);
      alert('Error updating visit type');
    }
  };

  const handleMarkAsPaid = async (txId) => {
    if (!window.confirm('Are you sure you want to mark this transaction as Paid?')) return;
    
    try {
      const res = await apiRequest(`/clinic-referral-transactions/${txId}/pay`, {
        method: 'POST'
      });
      if (res.ok) {
        fetchData(currentPage);
      } else {
        alert('Failed to mark as paid');
      }
    } catch (error) {
      console.error('Error marking as paid', error);
      alert('Error marking as paid');
    }
  };

  const paginate = (pageNumber) => {
    setCurrentPage(pageNumber);
    fetchData(pageNumber);
  };

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Clinic Referral Transactions</h1>
        <button className="btn btn-primary" onClick={handleOpenModal}>
          <Plus size={16} /> New Transaction
        </button>
      </div>

      {/* Filters Section */}
      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <div className="filter-grid">
          <div>
            <label className="form-label">Patient Name</label>
            <input 
              type="text" 
              className="form-control" 
              placeholder="Search patient..." 
              name="patient_name"
              value={filters.patient_name}
              onChange={handleFilterChange}
            />
          </div>
          <div>
            <label className="form-label">Refer Clinic</label>
            <select 
              className="form-control" 
              name="refer_clinic_id"
              value={filters.refer_clinic_id}
              onChange={handleFilterChange}
            >
              <option value="">All Clinics</option>
              {clinics.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="form-label">Visit Type</label>
            <select 
              className="form-control"
              name="visit_type"
              value={filters.visit_type}
              onChange={handleFilterChange}
            >
              <option value="">All Types</option>
              <option value="PENDING">Pending (Not Set)</option>
              <option value="OPD">OPD</option>
              <option value="OT">OT</option>
              <option value="ADMISSION">ADMISSION</option>
              <option value="ULTRASOUND">ULTRASOUND</option>
              <option value="XRAY">XRAY</option>
            </select>
          </div>
          <div>
            <label className="form-label">Payment Status</label>
            <select 
              className="form-control"
              name="payment_status"
              value={filters.payment_status}
              onChange={handleFilterChange}
            >
              <option value="">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Paid">Paid</option>
            </select>
          </div>
          <div>
            <label className="form-label">From Date</label>
            <input 
              type="date" 
              className="form-control" 
              name="from_date"
              value={filters.from_date}
              onChange={handleFilterChange}
            />
          </div>
          <div>
            <label className="form-label">To Date</label>
            <input 
              type="date" 
              className="form-control" 
              name="to_date"
              value={filters.to_date}
              onChange={handleFilterChange}
            />
          </div>
          <div className="filter-grid-actions">
            <button className="btn btn-primary" onClick={applyFilters}>
              <Filter size={16} /> Filter
            </button>
            <button className="btn btn-outline" onClick={clearFilters}>
              Clear
            </button>
          </div>
        </div>
      </div>

      <div className="card">
        {/* Summary Totals */}
        <div className="stat-grid" style={{ padding: '1rem 1.25rem', margin: 0, borderBottom: '1px solid var(--ui-border)' }}>
          <div className="stat-card" style={{ boxShadow: 'none' }}>
            <span className="stat-icon success"><CheckCircle2 size={18} /></span>
            <span>
              <span className="stat-label">Paid</span>
              <span className="stat-value">{summary.paid.toLocaleString('en-US')}<span className="stat-unit">MMK</span></span>
            </span>
          </div>
          <div className="stat-card" style={{ boxShadow: 'none' }}>
            <span className="stat-icon warning"><Clock size={18} /></span>
            <span>
              <span className="stat-label">Unpaid</span>
              <span className="stat-value">{summary.unpaid.toLocaleString('en-US')}<span className="stat-unit">MMK</span></span>
            </span>
          </div>
        </div>

        <div className="table-responsive">
          {loading ? (
            <div style={{ padding: '2rem', textAlign: 'center' }}>Loading...</div>
          ) : (
            <>
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Patient</th>
                    <th>Refer Clinic</th>
                    <th>Visit Type</th>
                    <th className="num">Commission (MMK)</th>
                    <th>Status</th>
                    <th>Notes</th>
                    <th><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.length === 0 ? (
                    <tr>
                      <td colSpan={8} style={{ textAlign: 'center', padding: '2rem' }}>
                        No transactions found.
                      </td>
                    </tr>
                  ) : (
                    transactions.map(row => (
                      <tr key={row.id}>
                        <td>{new Date(row.created_at).toLocaleDateString()}</td>
                        <td>{row.patient_name}</td>
                        <td>{row.refer_clinic_name}</td>
                        <td>
                          {row.visit_type ? (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem' }}>
                              {row.visit_type.split(', ').map((vt) => (
                                <span key={vt} className="badge badge-info">
                                  {vt === 'ULTRASOUND' ? 'Ultrasound' : vt === 'ADMISSION' ? 'Admission' : vt === 'XRAY' ? 'X-ray' : vt}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="badge">Not set</span>
                          )}
                        </td>
                        <td className="num cell-strong">{(parseFloat(row.commission_amount) || 0).toLocaleString('en-US')}</td>
                        <td>
                          <span className={`badge ${row.payment_status === 'Paid' ? 'badge-success' : 'badge-warning'}`}>
                            {row.payment_status}
                          </span>
                        </td>
                        <td className="cell-muted">{row.notes || '—'}</td>
                        <td>
                          <div className="actions" style={{ justifyContent: 'flex-end' }}>
                            {!row.visit_type && (
                              <button className="action-btn" onClick={() => handleOpenUpdateModal(row)}>
                                Set visit type
                              </button>
                            )}
                            {row.visit_type && row.payment_status === 'Pending' && (
                              <button className="action-btn view-btn" onClick={() => handleMarkAsPaid(row.id)}>
                                <CheckCircle2 size={14} /> Mark paid
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>

              {totalItems > itemsPerPage && (
                <div className="pagination-container">
                  <div className="page-summary">
                    Showing {(currentPage - 1) * itemsPerPage + 1} to {Math.min(currentPage * itemsPerPage, totalItems)} of {totalItems} entries
                  </div>
                  <div className="pagination-controls">
                    <button 
                      className="btn btn-outline" 
                      onClick={() => paginate(currentPage - 1)} 
                      disabled={currentPage === 1}
                    >
                      <ChevronLeft size={16} /> Prev
                    </button>
                    <span className="page-info">
                      Page {currentPage} of {totalPages}
                    </span>
                    <button 
                      className="btn btn-outline" 
                      onClick={() => paginate(currentPage + 1)} 
                      disabled={currentPage === totalPages}
                    >
                      Next <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Main Creation Modal */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <h2 className="modal-title">New Referral Transaction</h2>
              <button className="close-btn" onClick={handleCloseModal}>
                <X size={24} />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Patient *</label>
                <select
                  name="patient_id"
                  className="form-control"
                  required
                  value={formData.patient_id}
                  onChange={handleInputChange}
                >
                  <option value="">Select Patient</option>
                  {patients.map(p => (
                    <option key={p.id} value={p.id}>{p.name} ({p.patient_code})</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Refer Clinic *</label>
                <select
                  name="refer_clinic_id"
                  className="form-control"
                  required
                  value={formData.refer_clinic_id}
                  onChange={handleInputChange}
                >
                  <option value="">Select Clinic</option>
                  {clinics.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Notes (Reason)</label>
                <textarea
                  name="notes"
                  className="form-control"
                  rows="3"
                  value={formData.notes}
                  onChange={handleInputChange}
                  placeholder="Enter reason or additional notes..."
                ></textarea>
              </div>

              <div className="form-actions">
                <button type="button" className="btn btn-outline" onClick={handleCloseModal}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Transaction
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Update Visit Type Modal */}
      {isUpdateModalOpen && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <h2 className="modal-title">Update Visit Type</h2>
              <button className="close-btn" onClick={() => setIsUpdateModalOpen(false)}>
                <X size={24} />
              </button>
            </div>
            <form onSubmit={handleUpdateVisitType}>
              <div className="form-group">
                <label className="form-label">Patient</label>
                <input type="text" className="form-control" value={selectedTx?.patient_name || ''} disabled />
              </div>
              <div className="form-group">
                <label className="form-label">Visit Types * (Choose multiple)</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginTop: '0.5rem' }}>
                  {['OPD', 'OT', 'ADMISSION', 'ULTRASOUND', 'XRAY'].map((vt) => {
                    const isChecked = updateForm.visit_type?.includes(vt);
                    return (
                      <label key={vt} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.9rem' }}>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            let newTypes = [...(updateForm.visit_type || [])];
                            if (e.target.checked) {
                              if (!newTypes.includes(vt)) newTypes.push(vt);
                            } else {
                              newTypes = newTypes.filter((t) => t !== vt);
                            }
                            setUpdateForm({ visit_type: newTypes });
                          }}
                          style={{ width: '1.2rem', height: '1.2rem', accentColor: '#2563eb' }}
                        />
                        {vt}
                      </label>
                    );
                  })}
                </div>
              </div>
              <div className="form-actions">
                <button type="button" className="btn btn-outline" onClick={() => setIsUpdateModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Update & Calculate Commission
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
