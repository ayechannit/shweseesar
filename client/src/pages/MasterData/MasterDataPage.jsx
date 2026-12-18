import React, { useState, useEffect } from 'react';
import { Plus, Pencil, Trash2, X, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { masterDataConfig } from '../../config/masterDataConfig';
import apiRequest from '../../utils/api';

export default function MasterDataPage({ type }) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [formData, setFormData] = useState({});

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  // Filter: free text, optionally limited to one column
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [searchField, setSearchField] = useState('');

  const config = masterDataConfig[type];
  const searchableFields = config.fields.filter(f => !f.transient && f.type !== 'date');

  const fetchData = async (page = currentPage, opts = {}) => {
    const q = opts.search ?? search;
    const field = opts.field ?? searchField;
    const limit = opts.limit ?? itemsPerPage;
    setLoading(true);
    try {
      const params = new URLSearchParams({ page, limit });
      if (q) params.append('search', q);
      if (q && field) params.append('field', field);
      const res = await apiRequest(`/master-data/${config.table}?${params.toString()}`);
      const result = await res.json();

      setData(result.data || []);
      setTotalPages(result.totalPages || 1);
      setTotalItems(result.total || 0);
    } catch (error) {
      console.error('Failed to fetch data', error);
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  // New master-data type: reset filters and load page 1
  useEffect(() => {
    setCurrentPage(1);
    setSearchInput('');
    setSearch('');
    setSearchField('');
    fetchData(1, { search: '', field: '' });
    setFormData({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type]);

  // Apply the search 300ms after typing stops
  useEffect(() => {
    const t = setTimeout(() => {
      const q = searchInput.trim();
      if (q === search) return;
      setSearch(q);
      setCurrentPage(1);
      fetchData(1, { search: q });
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  const changeSearchField = (field) => {
    setSearchField(field);
    setCurrentPage(1);
    if (search) fetchData(1, { field });
  };

  const changePageSize = (size) => {
    setItemsPerPage(size);
    setCurrentPage(1);
    fetchData(1, { limit: size });
  };

  const clearFilters = () => {
    setSearchInput('');
    setSearch('');
    setSearchField('');
    setCurrentPage(1);
    fetchData(1, { search: '', field: '' });
  };

  const handleOpenModal = (record = null) => {
    setEditingRecord(record);
    if (record) {
      const editData = { ...record };
      if (type === 'patients' && editData.date_of_birth) {
        const dob = new Date(editData.date_of_birth);
        const today = new Date();
        let age = today.getFullYear() - dob.getFullYear();
        const m = today.getMonth() - dob.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
          age--;
        }
        editData.age = age;
        editData.date_of_birth = editData.date_of_birth.split('T')[0];
      }
      setFormData(editData);
    } else {
      let initialData = {};
      if (type === 'patients') {
        const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
        const randomPart = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
        initialData.patient_code = `PT-${datePart}-${randomPart}`;
      }
      setFormData(initialData);
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingRecord(null);
    setFormData({});
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    
    setFormData(prev => {
      const updated = { ...prev, [name]: value };
      
      if (type === 'patients') {
        if (name === 'age' && value) {
          const today = new Date();
          const birthYear = today.getFullYear() - parseInt(value, 10);
          const dob = new Date(birthYear, today.getMonth(), today.getDate());
          const mm = String(dob.getMonth() + 1).padStart(2, '0');
          const dd = String(dob.getDate()).padStart(2, '0');
          updated.date_of_birth = `${dob.getFullYear()}-${mm}-${dd}`;
        } else if (name === 'date_of_birth' && value) {
          const dob = new Date(value);
          const today = new Date();
          let age = today.getFullYear() - dob.getFullYear();
          const m = today.getMonth() - dob.getMonth();
          if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
            age--;
          }
          updated.age = age;
        }
      }
      
      return updated;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const method = editingRecord ? 'PUT' : 'POST';
      const endpoint = editingRecord 
        ? `/master-data/${config.table}/${editingRecord.id}`
        : `/master-data/${config.table}`;

      const payload = { ...formData };
      config.fields.forEach(field => {
        if (field.transient) {
          delete payload[field.name];
        }
      });

      const res = await apiRequest(endpoint, {
        method,
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        handleCloseModal();
        fetchData(currentPage);
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.error || 'Failed to save record');
      }
    } catch (error) {
      console.error('Error saving record', error);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this record?')) return;
    try {
      const res = await apiRequest(`/master-data/${config.table}/${id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        // If it was the last item on the page, go to previous page
        if (data.length === 1 && currentPage > 1) {
          const prevPage = currentPage - 1;
          setCurrentPage(prevPage);
          fetchData(prevPage);
        } else {
          fetchData(currentPage);
        }
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.error || 'Failed to delete record');
      }
    } catch (error) {
      console.error('Error deleting record', error);
    }
  };

  const paginate = (pageNumber) => {
    setCurrentPage(pageNumber);
    fetchData(pageNumber);
  };

  const tableFields = config.fields.filter(field => !field.hideInTable);

  const singular = config.singular
    || (config.title.endsWith('ies') ? `${config.title.slice(0, -3)}y` : config.title.endsWith('s') ? config.title.slice(0, -1) : config.title);
  const formatCell = (field, value) => {
    if (value === null || value === undefined || value === '') return <span className="cell-muted">—</span>;
    if (field.type === 'date') return new Date(value).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    return value;
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{config.title}</h1>
          <p className="page-subtitle">{loading && !totalItems ? 'Loading…' : `${totalItems.toLocaleString()} ${search ? 'matching ' : ''}record${totalItems === 1 ? '' : 's'}`}</p>
        </div>
        <div className="header-actions">
          <button className="btn btn-primary" onClick={() => handleOpenModal()}>
            <Plus size={16} /> Add {singular.toLowerCase()}
          </button>
        </div>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="search-field">
            <Search size={16} />
            <input
              type="search"
              className="form-control"
              placeholder={searchField ? `Search ${searchableFields.find(f => f.name === searchField)?.label.toLowerCase()}…` : `Search ${config.title.toLowerCase()}…`}
              aria-label={`Search ${config.title}`}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
          <label className="field-inline">
            Search in
            <select className="form-control" value={searchField} onChange={(e) => changeSearchField(e.target.value)}>
              <option value="">All fields</option>
              {searchableFields.map(f => <option key={f.name} value={f.name}>{f.label}</option>)}
            </select>
          </label>
          {search && <button type="button" className="btn btn-ghost btn-sm" onClick={clearFilters}>Clear</button>}
          <label className="field-inline toolbar-end">
            Rows
            <select className="form-control" value={itemsPerPage} onChange={(e) => changePageSize(parseInt(e.target.value))}>
              {[10, 25, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
        </div>

        <div className="table-responsive">
          <table>
            <thead>
              <tr>
                {tableFields.map(field => (
                  <th key={field.name} className={field.type === 'number' ? 'num' : ''}>{field.label}</th>
                ))}
                <th className="num" style={{ width: '1%' }}><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: Math.min(itemsPerPage, 8) }).map((_, r) => (
                  <tr key={r}>
                    {tableFields.map((f, c) => <td key={f.name}><span className="skeleton-line" style={{ width: `${45 + ((r * 7 + c * 11) % 45)}%` }} /></td>)}
                    <td />
                  </tr>
                ))
              ) : data.length === 0 ? (
                <tr>
                  <td colSpan={tableFields.length + 1}>
                    <div className="empty-state">
                      {search ? (
                        <>
                          <span className="empty-state-title">No {config.title.toLowerCase()} match “{search}”</span>
                          Check the spelling, or search all fields.
                          <div><button type="button" className="btn btn-outline btn-sm" onClick={clearFilters}>Clear search</button></div>
                        </>
                      ) : (
                        <>
                          <span className="empty-state-title">No {config.title.toLowerCase()} yet</span>
                          Add the first one to start using it in vouchers and reports.
                          <div><button type="button" className="btn btn-primary btn-sm" onClick={() => handleOpenModal()}><Plus size={14} /> Add {singular.toLowerCase()}</button></div>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                data.map(row => (
                  <tr key={row.id}>
                    {tableFields.map((field, i) => (
                      <td key={field.name} className={`${field.type === 'number' ? 'num' : ''} ${i === 0 ? 'cell-strong' : ''}`}>
                        {formatCell(field, row[field.name])}
                      </td>
                    ))}
                    <td>
                      <div className="actions" style={{ justifyContent: 'flex-end' }}>
                        <button type="button" className="action-btn" onClick={() => handleOpenModal(row)} aria-label={`Edit ${row[tableFields[0]?.name] || ''}`}>
                          <Pencil size={14} /> Edit
                        </button>
                        <button type="button" className="action-btn delete-btn" onClick={() => handleDelete(row.id)} aria-label={`Delete ${row[tableFields[0]?.name] || ''}`}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {!loading && totalItems > 0 && (
          <div className="pagination-container">
            <div className="page-summary">
              {(currentPage - 1) * itemsPerPage + 1}–{Math.min(currentPage * itemsPerPage, totalItems)} of {totalItems.toLocaleString()}
            </div>
            {totalPages > 1 && (
              <div className="pagination-controls">
                <button className="btn btn-outline" onClick={() => paginate(currentPage - 1)} disabled={currentPage === 1}>
                  <ChevronLeft size={16} /> Previous
                </button>
                <span className="page-info">Page {currentPage} of {totalPages}</span>
                <button className="btn btn-outline" onClick={() => paginate(currentPage + 1)} disabled={currentPage === totalPages}>
                  Next <ChevronRight size={16} />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <h2 className="modal-title">
                {editingRecord ? 'Edit' : 'Add'} {singular.toLowerCase()}
              </h2>
              <button className="close-btn" onClick={handleCloseModal}>
                <X size={24} />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              {config.fields.map(field => (
                <div className="form-group" key={field.name}>
                  <label className="form-label">{field.label}</label>
                  {field.readonly ? (
                    <input
                      type={field.type}
                      name={field.name}
                      className="form-control"
                      disabled
                      placeholder="Auto-generated"
                      value={formData[field.name] || ''}
                    />
                  ) : (
                    <input
                      type={field.type}
                      name={field.name}
                      className="form-control"
                      required={field.required}
                      value={formData[field.name] || ''}
                      onChange={handleInputChange}
                    />
                  )}
                </div>
              ))}
              <div className="form-actions">
                <button type="button" className="btn btn-outline" onClick={handleCloseModal}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}