import React, { useState } from 'react';
import { Plus, Edit3, Trash2 } from 'lucide-react';
import { api } from '../api';
import type { ProposalTemplate, User } from '../types';
import { btnPrimaryCls, btnSecondaryCls, ConfirmDialog, FormField, inputCls, Modal } from '../components/UI';

const VARIABLES = [
  '{{business_name}}',
  '{{owner_name}}',
  '{{city}}',
  '{{service_name}}',
  '{{plan_name}}',
  '{{plan_features}}',
  '{{regular_price}}',
  '{{offer_price}}',
  '{{discount}}',
  '{{proposal_link}}',
  '{{employee_name}}',
  '{{employee_mobile}}',
  '{{company_name}}',
];

export function TemplatesPage({
  user,
  templates,
  onRefresh,
  onNotify,
}: {
  user: User;
  templates: ProposalTemplate[];
  onRefresh: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [editing, setEditing] = useState<Partial<ProposalTemplate> | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProposalTemplate | null>(null);
  const [saving, setSaving] = useState(false);
  const isAdmin = user.role === 'admin';

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      if (editing.id) {
        await api(`/api/templates/${editing.id}`, { method: 'PUT', body: JSON.stringify(editing) });
        onNotify('success', 'Template updated.');
      } else {
        await api('/api/templates', { method: 'POST', body: JSON.stringify(editing) });
        onNotify('success', 'Template created.');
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
      await api(`/api/templates/${deleteTarget.id}`, { method: 'DELETE' });
      onNotify('success', 'Template deleted.');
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
          <h1 className="text-xl font-semibold text-slate-900">Proposal Templates (WhatsApp)</h1>
          <p className="text-xs text-slate-500">Create reusable message templates with dynamic variables for personalized Click-to-Chat proposals.</p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() =>
              setEditing({
                name: '',
                category: 'General',
                description: '',
                body: `Hello {{owner_name}},\n\nGreetings from {{company_name}}!\n\nRecommended proposal for *{{business_name}}*:\n{{service_name}} — {{plan_name}}\nSpecial Offer: {{offer_price}}\n\nReview full proposal: {{proposal_link}}\n\nRegards,\n{{employee_name}}`,
                isDefault: false,
                active: true,
              })
            }
            className={btnPrimaryCls}
          >
            <Plus className="h-3.5 w-3.5" /> New Template
          </button>
        )}
      </div>

      <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
        <span className="font-semibold text-slate-800 mr-2">Supported Variables:</span>
        {VARIABLES.map((v, i) => (
          <span key={v}>
            <code className="font-mono text-[11px] text-blue-700">{v}</code>
            {i < VARIABLES.length - 1 ? <span className="mx-1.5 text-slate-300">·</span> : null}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {templates.map((t) => (
          <div key={t.id} className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900">{t.name}</h2>
                <span className="text-xs text-slate-500">
                  {t.category}{t.isDefault ? ' · Default' : ''}
                </span>
              </div>
              {t.description && <p className="mt-1 text-xs text-slate-500">{t.description}</p>}
              <pre className="mt-3 whitespace-pre-wrap rounded-md border border-slate-200 bg-slate-50 p-3 font-sans text-xs text-slate-700 leading-relaxed max-h-60 overflow-y-auto">
                {t.body}
              </pre>
            </div>
            {isAdmin && (
              <div className="mt-4 flex items-center justify-end gap-1 border-t border-slate-100 pt-3">
                <button type="button" onClick={() => setEditing(t)} className={btnSecondaryCls}>
                  <Edit3 className="h-3.5 w-3.5" /> Edit
                </button>
                <button type="button" onClick={() => setDeleteTarget(t)} className="rounded-md p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-700" title="Delete Template">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?.id ? `Edit Template · ${editing.name}` : 'Create WhatsApp Template'}
        maxWidth="max-w-2xl"
        footer={
          <>
            <button type="button" onClick={() => setEditing(null)} className={btnSecondaryCls}>Cancel</button>
            <button type="submit" form="tpl-form" disabled={saving} className={btnPrimaryCls}>{saving ? 'Saving...' : 'Save Template'}</button>
          </>
        }
      >
        {editing && (
          <form id="tpl-form" onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Template Name" required>
                <input required value={editing.name || ''} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className={inputCls} />
              </FormField>
              <FormField label="Category">
                <input value={editing.category || ''} onChange={(e) => setEditing({ ...editing, category: e.target.value })} className={inputCls} />
              </FormField>
            </div>
            <FormField label="Description">
              <input value={editing.description || ''} onChange={(e) => setEditing({ ...editing, description: e.target.value })} className={inputCls} />
            </FormField>
            <div>
              <span className="block text-xs font-medium text-slate-700 mb-1.5">Click to Insert Variable</span>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {VARIABLES.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setEditing({ ...editing, body: `${editing.body || ''}${v}` })}
                    className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[10px] text-blue-700 hover:bg-blue-50"
                  >
                    {v}
                  </button>
                ))}
              </div>
              <textarea required rows={10} value={editing.body || ''} onChange={(e) => setEditing({ ...editing, body: e.target.value })} className={`${inputCls} font-mono text-xs`} />
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-slate-700">
              <input type="checkbox" checked={Boolean(editing.isDefault)} onChange={(e) => setEditing({ ...editing, isDefault: e.target.checked })} className="rounded border-slate-300" />
              Set as default WhatsApp proposal template
            </label>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Template"
        message={`Delete template "${deleteTarget?.name}"?`}
        confirmLabel="Delete"
        danger
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
