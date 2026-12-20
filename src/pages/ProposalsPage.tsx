import { useCallback, useEffect, useState } from 'react';
import { Plus, Eye, Edit3, Copy, MessageCircle, Search, History } from 'lucide-react';
import { api } from '../api';
import type { Proposal, User } from '../types';
import { formatDate, formatINR, getProposalStatusColor, getWaStatusColor } from '../utils/format';
import { btnPrimaryCls, EmptyState, inputCls } from '../components/UI';

export function ProposalsPage({
  users,
  onNewProposal,
  onViewProposal,
  onEditProposal,
  onOpenWhatsApp,
  onOpenLead,
  onNotify,
}: {
  users: User[];
  onNewProposal: () => void;
  onViewProposal: (p: Proposal) => void;
  onEditProposal: (p: Proposal) => void;
  onOpenWhatsApp: (p: Proposal) => void;
  onOpenLead: (leadId: string) => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api<{ proposals: Proposal[] }>('/api/proposals');
      setProposals(res.proposals);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to load proposals.');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void load();
  }, [load]);

  async function duplicate(p: Proposal) {
    try {
      await api(`/api/proposals/${p.id}/duplicate`, { method: 'POST' });
      onNotify('success', `Duplicated ${p.proposalCode} as a new draft.`);
      await load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not duplicate proposal.');
    }
  }

  const userName = (id: string) => users.find((u) => u.id === id)?.name || '—';

  const filtered = proposals.filter((p) => {
    const matchQ =
      !q ||
      p.proposalCode.toLowerCase().includes(q.toLowerCase()) ||
      p.businessName.toLowerCase().includes(q.toLowerCase()) ||
      p.ownerName.toLowerCase().includes(q.toLowerCase()) ||
      p.whatsappNumber.includes(q);
    const matchSt = !statusFilter || p.status === statusFilter;
    return matchQ && matchSt;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Proposal History</h1>
          <p className="text-xs text-slate-500">{proposals.length} proposal(s) · Edits to already-sent proposals preserve prior versions.</p>
        </div>
        <button type="button" onClick={onNewProposal} className={btnPrimaryCls}>
          <Plus className="h-3.5 w-3.5" /> New Proposal
        </button>
      </div>

      <div className="flex flex-wrap gap-2.5">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search Proposal ID, business, owner, or WhatsApp..." className={`${inputCls} pl-9`} />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={`${inputCls} w-auto`}>
          <option value="">All Statuses</option>
          {['Draft', 'Generated', 'Sent', 'Viewed', 'Accepted', 'Rejected', 'Expired'].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {loading ? (
          <div className="p-8 space-y-3">
            {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-10 animate-pulse rounded bg-slate-100" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No proposals found"
              description="Generate a personalized service proposal for any lead to share via PDF or WhatsApp."
              actionLabel="Create Proposal"
              onAction={onNewProposal}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Proposal ID</th>
                  <th className="px-4 py-3 font-semibold">Lead / Business</th>
                  <th className="px-4 py-3 font-semibold">Services &amp; Plans</th>
                  <th className="px-4 py-3 text-right font-semibold">Amount</th>
                  <th className="px-4 py-3 text-right font-semibold">Discount</th>
                  <th className="px-4 py-3 text-right font-semibold">Final (incl. GST)</th>
                  <th className="px-4 py-3 font-semibold">Proposal Status</th>
                  <th className="px-4 py-3 font-semibold">WhatsApp Status</th>
                  <th className="px-4 py-3 font-semibold">Created</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <button type="button" onClick={() => onViewProposal(p)} className="font-mono font-semibold text-blue-700 hover:underline">
                        {p.proposalCode}
                      </button>
                      <div className="flex items-center gap-1 text-[10px] text-slate-400">
                        v{p.version}
                        {p.versions.length > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-slate-500">
                            · <History className="h-2.5 w-2.5" /> {p.versions.length} prior
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <button type="button" onClick={() => onOpenLead(p.leadId)} className="font-semibold text-slate-900 hover:text-blue-700">
                        {p.businessName}
                      </button>
                      <div className="text-[11px] text-slate-500">{p.ownerName} · <span className="font-mono">{p.whatsappNumber}</span></div>
                    </td>
                    <td className="px-4 py-3 text-slate-600 max-w-xs truncate">
                      {p.items.map((i) => `${i.serviceName} (${i.planName})`).join(', ')}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600">{formatINR(p.subtotal)}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-700">{formatINR(p.discountTotal)}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-slate-900">{formatINR(p.finalAmount)}</td>
                    <td className={`px-4 py-3 font-medium ${getProposalStatusColor(p.status)}`}>{p.status}</td>
                    <td className={`px-4 py-3 font-medium ${getWaStatusColor(p.whatsappStatus)}`}>{p.whatsappStatus}</td>
                    <td className="px-4 py-3 text-slate-500">
                      <div>{formatDate(p.createdAt)}</div>
                      <div className="text-[10px] text-slate-400">{userName(p.createdBy)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button type="button" onClick={() => onViewProposal(p)} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-700" title="View / Print PDF">
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={() => onEditProposal(p)} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900" title="Edit / Create New Version">
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={() => void duplicate(p)} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900" title="Duplicate Proposal">
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={() => onOpenWhatsApp(p)} className="rounded p-1.5 text-emerald-700 hover:bg-emerald-50" title="Send via WhatsApp">
                          <MessageCircle className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
