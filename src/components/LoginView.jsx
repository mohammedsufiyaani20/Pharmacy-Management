import { useState } from 'react';
import { Pill, ShieldCheck, ArrowRight, Lock, User } from 'lucide-react';
import { login } from '../lib/dataService';

export function LoginView({ onSuccess }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await login(username.trim(), password);
      onSuccess(res);
    } catch (err) {
      setError(err.message || 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(u, p) {
    setUsername(u);
    setPassword(p);
    setError('');
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-teal-950 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl grid md:grid-cols-2 bg-white rounded-2xl shadow-2xl overflow-hidden border border-white/10">
        <div className="bg-gradient-to-br from-teal-700 to-emerald-800 text-white p-8 flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-2.5 bg-white/15 backdrop-blur px-3 py-1.5 rounded-full text-xs font-semibold tracking-wide uppercase mb-6">
              <Pill className="w-4 h-4" />
              DBMS Pharmacy Suite
            </div>
            <h1 className="text-3xl font-bold tracking-tight leading-tight">
              PharmaCare Management System
            </h1>
            <p className="mt-3 text-teal-100 text-sm leading-relaxed">
              Centralized digital inventory, atomic prescription dispensing, proactive low-stock &amp; expiry alerts, and role-based access control.
            </p>
          </div>

          <div className="mt-8 space-y-3 text-xs text-teal-50/90">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
              <span>3NF Normalized Schema (Users, Medicines, Prescriptions)</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
              <span>Works live with XAMPP PHP + MySQL &amp; Vercel Cloud</span>
            </div>
          </div>
        </div>

        <div className="p-8 flex flex-col justify-center">
          <h2 className="text-xl font-bold text-slate-900">Sign in to your account</h2>
          <p className="text-sm text-slate-500 mt-1">Enter your pharmacy credentials below.</p>

          {error && (
            <div className="mt-4 rounded-lg bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-700 font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5">Username</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter username"
                  required
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  required
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white font-semibold py-2.5 px-4 rounded-lg text-sm transition cursor-pointer"
            >
              {loading ? 'Signing in...' : 'Sign In'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-200">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Quick Demo Accounts</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => fillDemo('admin', 'admin123')}
                className="text-left p-2.5 rounded-lg border border-slate-200 hover:border-teal-500 hover:bg-teal-50/50 transition cursor-pointer"
              >
                <div className="text-xs font-bold text-slate-800">Admin</div>
                <div className="text-[11px] text-slate-500">admin / admin123</div>
              </button>
              <button
                type="button"
                onClick={() => fillDemo('pharmacist', 'pharma123')}
                className="text-left p-2.5 rounded-lg border border-slate-200 hover:border-teal-500 hover:bg-teal-50/50 transition cursor-pointer"
              >
                <div className="text-xs font-bold text-slate-800">Pharmacist</div>
                <div className="text-[11px] text-slate-500">pharmacist / pharma123</div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
