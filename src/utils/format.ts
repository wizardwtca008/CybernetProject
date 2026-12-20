import type { CompanySettings, LeadStatus, Proposal, ProposalStatus, User, WhatsAppStatus } from '../types';

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function todayDateStr(): string {
  return new Date().toISOString().slice(0, 10);
}

export function cleanWhatsAppPhone(phone: string): string {
  const digits = String(phone || '').replace(/\D+/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  return `https://wa.me/${cleanWhatsAppPhone(phone)}?text=${encodeURIComponent(message)}`;
}

export function buildProposalLink(token: string): string {
  const base = window.location.origin + window.location.pathname;
  return `${base}?proposal=${encodeURIComponent(token)}`;
}

export function interpolateTemplate(
  body: string,
  params: {
    proposal: Proposal;
    city?: string;
    employee: User;
    settings: CompanySettings;
  }
): string {
  const { proposal, city = '', employee, settings } = params;
  const serviceNames = Array.from(new Set(proposal.items.map((i) => i.serviceName))).join(', ');
  const planNames = Array.from(new Set(proposal.items.map((i) => i.planName))).join(', ');
  const features = Array.from(new Set(proposal.items.flatMap((i) => i.features)))
    .map((f) => `• ${f}`)
    .join('\n');
  const regularTotal = proposal.items.reduce((s, i) => s + (i.regularPrice || i.customPrice), 0);
  const savedTotal = Math.max(0, regularTotal - (proposal.subtotal - proposal.discountTotal));
  const link = buildProposalLink(proposal.publicToken);

  const vars: Record<string, string> = {
    business_name: proposal.businessName,
    owner_name: proposal.ownerName,
    city: city || 'your city',
    service_name: serviceNames,
    selected_services: serviceNames,
    plan_name: planNames,
    selected_plan: planNames,
    plan_features: features || '• Full deliverables included in proposal link',
    regular_price: formatINR(regularTotal),
    offer_price: formatINR(proposal.finalAmount),
    discount: formatINR(savedTotal),
    proposal_link: link,
    proposal_id: proposal.proposalCode,
    employee_name: employee.name,
    employee_mobile: employee.mobile,
    company_name: settings.brandName || settings.companyName,
  };

  let out = body;
  for (const [k, v] of Object.entries(vars)) {
    out = out.replaceAll(`{{${k}}}`, v);
  }
  return out;
}

export function getLeadStatusColor(status: LeadStatus): string {
  switch (status) {
    case 'Converted':
      return 'text-emerald-700';
    case 'Interested':
    case 'Negotiation':
      return 'text-blue-700';
    case 'Proposal Sent':
    case 'Proposal Generated':
      return 'text-indigo-700';
    case 'Follow-up Pending':
      return 'text-amber-700';
    case 'Lost Lead':
    case 'Not Interested':
      return 'text-rose-700';
    case 'Verified Lead':
      return 'text-teal-700';
    case 'Contacted':
      return 'text-sky-700';
    default:
      return 'text-slate-700';
  }
}

export function getProposalStatusColor(status: ProposalStatus): string {
  switch (status) {
    case 'Accepted':
      return 'text-emerald-700';
    case 'Sent':
    case 'Viewed':
      return 'text-blue-700';
    case 'Generated':
      return 'text-indigo-700';
    case 'Rejected':
    case 'Expired':
      return 'text-rose-700';
    default:
      return 'text-slate-600';
  }
}

export function getWaStatusColor(status: WhatsAppStatus): string {
  switch (status) {
    case 'Proposal Accepted':
    case 'Message Sent (Confirmed)':
      return 'text-emerald-700';
    case 'Reply Received':
      return 'text-blue-700';
    case 'WhatsApp Opened':
      return 'text-amber-700';
    case 'Proposal Rejected':
      return 'text-rose-700';
    default:
      return 'text-slate-500';
  }
}

export function exportRowsToCsv(filename: string, rows: Record<string, unknown>[]): void {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const esc = (v: unknown) => {
    const s = String(v ?? '');
    if (/[",\n]/.test(s)) return `"${s.replaceAll('"', '""')}"`;
    return s;
  };
  const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => esc(r[h])).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
