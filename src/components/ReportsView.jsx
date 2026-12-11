import { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { Badge } from './Badge';
import { downloadCsv, fetchReports, getMedicineStatus } from '../lib/dataService';

export function ReportsView({ medicines, prescriptions, notify }) {
  const firstOfMonth = `${new Date().toISOString().slice(0, 7)}-01`;
  const today = new Date().toISOString().slice(0, 10);

  const [from, setFrom] = useState(firstOfMonth);
  const [to, setTo] = useState(today);
  const [report, setReport] = useState(null);

  async function load(f = from, t = to) {
    try {
      const data = await fetchReports(f, t);
      setReport(data);
    } catch (err) {
      notify('error', err.message);
    }
  }

  useEffect(() => {
    load(firstOfMonth, today);
  }, [medicines.length, prescriptions.length]);

  function exportAllMedicines() {
    downloadCsv(
      `medicines_${today}.csv`,
      ['ID', 'Name', 'Category', 'Manufacturer', 'Expiry Date', 'Price', 'Quantity', 'Reorder Level'],
      medicines.map((m) => [m.id, m.name, m.category, m.manufacturer, m.expiry_date, m.price, m.quantity, m.reorder_level])
    );
  }

  function exportAlerts() {
    const rows = (report?.alerts || []).map((m) => [m.id, m.name, m.category, m.manufacturer, m.expiry_date, m.price, m.quantity, m.reorder_level]);
    downloadCsv(`alerts_${today}.csv`, ['ID', 'Name', 'Category', 'Manufacturer', 'Expiry Date', 'Price', 'Quantity', 'Reorder Level'], rows);
  }

  function exportPrescriptions() {
    const filtered = prescriptions.filter((p) => p.prescription_date >= from && p.prescription_date <= to);
    downloadCsv(
      `prescriptions_${today}.csv`,
      ['Rx ID', 'Patient', 'Doctor', 'Date', 'Pharmacist', 'Total Amount', 'Notes'],
      filtered.map((p) => [p.id, p.patient_name, p.doctor_name, p.prescription_date, p.created_by, p.total_amount, p.notes || ''])
    );
  }

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3 no-print">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            load(from, to);
          }}
          className="flex flex-wrap items-center gap-2.5"
        >
          <span className="text-xs font-semibold text-slate-600">From:</span>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="px-3 py-1.5 rounded-lg border border-slate-300 text-sm" />
          <span className="text-xs font-semibold text-slate-600">To:</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="px-3 py-1.5 rounded-lg border border-slate-300 text-sm" />
          <button type="submit" className="px-3.5 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer">
            Run Query
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={exportAllMedicines} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
            <Download className="w-3.5 h-3.5" /> Medicines CSV
          </button>
          <button type="button" onClick={exportAlerts} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
            <Download className="w-3.5 h-3.5" /> Alerts CSV
          </button>
          <button type="button" onClick={exportPrescriptions} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
            <Download className="w-3.5 h-3.5" /> Prescriptions CSV
          </button>
          <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
            <Printer className="w-3.5 h-3.5" /> Print
          </button>
        </div>
      </section>

      {report && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="font-bold text-slate-900 text-sm">Inventory Valuation by Category</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="text-left px-4 py-2.5">Category</th>
                      <th className="text-right px-4 py-2.5">SKUs</th>
                      <th className="text-right px-4 py-2.5">Units</th>
                      <th className="text-right px-4 py-2.5">Valuation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.category_report.map((row) => (
                      <tr key={row.category}>
                        <td className="px-4 py-2.5 font-semibold text-slate-900">{row.category}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{row.sku_count}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{row.total_units}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums font-semibold">₹{Number(row.valuation).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="font-bold text-slate-900 text-sm">Dispensed Medicines ({report.from} to {report.to})</h2>
              </div>
              {report.top_dispensed.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">No medicines dispensed in this range.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="text-left px-4 py-2.5">Medicine</th>
                        <th className="text-left px-4 py-2.5">Category</th>
                        <th className="text-right px-4 py-2.5">Units</th>
                        <th className="text-right px-4 py-2.5">Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {report.top_dispensed.map((row) => (
                        <tr key={row.name}>
                          <td className="px-4 py-2.5 font-semibold text-slate-900">{row.name}</td>
                          <td className="px-4 py-2.5 text-slate-600">{row.category}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{row.units_dispensed}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums font-semibold">₹{Number(row.revenue).toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>

          <section className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="font-bold text-slate-900 text-sm">Restock &amp; Expiry Action Report ({report.alerts.length})</h2>
            </div>
            {report.alerts.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">Inventory is healthy with no alerts.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="text-left px-4 py-2.5">ID</th>
                      <th className="text-left px-4 py-2.5">Medicine</th>
                      <th className="text-left px-4 py-2.5">Manufacturer</th>
                      <th className="text-left px-4 py-2.5">Expiry</th>
                      <th className="text-right px-4 py-2.5">Qty / Reorder</th>
                      <th className="text-left px-4 py-2.5">Flags</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.alerts.map((m) => {
                      const st = getMedicineStatus(m);
                      return (
                        <tr key={m.id}>
                          <td className="px-4 py-2.5 tabular-nums text-slate-500">#{m.id}</td>
                          <td className="px-4 py-2.5 font-semibold text-slate-900">{m.name}</td>
                          <td className="px-4 py-2.5 text-slate-600">{m.manufacturer}</td>
                          <td className="px-4 py-2.5 tabular-nums">{m.expiry_date}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{m.quantity} / {m.reorder_level}</td>
                          <td className="px-4 py-2.5">
                            <div className="flex flex-wrap gap-1">
                              <Badge tone={st.stock.tone}>{st.stock.label}</Badge>
                              {st.daysLeft <= 30 && <Badge tone={st.expiry.tone}>{st.expiry.label}</Badge>}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
