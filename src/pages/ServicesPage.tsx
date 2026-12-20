import React, { useState } from 'react';
import { Plus, Search, Edit3, Trash2, Power } from 'lucide-react';
import { api } from '../api';
import type { Service, User } from '../types';
import { formatINR } from '../utils/format';
import { btnPrimaryCls, btnSecondaryCls, ConfirmDialog, FormField, inputCls, Modal } from '../components/UI';

export function ServicesPage({
  user,
  services,
  onRefresh,
  onNotify,
}: {
  user: User;
  services: Service[];
  onRefresh: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<(Partial<Service> & { featuresText?: string }) | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Service | null>(null);
  const [saving, setSaving] = useState(false);

  const isAdmin = user.role === 'admin';
  const filtered = services.filter(
    (s) =>
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.category.toLowerCase().includes(search.toLowerCase()) ||
      s.serviceCode.toLowerCase().includes(search.toLowerCase())
  );

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    const payload = {
      name: editing.name,
      shortDescription: editing.shortDescription,
      detailedDescription: editing.detailedDescription,
      category: editing.category,
      defaultPrice: Number(editing.defaultPrice) || 0,
      deliveryTimeline: editing.deliveryTimeline,
      features: (editing.featuresText || '').split('\n').map((x) => x.trim()).filter(Boolean),
      active: editing.active !== false,
    };
    try {
      if (editing.id) {
        await api(`/api/services/${editing.id}`, { method: 'PUT', body: JSON.stringify(payload) });
        onNotify('success', 'Service updated.');
      } else {
        await api('/api/services', { method: 'POST', body: JSON.stringify(payload) });
        onNotify('success', 'Service added.');
      }
      setEditing(null);
      await onRefresh();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not save service.');
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(srv: Service) {
    try {
      await api(`/api/services/${srv.id}`, { method: 'PUT', body: JSON.stringify({ active: !srv.active }) });
      onNotify('success', `${srv.name} ${srv.active ? 'deactivated' : 'activated'}.`);
      await onRefresh();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Update failed.');
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await api(`/api/services/${deleteTarget.id}`, { method: 'DELETE' });
      onNotify('success', `Deleted ${deleteTarget.name}.`);
      setDeleteTarget(null);
      await onRefresh();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Delete failed.');
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Services Management</h1>
          <p className="text-xs text-slate-500">{services.length} reusable digital services available for proposals.</p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() =>
              setEditing({ name: '', shortDescription: '', detailedDescription: '', category: 'Local SEO', defaultPrice: 4999, deliveryTimeline: '5–7 working days', featuresText: '', active: true })
            }
            className={btnPrimaryCls}
          >
            <Plus className="h-3.5 w-3.5" /> Add Service
          </button>
        )}
      </div>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search services by name, category, or code..." className={`${inputCls} pl-9`} />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((s) => (
          <div key={s.id} className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5">
            <div>
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                <span className="font-mono">{s.serviceCode} · {s.category}</span>
                <span className={s.active ? 'font-medium text-emerald-700' : 'font-medium text-slate-400'}>
                  {s.active ? 'Active' : 'Inactive'}
                </span>
              </div>
              <h2 className="mt-2 text-sm font-semibold text-slate-900">{s.name}</h2>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">{s.shortDescription}</p>
              <ul className="mt-3 space-y-1 text-xs text-slate-600">
                {s.features.slice(0, 4).map((f) => (
                  <li key={f}>· {f}</li>
                ))}
              </ul>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
              <div>
                <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums">{formatINR(s.defaultPrice)}</div>
                <div className="text-[11px] text-slate-500">{s.deliveryTimeline || 'Timeline on request'}</div>
              </div>
              {isAdmin && (
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => void toggleActive(s)} className="rounded p-1.5 text-slate-500 hover:bg-slate-100" title={s.active ? 'Deactivate' : 'Activate'}>
                    <Power className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => setEditing({ ...s, featuresText: s.features.join('\n') })} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-700" title="Edit">
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => setDeleteTarget(s)} className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-700" title="Delete">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?.id ? `Edit Service · ${editing.serviceCode}` : 'Add Service'}
        footer={
          <>
            <button type="button" onClick={() => setEditing(null)} className={btnSecondaryCls}>Cancel</button>
            <button type="submit" form="srv-form" disabled={saving} className={btnPrimaryCls}>{saving ? 'Saving...' : 'Save Service'}</button>
          </>
        }
      >
        {editing && (
          <form id="srv-form" onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Service Name" required>
                <input required value={editing.name || ''} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className={inputCls} />
              </FormField>
              <FormField label="Category" required>
                <input required value={editing.category || ''} onChange={(e) => setEditing({ ...editing, category: e.target.value })} className={inputCls} />
              </FormField>
              <FormField label="Default Price (INR)" required>
                <input type="number" min={0} required value={editing.defaultPrice ?? 0} onChange={(e) => setEditing({ ...editing, defaultPrice: Number(e.target.value) })} className={`${inputCls} font-mono`} />
              </FormField>
              <FormField label="Delivery Timeline">
                <input value={editing.deliveryTimeline || ''} onChange={(e) => setEditing({ ...editing, deliveryTimeline: e.target.value })} placeholder="5–7 working days" className={inputCls} />
              </FormField>
            </div>
            <FormField label="Short Description">
              <input value={editing.shortDescription || ''} onChange={(e) => setEditing({ ...editing, shortDescription: e.target.value })} className={inputCls} />
            </FormField>
            <FormField label="Detailed Description">
              <textarea rows={3} value={editing.detailedDescription || ''} onChange={(e) => setEditing({ ...editing, detailedDescription: e.target.value })} className={inputCls} />
            </FormField>
            <FormField label="Service Features (one per line)">
              <textarea rows={4} value={editing.featuresText || ''} onChange={(e) => setEditing({ ...editing, featuresText: e.target.value })} className={inputCls} />
            </FormField>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Service"
        message={`Delete "${deleteTarget?.name}"? Existing proposals will retain their historical line items.`}
        confirmLabel="Delete"
        danger
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
