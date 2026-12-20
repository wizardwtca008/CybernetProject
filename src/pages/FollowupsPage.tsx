import React, { useCallback, useEffect, useState } from 'react';
import { Plus, CheckCircle2, CalendarClock } from 'lucide-react';
import { api } from '../api';
import type { Followup, FollowupType, Lead, User } from '../types';
import { formatDate, todayDateStr } from '../utils/format';
import { btnPrimaryCls, btnSecondaryCls, EmptyState, FormField, inputCls, Modal } from '../components/UI';

type TabKey = 'today' | 'overdue' | 'upcoming' | 'completed' | 'all';

export function FollowupsPage({
  users,
  onOpenLead,
  onNotify,
}: {
  users: User[];
  onOpenLead: (id: string) => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [items, setItems] = useState<Followup[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [tab, setTab] = useState<TabKey>('today');
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [reschedule, setReschedule] = useState<Followup | null>(null);
  const [completeTarget, setCompleteTarget] = useState<Followup | null>(null);
  const [outcomeNotes, setOutcomeNotes] = useState('');
  const [form, setForm] = useState({
    leadId: '',
    followupDate: todayDateStr(),
    followupTime: '11:00',
    type: 'First Call' as FollowupType,
    remarks: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [flwRes, leadRes] = await Promise.all([
        api<{ followups: Followup[] }>('/api/followups'),
        api<{ leads: Lead[] }>('/api/leads'),
      ]);
      setItems(flwRes.followups);
      setLeads(leadRes.leads);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to load follow-ups.');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void load();
  }, [load]);

  const today = todayDateStr();
  const counts = {
    today: items.filter((f) => f.status === 'Pending' && f.followupDate === today).length,
    overdue: items.filter((f) => f.status === 'Pending' && f.followupDate < today).length,
    upcoming: items.filter((f) => f.status === 'Pending' && f.followupDate > today).length,
    completed: items.filter((f) => f.status === 'Completed').length,
    all: items.length,
  };

  const visible = items.filter((f) => {
    if (tab === 'today') return f.status === 'Pending' && f.followupDate === today;
    if (tab === 'overdue') return f.status === 'Pending' && f.followupDate < today;
    if (tab === 'upcoming') return f.status === 'Pending' && f.followupDate > today;
    if (tab === 'completed') return f.status === 'Completed';
    return true;
  });

  async function addFollowup(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api('/api/followups', { method: 'POST', body: JSON.stringify(form) });
      setShowAdd(false);
      onNotify('success', 'Follow-up scheduled.');
      await load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to add follow-up.');
    }
  }

  async function saveReschedule(e: React.FormEvent) {
    e.preventDefault();
    if (!reschedule) return;
    try {
      await api(`/api/followups/${reschedule.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          followupDate: reschedule.followupDate,
          followupTime: reschedule.followupTime,
          remarks: reschedule.remarks,
          status: 'Pending',
        }),
      });
      setReschedule(null);
      onNotify('success', 'Follow-up rescheduled.');
      await load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Reschedule failed.');
    }
  }

  async function markComplete(e: React.FormEvent) {
    e.preventDefault();
    if (!completeTarget) return;
    try {
      await api(`/api/followups/${completeTarget.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'Completed', outcomeNotes }),
      });
      setCompleteTarget(null);
      setOutcomeNotes('');
      onNotify('success', 'Follow-up marked completed.');
      await load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Update failed.');
    }
  }

  const userName = (id: string) => users.find((u) => u.id === id)?.name || '—';

  const tabs: { key: TabKey; label: string; warn?: boolean }[] = [
    { key: 'today', label: `Today (${counts.today})` },
    { key: 'overdue', label: `Overdue (${counts.overdue})`, warn: counts.overdue > 0 },
    { key: 'upcoming', label: `Upcoming (${counts.upcoming})` },
    { key: 'completed', label: `Completed (${counts.completed})` },
    { key: 'all', label: `All (${counts.all})` },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Follow-up Management</h1>
          <p className="text-xs text-slate-500">Stay on top of calls, proposal discussions, meetings, and overdue reminders.</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setForm({ leadId: leads[0]?.id || '', followupDate: today, followupTime: '11:00', type: 'First Call', remarks: '' });
            setShowAdd(true);
          }}
          className={btnPrimaryCls}
        >
          <Plus className="h-3.5 w-3.5" /> Add Follow-up
        </button>
      </div>

      {/* Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === t.key
                ? 'bg-white text-slate-900 shadow-xs'
                : t.warn
                  ? 'text-rose-700 hover:bg-white/50'
                  : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {loading ? (
          <div className="p-8 space-y-3">
            {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-10 animate-pulse rounded bg-slate-100" />)}
          </div>
        ) : visible.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No follow-ups in this view"
              description="Schedule a follow-up call or WhatsApp reminder for any active lead."
              actionLabel="Add Follow-up"
              onAction={() => setShowAdd(true)}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Date &amp; Time</th>
                  <th className="px-4 py-3 font-semibold">Business &amp; Owner</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold">Remarks / Outcome</th>
                  <th className="px-4 py-3 font-semibold">Assigned</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.map((f) => {
                  const isOverdue = f.status === 'Pending' && f.followupDate < today;
                  return (
                    <tr key={f.id} className="hover:bg-slate-50">
                      <td className={`px-4 py-3 font-mono tabular-nums ${isOverdue ? 'font-semibold text-rose-700' : 'text-slate-700'}`}>
                        <div>{formatDate(f.followupDate)}</div>
                        <div className="text-[11px]">{f.followupTime}{isOverdue ? ' · Overdue' : ''}</div>
                      </td>
                      <td className="px-4 py-3">
                        <button type="button" onClick={() => onOpenLead(f.leadId)} className="font-semibold text-slate-900 hover:text-blue-700">
                          {f.businessName}
                        </button>
                        <div className="text-[11px] text-slate-500">{f.ownerName}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{f.type}</td>
                      <td className="px-4 py-3 text-slate-600 max-w-xs truncate">
                        {f.remarks || '—'}
                        {f.outcomeNotes && <div className="text-[11px] text-emerald-700">Outcome: {f.outcomeNotes}</div>}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{userName(f.assignedTo)}</td>
                      <td className="px-4 py-3 font-medium">
                        <span className={f.status === 'Completed' ? 'text-emerald-700' : isOverdue ? 'text-rose-700' : 'text-amber-700'}>
                          {f.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {f.status === 'Pending' && (
                          <div className="inline-flex items-center gap-1.5">
                            <button type="button" onClick={() => setReschedule({ ...f })} className="rounded border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50">
                              <CalendarClock className="inline h-3 w-3 mr-1" />Reschedule
                            </button>
                            <button type="button" onClick={() => { setCompleteTarget(f); setOutcomeNotes(''); }} className="rounded bg-emerald-700 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-emerald-800">
                              <CheckCircle2 className="inline h-3 w-3 mr-1" />Complete
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={showAdd}
        onClose={() => setShowAdd(false)}
        title="Schedule Follow-up"
        maxWidth="max-w-md"
        footer={
          <>
            <button type="button" onClick={() => setShowAdd(false)} className={btnSecondaryCls}>Cancel</button>
            <button type="submit" form="add-flw-form" className={btnPrimaryCls}>Save Follow-up</button>
          </>
        }
      >
        <form id="add-flw-form" onSubmit={addFollowup} className="space-y-4">
          <FormField label="Select Lead" required>
            <select required value={form.leadId} onChange={(e) => setForm({ ...form, leadId: e.target.value })} className={inputCls}>
              <option value="">Choose lead...</option>
              {leads.map((l) => <option key={l.id} value={l.id}>{l.businessName} ({l.ownerName})</option>)}
            </select>
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Date" required><input type="date" required value={form.followupDate} onChange={(e) => setForm({ ...form, followupDate: e.target.value })} className={inputCls} /></FormField>
            <FormField label="Time" required><input type="time" required value={form.followupTime} onChange={(e) => setForm({ ...form, followupTime: e.target.value })} className={inputCls} /></FormField>
          </div>
          <FormField label="Type">
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as FollowupType })} className={inputCls}>
              {['First Call', 'WhatsApp Follow-up', 'Proposal Discussion', 'Price Discussion', 'Client Meeting', 'Final Follow-up'].map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </FormField>
          <FormField label="Remarks"><textarea rows={3} value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} className={inputCls} /></FormField>
        </form>
      </Modal>

      <Modal
        open={Boolean(reschedule)}
        onClose={() => setReschedule(null)}
        title={`Reschedule · ${reschedule?.businessName || ''}`}
        maxWidth="max-w-md"
        footer={
          <>
            <button type="button" onClick={() => setReschedule(null)} className={btnSecondaryCls}>Cancel</button>
            <button type="submit" form="resch-form" className={btnPrimaryCls}>Save New Date</button>
          </>
        }
      >
        {reschedule && (
          <form id="resch-form" onSubmit={saveReschedule} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <FormField label="New Date" required><input type="date" required value={reschedule.followupDate} onChange={(e) => setReschedule({ ...reschedule, followupDate: e.target.value })} className={inputCls} /></FormField>
              <FormField label="New Time" required><input type="time" required value={reschedule.followupTime} onChange={(e) => setReschedule({ ...reschedule, followupTime: e.target.value })} className={inputCls} /></FormField>
            </div>
            <FormField label="Remarks"><textarea rows={3} value={reschedule.remarks} onChange={(e) => setReschedule({ ...reschedule, remarks: e.target.value })} className={inputCls} /></FormField>
          </form>
        )}
      </Modal>

      <Modal
        open={Boolean(completeTarget)}
        onClose={() => setCompleteTarget(null)}
        title={`Complete Follow-up · ${completeTarget?.businessName || ''}`}
        maxWidth="max-w-md"
        footer={
          <>
            <button type="button" onClick={() => setCompleteTarget(null)} className={btnSecondaryCls}>Cancel</button>
            <button type="submit" form="comp-form" className={btnPrimaryCls}>Mark Completed</button>
          </>
        }
      >
        <form id="comp-form" onSubmit={markComplete} className="space-y-4">
          <FormField label="Outcome Notes">
            <textarea rows={3} value={outcomeNotes} onChange={(e) => setOutcomeNotes(e.target.value)} placeholder="Summarize client feedback or next steps..." className={inputCls} />
          </FormField>
        </form>
      </Modal>
    </div>
  );
}
