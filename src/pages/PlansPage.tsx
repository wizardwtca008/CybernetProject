import React, { useState } from 'react';
import { Plus, Edit3, Trash2 } from 'lucide-react';
import { api } from '../api';
import type { Service, ServicePlan, User } from '../types';
import { formatINR } from '../utils/format';
import { btnPrimaryCls, btnSecondaryCls, ConfirmDialog, FormField, inputCls, Modal } from '../components/UI';

export function PlansPage({
  user,
  services,
  plans,
  onRefresh,
  onNotify,
}: {
  user: User;
  services: Service[];
  plans: ServicePlan[];
  onRefresh: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [filterServiceId, setFilterServiceId] = useState('');
  const [editing, setEditing] = useState<(Partial<ServicePlan> & { featuresText?: string }) | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ServicePlan | null>(null);
  const [saving, setSaving] = useState(false);

  const isAdmin = user.role === 'admin';
  const filtered = filterServiceId ? plans.filter((p) => p.serviceId === filterServiceId) : plans;
  const serviceName = (id: string) => services.find((s) => s.id === id)?.name || 'Unknown Service';

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    const payload = {
      serviceId: editing.serviceId,
      name: editing.name,
      description: editing.description,
      regularPrice: Number(editing.regularPrice) || 0,
      offerPrice: Number(editing.offerPrice) || 0,
      gstApplicable: editing.gstApplicable !== false,
      gstPercent: Number(editing.gstPercent ?? 18),
      deliveryTimeline: editing.deliveryTimeline,
      validity: editing.validity,
      supportPeriod: editing.supportPeriod,
      features: (editing.featuresText || '').split('\n').map((f) => f.trim()).filter(Boolean),
      active: editing.active !== false,
    };
    try {
      if (editing.id) {
        await api(`/api/plans/${editing.id}`, { method: 'PUT', body: JSON.stringify(payload) });
        onNotify('success', 'Service plan updated.');
      } else {
        await api('/api/plans', { method: 'POST', body: JSON.stringify(payload) });
        onNotify('success', 'Service plan created.');
      }
      setEditing(null);
      await onRefresh();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await api(`/api/plans/${deleteTarget.id}`, { method: 'DELETE' });
      onNotify('success', `Deleted plan ${deleteTarget.name}.`);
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
          <h1 className="text-xl font-semibold text-slate-900">Service Plans &amp; Packages</h1>
          <p className="text-xs text-slate-500">Manage reusable tiers selectable during proposal creation. Custom lead pricing never alters master plans.</p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() =>
              setEditing({
                serviceId: services[0]?.id || '',
                name: '',
                description: '',
                regularPrice: 6999,
                offerPrice: 4999,
                gstApplicable: true,
                gstPercent: 18,
                deliveryTimeline: '5–7 working days',
                validity: 'One-time setup',
                supportPeriod: '30 days support',
                featuresText: '',
                active: true,
              })
            }
            className={btnPrimaryCls}
          >
            <Plus className="h-3.5 w-3.5" /> Add Plan
          </button>
        )}
      </div>

      <div className="max-w-sm">
        <select value={filterServiceId} onChange={(e) => setFilterServiceId(e.target.value)} className={inputCls}>
          <option value="">All Services ({plans.length} plans)</option>
          {services.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Plan &amp; Code</th>
                <th className="px-4 py-3 font-semibold">Service</th>
                <th className="px-4 py-3 font-semibold">Key Features</th>
                <th className="px-4 py-3 text-right font-semibold">Regular</th>
                <th className="px-4 py-3 text-right font-semibold">Offer Price</th>
                <th className="px-4 py-3 font-semibold">Timeline / Support</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                {isAdmin && <th className="px-4 py-3 text-right font-semibold">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 align-top whitespace-nowrap">
                    <div className="font-semibold text-slate-900">{p.name}</div>
                    <div className="font-mono text-[11px] text-slate-400">{p.planCode}</div>
                  </td>
                  <td className="px-4 py-3 align-top text-slate-700">{serviceName(p.serviceId)}</td>
                  <td className="px-4 py-3 align-top text-slate-600 max-w-xs">
                    {p.features.slice(0, 3).join(' · ')}
                    {p.features.length > 3 ? ` (+${p.features.length - 3} more)` : ''}
                  </td>
                  <td className="px-4 py-3 align-top text-right font-mono text-slate-400 line-through tabular-nums whitespace-nowrap">
                    {formatINR(p.regularPrice)}
                  </td>
                  <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                    <div className="font-mono font-semibold text-slate-900 tabular-nums">{formatINR(p.offerPrice)}</div>
                    <div className="text-[10px] text-slate-500">{p.gstApplicable ? `+${p.gstPercent}% GST` : 'No GST'}</div>
                  </td>
                  <td className="px-4 py-3 align-top text-slate-600 whitespace-nowrap">
                    <div>{p.deliveryTimeline}</div>
                    <div className="text-[11px] text-slate-400">{p.supportPeriod}</div>
                  </td>
                  <td className="px-4 py-3 align-top whitespace-nowrap">
                    <span className={p.active ? 'font-medium text-emerald-700' : 'text-slate-400'}>
                      {p.active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  {isAdmin && (
                    <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                      <button type="button" onClick={() => setEditing({ ...p, featuresText: p.features.join('\n') })} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-700" title="Edit Plan">
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" onClick={() => setDeleteTarget(p)} className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-700" title="Delete Plan">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?.id ? `Edit Plan · ${editing.planCode}` : 'Add Service Plan'}
        footer={
          <>
            <button type="button" onClick={() => setEditing(null)} className={btnSecondaryCls}>Cancel</button>
            <button type="submit" form="plan-form" disabled={saving} className={btnPrimaryCls}>{saving ? 'Saving...' : 'Save Plan'}</button>
          </>
        }
      >
        {editing && (
          <form id="plan-form" onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Service" required>
                <select required value={editing.serviceId || ''} onChange={(e) => setEditing({ ...editing, serviceId: e.target.value })} className={inputCls}>
                  {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </FormField>
              <FormField label="Plan Name" required>
                <input required value={editing.name || ''} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="Basic / Standard / Premium" className={inputCls} />
              </FormField>
              <FormField label="Regular Price (INR)" required>
                <input type="number" min={0} required value={editing.regularPrice ?? 0} onChange={(e) => setEditing({ ...editing, regularPrice: Number(e.target.value) })} className={`${inputCls} font-mono`} />
              </FormField>
              <FormField label="Offer Price (INR)" required>
                <input type="number" min={0} required value={editing.offerPrice ?? 0} onChange={(e) => setEditing({ ...editing, offerPrice: Number(e.target.value) })} className={`${inputCls} font-mono`} />
              </FormField>
              <FormField label="GST %">
                <input type="number" min={0} max={28} value={editing.gstPercent ?? 18} onChange={(e) => setEditing({ ...editing, gstPercent: Number(e.target.value) })} className={`${inputCls} font-mono`} />
              </FormField>
              <FormField label="GST Applicable">
                <select value={editing.gstApplicable === false ? 'no' : 'yes'} onChange={(e) => setEditing({ ...editing, gstApplicable: e.target.value === 'yes' })} className={inputCls}>
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                </select>
              </FormField>
              <FormField label="Delivery Timeline">
                <input value={editing.deliveryTimeline || ''} onChange={(e) => setEditing({ ...editing, deliveryTimeline: e.target.value })} className={inputCls} />
              </FormField>
              <FormField label="Validity">
                <input value={editing.validity || ''} onChange={(e) => setEditing({ ...editing, validity: e.target.value })} className={inputCls} />
              </FormField>
              <FormField label="Support Period">
                <input value={editing.supportPeriod || ''} onChange={(e) => setEditing({ ...editing, supportPeriod: e.target.value })} className={inputCls} />
              </FormField>
              <FormField label="Status">
                <select value={editing.active === false ? 'inactive' : 'active'} onChange={(e) => setEditing({ ...editing, active: e.target.value === 'active' })} className={inputCls}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </FormField>
            </div>
            <FormField label="Description">
              <textarea rows={2} value={editing.description || ''} onChange={(e) => setEditing({ ...editing, description: e.target.value })} className={inputCls} />
            </FormField>
            <FormField label="Features Included (one per line)">
              <textarea rows={4} value={editing.featuresText || ''} onChange={(e) => setEditing({ ...editing, featuresText: e.target.value })} className={inputCls} />
            </FormField>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Service Plan"
        message={`Delete "${deleteTarget?.name}"?`}
        confirmLabel="Delete"
        danger
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
