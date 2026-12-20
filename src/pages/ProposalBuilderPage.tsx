import { useEffect, useState } from 'react';
import { ArrowLeft, Plus, Trash2, Check, FileText, MessageCircle } from 'lucide-react';
import { api } from '../api';
import type {
  CompanySettings,
  Lead,
  Proposal,
  ProposalItem,
  Service,
  ServicePlan,
} from '../types';
import { formatINR } from '../utils/format';
import { btnPrimaryCls, btnSecondaryCls, btnWhatsAppCls, FormField, inputCls } from '../components/UI';

function futureDate(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function ProposalBuilderPage({
  services,
  plans,
  settings,
  initialLead,
  editingProposal,
  onBack,
  onSaved,
  onNotify,
}: {
  services: Service[];
  plans: ServicePlan[];
  settings: CompanySettings;
  initialLead?: Lead | null;
  editingProposal?: Proposal | null;
  onBack: () => void;
  onSaved: (proposal: Proposal, openWhatsApp: boolean) => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [selectedLeadId, setSelectedLeadId] = useState(editingProposal?.leadId || initialLead?.id || '');
  const [items, setItems] = useState<ProposalItem[]>(editingProposal?.items || []);
  const [additionalCharges, setAdditionalCharges] = useState(editingProposal?.additionalCharges || 0);
  const [specialOffer, setSpecialOffer] = useState(editingProposal?.specialOffer || '');
  const [remarks, setRemarks] = useState(editingProposal?.remarks || '');
  const [deliveryTimeline, setDeliveryTimeline] = useState(editingProposal?.deliveryTimeline || '10–14 working days');
  const [validUntil, setValidUntil] = useState(
    editingProposal?.validUntil || futureDate(settings.defaultProposalValidityDays || 14)
  );
  const [paymentTerms, setPaymentTerms] = useState(
    editingProposal?.paymentTerms || '50% advance to initiate, 50% on final delivery.'
  );
  const [termsAndConditions, setTermsAndConditions] = useState(
    editingProposal?.termsAndConditions || settings.termsAndConditions
  );
  const [versionNote, setVersionNote] = useState('');
  const [pickerServiceId, setPickerServiceId] = useState('');
  const [pickerPlanId, setPickerPlanId] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api<{ leads: Lead[] }>('/api/leads')
      .then((res) => setLeads(res.leads))
      .catch(() => {});
  }, []);

  const selectedLead = leads.find((l) => l.id === selectedLeadId) || (initialLead?.id === selectedLeadId ? initialLead : null);
  const availablePlans = plans.filter((p) => p.active && (!pickerServiceId || p.serviceId === pickerServiceId));

  function addItem(srvId: string, plnId: string) {
    const srv = services.find((s) => s.id === srvId);
    const pln = plans.find((p) => p.id === plnId);
    if (!srv) return;
    const item: ProposalItem = {
      id: `tmp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      serviceId: srv.id,
      serviceName: srv.name,
      planId: pln?.id || 'custom',
      planName: pln?.name || 'Custom Plan',
      features: pln?.features?.length ? [...pln.features] : [...srv.features],
      regularPrice: pln ? pln.regularPrice : srv.defaultPrice,
      customPrice: pln ? pln.offerPrice : srv.defaultPrice,
      discount: 0,
      gstApplicable: pln ? pln.gstApplicable : true,
      gstPercent: pln ? pln.gstPercent : settings.defaultTaxPercent || 18,
      deliveryTimeline: pln?.deliveryTimeline || srv.deliveryTimeline || '7–10 working days',
    };
    setItems((prev) => [...prev, item]);
    setPickerPlanId('');
  }

  function updateItem(id: string, patch: Partial<ProposalItem>) {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  }

  function removeItem(id: string) {
    setItems((prev) => prev.filter((it) => it.id !== id));
  }

  const totals = items.reduce(
    (acc, it) => {
      const price = Math.max(0, Number(it.customPrice) || 0);
      const disc = Math.max(0, Math.min(price, Number(it.discount) || 0));
      const taxable = Math.max(0, price - disc);
      const tax = it.gstApplicable ? Math.round((taxable * (Number(it.gstPercent) || 0)) / 100) : 0;
      return {
        subtotal: acc.subtotal + price,
        discountTotal: acc.discountTotal + disc,
        taxTotal: acc.taxTotal + tax,
      };
    },
    { subtotal: 0, discountTotal: 0, taxTotal: 0 }
  );
  const finalAmount = Math.round(totals.subtotal - totals.discountTotal + totals.taxTotal + (Number(additionalCharges) || 0));

  async function saveProposal(status: 'Draft' | 'Generated', openWa = false) {
    if (!selectedLeadId) {
      onNotify('error', 'Please select a lead first.');
      return;
    }
    if (!items.length) {
      onNotify('error', 'Add at least one service & plan to the proposal.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        leadId: selectedLeadId,
        items,
        additionalCharges: Number(additionalCharges) || 0,
        specialOffer,
        remarks,
        deliveryTimeline,
        validUntil,
        paymentTerms,
        termsAndConditions,
        status,
        versionNote: versionNote || undefined,
      };
      let res: { proposal: Proposal };
      if (editingProposal?.id) {
        res = await api<{ proposal: Proposal }>(`/api/proposals/${editingProposal.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        onNotify('success', `Saved proposal ${res.proposal.proposalCode} (v${res.proposal.version}).`);
      } else {
        res = await api<{ proposal: Proposal }>('/api/proposals', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        onNotify('success', `Generated proposal ${res.proposal.proposalCode}.`);
      }
      onSaved(res.proposal, openWa);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to save proposal.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <button type="button" onClick={onBack} className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900">
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </button>
          <h1 className="mt-1 text-xl font-semibold text-slate-900">
            {editingProposal ? `Edit Proposal · ${editingProposal.proposalCode} (v${editingProposal.version})` : 'Generate Service Proposal'}
          </h1>
          {editingProposal && ['Sent', 'Viewed', 'Accepted', 'Rejected'].includes(editingProposal.status) && (
            <p className="text-xs text-amber-700">
              Saving edits will preserve v{editingProposal.version} in history and create v{editingProposal.version + 1}.
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={saving} onClick={() => void saveProposal('Draft', false)} className={btnSecondaryCls}>
            Save Draft
          </button>
          <button type="button" disabled={saving} onClick={() => void saveProposal('Generated', false)} className={btnPrimaryCls}>
            <FileText className="h-3.5 w-3.5" /> Generate Proposal
          </button>
          <button type="button" disabled={saving} onClick={() => void saveProposal('Generated', true)} className={btnWhatsAppCls}>
            <MessageCircle className="h-3.5 w-3.5" /> Generate &amp; WhatsApp
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* Builder Steps */}
        <div className="space-y-5 xl:col-span-2">
          {/* Step 1: Select Lead */}
          <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">1. Select Lead &amp; Review Verified Needs</h2>
            <select
              disabled={Boolean(editingProposal)}
              value={selectedLeadId}
              onChange={(e) => setSelectedLeadId(e.target.value)}
              className={inputCls}
            >
              <option value="">Choose a lead...</option>
              {leads.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.businessName} — {l.ownerName} ({l.city}) [{l.leadCode}]
                </option>
              ))}
            </select>
            {selectedLead && (
              <div className="rounded-md bg-slate-50 border border-slate-200 px-4 py-3 text-xs text-slate-700 space-y-1">
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  <span><strong>WhatsApp:</strong> <span className="font-mono">{selectedLead.whatsappNumber}</span></span>
                  <span><strong>GBP:</strong> {selectedLead.profile.gbpAvailable} (Optimized: {selectedLead.profile.gbpOptimized})</span>
                  <span><strong>Website:</strong> {selectedLead.profile.websiteAvailable} ({selectedLead.profile.websiteQuality})</span>
                </div>
                {selectedLead.profile.identifiedServiceIds?.length > 0 && (
                  <div className="pt-1 flex flex-wrap items-center gap-1.5">
                    <span className="text-slate-500">Identified needs:</span>
                    {selectedLead.profile.identifiedServiceIds.map((sid) => {
                      const srv = services.find((s) => s.id === sid);
                      if (!srv) return null;
                      return (
                        <button
                          key={sid}
                          type="button"
                          onClick={() => {
                            setPickerServiceId(sid);
                            const firstPlan = plans.find((p) => p.serviceId === sid && p.active);
                            if (firstPlan) setPickerPlanId(firstPlan.id);
                          }}
                          className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-800 hover:bg-blue-100"
                        >
                          + {srv.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Step 2: Add Services & Plans */}
          <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">2. Select Services &amp; Service Plans</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className="sm:col-span-5">
                <select
                  value={pickerServiceId}
                  onChange={(e) => {
                    const sid = e.target.value;
                    setPickerServiceId(sid);
                    const first = plans.find((p) => p.serviceId === sid && p.active);
                    setPickerPlanId(first?.id || '');
                  }}
                  className={inputCls}
                >
                  <option value="">Select Service...</option>
                  {services.filter((s) => s.active).map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-5">
                <select value={pickerPlanId} onChange={(e) => setPickerPlanId(e.target.value)} className={inputCls}>
                  <option value="">Select Plan (or Custom)...</option>
                  {availablePlans.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} — {formatINR(p.offerPrice)}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <button
                  type="button"
                  disabled={!pickerServiceId}
                  onClick={() => addItem(pickerServiceId, pickerPlanId)}
                  className={`${btnPrimaryCls} w-full h-[38px]`}
                >
                  <Plus className="h-3.5 w-3.5" /> Add
                </button>
              </div>
            </div>

            {items.length === 0 ? (
              <div className="rounded-md border border-dashed border-slate-300 py-8 text-center text-xs text-slate-500">
                Select one or more services and plans above to add them to this proposal.
              </div>
            ) : (
              <div className="space-y-3">
                {items.map((it) => (
                  <div key={it.id} className="rounded-md border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">{it.serviceName}</div>
                        <div className="text-xs text-blue-700 font-medium">{it.planName} · {it.deliveryTimeline}</div>
                      </div>
                      <button type="button" onClick={() => removeItem(it.id)} className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-700" title="Remove item">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
                      <FormField label="Custom Price (₹)">
                        <input
                          type="number"
                          min={0}
                          value={it.customPrice}
                          onChange={(e) => updateItem(it.id, { customPrice: Number(e.target.value) })}
                          className={`${inputCls} font-mono text-xs`}
                        />
                      </FormField>
                      <FormField label="Discount (₹)">
                        <input
                          type="number"
                          min={0}
                          value={it.discount}
                          onChange={(e) => updateItem(it.id, { discount: Number(e.target.value) })}
                          className={`${inputCls} font-mono text-xs`}
                        />
                      </FormField>
                      <FormField label="GST %">
                        <input
                          type="number"
                          min={0}
                          max={28}
                          disabled={!it.gstApplicable}
                          value={it.gstPercent}
                          onChange={(e) => updateItem(it.id, { gstPercent: Number(e.target.value) })}
                          className={`${inputCls} font-mono text-xs`}
                        />
                      </FormField>
                      <div className="flex items-end pb-2">
                        <label className="inline-flex items-center gap-1.5 text-xs text-slate-700">
                          <input
                            type="checkbox"
                            checked={it.gstApplicable}
                            onChange={(e) => updateItem(it.id, { gstApplicable: e.target.checked })}
                            className="rounded border-slate-300"
                          />
                          Apply GST
                        </label>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Step 3: Terms & Customization */}
          <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">3. Proposal Customization &amp; Terms</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField label="Additional Charges (₹)">
                <input type="number" min={0} value={additionalCharges} onChange={(e) => setAdditionalCharges(Number(e.target.value))} className={`${inputCls} font-mono`} />
              </FormField>
              <FormField label="Delivery Timeline">
                <input value={deliveryTimeline} onChange={(e) => setDeliveryTimeline(e.target.value)} className={inputCls} />
              </FormField>
              <FormField label="Proposal Valid Until">
                <input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} className={inputCls} />
              </FormField>
            </div>
            <FormField label="Special Offer Highlight">
              <input value={specialOffer} onChange={(e) => setSpecialOffer(e.target.value)} placeholder="e.g., Complimentary 30-day technical support included." className={inputCls} />
            </FormField>
            <FormField label="Payment Terms">
              <input value={paymentTerms} onChange={(e) => setPaymentTerms(e.target.value)} className={inputCls} />
            </FormField>
            <FormField label="Custom Remarks">
              <textarea rows={2} value={remarks} onChange={(e) => setRemarks(e.target.value)} className={inputCls} />
            </FormField>
            <FormField label="Terms & Conditions">
              <textarea rows={4} value={termsAndConditions} onChange={(e) => setTermsAndConditions(e.target.value)} className={`${inputCls} text-xs`} />
            </FormField>
            {editingProposal && (
              <FormField label="Revision Note (saved in version history)">
                <input value={versionNote} onChange={(e) => setVersionNote(e.target.value)} placeholder="Reason for revision..." className={inputCls} />
              </FormField>
            )}
          </div>
        </div>

        {/* Live Summary Preview */}
        <div className="space-y-4">
          <div className="sticky top-20 rounded-lg border border-slate-200 bg-white p-5 space-y-4">
            <div className="border-b border-slate-200 pb-3">
              <div className="text-xs font-medium text-slate-500">Live Proposal Summary</div>
              <div className="mt-1 text-base font-semibold text-slate-900">
                {selectedLead ? selectedLead.businessName : 'Select a Lead'}
              </div>
              {selectedLead && <div className="text-xs text-slate-500">Attn: {selectedLead.ownerName}</div>}
            </div>

            <div className="space-y-2.5 text-xs">
              {items.map((it) => (
                <div key={it.id} className="border-b border-slate-100 pb-2">
                  <div className="flex justify-between gap-2">
                    <span className="font-medium text-slate-900">{it.serviceName}</span>
                    <span className="font-mono tabular-nums text-slate-900">{formatINR(it.customPrice - it.discount)}</span>
                  </div>
                  <div className="text-[11px] text-slate-500">{it.planName}</div>
                  <ul className="mt-1 space-y-0.5 text-[11px] text-slate-500">
                    {it.features.slice(0, 3).map((f) => (
                      <li key={f} className="flex items-start gap-1"><Check className="h-3 w-3 text-emerald-600 shrink-0 mt-0.5" />{f}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <dl className="space-y-2 text-xs border-t border-slate-200 pt-3">
              <div className="flex justify-between text-slate-600">
                <dt>Subtotal</dt>
                <dd className="font-mono tabular-nums">{formatINR(totals.subtotal)}</dd>
              </div>
              <div className="flex justify-between text-emerald-700">
                <dt>Discount</dt>
                <dd className="font-mono tabular-nums">− {formatINR(totals.discountTotal)}</dd>
              </div>
              <div className="flex justify-between text-slate-600">
                <dt>GST / Tax</dt>
                <dd className="font-mono tabular-nums">{formatINR(totals.taxTotal)}</dd>
              </div>
              {Number(additionalCharges) > 0 && (
                <div className="flex justify-between text-slate-600">
                  <dt>Additional Charges</dt>
                  <dd className="font-mono tabular-nums">{formatINR(Number(additionalCharges))}</dd>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-2.5 text-sm font-semibold text-slate-900">
                <dt>Final Proposal Amount</dt>
                <dd className="font-mono tabular-nums text-blue-700">{formatINR(finalAmount)}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}
