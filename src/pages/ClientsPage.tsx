import React, { useCallback, useEffect, useState } from 'react';
import { IndianRupee } from 'lucide-react';
import { api } from '../api';
import type { Client, PaymentRecord, PaymentStatus, ProjectStatus, User } from '../types';
import { formatDate, formatINR, todayDateStr } from '../utils/format';
import { btnPrimaryCls, btnSecondaryCls, btnWhatsAppCls, EmptyState, FormField, inputCls, Modal } from '../components/UI';

type ClientWithPayments = Client & { payments: PaymentRecord[] };

export function ClientsPage({
  users,
  onOpenLead,
  onNotify,
}: {
  users: User[];
  onOpenLead: (leadId: string) => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [clients, setClients] = useState<ClientWithPayments[]>([]);
  const [loading, setLoading] = useState(true);
  const [paymentTarget, setPaymentTarget] = useState<ClientWithPayments | null>(null);
  const [payForm, setPayForm] = useState({ amount: 0, paymentDate: todayDateStr(), mode: 'UPI', reference: '', notes: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api<{ clients: ClientWithPayments[] }>('/api/clients');
      setClients(res.clients);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to load clients.');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void load();
  }, [load]);

  async function updateClient(id: string, patch: { paymentStatus?: PaymentStatus; projectStatus?: ProjectStatus }) {
    try {
      await api(`/api/clients/${id}`, { method: 'PUT', body: JSON.stringify(patch) });
      onNotify('success', 'Client status updated.');
      await load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Update failed.');
    }
  }

  async function recordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!paymentTarget) return;
    try {
      await api(`/api/clients/${paymentTarget.id}/payments`, {
        method: 'POST',
        body: JSON.stringify(payForm),
      });
      setPaymentTarget(null);
      onNotify('success', `Recorded payment of ${formatINR(payForm.amount)}.`);
      await load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not record payment.');
    }
  }

  const totalSales = clients.reduce((s, c) => s + c.dealAmount, 0);
  const totalCollected = clients.reduce((s, c) => s + c.paidAmount, 0);
  const totalPending = Math.max(0, totalSales - totalCollected);
  const userName = (id: string) => users.find((u) => u.id === id)?.name || '—';

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Clients &amp; Sales Management</h1>
        <p className="text-xs text-slate-500">Converted paying clients, project delivery status, and payment collection ledger.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Total Deal Value</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">{formatINR(totalSales)}</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Collected Payments</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">{formatINR(totalCollected)}</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Pending Balance</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-amber-700 tabular-nums">{formatINR(totalPending)}</div>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {loading ? (
          <div className="p-8 h-48 animate-pulse bg-slate-50" />
        ) : clients.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No converted clients yet"
              description="Open any lead detail page and click Convert Client when a proposal is accepted."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Client ID</th>
                  <th className="px-4 py-3 font-semibold">Business &amp; Owner</th>
                  <th className="px-4 py-3 font-semibold">Services</th>
                  <th className="px-4 py-3 text-right font-semibold">Deal / Paid</th>
                  <th className="px-4 py-3 font-semibold">Payment Status</th>
                  <th className="px-4 py-3 font-semibold">Project Status</th>
                  <th className="px-4 py-3 font-semibold">Converted</th>
                  <th className="px-4 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {clients.map((c) => {
                  const balance = Math.max(0, c.dealAmount - c.paidAmount);
                  return (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-slate-600">
                        <div>{c.clientCode}</div>
                        {c.acceptedProposalCode && <div className="text-[10px] text-slate-400">{c.acceptedProposalCode}</div>}
                      </td>
                      <td className="px-4 py-3">
                        <button type="button" onClick={() => onOpenLead(c.leadId)} className="font-semibold text-slate-900 hover:text-blue-700">
                          {c.businessName}
                        </button>
                        <div className="text-[11px] text-slate-500">{c.ownerName} · {c.city} · {userName(c.assignedTo)}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-600 max-w-xs truncate">{c.selectedServices.join(', ') || '—'}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        <div className="font-semibold text-slate-900">{formatINR(c.dealAmount)}</div>
                        <div className="text-[11px] text-emerald-700">Paid: {formatINR(c.paidAmount)}</div>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={c.paymentStatus}
                          onChange={(e) => void updateClient(c.id, { paymentStatus: e.target.value as PaymentStatus })}
                          className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px]"
                        >
                          {['Pending', 'Partial Payment', 'Paid', 'Refunded'].map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={c.projectStatus}
                          onChange={(e) => void updateClient(c.id, { projectStatus: e.target.value as ProjectStatus })}
                          className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px]"
                        >
                          {['Not Started', 'In Progress', 'Completed', 'On Hold'].map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-500">{formatDate(c.conversionDate)}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setPaymentTarget(c);
                            setPayForm({ amount: balance || 0, paymentDate: todayDateStr(), mode: 'UPI', reference: '', notes: '' });
                          }}
                          className={btnSecondaryCls}
                        >
                          <IndianRupee className="h-3 w-3" /> Record Payment
                        </button>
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
        open={Boolean(paymentTarget)}
        onClose={() => setPaymentTarget(null)}
        title={`Record Payment · ${paymentTarget?.businessName || ''}`}
        subtitle={paymentTarget ? `Deal: ${formatINR(paymentTarget.dealAmount)} · Paid so far: ${formatINR(paymentTarget.paidAmount)}` : ''}
        maxWidth="max-w-lg"
        footer={
          <>
            <button type="button" onClick={() => setPaymentTarget(null)} className={btnSecondaryCls}>Cancel</button>
            <button type="submit" form="pay-form" className={btnWhatsAppCls}>Save Payment</button>
          </>
        }
      >
        {paymentTarget && (
          <div className="space-y-5">
            <form id="pay-form" onSubmit={recordPayment} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <FormField label="Amount (INR)" required>
                  <input type="number" min={1} required value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: Number(e.target.value) })} className={`${inputCls} font-mono`} />
                </FormField>
                <FormField label="Payment Date" required>
                  <input type="date" required value={payForm.paymentDate} onChange={(e) => setPayForm({ ...payForm, paymentDate: e.target.value })} className={inputCls} />
                </FormField>
                <FormField label="Mode">
                  <select value={payForm.mode} onChange={(e) => setPayForm({ ...payForm, mode: e.target.value })} className={inputCls}>
                    <option>UPI</option>
                    <option>Bank Transfer (NEFT)</option>
                    <option>Bank Transfer (IMPS)</option>
                    <option>Cash</option>
                    <option>Cheque</option>
                  </select>
                </FormField>
                <FormField label="Reference No.">
                  <input value={payForm.reference} onChange={(e) => setPayForm({ ...payForm, reference: e.target.value })} className={`${inputCls} font-mono`} />
                </FormField>
              </div>
              <FormField label="Notes">
                <input value={payForm.notes} onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })} className={inputCls} />
              </FormField>
            </form>

            {paymentTarget.payments?.length > 0 && (
              <div className="border-t border-slate-200 pt-3">
                <h3 className="text-xs font-semibold text-slate-800 mb-2">Previous Payments</h3>
                <div className="space-y-1.5 text-xs">
                  {paymentTarget.payments.map((p) => (
                    <div key={p.id} className="flex justify-between border-b border-slate-100 pb-1.5">
                      <span>{formatDate(p.paymentDate)} · {p.mode} {p.reference ? `(${p.reference})` : ''}</span>
                      <span className="font-mono font-semibold text-emerald-700">{formatINR(p.amount)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
