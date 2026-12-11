import { useMemo, useState } from 'react';
import { Plus, Search, Pencil, Trash2, X, Download } from 'lucide-react';
import { Badge } from './Badge';
import { deleteMedicine, downloadCsv, getMedicineStatus, saveMedicine } from '../lib/dataService';

const EMPTY_FORM = {
  id: null,
  name: '',
  category: '',
  manufacturer: '',
  expiry_date: '',
  price: '',
  quantity: '',
  reorder_level: 15,
};

export function MedicinesView({ medicines, userRole, initialFilter = 'all', onRefresh, notify }) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState(initialFilter);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const categories = useMemo(
    () => Array.from(new Set(medicines.map((m) => m.category))).sort(),
    [medicines]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return medicines.filter((m) => {
      if (q && !(`${m.name} ${m.manufacturer} ${m.category}`.toLowerCase().includes(q))) return false;
      if (categoryFilter && m.category !== categoryFilter) return false;
      const st = getMedicineStatus(m);
      if (statusFilter === 'low_stock' && Number(m.quantity) > Number(m.reorder_level)) return false;
      if (statusFilter === 'expiring' && st.daysLeft > 30) return false;
      if (statusFilter === 'expired' && st.daysLeft >= 0) return false;
      return true;
    });
  }, [medicines, search, categoryFilter, statusFilter]);

  function openAdd() {
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  function openEdit(med) {
    setForm({
      id: med.id,
      name: med.name,
      category: med.category,
      manufacturer: med.manufacturer,
      expiry_date: med.expiry_date,
      price: med.price,
      quantity: med.quantity,
      reorder_level: med.reorder_level,
    });
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await saveMedicine(form);
      notify('success', form.id ? `Updated "${form.name}".` : `Added "${form.name}" to inventory.`);
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      notify('error', err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(med) {
    if (!window.confirm(`Delete "${med.name}" from inventory?`)) return;
    try {
      await deleteMedicine(med.id);
      notify('success', `Deleted "${med.name}".`);
      await onRefresh();
    } catch (err) {
      notify('error', err.message);
    }
  }

  function handleExportCsv() {
    downloadCsv(
      `medicines_${new Date().toISOString().slice(0, 10)}.csv`,
      ['ID', 'Name', 'Category', 'Manufacturer', 'Expiry Date', 'Price', 'Quantity', 'Reorder Level'],
      filtered.map((m) => [m.id, m.name, m.category, m.manufacturer, m.expiry_date, m.price, m.quantity, m.reorder_level])
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative min-w-[220px] flex-1 max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search medicines, manufacturer..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
          >
            <option value="">All Categories</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
          >
            <option value="all">All Statuses</option>
            <option value="low_stock">Low / Out of Stock</option>
            <option value="expiring">Expiring (&le; 30d) &amp; Expired</option>
            <option value="expired">Expired Only</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-700 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Medicine
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h2 className="font-bold text-slate-900 text-sm">Medicines Catalog ({filtered.length})</h2>
          {(search || categoryFilter || statusFilter !== 'all') && (
            <button
              type="button"
              onClick={() => { setSearch(''); setCategoryFilter(''); setStatusFilter('all'); }}
              className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No medicines match your current filter.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="text-left px-4 py-3">ID</th>
                  <th className="text-left px-4 py-3">Medicine</th>
                  <th className="text-left px-4 py-3">Category</th>
                  <th className="text-left px-4 py-3">Manufacturer</th>
                  <th className="text-left px-4 py-3">Expiry</th>
                  <th className="text-right px-4 py-3">Price</th>
                  <th className="text-right px-4 py-3">Qty</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-right px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((m) => {
                  const st = getMedicineStatus(m);
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 tabular-nums text-slate-500">#{m.id}</td>
                      <td className="px-4 py-3 font-semibold text-slate-900">{m.name}</td>
                      <td className="px-4 py-3 text-slate-600">{m.category}</td>
                      <td className="px-4 py-3 text-slate-600">{m.manufacturer}</td>
                      <td className="px-4 py-3 tabular-nums text-slate-700">{m.expiry_date}</td>
                      <td className="px-4 py-3 text-right tabular-nums font-medium">₹{Number(m.price).toFixed(2)}</td>
                      <td className="px-4 py-3 text-right tabular-nums font-semibold">{m.quantity}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          <Badge tone={st.stock.tone}>{st.stock.label}</Badge>
                          {st.daysLeft <= 30 && <Badge tone={st.expiry.tone}>{st.expiry.label}</Badge>}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(m)}
                            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                            title="Edit"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {userRole === 'admin' && (
                            <button
                              type="button"
                              onClick={() => handleDelete(m)}
                              className="p-1.5 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-700 cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-bold text-slate-900">{form.id ? `Edit Medicine #${form.id}` : 'Add New Medicine'}</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Medicine Name</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Category</label>
                  <input
                    type="text"
                    required
                    list="cat-list"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                  <datalist id="cat-list">
                    <option value="Analgesic" />
                    <option value="Antibiotic" />
                    <option value="Antipyretic" />
                    <option value="Antihistamine" />
                    <option value="Antacid" />
                    <option value="Cold & Flu" />
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Manufacturer</label>
                  <input
                    type="text"
                    required
                    value={form.manufacturer}
                    onChange={(e) => setForm({ ...form, manufacturer: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Expiry Date</label>
                  <input
                    type="date"
                    required
                    value={form.expiry_date}
                    onChange={(e) => setForm({ ...form, expiry_date: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Price (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Quantity</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={form.quantity}
                    onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Low-Stock Alert Threshold</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={form.reorder_level}
                    onChange={(e) => setForm({ ...form, reorder_level: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer">
                  {saving ? 'Saving...' : form.id ? 'Save Changes' : 'Add Medicine'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
