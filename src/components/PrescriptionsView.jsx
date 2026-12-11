import { useMemo, useState } from 'react';
import { Plus, Trash2, Printer, Eye, X } from 'lucide-react';
import { createPrescription } from '../lib/dataService';

export function PrescriptionsView({ prescriptions, medicines, onRefresh, notify }) {
  const today = new Date().toISOString().slice(0, 10);
  const [patientName, setPatientName] = useState('');
  const [doctorName, setDoctorName] = useState('');
  const [rxDate, setRxDate] = useState(today);
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState([{ medicine_id: '', quantity: 1 }]);
  const [submitting, setSubmitting] = useState(false);
  const [selectedRx, setSelectedRx] = useState(null);

  const dispensable = useMemo(
    () => medicines.filter((m) => Number(m.quantity) > 0 && m.expiry_date >= today),
    [medicines, today]
  );

  const estimatedTotal = useMemo(() => {
    return lines.reduce((sum, l) => {
      const med = dispensable.find((m) => String(m.id) === String(l.medicine_id));
      if (!med) return sum;
      return sum + Number(med.price) * Number(l.quantity || 0);
    }, 0);
  }, [lines, dispensable]);

  function updateLine(idx, field, val) {
    setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, [field]: val } : l)));
  }

  function addLine() {
    setLines((prev) => [...prev, { medicine_id: '', quantity: 1 }]);
  }

  function removeLine(idx) {
    if (lines.length === 1) return;
    setLines((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await createPrescription({
        patient_name: patientName,
        doctor_name: doctorName,
        prescription_date: rxDate,
        notes,
        items: lines.map((l) => ({ medicine_id: Number(l.medicine_id), quantity: Number(l.quantity) })),
      });
      notify('success', `Prescription #${res.id} dispensed and stock updated.`);
      setPatientName('');
      setDoctorName('');
      setNotes('');
      setLines([{ medicine_id: '', quantity: 1 }]);
      await onRefresh();
    } catch (err) {
      notify('error', err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Dispense Form */}
      <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs no-print">
        <h2 className="font-bold text-slate-900 text-sm mb-4">Create New Prescription &amp; Dispense</h2>
        {dispensable.length === 0 ? (
          <div className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800">
            No valid in-stock medicines available to dispense right now.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Patient Name</label>
                <input
                  type="text"
                  required
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="e.g. Aarav Sharma"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Doctor Name</label>
                <input
                  type="text"
                  required
                  value={doctorName}
                  onChange={(e) => setDoctorName(e.target.value)}
                  placeholder="e.g. Dr. Priya Menon"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Prescription Date</label>
                <input
                  type="date"
                  required
                  value={rxDate}
                  onChange={(e) => setRxDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Clinical Notes</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional dosage notes"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Medicines to Dispense</div>
              {lines.map((line, idx) => {
                const selectedMed = dispensable.find((m) => String(m.id) === String(line.medicine_id));
                return (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                    <div className="sm:col-span-7">
                      <select
                        required
                        value={line.medicine_id}
                        onChange={(e) => updateLine(idx, 'medicine_id', e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                      >
                        <option value="">Select medicine...</option>
                        {dispensable.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} — ₹{Number(m.price).toFixed(2)} (Stock: {m.quantity})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <input
                        type="number"
                        min="1"
                        max={selectedMed ? selectedMed.quantity : undefined}
                        required
                        value={line.quantity}
                        onChange={(e) => updateLine(idx, 'quantity', e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                      />
                    </div>
                    <div className="sm:col-span-2 flex justify-end">
                      <button
                        type="button"
                        onClick={() => removeLine(idx)}
                        disabled={lines.length === 1}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={addLine}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Another Medicine
              </button>
              <div className="flex items-center gap-4">
                <div className="text-sm font-semibold text-slate-700">
                  Total: <span className="text-lg text-slate-900 tabular-nums">₹{estimatedTotal.toFixed(2)}</span>
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
                >
                  {submitting ? 'Dispensing...' : 'Dispense & Deduct Stock'}
                </button>
              </div>
            </div>
          </form>
        )}
      </section>

      {/* Prescription History */}
      <section className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden no-print">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="font-bold text-slate-900 text-sm">Prescription History ({prescriptions.length})</h2>
        </div>
        {prescriptions.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">No prescriptions recorded yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="text-left px-4 py-3">Rx #</th>
                  <th className="text-left px-4 py-3">Patient</th>
                  <th className="text-left px-4 py-3">Doctor</th>
                  <th className="text-left px-4 py-3">Date</th>
                  <th className="text-right px-4 py-3">Items</th>
                  <th className="text-right px-4 py-3">Total</th>
                  <th className="text-left px-4 py-3">Pharmacist</th>
                  <th className="text-right px-4 py-3">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {prescriptions.map((rx) => (
                  <tr key={rx.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 tabular-nums text-slate-500">#{rx.id}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{rx.patient_name}</td>
                    <td className="px-4 py-3 text-slate-700">{rx.doctor_name}</td>
                    <td className="px-4 py-3 tabular-nums text-slate-600">{rx.prescription_date}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {rx.items.reduce((s, i) => s + Number(i.quantity), 0)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold">₹{Number(rx.total_amount).toFixed(2)}</td>
                    <td className="px-4 py-3 text-slate-600">{rx.created_by}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedRx(rx)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" /> View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Receipt Modal */}
      {selectedRx && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between no-print">
              <h3 className="font-bold text-slate-900">Prescription Receipt #{selectedRx.id}</h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" /> Print
                </button>
                <button type="button" onClick={() => setSelectedRx(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3 text-sm bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div><span className="text-slate-500">Patient:</span> <strong>{selectedRx.patient_name}</strong></div>
                <div><span className="text-slate-500">Doctor:</span> <strong>{selectedRx.doctor_name}</strong></div>
                <div><span className="text-slate-500">Date:</span> <strong>{selectedRx.prescription_date}</strong></div>
                <div><span className="text-slate-500">Dispensed By:</span> <strong>{selectedRx.pharmacist_name || selectedRx.created_by}</strong></div>
              </div>
              {selectedRx.notes && (
                <p className="text-sm text-slate-600"><strong>Notes:</strong> {selectedRx.notes}</p>
              )}
              <table className="w-full text-sm border border-slate-200 rounded-lg overflow-hidden">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="text-left px-4 py-2.5">Medicine</th>
                    <th className="text-right px-4 py-2.5">Price</th>
                    <th className="text-right px-4 py-2.5">Qty</th>
                    <th className="text-right px-4 py-2.5">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selectedRx.items.map((item, i) => (
                    <tr key={i}>
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-slate-900">{item.name}</div>
                        <div className="text-xs text-slate-500">{item.category} · {item.manufacturer}</div>
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">₹{Number(item.unit_price).toFixed(2)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{item.quantity}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums font-semibold">
                        ₹{(Number(item.unit_price) * Number(item.quantity)).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-slate-50 border-t border-slate-200">
                  <tr>
                    <th colSpan={3} className="text-right px-4 py-2.5 text-slate-700">Total Amount</th>
                    <th className="text-right px-4 py-2.5 tabular-nums text-slate-900">₹{Number(selectedRx.total_amount).toFixed(2)}</th>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
