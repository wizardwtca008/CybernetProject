import { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { Plus, Upload, FileText, CalendarClock, ArrowUpRight, AlertTriangle } from 'lucide-react';
import { api } from '../api';
import type { DashboardSummary, Proposal, User } from '../types';
import {
  formatDate,
  formatINR,
  getLeadStatusColor,
  getProposalStatusColor,
  getWaStatusColor,
  todayDateStr,
} from '../utils/format';
import { btnPrimaryCls, btnSecondaryCls } from '../components/UI';

export function DashboardPage({
  user,
  onNavigate,
  onOpenLead,
  onOpenProposal,
}: {
  user: User;
  onNavigate: (page: string) => void;
  onOpenLead: (id: string) => void;
  onOpenProposal: (p: Proposal) => void;
}) {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    api<DashboardSummary>('/api/dashboard')
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load dashboard');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-lg border border-slate-200 bg-white" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="h-72 animate-pulse rounded-lg border border-slate-200 bg-white" />
          <div className="h-72 animate-pulse rounded-lg border border-slate-200 bg-white" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-lg border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
        {error || 'Unable to load dashboard metrics.'}
      </div>
    );
  }

  const { stats, charts } = data;
  const today = todayDateStr();
  const convRate = stats.totalLeads ? Math.round((stats.convertedClients / stats.totalLeads) * 100) : 0;

  const kpiCards = [
    { label: 'Total Leads', value: stats.totalLeads, sub: `${stats.todaysLeads} added today`, action: 'leads' },
    { label: 'New Leads', value: stats.newLeads, sub: 'Awaiting profiling', action: 'leads' },
    { label: 'Contacted Leads', value: stats.contactedLeads, sub: 'Active outreach', action: 'pipeline' },
    { label: 'Proposals Sent', value: stats.proposalsSent, sub: `${stats.interestedLeads} interested`, action: 'proposals' },
    {
      label: 'Follow-ups Due',
      value: stats.followupsDueToday,
      sub: stats.overdueFollowups > 0 ? `${stats.overdueFollowups} overdue` : 'No overdue items',
      warn: stats.overdueFollowups > 0,
      action: 'followups',
    },
    { label: 'Converted Clients', value: stats.convertedClients, sub: `${convRate}% conversion rate`, action: 'clients' },
    { label: 'Lost Leads', value: stats.lostLeads, sub: 'Closed lost', action: 'leads' },
    { label: 'Total Sales', value: formatINR(stats.totalSales), sub: `${formatINR(stats.collectedPayments)} collected`, action: 'clients' },
    { label: 'Pending Payments', value: formatINR(stats.pendingPayments), sub: 'Outstanding balance', warn: stats.pendingPayments > 0, action: 'clients' },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Quick Actions */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Welcome back, {user.name.split(' ')[0]}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            {user.role === 'admin' ? 'Organization-wide CRM metrics' : 'Your assigned leads, proposals, and follow-ups'} · {formatDate(today)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => onNavigate('upload-leads')} className={btnSecondaryCls}>
            <Upload className="h-3.5 w-3.5" /> Upload Leads
          </button>
          <button type="button" onClick={() => onNavigate('proposal-builder')} className={btnSecondaryCls}>
            <FileText className="h-3.5 w-3.5" /> New Proposal
          </button>
          <button type="button" onClick={() => onNavigate('add-lead')} className={btnPrimaryCls}>
            <Plus className="h-3.5 w-3.5" /> Add Lead
          </button>
        </div>
      </div>

      {/* Overdue Alert */}
      {stats.overdueFollowups > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
            <span>
              <strong>{stats.overdueFollowups} overdue follow-up{stats.overdueFollowups === 1 ? '' : 's'}</strong> require attention alongside{' '}
              <strong>{stats.followupsDueToday}</strong> scheduled for today.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('followups')}
            className="font-semibold text-amber-900 underline underline-offset-2 hover:text-amber-700 whitespace-nowrap"
          >
            Review follow-ups
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3.5 md:grid-cols-3 xl:grid-cols-5">
        {kpiCards.map((k) => (
          <button
            key={k.label}
            type="button"
            onClick={() => onNavigate(k.action)}
            className="group rounded-lg border border-slate-200 bg-white p-4 text-left transition-colors hover:border-blue-300"
          >
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="truncate">{k.label}</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-slate-300 transition-colors group-hover:text-blue-600 shrink-0" />
            </div>
            <div className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {k.value}
            </div>
            <div className={`mt-1 text-[11px] tabular-nums ${k.warn ? 'font-medium text-amber-700' : 'text-slate-500'}`}>
              {k.sub}
            </div>
          </button>
        ))}
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Leads Added by Date</h2>
              <p className="text-xs text-slate-500">Last 10 days intake trend</p>
            </div>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.leadsByDate}>
                <defs>
                  <linearGradient id="leadFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1d4ed8" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#1d4ed8" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#cbd5e1', fontSize: 12 }} />
                <Area type="monotone" dataKey="count" name="Leads" stroke="#1d4ed8" strokeWidth={2} fill="url(#leadFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900">Monthly Sales Revenue</h2>
            <p className="text-xs text-slate-500">Booked deal value vs collected payments (INR)</p>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.monthlySales}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(val) => formatINR(Number(val))} contentStyle={{ borderRadius: 8, borderColor: '#cbd5e1', fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="revenue" name="Deal Revenue" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="collected" name="Collected" fill="#15803d" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Proposal Performance</h2>
          <p className="mb-4 text-xs text-slate-500">Generated, sent &amp; accepted by week</p>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.proposalPerformance}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#cbd5e1', fontSize: 12 }} />
                <Bar dataKey="generated" name="Generated" fill="#94a3b8" radius={[3, 3, 0, 0]} />
                <Bar dataKey="sent" name="Sent" fill="#1d4ed8" radius={[3, 3, 0, 0]} />
                <Bar dataKey="accepted" name="Accepted" fill="#15803d" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Service-Wise Leads</h2>
          <p className="mb-4 text-xs text-slate-500">Top identified business service needs</p>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.serviceWiseLeads} layout="vertical" margin={{ left: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="service" width={110} tick={{ fontSize: 10, fill: '#475569' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#cbd5e1', fontSize: 12 }} />
                <Bar dataKey="count" name="Leads" fill="#2563eb" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Conversion Funnel</h2>
          <p className="mb-4 text-xs text-slate-500">Progression from new lead to client</p>
          <div className="space-y-2.5">
            {charts.conversionFunnel.map((item) => {
              const max = Math.max(1, charts.conversionFunnel[0]?.count || 1);
              const pct = Math.round((item.count / max) * 100);
              return (
                <div key={item.stage} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-700">{item.stage}</span>
                    <span className="font-mono text-slate-900 tabular-nums">
                      {item.count} <span className="text-slate-400">({pct}%)</span>
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${item.stage === 'Converted' ? 'bg-emerald-600' : 'bg-blue-700'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Employee Performance */}
      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Employee-Wise Performance</h2>
            <p className="text-xs text-slate-500">Leads assigned, proposals prepared, conversions, and sales revenue</p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2.5 pr-4 font-medium">Executive</th>
                <th className="py-2.5 px-4 text-right font-medium">Leads</th>
                <th className="py-2.5 px-4 text-right font-medium">Proposals</th>
                <th className="py-2.5 px-4 text-right font-medium">Converted</th>
                <th className="py-2.5 px-4 text-right font-medium">Conversion Rate</th>
                <th className="py-2.5 pl-4 text-right font-medium">Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {charts.employeePerformance.map((e) => (
                <tr key={e.name} className="hover:bg-slate-50">
                  <td className="py-2.5 pr-4 font-medium text-slate-900">{e.name}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">{e.leads}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">{e.proposals}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-700 font-medium">{e.converted}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                    {e.leads ? Math.round((e.converted / e.leads) * 100) : 0}%
                  </td>
                  <td className="py-2.5 pl-4 text-right font-mono tabular-nums font-medium text-slate-900">
                    {formatINR(e.revenue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Lists Row */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* Recent Leads */}
        <div className="rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">Recent Leads</h2>
            <button type="button" onClick={() => onNavigate('leads')} className="text-xs font-medium text-blue-700 hover:underline">
              View all
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {data.recentLeads.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => onOpenLead(l.id)}
                className="flex w-full items-center justify-between px-5 py-3 text-left transition-colors hover:bg-slate-50"
              >
                <div className="min-w-0 pr-3">
                  <div className="truncate text-sm font-medium text-slate-900">{l.businessName}</div>
                  <div className="mt-0.5 text-xs text-slate-500 truncate">
                    {l.ownerName} · {l.city}
                  </div>
                </div>
                <span className={`shrink-0 text-xs font-medium ${getLeadStatusColor(l.status)}`}>{l.status}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Today's & Overdue Follow-ups */}
        <div className="rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">Today &amp; Overdue Follow-ups</h2>
            <button type="button" onClick={() => onNavigate('followups')} className="text-xs font-medium text-blue-700 hover:underline">
              Manage
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {data.todaysFollowups.length === 0 ? (
              <div className="px-5 py-8 text-center text-xs text-slate-500">All scheduled follow-ups are clear for today.</div>
            ) : (
              data.todaysFollowups.map((f) => {
                const overdue = f.followupDate < today;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => onOpenLead(f.leadId)}
                    className="flex w-full items-start justify-between px-5 py-3 text-left hover:bg-slate-50"
                  >
                    <div className="min-w-0 pr-3">
                      <div className="truncate text-sm font-medium text-slate-900">{f.businessName}</div>
                      <div className="mt-0.5 text-xs text-slate-500 truncate">{f.type} · {f.remarks || 'No remarks'}</div>
                    </div>
                    <div className={`shrink-0 text-right font-mono text-[11px] tabular-nums ${overdue ? 'font-semibold text-rose-700' : 'text-slate-600'}`}>
                      <div>{overdue ? 'Overdue' : 'Today'}</div>
                      <div>{f.followupTime}</div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
          {data.upcomingFollowups.length > 0 && (
            <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-2.5 text-[11px] text-slate-500 flex items-center justify-between">
              <span className="inline-flex items-center gap-1">
                <CalendarClock className="h-3.5 w-3.5" /> Next upcoming: {data.upcomingFollowups[0].businessName} ({formatDate(data.upcomingFollowups[0].followupDate)})
              </span>
            </div>
          )}
        </div>

        {/* Recently Sent Proposals */}
        <div className="rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">Recent Proposals</h2>
            <button type="button" onClick={() => onNavigate('proposals')} className="text-xs font-medium text-blue-700 hover:underline">
              History
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {data.recentProposals.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onOpenProposal(p)}
                className="flex w-full items-center justify-between px-5 py-3 text-left hover:bg-slate-50"
              >
                <div className="min-w-0 pr-3">
                  <div className="truncate text-sm font-medium text-slate-900">{p.businessName}</div>
                  <div className="mt-0.5 text-xs text-slate-500 truncate">
                    <span className="font-mono">{p.proposalCode}</span> · <span className={getWaStatusColor(p.whatsappStatus)}>{p.whatsappStatus}</span>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="font-mono text-xs font-semibold text-slate-900 tabular-nums">{formatINR(p.finalAmount)}</div>
                  <div className={`text-[11px] font-medium ${getProposalStatusColor(p.status)}`}>{p.status}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
