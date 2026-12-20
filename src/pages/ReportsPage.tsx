import { useCallback, useEffect, useState } from 'react';
import * as XLSX from 'xlsx';
import { Download } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { api } from '../api';
import { LEAD_STAGES, type Service, type User } from '../types';
import { exportRowsToCsv, formatINR } from '../utils/format';
import { btnSecondaryCls, inputCls } from '../components/UI';

type ReportTab =
  | 'employee'
  | 'service'
  | 'leads'
  | 'daily'
  | 'proposals'
  | 'followups'
  | 'sales'
  | 'lost';

interface ReportPayload {
  summary: {
    totalLeads: number;
    proposalsGenerated: number;
    proposalsSent: number;
    proposalsAccepted: number;
    acceptanceRate: number;
    conversionRate: number;
    lostLeads: number;
    totalSales: number;
    pendingPayments: number;
  };
  leads: Record<string, unknown>[];
  proposals: Record<string, unknown>[];
  followups: Record<string, unknown>[];
  clients: Record<string, unknown>[];
  serviceWise: { service: string; category: string; leadsIdentified: number; proposalsCreated: number; proposedValue: number }[];
  employeeWise: { employee: string; role: string; totalLeads: number; proposalsSent: number; converted: number; conversionRate: number; salesAmount: number }[];
  dailyUploads: { date: string; count: number }[];
}

export function ReportsPage({
  user,
  users,
  services,
  onNotify,
}: {
  user: User;
  users: User[];
  services: Service[];
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [tab, setTab] = useState<ReportTab>('employee');
  const [filters, setFilters] = useState({ dateFrom: '', dateTo: '', employeeId: '', serviceId: '', status: '' });
  const [data, setData] = useState<ReportPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      Object.entries(filters).forEach(([k, v]) => {
        if (v) qs.set(k, v);
      });
      const res = await api<ReportPayload>(`/api/reports?${qs.toString()}`);
      setData(res);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to load reports.');
    } finally {
      setLoading(false);
    }
  }, [filters, onNotify]);

  useEffect(() => {
    void load();
  }, [load]);

  function getActiveRows(): Record<string, unknown>[] {
    if (!data) return [];
    switch (tab) {
      case 'employee':
        return data.employeeWise;
      case 'service':
        return data.serviceWise;
      case 'daily':
        return data.dailyUploads;
      case 'proposals':
        return data.proposals.map((p) => ({
          ProposalID: p.proposalCode,
          Business: p.businessName,
          Owner: p.ownerName,
          Amount: p.finalAmount,
          Status: p.status,
          WhatsAppStatus: p.whatsappStatus,
          CreatedBy: p.createdByName,
          Date: String(p.createdAt || '').slice(0, 10),
        }));
      case 'followups':
        return data.followups.map((f) => ({
          Date: f.followupDate,
          Time: f.followupTime,
          Business: f.businessName,
          Type: f.type,
          Status: f.status,
          Assigned: f.assignedName,
          Remarks: f.remarks,
        }));
      case 'sales':
        return data.clients.map((c) => ({
          ClientID: c.clientCode,
          Business: c.businessName,
          City: c.city,
          DealAmount: c.dealAmount,
          PaidAmount: c.paidAmount,
          PaymentStatus: c.paymentStatus,
          ProjectStatus: c.projectStatus,
          ConversionDate: c.conversionDate,
        }));
      case 'lost':
        return data.leads
          .filter((l) => l.status === 'Lost Lead')
          .map((l) => ({
            LeadID: l.leadCode,
            Business: l.businessName,
            Owner: l.ownerName,
            City: l.city,
            Source: l.source,
            Assigned: l.assignedName,
            Remarks: l.remarks,
          }));
      default:
        return data.leads.map((l) => ({
          LeadID: l.leadCode,
          Business: l.businessName,
          Owner: l.ownerName,
          Mobile: l.mobile,
          City: l.city,
          Category: l.category,
          Status: l.status,
          Assigned: l.assignedName,
          Created: String(l.createdAt || '').slice(0, 10),
        }));
    }
  }

  function downloadCsv() {
    const rows = getActiveRows();
    if (!rows.length) {
      onNotify('info', 'No data rows available to export.');
      return;
    }
    exportRowsToCsv(`cybernet_report_${tab}.csv`, rows);
  }

  function downloadExcel() {
    const rows = getActiveRows();
    if (!rows.length) {
      onNotify('info', 'No data rows available to export.');
      return;
    }
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Report');
    XLSX.writeFile(wb, `cybernet_report_${tab}.xlsx`);
  }

  const tabs: { key: ReportTab; label: string }[] = [
    { key: 'employee', label: 'Employee Performance' },
    { key: 'service', label: 'Service-Wise Leads' },
    { key: 'leads', label: 'Total Leads' },
    { key: 'daily', label: 'Daily Uploads' },
    { key: 'proposals', label: 'Proposals & Acceptance' },
    { key: 'followups', label: 'Follow-ups' },
    { key: 'sales', label: 'Monthly Sales' },
    { key: 'lost', label: 'Lost Leads' },
  ];

  const rows = getActiveRows();
  const headers = rows.length ? Object.keys(rows[0]) : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Reports &amp; Analytics</h1>
          <p className="text-xs text-slate-500">Filter by date range, employee, service, or status and export to CSV or Excel.</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={downloadCsv} className={btnSecondaryCls}><Download className="h-3.5 w-3.5" /> Export CSV</button>
          <button type="button" onClick={downloadExcel} className={btnSecondaryCls}><Download className="h-3.5 w-3.5" /> Export Excel</button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-3 lg:grid-cols-5">
        <input type="date" value={filters.dateFrom} onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value })} className={inputCls} title="From date" />
        <input type="date" value={filters.dateTo} onChange={(e) => setFilters({ ...filters, dateTo: e.target.value })} className={inputCls} title="To date" />
        {user.role === 'admin' && (
          <select value={filters.employeeId} onChange={(e) => setFilters({ ...filters, employeeId: e.target.value })} className={inputCls}>
            <option value="">All Employees</option>
            {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        )}
        <select value={filters.serviceId} onChange={(e) => setFilters({ ...filters, serviceId: e.target.value })} className={inputCls}>
          <option value="">All Services</option>
          {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })} className={inputCls}>
          <option value="">All Lead Statuses</option>
          {LEAD_STAGES.map((st) => <option key={st} value={st}>{st}</option>)}
        </select>
      </div>

      {/* Summary Strip */}
      {data && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-5">
          {[
            ['Total Leads', data.summary.totalLeads],
            ['Conversion Rate', `${data.summary.conversionRate}%`],
            ['Proposal Acceptance', `${data.summary.acceptanceRate}%`],
            ['Total Sales', formatINR(data.summary.totalSales)],
            ['Pending Payments', formatINR(data.summary.pendingPayments)],
          ].map(([l, v]) => (
            <div key={String(l)} className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">{l}</div>
              <div className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">{v}</div>
            </div>
          ))}
        </div>
      )}

      {/* Report Tabs */}
      <div className="flex flex-wrap gap-1 rounded-lg bg-slate-200/70 p-1">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              tab === t.key ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Optional Chart for Service/Employee/Daily */}
      {data && (tab === 'employee' || tab === 'service' || tab === 'daily') && (
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              {tab === 'employee' ? (
                <BarChart data={data.employeeWise}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="employee" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                  <Bar dataKey="totalLeads" name="Leads" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="converted" name="Converted" fill="#15803d" radius={[4, 4, 0, 0]} />
                </BarChart>
              ) : tab === 'service' ? (
                <BarChart data={data.serviceWise.slice(0, 8)}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="service" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} tickFormatter={(v) => String(v).slice(0, 14)} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                  <Bar dataKey="leadsIdentified" name="Leads" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="proposalsCreated" name="Proposals" fill="#15803d" radius={[4, 4, 0, 0]} />
                </BarChart>
              ) : (
                <BarChart data={data.dailyUploads}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                  <Bar dataKey="count" name="Leads Added" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Report Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {loading ? (
          <div className="h-48 animate-pulse bg-slate-50" />
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">No records match the selected filters for this report.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  {headers.map((h) => (
                    <th key={h} className="px-4 py-3 font-semibold capitalize">
                      {h.replace(/([A-Z])/g, ' $1')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r, i) => (
                  <tr key={i} className="hover:bg-slate-50">
                    {headers.map((h) => {
                      const val = r[h];
                      const isMoney = /amount|value|sales/i.test(h) && typeof val === 'number';
                      return (
                        <td key={h} className={`px-4 py-2.5 ${isMoney ? 'font-mono tabular-nums text-slate-900' : 'text-slate-700'}`}>
                          {isMoney ? formatINR(val) : String(val ?? '—')}
                        </td>
                      );
                    })}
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
