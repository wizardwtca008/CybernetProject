import { useState } from 'react';
import { ArrowLeft, Printer, MessageCircle, Copy, Check, History } from 'lucide-react';
import type { CompanySettings, Proposal } from '../types';
import { buildProposalLink, formatDate, formatINR, getProposalStatusColor, getWaStatusColor } from '../utils/format';
import { btnPrimaryCls, btnSecondaryCls, btnWhatsAppCls } from '../components/UI';

export function ProposalViewPage({
  proposal,
  settings,
  isPublic = false,
  preparedBy,
  onBack,
  onOpenWhatsApp,
}: {
  proposal: Proposal;
  settings: CompanySettings;
  isPublic?: boolean;
  preparedBy?: { name: string; designation: string; mobile: string; email: string } | null;
  onBack?: () => void;
  onOpenWhatsApp?: (p: Proposal) => void;
}) {
  const [copied, setCopied] = useState(false);
  const link = buildProposalLink(proposal.publicToken);

  function copyLink() {
    navigator.clipboard?.writeText(link).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  }

  return (
    <div className={isPublic ? 'min-h-screen bg-slate-100 py-8 px-4' : 'space-y-4'}>
      {/* Toolbar */}
      <div className={`no-print mx-auto flex flex-wrap items-center justify-between gap-3 ${isPublic ? 'max-w-4xl mb-4' : ''}`}>
        <div>
          {!isPublic && onBack && (
            <button type="button" onClick={onBack} className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900">
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Proposals
            </button>
          )}
          {isPublic && (
            <div className="text-sm font-semibold text-slate-900">{settings.brandName} · Official Service Proposal</div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!isPublic && (
            <button type="button" onClick={copyLink} className={btnSecondaryCls}>
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Link Copied' : 'Copy Client Link'}
            </button>
          )}
          <button type="button" onClick={() => window.print()} className={btnPrimaryCls}>
            <Printer className="h-3.5 w-3.5" /> Print / Save PDF
          </button>
          {!isPublic && onOpenWhatsApp && (
            <button type="button" onClick={() => onOpenWhatsApp(proposal)} className={btnWhatsAppCls}>
              <MessageCircle className="h-3.5 w-3.5" /> Share on WhatsApp
            </button>
          )}
        </div>
      </div>

      {/* Printable A4 Sheet */}
      <div className="print-container mx-auto max-w-4xl rounded-lg border border-slate-200 bg-white p-8 sm:p-12 shadow-sm">
        {/* Letterhead */}
        <div className="flex flex-wrap items-start justify-between gap-6 border-b border-slate-200 pb-6">
          <div>
            <div className="flex items-center gap-2.5">
              {settings.logoUrl ? (
                <img src={settings.logoUrl} alt={settings.brandName} className="h-9 w-auto object-contain" referrerPolicy="no-referrer" />
              ) : (
                <div className="flex h-9 w-9 items-center justify-center rounded-md bg-blue-700 text-sm font-bold text-white">CN</div>
              )}
              <div className="text-xl font-bold tracking-tight text-slate-900">{settings.companyName}</div>
            </div>
            <p className="mt-2 max-w-md text-xs text-slate-500 leading-relaxed">{settings.address}</p>
            <p className="mt-1 text-xs text-slate-500">
              {settings.email} · {settings.mobile} · {settings.website}
            </p>
            {settings.gstNumber && <p className="mt-0.5 font-mono text-[11px] text-slate-500">GSTIN: {settings.gstNumber}</p>}
          </div>

          <div className="text-left sm:text-right">
            <div className="text-xs font-medium text-blue-700">SERVICE PROPOSAL</div>
            <div className="mt-1 font-mono text-lg font-semibold text-slate-900">{proposal.proposalCode}</div>
            <div className="mt-1 text-xs text-slate-500">
              Version v{proposal.version} · Date: {formatDate(proposal.createdAt)}
            </div>
            <div className="text-xs text-slate-500">
              Valid Until: <strong className="text-slate-800">{formatDate(proposal.validUntil)}</strong>
            </div>
            {!isPublic && (
              <div className="no-print mt-1.5 text-[11px]">
                <span className={`font-medium ${getProposalStatusColor(proposal.status)}`}>{proposal.status}</span> ·{' '}
                <span className={`font-medium ${getWaStatusColor(proposal.whatsappStatus)}`}>{proposal.whatsappStatus}</span>
              </div>
            )}
          </div>
        </div>

        {/* Client Details */}
        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Prepared For</div>
            <div className="mt-1 text-base font-semibold text-slate-900">{proposal.businessName}</div>
            <div className="text-sm text-slate-700">Attn: {proposal.ownerName}</div>
            <div className="mt-0.5 font-mono text-xs text-slate-500">Contact / WhatsApp: {proposal.whatsappNumber}</div>
          </div>
          <div className="sm:text-right">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Estimated Delivery</div>
            <div className="mt-1 text-sm font-medium text-slate-900">{proposal.deliveryTimeline}</div>
            {preparedBy && (
              <div className="mt-2 text-xs text-slate-500">
                Prepared by <strong className="text-slate-800">{preparedBy.name}</strong> ({preparedBy.designation}) · {preparedBy.mobile}
              </div>
            )}
          </div>
        </div>

        {/* Special Offer */}
        {proposal.specialOffer && (
          <div className="mt-6 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
            <strong>Special Offer:</strong> {proposal.specialOffer}
          </div>
        )}

        {/* Line Items Table */}
        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-y border-slate-300 bg-slate-50 text-slate-700">
                <th className="py-3 px-3 font-semibold">Service &amp; Plan</th>
                <th className="py-3 px-3 font-semibold">Key Deliverables</th>
                <th className="py-3 px-3 text-right font-semibold">Price</th>
                <th className="py-3 px-3 text-right font-semibold">Discount</th>
                <th className="py-3 px-3 text-right font-semibold">GST</th>
                <th className="py-3 px-3 text-right font-semibold">Line Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {proposal.items.map((it) => {
                const taxable = Math.max(0, it.customPrice - it.discount);
                const tax = it.gstApplicable ? Math.round((taxable * it.gstPercent) / 100) : 0;
                return (
                  <tr key={it.id} className="align-top">
                    <td className="py-4 px-3">
                      <div className="font-semibold text-slate-900">{it.serviceName}</div>
                      <div className="text-blue-700 font-medium">{it.planName}</div>
                      <div className="mt-0.5 text-[11px] text-slate-500">Timeline: {it.deliveryTimeline}</div>
                    </td>
                    <td className="py-4 px-3 text-slate-600 max-w-xs">
                      <ul className="space-y-0.5">
                        {it.features.map((f) => (
                          <li key={f}>· {f}</li>
                        ))}
                      </ul>
                    </td>
                    <td className="py-4 px-3 text-right font-mono tabular-nums text-slate-700">{formatINR(it.customPrice)}</td>
                    <td className="py-4 px-3 text-right font-mono tabular-nums text-emerald-700">{it.discount > 0 ? `−${formatINR(it.discount)}` : '—'}</td>
                    <td className="py-4 px-3 text-right font-mono tabular-nums text-slate-600">
                      {it.gstApplicable ? `${formatINR(tax)} (${it.gstPercent}%)` : '—'}
                    </td>
                    <td className="py-4 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {formatINR(taxable + tax)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="mt-6 flex justify-end">
          <dl className="w-full max-w-xs space-y-2 text-xs">
            <div className="flex justify-between text-slate-600">
              <dt>Subtotal</dt>
              <dd className="font-mono tabular-nums">{formatINR(proposal.subtotal)}</dd>
            </div>
            <div className="flex justify-between text-emerald-700">
              <dt>Total Discount</dt>
              <dd className="font-mono tabular-nums">− {formatINR(proposal.discountTotal)}</dd>
            </div>
            <div className="flex justify-between text-slate-600">
              <dt>Total GST</dt>
              <dd className="font-mono tabular-nums">{formatINR(proposal.taxTotal)}</dd>
            </div>
            {proposal.additionalCharges > 0 && (
              <div className="flex justify-between text-slate-600">
                <dt>Additional Charges</dt>
                <dd className="font-mono tabular-nums">{formatINR(proposal.additionalCharges)}</dd>
              </div>
            )}
            <div className="flex justify-between border-t-2 border-slate-900 pt-2.5 text-base font-bold text-slate-900">
              <dt>Final Amount</dt>
              <dd className="font-mono tabular-nums text-blue-700">{formatINR(proposal.finalAmount)}</dd>
            </div>
          </dl>
        </div>

        {/* Terms */}
        <div className="mt-8 grid grid-cols-1 gap-6 border-t border-slate-200 pt-6 text-xs text-slate-600 sm:grid-cols-2">
          <div>
            <h3 className="font-semibold text-slate-900 mb-1.5">Payment Terms</h3>
            <p className="leading-relaxed">{proposal.paymentTerms}</p>
            {proposal.remarks && (
              <>
                <h3 className="font-semibold text-slate-900 mt-4 mb-1.5">Remarks</h3>
                <p className="leading-relaxed">{proposal.remarks}</p>
              </>
            )}
          </div>
          <div>
            <h3 className="font-semibold text-slate-900 mb-1.5">Terms &amp; Conditions</h3>
            <p className="whitespace-pre-line leading-relaxed">{proposal.termsAndConditions}</p>
          </div>
        </div>

        <div className="mt-8 border-t border-slate-200 pt-4 text-center text-[11px] text-slate-400">
          {settings.proposalFooter}
        </div>
      </div>

      {/* Preserved Version History (CRM internal view only) */}
      {!isPublic && proposal.versions.length > 0 && (
        <div className="no-print mx-auto max-w-4xl rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-3">
            <History className="h-4 w-4 text-slate-500" /> Preserved Prior Versions ({proposal.versions.length})
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {proposal.versions.map((v) => (
              <div key={v.version} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <span className="font-mono font-semibold text-slate-800">Version v{v.version}</span>
                  <span className="ml-2 text-slate-500">{v.note}</span>
                </div>
                <div className="flex items-center gap-4 font-mono tabular-nums">
                  <span className="text-slate-500">{formatDate(v.savedAt)}</span>
                  <span className="font-semibold text-slate-900">{formatINR(v.finalAmount)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
