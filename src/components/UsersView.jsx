import { useState } from 'react';
import { UserPlus, Trash2, KeyRound } from 'lucide-react';
import { Badge } from './Badge';
import { createUser, deleteUser, updateUser } from '../lib/dataService';

export function UsersView({ users, currentUser, onRefresh, notify }) {
  const [form, setForm] = useState({ username: '', full_name: '', role: 'pharmacist', password: '' });
  const [passwords, setPasswords] = useState({});

  async function handleCreate(e) {
    e.preventDefault();
    try {
      await createUser(form);
      notify('success', `User "${form.username}" created.`);
      setForm({ username: '', full_name: '', role: 'pharmacist', password: '' });
      await onRefresh();
    } catch (err) {
      notify('error', err.message);
    }
  }

  async function handleToggleRole(u) {
    const nextRole = u.role === 'admin' ? 'pharmacist' : 'admin';
    try {
      await updateUser({ id: u.id, action: 'role', role: nextRole });
      notify('success', `Updated ${u.username} to ${nextRole}.`);
      await onRefresh();
    } catch (err) {
      notify('error', err.message);
    }
  }

  async function handleResetPassword(u) {
    const pw = passwords[u.id] || '';
    try {
      await updateUser({ id: u.id, action: 'reset_password', new_password: pw });
      notify('success', `Password reset for ${u.username}.`);
      setPasswords((p) => ({ ...p, [u.id]: '' }));
    } catch (err) {
      notify('error', err.message);
    }
  }

  async function handleDelete(u) {
    if (!window.confirm(`Delete user "${u.username}"?`)) return;
    try {
      await deleteUser(u.id);
      notify('success', `Deleted user "${u.username}".`);
      await onRefresh();
    } catch (err) {
      notify('error', err.message);
    }
  }

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
        <h2 className="font-bold text-slate-900 text-sm mb-4">Add User Account (RBAC)</h2>
        <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Username</label>
            <input
              type="text"
              required
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              placeholder="e.g. john_pharma"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name</label>
            <input
              type="text"
              required
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              placeholder="e.g. John Doe"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Role</label>
            <select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
            >
              <option value="pharmacist">Pharmacist</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Password (min 6)</label>
            <input
              type="password"
              minLength={6}
              required
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="••••••"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
          >
            <UserPlus className="w-4 h-4" /> Create User
          </button>
        </form>
      </section>

      <section className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="font-bold text-slate-900 text-sm">Registered Users ({users.length})</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="text-left px-4 py-3">ID</th>
                <th className="text-left px-4 py-3">Username</th>
                <th className="text-left px-4 py-3">Full Name</th>
                <th className="text-left px-4 py-3">Role</th>
                <th className="text-right px-4 py-3">Prescriptions</th>
                <th className="text-right px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 tabular-nums text-slate-500">#{u.id}</td>
                  <td className="px-4 py-3 font-semibold text-slate-900">{u.username}</td>
                  <td className="px-4 py-3 text-slate-700">{u.full_name}</td>
                  <td className="px-4 py-3">
                    <Badge tone={u.role === 'admin' ? 'emerald' : 'slate'}>{u.role}</Badge>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{u.rx_count}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                      {Number(u.id) !== Number(currentUser.id) && (
                        <button
                          type="button"
                          onClick={() => handleToggleRole(u)}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
                        >
                          Make {u.role === 'admin' ? 'Pharmacist' : 'Admin'}
                        </button>
                      )}
                      <div className="inline-flex items-center gap-1">
                        <input
                          type="password"
                          placeholder="New pass"
                          value={passwords[u.id] || ''}
                          onChange={(e) => setPasswords((p) => ({ ...p, [u.id]: e.target.value }))}
                          className="w-24 px-2 py-1 rounded-lg border border-slate-200 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => handleResetPassword(u)}
                          className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                          title="Reset Password"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      {Number(u.id) !== Number(currentUser.id) && (
                        <button
                          type="button"
                          onClick={() => handleDelete(u)}
                          className="p-1.5 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-700 cursor-pointer"
                          title="Delete User"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
