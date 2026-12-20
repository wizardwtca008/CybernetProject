import React, { useState } from 'react';
import { Plus, Edit3, Power } from 'lucide-react';
import { api } from '../api';
import type { User, UserRole } from '../types';
import { formatINR } from '../utils/format';
import { btnPrimaryCls, btnSecondaryCls, FormField, inputCls, Modal } from '../components/UI';

type UserWithStats = User & {
  stats?: { leadsCount: number; proposalsCount: number; convertedCount: number; revenue: number };
};

export function EmployeesPage({
  currentUser,
  users,
  onRefresh,
  onNotify,
}: {
  currentUser: User;
  users: UserWithStats[];
  onRefresh: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [editing, setEditing] = useState<(Partial<User> & { password?: string; newPassword?: string }) | null>(null);
  const [saving, setSaving] = useState(false);

  if (currentUser.role !== 'admin') {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        Employee management is restricted to Administrators.
      </div>
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      if (editing.id) {
        await api(`/api/users/${editing.id}`, { method: 'PUT', body: JSON.stringify(editing) });
        onNotify('success', 'Employee updated.');
      } else {
        await api('/api/users', { method: 'POST', body: JSON.stringify(editing) });
        onNotify('success', 'Employee account created.');
      }
      setEditing(null);
      await onRefresh();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(u: User) {
    if (u.id === currentUser.id) {
      onNotify('error', 'You cannot deactivate your own admin account.');
      return;
    }
    try {
      await api(`/api/users/${u.id}`, { method: 'PUT', body: JSON.stringify({ active: !u.active }) });
      onNotify('success', `${u.name} ${u.active ? 'deactivated' : 'activated'}.`);
      await onRefresh();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Action failed.');
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Employees &amp; Roles</h1>
          <p className="text-xs text-slate-500">Create, edit, deactivate sales executives, and review individual CRM performance.</p>
        </div>
        <button
          type="button"
          onClick={() => setEditing({ name: '', email: '', mobile: '', role: 'employee', designation: 'Sales Executive', password: '', active: true })}
          className={btnPrimaryCls}
        >
          <Plus className="h-3.5 w-3.5" /> Add Employee
        </button>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Name &amp; Designation</th>
                <th className="px-4 py-3 font-semibold">Contact</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 text-right font-semibold">Leads</th>
                <th className="px-4 py-3 text-right font-semibold">Proposals</th>
                <th className="px-4 py-3 text-right font-semibold">Converted</th>
                <th className="px-4 py-3 text-right font-semibold">Sales</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{u.name}</div>
                    <div className="text-[11px] text-slate-500">{u.designation}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-slate-700">{u.email}</div>
                    <div className="font-mono text-[11px] text-slate-500">{u.mobile}</div>
                  </td>
                  <td className="px-4 py-3 capitalize font-medium text-slate-700">{u.role}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{u.stats?.leadsCount ?? 0}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{u.stats?.proposalsCount ?? 0}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-700 font-medium">{u.stats?.convertedCount ?? 0}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-slate-900">{formatINR(u.stats?.revenue ?? 0)}</td>
                  <td className="px-4 py-3 font-medium">
                    <span className={u.active ? 'text-emerald-700' : 'text-slate-400'}>{u.active ? 'Active' : 'Inactive'}</span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={() => setEditing({ ...u, newPassword: '' })} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-700" title="Edit">
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" onClick={() => void toggleActive(u)} className="rounded p-1.5 text-slate-500 hover:bg-slate-100" title={u.active ? 'Deactivate' : 'Activate'}>
                      <Power className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?.id ? `Edit Employee · ${editing.name}` : 'Add Employee Account'}
        maxWidth="max-w-lg"
        footer={
          <>
            <button type="button" onClick={() => setEditing(null)} className={btnSecondaryCls}>Cancel</button>
            <button type="submit" form="emp-form" disabled={saving} className={btnPrimaryCls}>{saving ? 'Saving...' : 'Save Account'}</button>
          </>
        }
      >
        {editing && (
          <form id="emp-form" onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Full Name" required><input required value={editing.name || ''} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className={inputCls} /></FormField>
              <FormField label="Designation"><input value={editing.designation || ''} onChange={(e) => setEditing({ ...editing, designation: e.target.value })} className={inputCls} /></FormField>
              <FormField label="Email" required><input type="email" required disabled={Boolean(editing.id)} value={editing.email || ''} onChange={(e) => setEditing({ ...editing, email: e.target.value })} className={inputCls} /></FormField>
              <FormField label="Mobile" required><input required value={editing.mobile || ''} onChange={(e) => setEditing({ ...editing, mobile: e.target.value })} className={`${inputCls} font-mono`} /></FormField>
              <FormField label="Role">
                <select value={editing.role || 'employee'} onChange={(e) => setEditing({ ...editing, role: e.target.value as UserRole })} className={inputCls}>
                  <option value="employee">Employee / Sales Executive</option>
                  <option value="admin">Administrator</option>
                </select>
              </FormField>
              <FormField label={editing.id ? 'Reset Password (optional)' : 'Initial Password'} required={!editing.id}>
                <input
                  type="password"
                  required={!editing.id}
                  minLength={6}
                  value={editing.id ? editing.newPassword || '' : editing.password || ''}
                  onChange={(e) =>
                    editing.id
                      ? setEditing({ ...editing, newPassword: e.target.value })
                      : setEditing({ ...editing, password: e.target.value })
                  }
                  placeholder="Min 6 characters"
                  className={inputCls}
                />
              </FormField>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
