import React, { useEffect, useState } from 'react';
import { Save, Shield } from 'lucide-react';
import { api } from '../api';
import type { AuditLog, CompanySettings, User } from '../types';
import { formatDateTime } from '../utils/format';
import { btnPrimaryCls, FormField, inputCls } from '../components/UI';

export function SettingsPage({
  user,
  settings,
  onSaved,
  onNotify,
}: {
  user: User;
  settings: CompanySettings;
  onSaved: (next: CompanySettings) => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [form, setForm] = useState<CompanySettings>(settings);
  const [saving, setSaving] = useState(false);
  const [logs, setLogs] = useState<AuditLog[]>([]);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  useEffect(() => {
    if (user.role === 'admin') {
      api<{ logs: AuditLog[] }>('/api/audit-logs')
        .then((res) => setLogs(res.logs))
        .catch(() => {});
    }
  }, [user.role]);

  if (user.role !== 'admin') {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        CRM settings can only be modified by Administrators.
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api<{ settings: CompanySettings }>('/api/settings', {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      onSaved(res.settings);
      onNotify('success', 'Company profile & CRM settings saved.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Settings &amp; Company Profile</h1>
          <p className="text-xs text-slate-500">All generated proposals, PDF printouts, and WhatsApp messages use these values dynamically.</p>
        </div>
        <button type="submit" form="settings-form" disabled={saving} className={btnPrimaryCls}>
          <Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>

      <form id="settings-form" onSubmit={handleSubmit} className="space-y-5">
        <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">Company Details</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <FormField label="Company Legal Name" required>
              <input required value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} className={inputCls} />
            </FormField>
            <FormField label="Brand Name" required>
              <input required value={form.brandName} onChange={(e) => setForm({ ...form, brandName: e.target.value })} className={inputCls} />
            </FormField>
            <FormField label="GST Number">
              <input value={form.gstNumber} onChange={(e) => setForm({ ...form, gstNumber: e.target.value })} className={`${inputCls} font-mono`} />
            </FormField>
            <FormField label="Email" required>
              <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputCls} />
            </FormField>
            <FormField label="Mobile Number">
              <input value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} className={`${inputCls} font-mono`} />
            </FormField>
            <FormField label="WhatsApp Number">
              <input value={form.whatsappNumber} onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })} className={`${inputCls} font-mono`} />
            </FormField>
            <FormField label="Website">
              <input value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} className={inputCls} />
            </FormField>
            <FormField label="Logo URL (optional)">
              <input value={form.logoUrl} onChange={(e) => setForm({ ...form, logoUrl: e.target.value })} placeholder="https://..." className={inputCls} />
            </FormField>
            <div className="sm:col-span-2 lg:col-span-3">
              <FormField label="Business Address">
                <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className={inputCls} />
              </FormField>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">CRM &amp; Proposal Defaults</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <FormField label="Proposal Number Prefix">
              <input value={form.proposalPrefix} onChange={(e) => setForm({ ...form, proposalPrefix: e.target.value })} className={`${inputCls} font-mono`} />
            </FormField>
            <FormField label="Default Follow-up Days">
              <input type="number" min={0} value={form.defaultFollowupDays} onChange={(e) => setForm({ ...form, defaultFollowupDays: Number(e.target.value) })} className={`${inputCls} font-mono`} />
            </FormField>
            <FormField label="Proposal Validity (Days)">
              <input type="number" min={1} value={form.defaultProposalValidityDays} onChange={(e) => setForm({ ...form, defaultProposalValidityDays: Number(e.target.value) })} className={`${inputCls} font-mono`} />
            </FormField>
            <FormField label="Default GST (%)">
              <input type="number" min={0} max={28} value={form.defaultTaxPercent} onChange={(e) => setForm({ ...form, defaultTaxPercent: Number(e.target.value) })} className={`${inputCls} font-mono`} />
            </FormField>
          </div>
          <FormField label="Proposal Footer Text">
            <input value={form.proposalFooter} onChange={(e) => setForm({ ...form, proposalFooter: e.target.value })} className={inputCls} />
          </FormField>
          <FormField label="Default Terms & Conditions">
            <textarea rows={5} value={form.termsAndConditions} onChange={(e) => setForm({ ...form, termsAndConditions: e.target.value })} className={`${inputCls} text-xs`} />
          </FormField>
        </div>
      </form>

      {/* Audit Log */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-3.5">
          <Shield className="h-4 w-4 text-slate-500" />
          <h2 className="text-sm font-semibold text-slate-900">Security &amp; Audit Logs</h2>
        </div>
        <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 text-xs">
          {logs.map((l) => (
            <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5">
              <div>
                <span className="font-mono text-[11px] font-medium text-blue-700">{l.action}</span>
                <span className="ml-2 text-slate-700">{l.details}</span>
              </div>
              <div className="font-mono text-[10px] text-slate-400">
                {l.userName} · {formatDateTime(l.createdAt)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
