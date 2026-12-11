import { AlertTriangle, CalendarClock, ClipboardList, IndianRupee, Package, ArrowUpRight } from 'lucide-react';
import { Badge } from './Badge';
import { getMedicineStatus } from '../lib/dataService';

const formatINR = (val) => `₹${Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function DashboardView({ data, onNavigate }) {
  if (!data) {
    return <div className="p-8 text-center text-slate-500">Loading dashboard metrics...</div>;
  }

  const { stats, low_stock, expiring, categories, recent_prescriptions } = data;
  const maxValuation = Math.max(...categories.map((c) => Number(c.valuation)), 1);

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <KpiCard
          label="Total Medicines"
          value={stats.total_medicines}
          sub={`${stats.total_units} units in stock`}
          icon={<Package className="w-5 h-5 text-teal-700" />}
          accent="bg-teal-50"
        />
        <KpiCard
          label="Inventory Value"
          value={formatINR(stats.inventory_value)}
          sub="Active catalog valuation"
          icon={<IndianRupee className="w-5 h-5 text-sky-700" />}
          accent="bg-sky-50"
        />
        <KpiCard
          label="Low Stock Alerts"
          value={stats.low_stock_count}
          sub="At or below reorder level"
          icon={<AlertTriangle className="w-5 h-5 text-amber-600" />}
          accent="bg-amber-50"
          highlight={stats.low_stock_count > 0 ? 'text-amber-600' : 'text-emerald-600'}
        />
        <KpiCard
          label="Expiry Alerts"
          value={stats.expiry_alert_count}
          sub="Expired or within 30 days"
          icon={<CalendarClock className="w-5 h-5 text-rose-600" />}
          accent="bg-rose-50"
          highlight={stats.expiry_alert_count > 0 ? 'text-rose-600' : 'text-emerald-600'}
        />
        <KpiCard
          label="Prescriptions"
          value={stats.total_prescriptions}
          sub={`Dispensed: ${formatINR(stats.total_revenue)}`}
          icon={<ClipboardList className="w-5 h-5 text-emerald-700" />}
          accent="bg-emerald-50"
        />
      </div>

      {/* Alert Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <h2 className="font-bold text-slate-900 text-sm">Low Stock Alerts</h2>
            </div>
            <button onClick={() => onNavigate('medicines', { filter: 'low_stock' })} className="text-xs font-semibold text-teal-700 hover:underline flex items-center gap-1 cursor-pointer">
              Manage <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {low_stock.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">All medicines are sufficiently stocked.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="text-left px-4 py-2.5">Medicine</th>
                    <th className="text-right px-4 py-2.5">Stock</th>
                    <th className="text-right px-4 py-2.5">Reorder</th>
                    <th className="text-left px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {low_stock.map((m) => {
                    const st = getMedicineStatus(m);
                    return (
                      <tr key={m.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-slate-900">{m.name}</div>
                          <div className="text-xs text-slate-500">{m.category}</div>
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums font-medium">{m.quantity}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-slate-500">{m.reorder_level}</td>
                        <td className="px-4 py-2.5"><Badge tone={st.stock.tone}>{st.stock.label}</Badge></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-rose-600" />
              <h2 className="font-bold text-slate-900 text-sm">Expiry Notifications (Next 30 Days)</h2>
            </div>
            <button onClick={() => onNavigate('medicines', { filter: 'expiring' })} className="text-xs font-semibold text-teal-700 hover:underline flex items-center gap-1 cursor-pointer">
              Inspect <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {expiring.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">No medicines are expired or expiring soon.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="text-left px-4 py-2.5">Medicine</th>
                    <th className="text-left px-4 py-2.5">Expiry</th>
                    <th className="text-right px-4 py-2.5">Qty</th>
                    <th className="text-left px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {expiring.map((m) => {
                    const st = getMedicineStatus(m);
                    return (
                      <tr key={m.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-slate-900">{m.name}</div>
                          <div className="text-xs text-slate-500">{m.manufacturer}</div>
                        </td>
                        <td className="px-4 py-2.5 tabular-nums text-slate-700">{m.expiry_date}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{m.quantity}</td>
                        <td className="px-4 py-2.5"><Badge tone={st.expiry.tone}>{st.expiry.label}</Badge></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Category Valuation Bar Chart + Recent Prescriptions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white rounded-xl border border-slate-200 shadow-xs p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-slate-900 text-sm">Inventory Valuation by Category</h2>
            <button onClick={() => onNavigate('reports')} className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer">
              Full Report
            </button>
          </div>
          <div className="space-y-3">
            {categories.map((cat) => {
              const pct = Math.max(6, Math.round((Number(cat.valuation) / maxValuation) * 100));
              return (
                <div key={cat.category}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-700">{cat.category} ({cat.total_units} units)</span>
                    <span className="tabular-nums font-semibold text-slate-900">{formatINR(cat.valuation)}</span>
                  </div>
                  <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-teal-600 rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="font-bold text-slate-900 text-sm">Recent Prescriptions</h2>
            <button onClick={() => onNavigate('prescriptions')} className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer">
              View All
            </button>
          </div>
          {recent_prescriptions.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">No prescriptions dispensed yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="text-left px-4 py-2.5">Rx #</th>
                    <th className="text-left px-4 py-2.5">Patient</th>
                    <th className="text-left px-4 py-2.5">Doctor</th>
                    <th className="text-right px-4 py-2.5">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recent_prescriptions.map((rx) => (
                    <tr key={rx.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 tabular-nums text-slate-500">#{rx.id}</td>
                      <td className="px-4 py-2.5 font-semibold text-slate-900">{rx.patient_name}</td>
                      <td className="px-4 py-2.5 text-slate-600">{rx.doctor_name}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums font-semibold text-slate-900">{formatINR(rx.total_amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function KpiCard({ label, value, sub, icon, accent, highlight = 'text-slate-900' }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex items-start justify-between gap-3">
      <div>
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div>
        <div className={`text-2xl font-bold mt-1.5 tabular-nums ${highlight}`}>{value}</div>
        <div className="text-xs text-slate-500 mt-1">{sub}</div>
      </div>
      <div className={`p-2.5 rounded-lg ${accent} shrink-0`}>{icon}</div>
    </div>
  );
}
