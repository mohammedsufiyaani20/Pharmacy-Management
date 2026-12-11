import { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Pill,
  ClipboardPlus,
  BarChart3,
  Users,
  LogOut,
  Database,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  fetchDashboard,
  fetchMedicines,
  fetchPrescriptions,
  fetchUsers,
  getBackendLabel,
  getSession,
  logout,
} from './lib/dataService';
import { LoginView } from './components/LoginView';
import { DashboardView } from './components/DashboardView';
import { MedicinesView } from './components/MedicinesView';
import { PrescriptionsView } from './components/PrescriptionsView';
import { ReportsView } from './components/ReportsView';
import { UsersView } from './components/UsersView';

export function App() {
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [modeLabel, setModeLabel] = useState('');
  const [tab, setTab] = useState('dashboard');
  const [medFilter, setMedFilter] = useState('all');

  const [dashboard, setDashboard] = useState(null);
  const [medicines, setMedicines] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [users, setUsers] = useState([]);
  const [toast, setToast] = useState(null);
  const [logoutModal, setLogoutModal] = useState(false);

  const notify = useCallback((type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const loadAll = useCallback(async (activeUser) => {
    if (!activeUser) return;
    const [d, m, rx] = await Promise.all([
      fetchDashboard(),
      fetchMedicines(),
      fetchPrescriptions(),
    ]);
    setDashboard(d);
    setMedicines(m);
    setPrescriptions(rx);
    if (activeUser.role === 'admin') {
      const u = await fetchUsers();
      setUsers(u);
    } else {
      setUsers([]);
    }
    setModeLabel(getBackendLabel());
  }, []);

  useEffect(() => {
    getSession()
      .then(async (res) => {
        setUser(res.user);
        setModeLabel(res.mode);
        if (res.user) {
          await loadAll(res.user);
        }
      })
      .finally(() => setAuthChecked(true));
  }, [loadAll]);

  async function handleLoginSuccess(res) {
    setUser(res.user);
    setModeLabel(res.mode);
    setTab('dashboard');
    await loadAll(res.user);
    notify('success', `Welcome back, ${res.user.full_name}!`);
  }

  async function confirmLogout() {
    await logout();
    setLogoutModal(false);
    setUser(null);
    setDashboard(null);
    setMedicines([]);
    setPrescriptions([]);
    setUsers([]);
  }

  function navigate(nextTab, opts = {}) {
    if (opts.filter) setMedFilter(opts.filter);
    else if (nextTab === 'medicines') setMedFilter('all');
    setTab(nextTab);
  }

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500 text-sm">
        Initializing PharmaCare DBMS...
      </div>
    );
  }

  if (!user) {
    return <LoginView onSuccess={handleLoginSuccess} />;
  }

  const alertCount = (dashboard?.stats?.low_stock_count || 0) + (dashboard?.stats?.expiry_alert_count || 0);

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, badge: alertCount > 0 ? alertCount : null },
    { id: 'medicines', label: 'Medicines', icon: Pill },
    { id: 'prescriptions', label: 'Prescriptions', icon: ClipboardPlus },
    { id: 'reports', label: 'Reports & CSV', icon: BarChart3 },
    ...(user.role === 'admin' ? [{ id: 'users', label: 'User Management', icon: Users }] : []),
  ];

  const pageTitles = {
    dashboard: 'Pharmacy Dashboard',
    medicines: 'Medicines Inventory',
    prescriptions: 'Prescriptions & Dispensing',
    reports: 'Reports & Data Extraction',
    users: 'User Management (RBAC)',
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50">
      {/* Sidebar */}
      <aside className="w-full md:w-64 bg-slate-950 text-slate-300 flex flex-col shrink-0 no-print">
        <div className="px-5 py-5 border-b border-white/10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-600 text-white font-bold flex items-center justify-center text-lg shadow-md">
            Rx
          </div>
          <div>
            <div className="text-white font-bold text-sm leading-tight">PharmaCare DBMS</div>
            <div className="text-[11px] text-slate-400">React + PHP/MySQL Suite</div>
          </div>
        </div>

        <nav className="p-3 flex md:flex-col gap-1 overflow-x-auto flex-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-medium transition cursor-pointer whitespace-nowrap ${
                  active ? 'bg-teal-600 text-white shadow-sm' : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </span>
                {item.badge !== null && item.badge !== undefined && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-500 text-white">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3">
          <div className="flex items-center gap-2 text-[11px] text-teal-300 bg-teal-950/70 border border-teal-800/60 px-2.5 py-1.5 rounded-lg">
            <Database className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{modeLabel}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-white truncate">{user.full_name}</div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">{user.role}</div>
            </div>
            <button
              type="button"
              onClick={() => setLogoutModal(true)}
              className="p-2 rounded-lg bg-white/10 hover:bg-rose-600 text-white transition cursor-pointer"
              title="Logout"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4 no-print">
          <h1 className="text-lg font-bold text-slate-900">{pageTitles[tab]}</h1>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('prescriptions')}
              className="px-3.5 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
            >
              + New Prescription
            </button>
          </div>
        </header>

        <main className="p-6 max-w-7xl w-full mx-auto flex-1">
          {toast && (
            <div
              className={`mb-5 flex items-center gap-2.5 px-4 py-3 rounded-xl border text-sm font-medium shadow-xs ${
                toast.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
              {toast.message}
            </div>
          )}

          {tab === 'dashboard' && <DashboardView data={dashboard} onNavigate={navigate} />}
          {tab === 'medicines' && (
            <MedicinesView
              medicines={medicines}
              userRole={user.role}
              initialFilter={medFilter}
              onRefresh={() => loadAll(user)}
              notify={notify}
            />
          )}
          {tab === 'prescriptions' && (
            <PrescriptionsView
              prescriptions={prescriptions}
              medicines={medicines}
              onRefresh={() => loadAll(user)}
              notify={notify}
            />
          )}
          {tab === 'reports' && <ReportsView medicines={medicines} prescriptions={prescriptions} notify={notify} />}
          {tab === 'users' && user.role === 'admin' && (
            <UsersView users={users} currentUser={user} onRefresh={() => loadAll(user)} notify={notify} />
          )}
        </main>
      </div>

      {/* Logout Modal */}
      {logoutModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl p-6 max-w-sm w-full text-center border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900">Are you sure you want to logout?</h3>
            <p className="text-sm text-slate-500 mt-1">Your current session will be closed safely.</p>
            <div className="mt-5 flex justify-center gap-2.5">
              <button
                type="button"
                onClick={confirmLogout}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer"
              >
                Logout
              </button>
              <button
                type="button"
                onClick={() => setLogoutModal(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
