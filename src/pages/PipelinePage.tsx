import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { LEAD_STAGES, type Lead, type LeadStatus, type User } from '../types';
import { formatDate } from '../utils/format';

export function PipelinePage({
  users,
  onOpenLead,
  onNotify,
}: {
  users: User[];
  onOpenLead: (id: string) => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [dragId, setDragId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api<{ leads: Lead[] }>('/api/leads');
      setLeads(res.leads);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to load pipeline.');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void load();
  }, [load]);

  async function moveStage(leadId: string, newStage: LeadStatus) {
    const target = leads.find((l) => l.id === leadId);
    if (!target || target.status === newStage) return;
    setLeads((prev) =>
      prev.map((l) => (l.id === leadId ? { ...l, status: newStage, stageEnteredAt: new Date().toISOString() } : l))
    );
    try {
      await api(`/api/leads/${leadId}`, {
        method: 'PUT',
        body: JSON.stringify({ status: newStage }),
      });
      onNotify('success', `Moved "${target.businessName}" to ${newStage}.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to move lead.');
      void load();
    }
  }

  const userName = (id?: string) => users.find((u) => u.id === id)?.name.split(' ')[0] || 'Unassigned';

  if (loading) {
    return <div className="h-96 animate-pulse rounded-lg border border-slate-200 bg-white" />;
  }

  const total = leads.length || 1;
  const converted = leads.filter((l) => l.status === 'Converted').length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Lead Pipeline</h1>
          <p className="text-xs text-slate-500">
            Drag cards across columns or use the stage selector to update status. Conversion rate: <strong className="font-mono text-emerald-700">{Math.round((converted / total) * 100)}%</strong> ({converted}/{leads.length}).
          </p>
        </div>
      </div>

      <div className="flex gap-3 overflow-x-auto pb-4">
        {LEAD_STAGES.map((stage) => {
          const cards = leads.filter((l) => l.status === stage);
          return (
            <div
              key={stage}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (dragId) void moveStage(dragId, stage);
                setDragId(null);
              }}
              className="flex w-64 shrink-0 flex-col rounded-lg border border-slate-200 bg-slate-100/70"
            >
              <div className="flex items-center justify-between border-b border-slate-200 bg-white px-3 py-2.5 rounded-t-lg">
                <h2 className="truncate text-xs font-semibold text-slate-800">{stage}</h2>
                <span className="font-mono text-xs font-medium text-slate-500 tabular-nums">{cards.length}</span>
              </div>

              <div className="flex-1 space-y-2.5 p-2.5 min-h-[260px]">
                {cards.length === 0 ? (
                  <div className="rounded border border-dashed border-slate-300 px-2 py-6 text-center text-[11px] text-slate-400">
                    Drop leads here
                  </div>
                ) : (
                  cards.map((l) => (
                    <div
                      key={l.id}
                      draggable
                      onDragStart={() => setDragId(l.id)}
                      className="cursor-grab rounded-md border border-slate-200 bg-white p-3 shadow-xs transition-colors hover:border-blue-300 active:cursor-grabbing"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenLead(l.id)}
                        className="text-left text-xs font-semibold text-slate-900 hover:text-blue-700 leading-snug"
                      >
                        {l.businessName}
                      </button>
                      <div className="mt-1 text-[11px] text-slate-500 truncate">
                        {l.ownerName} · {l.city}
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400 font-mono">
                        <span>{userName(l.assignedTo)}</span>
                        <span>In stage {formatDate(l.stageEnteredAt)}</span>
                      </div>
                      <select
                        value={l.status}
                        onChange={(e) => void moveStage(l.id, e.target.value as LeadStatus)}
                        className="mt-2 w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-700"
                        aria-label={`Change stage for ${l.businessName}`}
                      >
                        {LEAD_STAGES.map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
