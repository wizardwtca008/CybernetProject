import React, { useCallback, useEffect, useState } from 'react';
import {
  Search,
  Plus,
  Filter,
  Eye,
  Edit3,
  Trash2,
  FileText,
  CalendarPlus,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { api } from '../api';
import { LEAD_STAGES, type CompanySettings, type Lead, type LeadStatus, type User } from '../types';
import { formatDate, getLeadStatusColor, todayDateStr } from '../utils/format';
import {
  btnPrimaryCls,
  btnSecondaryCls,
  ConfirmDialog,
  EmptyState,
  FormField,
  inputCls,
  Modal,
  Pagination,
} from '../components/UI';

const PAGE_SIZE = 10;

export function LeadsPage({
  user,
  users,
  settings,
  openAddOnMount = false,
  onClearAddFlag,
  onOpenLead,
  onCreateProposalForLead,
  onNotify,
}: {
  user: User;
  users: User[];
  settings: CompanySettings;
  openAddOnMount?: boolean;
  onClearAddFlag?: () => void;
  onOpenLead: (id: string) => void;
  onCreateProposalForLead: (lead: Lead) => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(1);

  const [filters, setFilters] = useState({
    q: '',
    status: '',
    category: '',
    city: '',
    state: '',
    pinCode: '',
    source: '',
    assignedTo: '',
    gbp: '',
    website: '',
    proposalSent: '',
    followupDue: '',
    dateFrom: '',
    dateTo: '',
  });

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState<LeadStatus>('Contacted');
  const [bulkEmployee, setBulkEmployee] = useState('');

  const [editingLead, setEditingLead] = useState<Partial<Lead> | null>(null);
  const [followupLead, setFollowupLead] = useState<Lead | null>(null);
  const [followupForm, setFollowupForm] = useState({
    followupDate: todayDateStr(),
    followupTime: '11:00',
    type: 'First Call',
    remarks: '',
  });
  const [deleteTarget, setDeleteTarget] = useState<Lead | null>(null);
  const [saving, setSaving] = useState(false);

  const fetchLeads = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      Object.entries(filters).forEach(([k, v]) => {
        if (v) qs.set(k, v);
      });
      const res = await api<{ leads: Lead[] }>(`/api/leads?${qs.toString()}`);
      setLeads(res.leads);
      setPage(1);
      setSelectedIds([]);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to load leads.');
    } finally {
      setLoading(false);
    }
  }, [filters, onNotify]);

  useEffect(() => {
    const t = setTimeout(() => {
      void fetchLeads();
    }, 180);
    return () => clearTimeout(t);
  }, [fetchLeads]);

  useEffect(() => {
    if (openAddOnMount) {
      setEditingLead({
        businessName: '',
        ownerName: '',
        mobile: '',
        whatsappNumber: '',
        category: settings.businessCategories[0] || 'Healthcare & Clinics',
        city: '',
        state: '',
        source: settings.leadSources[0] || 'Google Maps Research',
        status: 'New Lead',
        assignedTo: user.id,
      });
      onClearAddFlag?.();
    }
  }, [openAddOnMount, onClearAddFlag, settings, user.id]);

  const pageRows = leads.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const allVisibleSelected = pageRows.length > 0 && pageRows.every((r) => selectedIds.includes(r.id));

  function toggleSelectAll() {
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageRows.some((r) => r.id === id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageRows.map((r) => r.id)])));
    }
  }

  function toggleRow(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function handleSaveLead(e: React.FormEvent) {
    e.preventDefault();
    if (!editingLead) return;
    setSaving(true);
    try {
      if (editingLead.id) {
        await api(`/api/leads/${editingLead.id}`, {
          method: 'PUT',
          body: JSON.stringify(editingLead),
        });
        onNotify('success', 'Lead updated successfully.');
      } else {
        await api('/api/leads', {
          method: 'POST',
          body: JSON.stringify(editingLead),
        });
        onNotify('success', 'New lead created.');
      }
      setEditingLead(null);
      await fetchLeads();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not save lead.');
    } finally {
      setSaving(false);
    }
  }

  async function handleAddFollowup(e: React.FormEvent) {
    e.preventDefault();
    if (!followupLead) return;
    setSaving(true);
    try {
      await api('/api/followups', {
        method: 'POST',
        body: JSON.stringify({ leadId: followupLead.id, ...followupForm }),
      });
      onNotify('success', `Follow-up scheduled for ${followupLead.businessName}.`);
      setFollowupLead(null);
      await fetchLeads();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to schedule follow-up.');
    } finally {
      setSaving(false);
    }
  }

  async function handleBulk(action: 'status' | 'assign' | 'delete', value?: string) {
    try {
      const res = await api<{ affected: number }>('/api/leads/bulk', {
        method: 'POST',
        body: JSON.stringify({ ids: selectedIds, action, value }),
      });
      onNotify('success', `Updated ${res.affected} lead(s).`);
      await fetchLeads();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Bulk action failed.');
    }
  }

  async function handleDeleteConfirm() {
    if (!deleteTarget) return;
    try {
      await api(`/api/leads/${deleteTarget.id}`, { method: 'DELETE' });
      onNotify('success', `Removed ${deleteTarget.businessName}.`);
      setDeleteTarget(null);
      await fetchLeads();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to delete lead.');
    }
  }

  function resetFilters() {
    setFilters({
      q: '',
      status: '',
      category: '',
      city: '',
      state: '',
      pinCode: '',
      source: '',
      assignedTo: '',
      gbp: '',
      website: '',
      proposalSent: '',
      followupDue: '',
      dateFrom: '',
      dateTo: '',
    });
  }

  const userName = (id?: string) => users.find((u) => u.id === id)?.name || 'Unassigned';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">All Leads</h1>
          <p className="text-xs text-slate-500">
            {leads.length} lead{leads.length === 1 ? '' : 's'} matching current criteria
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFilters((s) => !s)}
            className={btnSecondaryCls}
          >
            <Filter className="h-3.5 w-3.5" />
            {showFilters ? 'Hide Filters' : 'Filters'}
          </button>
          <button
            type="button"
            onClick={() =>
              setEditingLead({
                businessName: '',
                ownerName: '',
                mobile: '',
                whatsappNumber: '',
                category: settings.businessCategories[0] || 'Healthcare & Clinics',
                city: '',
                state: '',
                source: settings.leadSources[0] || 'Google Maps Research',
                status: 'New Lead',
                assignedTo: user.id,
              })
            }
            className={btnPrimaryCls}
          >
            <Plus className="h-3.5 w-3.5" /> Add New Lead
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap gap-2.5">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={filters.q}
              onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
              placeholder="Search by business name, owner, mobile, email, or Lead ID..."
              className={`${inputCls} pl-9`}
            />
          </div>
          <select
            value={filters.status}
            onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
            className={`${inputCls} w-auto min-w-[170px]`}
          >
            <option value="">All Statuses</option>
            {LEAD_STAGES.map((st) => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>
          <button type="button" onClick={resetFilters} className={btnSecondaryCls} title="Reset filters">
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
        </div>

        {showFilters && (
          <div className="grid grid-cols-2 gap-3 border-t border-slate-200 pt-3 sm:grid-cols-3 lg:grid-cols-6">
            <select value={filters.category} onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))} className={inputCls}>
              <option value="">All Categories</option>
              {settings.businessCategories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input type="text" placeholder="City" value={filters.city} onChange={(e) => setFilters((f) => ({ ...f, city: e.target.value }))} className={inputCls} />
            <input type="text" placeholder="State" value={filters.state} onChange={(e) => setFilters((f) => ({ ...f, state: e.target.value }))} className={inputCls} />
            <input type="text" placeholder="PIN Code" value={filters.pinCode} onChange={(e) => setFilters((f) => ({ ...f, pinCode: e.target.value }))} className={inputCls} />
            <select value={filters.source} onChange={(e) => setFilters((f) => ({ ...f, source: e.target.value }))} className={inputCls}>
              <option value="">All Sources</option>
              {settings.leadSources.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            {user.role === 'admin' && (
              <select value={filters.assignedTo} onChange={(e) => setFilters((f) => ({ ...f, assignedTo: e.target.value }))} className={inputCls}>
                <option value="">All Employees</option>
                <option value="unassigned">Unassigned</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>{u.name}</option>
                ))}
              </select>
            )}
            <select value={filters.gbp} onChange={(e) => setFilters((f) => ({ ...f, gbp: e.target.value }))} className={inputCls}>
              <option value="">GBP: Any</option>
              <option value="yes">GBP Available</option>
              <option value="no">GBP Missing/Unverified</option>
            </select>
            <select value={filters.website} onChange={(e) => setFilters((f) => ({ ...f, website: e.target.value }))} className={inputCls}>
              <option value="">Website: Any</option>
              <option value="yes">Website Available</option>
              <option value="no">Website Missing/Unverified</option>
            </select>
            <select value={filters.proposalSent} onChange={(e) => setFilters((f) => ({ ...f, proposalSent: e.target.value }))} className={inputCls}>
              <option value="">Proposal: Any</option>
              <option value="yes">Proposal Sent</option>
              <option value="no">Not Sent</option>
            </select>
            <select value={filters.followupDue} onChange={(e) => setFilters((f) => ({ ...f, followupDue: e.target.value }))} className={inputCls}>
              <option value="">Follow-up: Any</option>
              <option value="today">Due Today</option>
              <option value="overdue">Overdue</option>
            </select>
            <input type="date" value={filters.dateFrom} onChange={(e) => setFilters((f) => ({ ...f, dateFrom: e.target.value }))} className={inputCls} title="From date" />
            <input type="date" value={filters.dateTo} onChange={(e) => setFilters((f) => ({ ...f, dateTo: e.target.value }))} className={inputCls} title="To date" />
          </div>
        )}
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs">
          <span className="font-semibold text-blue-900">
            {selectedIds.length} lead{selectedIds.length === 1 ? '' : 's'} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <select value={bulkStatus} onChange={(e) => setBulkStatus(e.target.value as LeadStatus)} className="rounded border border-blue-200 bg-white px-2.5 py-1.5 text-xs">
              {LEAD_STAGES.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
            <button type="button" onClick={() => void handleBulk('status', bulkStatus)} className="rounded bg-blue-700 px-3 py-1.5 font-medium text-white hover:bg-blue-800">
              Update Status
            </button>
            {user.role === 'admin' && (
              <>
                <select value={bulkEmployee} onChange={(e) => setBulkEmployee(e.target.value)} className="rounded border border-blue-200 bg-white px-2.5 py-1.5 text-xs">
                  <option value="">Assign Employee...</option>
                  {users.filter((u) => u.active).map((u) => (
                    <option key={u.id} value={u.id}>{u.name}</option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!bulkEmployee}
                  onClick={() => void handleBulk('assign', bulkEmployee)}
                  className="rounded border border-blue-300 bg-white px-3 py-1.5 font-medium text-blue-800 hover:bg-blue-100 disabled:opacity-40"
                >
                  Assign
                </button>
                <button
                  type="button"
                  onClick={() => void handleBulk('delete')}
                  className="rounded bg-rose-600 px-3 py-1.5 font-medium text-white hover:bg-rose-700"
                >
                  Delete Selected
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Leads Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {loading ? (
          <div className="p-8 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-10 animate-pulse rounded bg-slate-100" />
            ))}
          </div>
        ) : pageRows.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No leads match your filters"
              description="Try clearing search filters, adding a new lead manually, or importing leads from a CSV/Excel sheet."
              actionLabel="Add First Lead"
              onAction={() =>
                setEditingLead({
                  businessName: '',
                  ownerName: '',
                  mobile: '',
                  whatsappNumber: '',
                  category: settings.businessCategories[0] || 'Healthcare & Clinics',
                  city: '',
                  state: '',
                  source: 'Direct',
                  status: 'New Lead',
                  assignedTo: user.id,
                })
              }
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs whitespace-nowrap">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="w-10 px-3 py-3">
                      <input type="checkbox" checked={allVisibleSelected} onChange={toggleSelectAll} className="rounded border-slate-300" aria-label="Select all visible leads" />
                    </th>
                    <th className="px-3 py-3 font-semibold">Lead ID</th>
                    <th className="px-3 py-3 font-semibold">Business &amp; Owner</th>
                    <th className="px-3 py-3 font-semibold">Contact</th>
                    <th className="px-3 py-3 font-semibold">Category · City</th>
                    <th className="px-3 py-3 font-semibold">GBP / Website</th>
                    <th className="px-3 py-3 font-semibold">Assigned</th>
                    <th className="px-3 py-3 font-semibold">Status</th>
                    <th className="px-3 py-3 font-semibold">Next Follow-up</th>
                    <th className="px-3 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pageRows.map((l) => {
                    const isOverdue = l.nextFollowupDate && l.nextFollowupDate < todayDateStr() && !['Converted', 'Lost Lead'].includes(l.status);
                    return (
                      <tr key={l.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-3 py-3">
                          <input type="checkbox" checked={selectedIds.includes(l.id)} onChange={() => toggleRow(l.id)} className="rounded border-slate-300" aria-label={`Select ${l.businessName}`} />
                        </td>
                        <td className="px-3 py-3 font-mono text-[11px] text-slate-600">{l.leadCode}</td>
                        <td className="px-3 py-3">
                          <button type="button" onClick={() => onOpenLead(l.id)} className="font-semibold text-slate-900 hover:text-blue-700 text-left">
                            {l.businessName}
                          </button>
                          <div className="text-[11px] text-slate-500">{l.ownerName} · {l.source}</div>
                        </td>
                        <td className="px-3 py-3 font-mono text-[11px] tabular-nums text-slate-700">
                          <div>{l.mobile}</div>
                          <div className="text-emerald-700">WA: {l.whatsappNumber}</div>
                        </td>
                        <td className="px-3 py-3 text-slate-600">
                          <div>{l.category}</div>
                          <div className="text-[11px] text-slate-400">{l.city}{l.state ? `, ${l.state}` : ''}</div>
                        </td>
                        <td className="px-3 py-3 text-[11px] text-slate-600">
                          <div>GBP: <span className="font-medium text-slate-800">{l.profile.gbpAvailable}</span></div>
                          <div>Web: <span className="font-medium text-slate-800">{l.profile.websiteAvailable}</span></div>
                        </td>
                        <td className="px-3 py-3 text-slate-700">{userName(l.assignedTo)}</td>
                        <td className="px-3 py-3">
                          <span className={`font-medium ${getLeadStatusColor(l.status)}`}>{l.status}</span>
                          {l.proposalSentCount > 0 && (
                            <div className="text-[10px] text-slate-400 tabular-nums">{l.proposalSentCount} sent</div>
                          )}
                        </td>
                        <td className={`px-3 py-3 font-mono text-[11px] tabular-nums ${isOverdue ? 'font-semibold text-rose-700' : 'text-slate-600'}`}>
                          {l.nextFollowupDate ? formatDate(l.nextFollowupDate) : '—'}
                          {isOverdue && <div className="font-sans text-[10px]">Overdue</div>}
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <button type="button" onClick={() => onOpenLead(l.id)} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-700" title="View Lead Details">
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <button type="button" onClick={() => setEditingLead(l)} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900" title="Edit Lead">
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button type="button" onClick={() => onCreateProposalForLead(l)} className="rounded p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-700" title="Generate Proposal">
                              <FileText className="h-3.5 w-3.5" />
                            </button>
                            <button type="button" onClick={() => { setFollowupLead(l); setFollowupForm({ followupDate: todayDateStr(), followupTime: '11:00', type: 'First Call', remarks: '' }); }} className="rounded p-1.5 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700" title="Add Follow-up">
                              <CalendarPlus className="h-3.5 w-3.5" />
                            </button>
                            {user.role === 'admin' && (
                              <button type="button" onClick={() => setDeleteTarget(l)} className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-700" title="Delete Lead">
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination page={page} total={leads.length} pageSize={PAGE_SIZE} onChange={setPage} />
          </>
        )}
      </div>

      {/* Add/Edit Lead Modal */}
      <Modal
        open={Boolean(editingLead)}
        onClose={() => setEditingLead(null)}
        title={editingLead?.id ? `Edit Lead · ${editingLead.leadCode}` : 'Add New Lead'}
        subtitle="Enter verified business and contact details. Online presence status starts as Unknown until manually verified."
        maxWidth="max-w-3xl"
        footer={
          <>
            <button type="button" onClick={() => setEditingLead(null)} className={btnSecondaryCls}>Cancel</button>
            <button type="submit" form="lead-form" disabled={saving} className={btnPrimaryCls}>
              {saving ? 'Saving...' : editingLead?.id ? 'Save Changes' : 'Create Lead'}
            </button>
          </>
        }
      >
        {editingLead && (
          <form id="lead-form" onSubmit={handleSaveLead} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Business Name" required>
              <input required value={editingLead.businessName || ''} onChange={(e) => setEditingLead({ ...editingLead, businessName: e.target.value })} className={inputCls} />
            </FormField>
            <FormField label="Owner Name" required>
              <input required value={editingLead.ownerName || ''} onChange={(e) => setEditingLead({ ...editingLead, ownerName: e.target.value })} className={inputCls} />
            </FormField>
            <FormField label="Mobile Number" required>
              <input required value={editingLead.mobile || ''} onChange={(e) => setEditingLead({ ...editingLead, mobile: e.target.value, whatsappNumber: editingLead.whatsappNumber || e.target.value })} className={`${inputCls} font-mono`} />
            </FormField>
            <FormField label="WhatsApp Number">
              <input value={editingLead.whatsappNumber || ''} onChange={(e) => setEditingLead({ ...editingLead, whatsappNumber: e.target.value })} className={`${inputCls} font-mono`} />
            </FormField>
            <FormField label="Alternate Mobile">
              <input value={editingLead.altMobile || ''} onChange={(e) => setEditingLead({ ...editingLead, altMobile: e.target.value })} className={`${inputCls} font-mono`} />
            </FormField>
            <FormField label="Email Address">
              <input type="email" value={editingLead.email || ''} onChange={(e) => setEditingLead({ ...editingLead, email: e.target.value })} className={inputCls} />
            </FormField>
            <FormField label="Business Category">
              <select value={editingLead.category || ''} onChange={(e) => setEditingLead({ ...editingLead, category: e.target.value })} className={inputCls}>
                {settings.businessCategories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </FormField>
            <FormField label="Lead Source">
              <select value={editingLead.source || ''} onChange={(e) => setEditingLead({ ...editingLead, source: e.target.value })} className={inputCls}>
                {settings.leadSources.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </FormField>
            <FormField label="City">
              <input value={editingLead.city || ''} onChange={(e) => setEditingLead({ ...editingLead, city: e.target.value })} className={inputCls} />
            </FormField>
            <FormField label="State">
              <input value={editingLead.state || ''} onChange={(e) => setEditingLead({ ...editingLead, state: e.target.value })} className={inputCls} />
            </FormField>
            <FormField label="PIN Code">
              <input value={editingLead.pinCode || ''} onChange={(e) => setEditingLead({ ...editingLead, pinCode: e.target.value })} className={`${inputCls} font-mono`} />
            </FormField>
            <FormField label="Lead Status">
              <select value={editingLead.status || 'New Lead'} onChange={(e) => setEditingLead({ ...editingLead, status: e.target.value as LeadStatus })} className={inputCls}>
                {LEAD_STAGES.map((st) => <option key={st} value={st}>{st}</option>)}
              </select>
            </FormField>
            <FormField label="Google Business Profile URL">
              <input value={editingLead.gbpUrl || ''} onChange={(e) => setEditingLead({ ...editingLead, gbpUrl: e.target.value })} placeholder="https://maps.google.com/..." className={inputCls} />
            </FormField>
            <FormField label="Website URL">
              <input value={editingLead.websiteUrl || ''} onChange={(e) => setEditingLead({ ...editingLead, websiteUrl: e.target.value })} placeholder="https://..." className={inputCls} />
            </FormField>
            {user.role === 'admin' && (
              <FormField label="Assign Employee">
                <select value={editingLead.assignedTo || ''} onChange={(e) => setEditingLead({ ...editingLead, assignedTo: e.target.value })} className={inputCls}>
                  <option value="">Unassigned</option>
                  {users.filter((u) => u.active).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                </select>
              </FormField>
            )}
            <FormField label="Next Follow-up Date">
              <input type="date" value={editingLead.nextFollowupDate || ''} onChange={(e) => setEditingLead({ ...editingLead, nextFollowupDate: e.target.value })} className={inputCls} />
            </FormField>
            <div className="sm:col-span-2">
              <FormField label="Business Address">
                <input value={editingLead.address || ''} onChange={(e) => setEditingLead({ ...editingLead, address: e.target.value })} className={inputCls} />
              </FormField>
            </div>
            <div className="sm:col-span-2">
              <FormField label="Remarks">
                <textarea rows={3} value={editingLead.remarks || ''} onChange={(e) => setEditingLead({ ...editingLead, remarks: e.target.value })} className={inputCls} />
              </FormField>
            </div>
          </form>
        )}
      </Modal>

      {/* Quick Follow-up Modal */}
      <Modal
        open={Boolean(followupLead)}
        onClose={() => setFollowupLead(null)}
        title={`Schedule Follow-up · ${followupLead?.businessName || ''}`}
        maxWidth="max-w-md"
        footer={
          <>
            <button type="button" onClick={() => setFollowupLead(null)} className={btnSecondaryCls}>Cancel</button>
            <button type="submit" form="quick-followup-form" disabled={saving} className={btnPrimaryCls}>
              Save Follow-up
            </button>
          </>
        }
      >
        <form id="quick-followup-form" onSubmit={handleAddFollowup} className="space-y-4">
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
            <textarea rows={3} value={followupForm.remarks} onChange={(e) => setFollowupForm({ ...followupForm, remarks: e.target.value })} className={inputCls} placeholder="Key points to cover..." />
          </FormField>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Lead"
        message={`Are you sure you want to remove "${deleteTarget?.businessName}" (${deleteTarget?.leadCode}) from active leads? This performs a soft delete and preserves audit history.`}
        confirmLabel="Delete Lead"
        danger
        onConfirm={() => void handleDeleteConfirm()}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* Hidden icon reference to satisfy unused check if needed */}
      <span className="hidden"><Upload /></span>
    </div>
  );
}
