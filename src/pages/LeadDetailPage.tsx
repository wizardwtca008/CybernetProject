import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  FileText,
  MessageCircle,
  CalendarPlus,
  Handshake,
  Save,
  Send,
} from 'lucide-react';
import { api } from '../api';
import {
  LEAD_STAGES,
  type Client,
  type Followup,
  type Lead,
  type LeadActivity,
  type LeadBusinessProfile,
  type LeadStatus,
  type Proposal,
  type ProposalMessage,
  type Service,
  type User,
} from '../types';
import {
  formatDate,
  formatDateTime,
  formatINR,
  getLeadStatusColor,
  getProposalStatusColor,
  getWaStatusColor,
  todayDateStr,
} from '../utils/format';
import { btnPrimaryCls, btnSecondaryCls, btnWhatsAppCls, FormField, inputCls, Modal } from '../components/UI';

export function LeadDetailPage({
  leadId,
  services,
  users,
  onBack,
  onCreateProposal,
  onOpenProposal,
  onOpenWhatsApp,
  onNotify,
}: {
  leadId: string;
  services: Service[];
  users: User[];
  onBack: () => void;
  onCreateProposal: (lead: Lead) => void;
  onOpenProposal: (p: Proposal) => void;
  onOpenWhatsApp: (p: Proposal, lead: Lead) => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [lead, setLead] = useState<Lead | null>(null);
  const [activities, setActivities] = useState<LeadActivity[]>([]);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [followups, setFollowups] = useState<Followup[]>([]);
  const [messages, setMessages] = useState<ProposalMessage[]>([]);
  const [client, setClient] = useState<Client | null>(null);
  const [loading, setLoading] = useState(true);

  const [profile, setProfile] = useState<LeadBusinessProfile | null>(null);
  const [noteText, setNoteText] = useState('');
  const [noteType, setNoteType] = useState('Manual Note');
  const [showConvert, setShowConvert] = useState(false);
  const [convertForm, setConvertForm] = useState({
    acceptedProposalId: '',
    dealAmount: 0,
    initialPayment: 0,
    paymentMode: 'UPI',
    reference: '',
    notes: '',
  });
  const [showFollowup, setShowFollowup] = useState(false);
  const [followupForm, setFollowupForm] = useState({
    followupDate: todayDateStr(),
    followupTime: '11:30',
    type: 'Proposal Discussion',
    remarks: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api<{
        lead: Lead;
        activities: LeadActivity[];
        proposals: Proposal[];
        followups: Followup[];
        messages: ProposalMessage[];
        client: Client | null;
      }>(`/api/leads/${leadId}`);
      setLead(res.lead);
      setProfile(res.lead.profile);
      setActivities(res.activities);
      setProposals(res.proposals);
      setFollowups(res.followups);
      setMessages(res.messages);
      setClient(res.client);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to load lead details.');
    } finally {
      setLoading(false);
    }
  }, [leadId, onNotify]);

  useEffect(() => {
    void load();
  }, [load]);

  async function saveProfile() {
    if (!lead || !profile) return;
    try {
      await api(`/api/leads/${lead.id}/profile`, {
        method: 'PUT',
        body: JSON.stringify(profile),
      });
      onNotify('success', 'Business profile verification saved.');
      await load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to save verification.');
    }
  }

  async function changeStatus(status: LeadStatus) {
    if (!lead) return;
    try {
      await api(`/api/leads/${lead.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      onNotify('success', `Lead moved to "${status}".`);
      await load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not update status.');
    }
  }

  async function addNote(e: React.FormEvent) {
    e.preventDefault();
    if (!lead || !noteText.trim()) return;
    try {
      await api(`/api/leads/${lead.id}/notes`, {
        method: 'POST',
        body: JSON.stringify({ type: noteType, note: noteText.trim() }),
      });
      setNoteText('');
      onNotify('success', 'Activity note recorded.');
      await load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to add note.');
    }
  }

  async function submitFollowup(e: React.FormEvent) {
    e.preventDefault();
    if (!lead) return;
    try {
      await api('/api/followups', {
        method: 'POST',
        body: JSON.stringify({ leadId: lead.id, ...followupForm }),
      });
      setShowFollowup(false);
      onNotify('success', 'Follow-up scheduled.');
      await load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to schedule follow-up.');
    }
  }

  async function submitConvert(e: React.FormEvent) {
    e.preventDefault();
    if (!lead) return;
    try {
      await api(`/api/leads/${lead.id}/convert`, {
        method: 'POST',
        body: JSON.stringify(convertForm),
      });
      setShowConvert(false);
      onNotify('success', `${lead.businessName} converted to paying client!`);
      await load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Conversion failed.');
    }
  }

  function toggleService(sid: string) {
    if (!profile) return;
    const exists = profile.identifiedServiceIds.includes(sid);
    setProfile({
      ...profile,
      identifiedServiceIds: exists
        ? profile.identifiedServiceIds.filter((x) => x !== sid)
        : [...profile.identifiedServiceIds, sid],
    });
  }

  if (loading || !lead || !profile) {
    return <div className="h-64 animate-pulse rounded-lg border border-slate-200 bg-white" />;
  }

  const empName = users.find((u) => u.id === lead.assignedTo)?.name || 'Unassigned';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <button type="button" onClick={onBack} className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Leads
          </button>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl font-semibold text-slate-900">{lead.businessName}</h1>
            <span className="font-mono text-xs text-slate-500">{lead.leadCode}</span>
            <span className={`text-xs font-semibold ${getLeadStatusColor(lead.status)}`}>{lead.status}</span>
          </div>
          <p className="text-xs text-slate-500">
            Owner: {lead.ownerName} · {lead.category} · {lead.city}{lead.state ? `, ${lead.state}` : ''} · Assigned: {empName}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={lead.status}
            onChange={(e) => void changeStatus(e.target.value as LeadStatus)}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800"
          >
            {LEAD_STAGES.map((st) => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>
          <button type="button" onClick={() => setShowFollowup(true)} className={btnSecondaryCls}>
            <CalendarPlus className="h-3.5 w-3.5" /> Follow-up
          </button>
          <button type="button" onClick={() => onCreateProposal(lead)} className={btnPrimaryCls}>
            <FileText className="h-3.5 w-3.5" /> Generate Proposal
          </button>
          {!client && (
            <button
              type="button"
              onClick={() => {
                const defaultProp = proposals.find((p) => p.status !== 'Rejected');
                setConvertForm({
                  acceptedProposalId: defaultProp?.id || '',
                  dealAmount: defaultProp?.finalAmount || 0,
                  initialPayment: 0,
                  paymentMode: 'UPI',
                  reference: '',
                  notes: '',
                });
                setShowConvert(true);
              }}
              className={btnWhatsAppCls}
            >
              <Handshake className="h-3.5 w-3.5" /> Convert Client
            </button>
          )}
        </div>
      </div>

      {client && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            <span>
              Converted to Client <strong className="font-mono">{client.clientCode}</strong> on {formatDate(client.conversionDate)} · Deal: <strong className="font-mono">{formatINR(client.dealAmount)}</strong> · Payment: <strong>{client.paymentStatus}</strong>
            </span>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* Left 2 Columns */}
        <div className="space-y-5 xl:col-span-2">
          {/* Contact & Business Profile Card */}
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-900 mb-4">Business Information</h2>
            <dl className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-3">
              <div>
                <dt className="text-slate-500">Mobile / WhatsApp</dt>
                <dd className="mt-0.5 font-mono font-medium text-slate-900">
                  {lead.mobile} <br />
                  <span className="text-emerald-700">WA: {lead.whatsappNumber}</span>
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Email</dt>
                <dd className="mt-0.5 text-slate-900">{lead.email || '—'}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Lead Source</dt>
                <dd className="mt-0.5 text-slate-900">{lead.source}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-slate-500">Address</dt>
                <dd className="mt-0.5 text-slate-900">
                  {[lead.address, lead.city, lead.state, lead.pinCode].filter(Boolean).join(', ') || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Links</dt>
                <dd className="mt-0.5 flex flex-col gap-1">
                  {lead.gbpUrl ? (
                    <a href={lead.gbpUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-blue-700 hover:underline">
                      Google Profile <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    <span className="text-slate-400">No GBP link</span>
                  )}
                  {lead.websiteUrl ? (
                    <a href={lead.websiteUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-blue-700 hover:underline">
                      Website <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    <span className="text-slate-400">No website link</span>
                  )}
                </dd>
              </div>
            </dl>
            {lead.remarks && (
              <div className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-600">
                <strong className="text-slate-800">Remarks:</strong> {lead.remarks}
              </div>
            )}
          </div>

          {/* Manual Business Analysis & Verification */}
          <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Business Presence Analysis (Manual Verification)</h2>
                <p className="text-xs text-slate-500">
                  Record only verified observations before proposing services.
                  {profile.verifiedAt && ` Last verified ${formatDateTime(profile.verifiedAt)}.`}
                </p>
              </div>
              <button type="button" onClick={() => void saveProfile()} className={btnPrimaryCls}>
                <Save className="h-3.5 w-3.5" /> Save Verification
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              <FormField label="GBP Available">
                <select value={profile.gbpAvailable} onChange={(e) => setProfile({ ...profile, gbpAvailable: e.target.value as LeadBusinessProfile['gbpAvailable'] })} className={inputCls}>
                  <option value="Unknown">Unknown</option>
                  <option value="Yes">Yes</option>
                  <option value="No">No</option>
                </select>
              </FormField>
              <FormField label="Profile Optimized">
                <select value={profile.gbpOptimized} onChange={(e) => setProfile({ ...profile, gbpOptimized: e.target.value as LeadBusinessProfile['gbpOptimized'] })} className={inputCls}>
                  <option value="Unknown">Unknown</option>
                  <option value="Yes">Yes</option>
                  <option value="No">No</option>
                </select>
              </FormField>
              <FormField label="Website Available">
                <select value={profile.websiteAvailable} onChange={(e) => setProfile({ ...profile, websiteAvailable: e.target.value as LeadBusinessProfile['websiteAvailable'] })} className={inputCls}>
                  <option value="Unknown">Unknown</option>
                  <option value="Yes">Yes</option>
                  <option value="No">No</option>
                </select>
              </FormField>
              <FormField label="Website Quality">
                <select value={profile.websiteQuality} onChange={(e) => setProfile({ ...profile, websiteQuality: e.target.value as LeadBusinessProfile['websiteQuality'] })} className={inputCls}>
                  <option value="Unknown">Unknown</option>
                  <option value="Good">Good</option>
                  <option value="Needs Improvement">Needs Improvement</option>
                </select>
              </FormField>
              <FormField label="Social Presence">
                <select value={profile.socialMediaPresence} onChange={(e) => setProfile({ ...profile, socialMediaPresence: e.target.value as LeadBusinessProfile['socialMediaPresence'] })} className={inputCls}>
                  <option value="Unknown">Unknown</option>
                  <option value="Yes">Yes</option>
                  <option value="No">No</option>
                </select>
              </FormField>
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-700 mb-2">Identified Business Needs (Select Services to Recommend)</span>
              <div className="flex flex-wrap gap-2">
                {services.filter((s) => s.active).map((s) => {
                  const active = profile.identifiedServiceIds.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => toggleService(s.id)}
                      className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? 'border-blue-600 bg-blue-50 text-blue-800'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {active ? '✓ ' : ''}{s.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <FormField label="Sales Opportunity Remarks">
              <textarea
                rows={2}
                value={profile.opportunityRemarks}
                onChange={(e) => setProfile({ ...profile, opportunityRemarks: e.target.value })}
                placeholder="Summarize verified gaps, customer goals, or pitching notes..."
                className={inputCls}
              />
            </FormField>
          </div>

          {/* Proposals for this Lead */}
          <div className="rounded-lg border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-900">Proposals ({proposals.length})</h2>
              <button type="button" onClick={() => onCreateProposal(lead)} className="text-xs font-medium text-blue-700 hover:underline">
                + New Proposal
              </button>
            </div>
            {proposals.length === 0 ? (
              <div className="px-5 py-8 text-center text-xs text-slate-500">
                No proposals generated for this business yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {proposals.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs">
                    <div>
                      <button type="button" onClick={() => onOpenProposal(p)} className="font-mono font-semibold text-blue-700 hover:underline">
                        {p.proposalCode} (v{p.version})
                      </button>
                      <div className="mt-0.5 text-slate-500">
                        {p.items.map((i) => `${i.serviceName} · ${i.planName}`).join(', ')}
                      </div>
                      <div className="mt-1 text-[11px] text-slate-500">
                        Status: <span className={`font-medium ${getProposalStatusColor(p.status)}`}>{p.status}</span> · WhatsApp: <span className={`font-medium ${getWaStatusColor(p.whatsappStatus)}`}>{p.whatsappStatus}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">{formatINR(p.finalAmount)}</span>
                      <button type="button" onClick={() => onOpenWhatsApp(p, lead)} className={btnWhatsAppCls}>
                        <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Follow-ups & Activity Timeline */}
        <div className="space-y-5">
          {/* WhatsApp Message Log */}
          {messages.length > 0 && (
            <div className="rounded-lg border border-slate-200 bg-white">
              <div className="border-b border-slate-200 px-5 py-3.5">
                <h2 className="text-sm font-semibold text-slate-900">WhatsApp Outreach Log</h2>
              </div>
              <div className="divide-y divide-slate-100">
                {messages.map((m) => (
                  <div key={m.id} className="px-5 py-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className={`font-semibold ${getWaStatusColor(m.whatsappStatus)}`}>{m.whatsappStatus}</span>
                      <span className="font-mono text-[10px] text-slate-400">{formatDate(m.createdAt)}</span>
                    </div>
                    <div className="mt-1 text-slate-600 line-clamp-2">{m.messageText}</div>
                    {m.notes && <div className="mt-1 text-[11px] text-slate-500">Note: {m.notes}</div>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Upcoming Follow-ups */}
          <div className="rounded-lg border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-900">Follow-ups ({followups.length})</h2>
              <button type="button" onClick={() => setShowFollowup(true)} className="text-xs font-medium text-blue-700 hover:underline">
                + Add
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {followups.length === 0 ? (
                <div className="px-5 py-6 text-center text-xs text-slate-500">No follow-ups logged.</div>
              ) : (
                followups.map((f) => (
                  <div key={f.id} className="px-5 py-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-slate-900">{f.type}</span>
                      <span className={f.status === 'Completed' ? 'text-emerald-700 font-medium' : 'text-amber-700 font-medium'}>{f.status}</span>
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                      {formatDate(f.followupDate)} · {f.followupTime}
                    </div>
                    {f.remarks && <div className="mt-1 text-slate-600">{f.remarks}</div>}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Activity Timeline */}
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-900 mb-3">Contact History &amp; Timeline</h2>
            <form onSubmit={addNote} className="mb-4 space-y-2 border-b border-slate-100 pb-4">
              <div className="flex gap-2">
                <select value={noteType} onChange={(e) => setNoteType(e.target.value)} className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs">
                  <option>Manual Note</option>
                  <option>Call Summary</option>
                  <option>Client Reply Recorded</option>
                  <option>Meeting Note</option>
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Log call summary or manual note..."
                  className={`${inputCls} text-xs`}
                />
                <button type="submit" className={btnPrimaryCls} title="Add Note">
                  <Send className="h-3.5 w-3.5" />
                </button>
              </div>
            </form>
            <div className="max-h-96 space-y-3 overflow-y-auto pr-1">
              {activities.map((a) => (
                <div key={a.id} className="border-b border-slate-100 pb-2.5 last:border-0 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-800">{a.type}</span>
                    <span className="font-mono text-[10px] text-slate-400 shrink-0">{formatDateTime(a.createdAt)}</span>
                  </div>
                  <p className="mt-0.5 text-slate-600 leading-relaxed">{a.description}</p>
                  <div className="mt-0.5 text-[10px] text-slate-400">By {a.userName}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Convert to Client Modal */}
      <Modal
        open={showConvert}
        onClose={() => setShowConvert(false)}
        title={`Convert to Client · ${lead.businessName}`}
        subtitle="Record accepted proposal, deal value, and any advance payment received."
        maxWidth="max-w-lg"
        footer={
          <>
            <button type="button" onClick={() => setShowConvert(false)} className={btnSecondaryCls}>Cancel</button>
            <button type="submit" form="convert-form" className={btnWhatsAppCls}>Confirm Conversion</button>
          </>
        }
      >
        <form id="convert-form" onSubmit={submitConvert} className="space-y-4">
          <FormField label="Accepted Proposal (optional)">
            <select
              value={convertForm.acceptedProposalId}
              onChange={(e) => {
                const prp = proposals.find((p) => p.id === e.target.value);
                setConvertForm({
                  ...convertForm,
                  acceptedProposalId: e.target.value,
                  dealAmount: prp ? prp.finalAmount : convertForm.dealAmount,
                });
              }}
              className={inputCls}
            >
              <option value="">None / Custom Deal</option>
              {proposals.map((p) => (
                <option key={p.id} value={p.id}>{p.proposalCode} · {formatINR(p.finalAmount)}</option>
              ))}
            </select>
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Final Deal Amount (INR)" required>
              <input type="number" min={0} required value={convertForm.dealAmount} onChange={(e) => setConvertForm({ ...convertForm, dealAmount: Number(e.target.value) })} className={`${inputCls} font-mono`} />
            </FormField>
            <FormField label="Advance Received (INR)">
              <input type="number" min={0} value={convertForm.initialPayment} onChange={(e) => setConvertForm({ ...convertForm, initialPayment: Number(e.target.value) })} className={`${inputCls} font-mono`} />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Payment Mode">
              <select value={convertForm.paymentMode} onChange={(e) => setConvertForm({ ...convertForm, paymentMode: e.target.value })} className={inputCls}>
                <option>UPI</option>
                <option>Bank Transfer (NEFT)</option>
                <option>Bank Transfer (IMPS)</option>
                <option>Cash</option>
                <option>Cheque</option>
              </select>
            </FormField>
            <FormField label="Transaction Reference">
              <input value={convertForm.reference} onChange={(e) => setConvertForm({ ...convertForm, reference: e.target.value })} className={`${inputCls} font-mono`} />
            </FormField>
          </div>
          <FormField label="Project Notes">
            <textarea rows={2} value={convertForm.notes} onChange={(e) => setConvertForm({ ...convertForm, notes: e.target.value })} className={inputCls} />
          </FormField>
        </form>
      </Modal>

      {/* Follow-up Modal */}
      <Modal
        open={showFollowup}
        onClose={() => setShowFollowup(false)}
        title="Schedule Follow-up"
        maxWidth="max-w-md"
        footer={
          <>
            <button type="button" onClick={() => setShowFollowup(false)} className={btnSecondaryCls}>Cancel</button>
            <button type="submit" form="detail-flw-form" className={btnPrimaryCls}>Save</button>
          </>
        }
      >
        <form id="detail-flw-form" onSubmit={submitFollowup} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Date" required>
              <input type="date" required value={followupForm.followupDate} onChange={(e) => setFollowupForm({ ...followupForm, followupDate: e.target.value })} className={inputCls} />
            </FormField>
            <FormField label="Time" required>
              <input type="time" required value={followupForm.followupTime} onChange={(e) => setFollowupForm({ ...followupForm, followupTime: e.target.value })} className={inputCls} />
            </FormField>
          </div>
          <FormField label="Follow-up Type">
            <select value={followupForm.type} onChange={(e) => setFollowupForm({ ...followupForm, type: e.target.value })} className={inputCls}>
              {['First Call', 'WhatsApp Follow-up', 'Proposal Discussion', 'Price Discussion', 'Client Meeting', 'Final Follow-up'].map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </FormField>
          <FormField label="Remarks">
            <textarea rows={3} value={followupForm.remarks} onChange={(e) => setFollowupForm({ ...followupForm, remarks: e.target.value })} className={inputCls} />
          </FormField>
        </form>
      </Modal>
    </div>
  );
}
