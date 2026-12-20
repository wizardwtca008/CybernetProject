import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Upload,
  Users,
  UserPlus,
  Columns3,
  Layers,
  Tag,
  MessageSquareText,
  History,
  CalendarCheck,
  Handshake,
  UserCog,
  BarChart3,
  ArrowLeftRight,
  Settings,
  UserCircle,
  LogOut,
  Menu,
  X,
  ChevronDown,
  ChevronRight,
  Plus,
} from 'lucide-react';
import { api, setToken } from './api';
import type {
  CompanySettings,
  Lead,
  Proposal,
  ProposalTemplate,
  Service,
  ServicePlan,
  User,
} from './types';
import { ToastBanner, btnPrimaryCls } from './components/UI';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { LeadsPage } from './pages/LeadsPage';
import { LeadDetailPage } from './pages/LeadDetailPage';
import { UploadLeadsPage } from './pages/UploadLeadsPage';
import { PipelinePage } from './pages/PipelinePage';
import { ServicesPage } from './pages/ServicesPage';
import { PlansPage } from './pages/PlansPage';
import { TemplatesPage } from './pages/TemplatesPage';
import { ProposalsPage } from './pages/ProposalsPage';
import { ProposalBuilderPage } from './pages/ProposalBuilderPage';
import { ProposalViewPage } from './pages/ProposalViewPage';
import { WhatsAppModal } from './pages/WhatsAppModal';
import { FollowupsPage } from './pages/FollowupsPage';
import { ClientsPage } from './pages/ClientsPage';
import { EmployeesPage } from './pages/EmployeesPage';
import { ReportsPage } from './pages/ReportsPage';
import { ImportExportPage } from './pages/ImportExportPage';
import { SettingsPage } from './pages/SettingsPage';
import { ProfilePage } from './pages/ProfilePage';

type PageKey =
  | 'dashboard'
  | 'upload-leads'
  | 'leads'
  | 'add-lead'
  | 'pipeline'
  | 'lead-detail'
  | 'services'
  | 'plans'
  | 'templates'
  | 'proposals'
  | 'proposal-builder'
  | 'proposal-view'
  | 'followups'
  | 'clients'
  | 'employees'
  | 'reports'
  | 'import-export'
  | 'settings'
  | 'profile';

interface NavGroup {
  id: string;
  label: string;
  items: { key: PageKey; label: string; icon: React.ComponentType<{ className?: string }>; adminOnly?: boolean }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: 'core',
    label: 'Overview',
    items: [{ key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    id: 'leads',
    label: 'Leads & Pipeline',
    items: [
      { key: 'upload-leads', label: 'Upload Leads', icon: Upload },
      { key: 'leads', label: 'All Leads', icon: Users },
      { key: 'add-lead', label: 'Add New Lead', icon: UserPlus },
      { key: 'pipeline', label: 'Lead Pipeline', icon: Columns3 },
    ],
  },
  {
    id: 'catalog',
    label: 'Catalog & Proposals',
    items: [
      { key: 'services', label: 'Services Management', icon: Layers },
      { key: 'plans', label: 'Service Plans', icon: Tag },
      { key: 'templates', label: 'Proposal Templates', icon: MessageSquareText },
      { key: 'proposals', label: 'Proposal History', icon: History },
    ],
  },
  {
    id: 'sales',
    label: 'Follow-ups & Sales',
    items: [
      { key: 'followups', label: 'Follow-ups', icon: CalendarCheck },
      { key: 'clients', label: 'Clients / Converted', icon: Handshake },
    ],
  },
  {
    id: 'admin',
    label: 'Administration',
    items: [
      { key: 'employees', label: 'Employees', icon: UserCog, adminOnly: true },
      { key: 'reports', label: 'Reports & Analytics', icon: BarChart3 },
      { key: 'import-export', label: 'Import / Export', icon: ArrowLeftRight },
      { key: 'settings', label: 'Settings', icon: Settings, adminOnly: true },
      { key: 'profile', label: 'My Profile', icon: UserCircle },
    ],
  },
];

const PAGE_TITLES: Record<PageKey, string> = {
  dashboard: 'Dashboard',
  'upload-leads': 'Upload Leads',
  leads: 'All Leads',
  'add-lead': 'Add New Lead',
  pipeline: 'Lead Pipeline',
  'lead-detail': 'Lead Details',
  services: 'Services Management',
  plans: 'Service Plans',
  templates: 'Proposal Templates',
  proposals: 'Proposal History',
  'proposal-builder': 'Generate Proposal',
  'proposal-view': 'Proposal Preview',
  followups: 'Follow-ups',
  clients: 'Clients / Converted Leads',
  employees: 'Employees',
  reports: 'Reports & Analytics',
  'import-export': 'Import / Export',
  settings: 'Settings',
  profile: 'My Profile',
};

export default function App() {
  // Check public shareable proposal token URL first
  const [publicToken] = useState<string | null>(() => {
    try {
      return new URLSearchParams(window.location.search).get('proposal');
    } catch {
      return null;
    }
  });
  const [publicPayload, setPublicPayload] = useState<{
    proposal: Proposal;
    settings: CompanySettings;
    preparedBy: { name: string; designation: string; mobile: string; email: string } | null;
  } | null>(null);
  const [publicError, setPublicError] = useState('');

  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  const [page, setPage] = useState<PageKey>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [openAddLeadFlag, setOpenAddLeadFlag] = useState(false);

  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [builderLead, setBuilderLead] = useState<Lead | null>(null);
  const [editingProposal, setEditingProposal] = useState<Proposal | null>(null);
  const [viewingProposal, setViewingProposal] = useState<Proposal | null>(null);

  const [waModalProposal, setWaModalProposal] = useState<Proposal | null>(null);
  const [waModalLead, setWaModalLead] = useState<Lead | null>(null);

  const [users, setUsers] = useState<User[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [plans, setPlans] = useState<ServicePlan[]>([]);
  const [templates, setTemplates] = useState<ProposalTemplate[]>([]);
  const [settings, setSettings] = useState<CompanySettings | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const notify = useCallback((type: 'success' | 'error' | 'info', message: string) => {
    setToast({ type, message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  // Public proposal loader
  useEffect(() => {
    if (!publicToken) return;
    fetch(`/api/public/proposals/${encodeURIComponent(publicToken)}`)
      .then(async (res) => {
        if (!res.ok) throw new Error('Proposal link not found or expired.');
        return res.json();
      })
      .then((data) => setPublicPayload(data))
      .catch((err) => setPublicError(err instanceof Error ? err.message : 'Unable to load proposal.'));
  }, [publicToken]);

  const loadReferenceData = useCallback(async () => {
    const [uRes, sRes, pRes, tRes, setRes] = await Promise.all([
      api<{ users: User[] }>('/api/users'),
      api<{ services: Service[] }>('/api/services'),
      api<{ plans: ServicePlan[] }>('/api/plans'),
      api<{ templates: ProposalTemplate[] }>('/api/templates'),
      api<{ settings: CompanySettings }>('/api/settings'),
    ]);
    setUsers(uRes.users);
    setServices(sRes.services);
    setPlans(pRes.plans);
    setTemplates(tRes.templates);
    setSettings(setRes.settings);
  }, []);

  // Auth bootstrap
  useEffect(() => {
    if (publicToken) {
      setAuthChecked(true);
      return;
    }
    api<{ user: User }>('/api/auth/me')
      .then(async (res) => {
        setUser(res.user);
        await loadReferenceData();
      })
      .catch(() => {
        setUser(null);
      })
      .finally(() => setAuthChecked(true));
  }, [loadReferenceData, publicToken]);

  async function handleLogin(loggedInUser: User) {
    setUser(loggedInUser);
    await loadReferenceData();
    setPage('dashboard');
    notify('success', `Welcome back, ${loggedInUser.name}!`);
  }

  async function handleLogout() {
    try {
      await api('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setToken(null);
    setUser(null);
    setPage('dashboard');
  }

  function navigate(target: string) {
    setMobileMenuOpen(false);
    if (target === 'add-lead') {
      setPage('leads');
      setOpenAddLeadFlag(true);
      return;
    }
    if (target === 'proposal-builder') {
      setBuilderLead(null);
      setEditingProposal(null);
    }
    setPage(target as PageKey);
  }

  function openLead(id: string) {
    setSelectedLeadId(id);
    setPage('lead-detail');
    setMobileMenuOpen(false);
  }

  function openCreateProposal(lead?: Lead) {
    setBuilderLead(lead || null);
    setEditingProposal(null);
    setPage('proposal-builder');
  }

  function openEditProposal(proposal: Proposal) {
    setBuilderLead(null);
    setEditingProposal(proposal);
    setPage('proposal-builder');
  }

  function openViewProposal(proposal: Proposal) {
    setViewingProposal(proposal);
    setPage('proposal-view');
  }

  function openWhatsApp(proposal: Proposal, lead?: Lead) {
    setWaModalProposal(proposal);
    setWaModalLead(lead || null);
  }

  // Public client proposal view route
  if (publicToken) {
    if (publicError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
          <div className="max-w-md rounded-lg border border-slate-200 bg-white p-8 text-center">
            <h1 className="text-lg font-semibold text-slate-900">Proposal Unavailable</h1>
            <p className="mt-2 text-xs text-slate-500">{publicError}</p>
          </div>
        </div>
      );
    }
    if (!publicPayload) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
          Loading proposal...
        </div>
      );
    }
    return (
      <ProposalViewPage
        proposal={publicPayload.proposal}
        settings={publicPayload.settings}
        preparedBy={publicPayload.preparedBy}
        isPublic
      />
    );
  }

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading CyberNet CRM...
      </div>
    );
  }

  if (!user || !settings) {
    return <LoginPage onLogin={handleLogin} />;
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white">
      {/* Brand */}
      <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4">
        <button
          type="button"
          onClick={() => navigate('dashboard')}
          className="flex items-center gap-2.5 text-left"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-blue-700 text-xs font-bold text-white shrink-0">
            CN
          </div>
          <span className="text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap">
            {settings.brandName || 'CyberNet'} CRM
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="rounded p-1 text-slate-400 hover:bg-slate-100 lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Menus */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-3" aria-label="Main navigation">
        {NAV_GROUPS.map((group) => {
          const items = group.items.filter((i) => !i.adminOnly || user.role === 'admin');
          if (!items.length) return null;
          const isCollapsed = Boolean(collapsedGroups[group.id]);
          return (
            <div key={group.id}>
              {group.id !== 'core' && (
                <button
                  type="button"
                  onClick={() => setCollapsedGroups((prev) => ({ ...prev, [group.id]: !prev[group.id] }))}
                  className="mb-1 flex w-full items-center justify-between px-2.5 py-1 text-[11px] font-semibold text-slate-400 hover:text-slate-600"
                >
                  <span>{group.label}</span>
                  {isCollapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                </button>
              )}
              {!isCollapsed && (
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const Icon = item.icon;
                    const active =
                      page === item.key ||
                      (item.key === 'leads' && page === 'lead-detail') ||
                      (item.key === 'proposals' && (page === 'proposal-builder' || page === 'proposal-view'));
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => navigate(item.key)}
                        className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-blue-50 text-blue-800'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                        }`}
                      >
                        <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-blue-700' : 'text-slate-400'}`} />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Logout */}
      <div className="border-t border-slate-200 p-3">
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700 transition-colors"
        >
          <LogOut className="h-4 w-4 text-slate-400" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:block lg:w-64 lg:shrink-0 border-r border-slate-200 bg-white sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 max-w-[82vw] border-r border-slate-200 bg-white shadow-xl">
            {sidebarContent}
          </div>
          <button
            type="button"
            aria-label="Close overlay"
            className="flex-1 bg-slate-900/35"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="truncate text-sm font-medium text-slate-500">
              <span>{settings.brandName || 'CyberNet'}</span>
              <span className="mx-2 text-slate-300">/</span>
              <span className="font-semibold text-slate-900">{PAGE_TITLES[page]}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => openCreateProposal()}
              className={`${btnPrimaryCls} hidden sm:inline-flex`}
            >
              <Plus className="h-3.5 w-3.5" /> New Proposal
            </button>
            <button
              type="button"
              onClick={() => navigate('profile')}
              className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs hover:bg-slate-100 transition-colors"
            >
              <span className="font-semibold text-slate-900 max-w-[120px] truncate">{user.name}</span>
              <span className="hidden md:inline text-slate-400">·</span>
              <span className="hidden md:inline capitalize text-slate-500">{user.role}</span>
            </button>
          </div>
        </header>

        {/* Active Page View */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1520px] w-full mx-auto">
          {page === 'dashboard' && (
            <DashboardPage
              key={refreshTick}
              user={user}
              onNavigate={navigate}
              onOpenLead={openLead}
              onOpenProposal={openViewProposal}
            />
          )}
          {page === 'leads' && (
            <LeadsPage
              key={refreshTick}
              user={user}
              users={users}
              settings={settings}
              openAddOnMount={openAddLeadFlag}
              onClearAddFlag={() => setOpenAddLeadFlag(false)}
              onOpenLead={openLead}
              onCreateProposalForLead={openCreateProposal}
              onNotify={notify}
            />
          )}
          {page === 'lead-detail' && selectedLeadId && (
            <LeadDetailPage
              key={`${selectedLeadId}-${refreshTick}`}
              leadId={selectedLeadId}
              services={services}
              users={users}
              onBack={() => navigate('leads')}
              onCreateProposal={openCreateProposal}
              onOpenProposal={openViewProposal}
              onOpenWhatsApp={(p, l) => openWhatsApp(p, l)}
              onNotify={notify}
            />
          )}
          {page === 'upload-leads' && (
            <UploadLeadsPage
              user={user}
              users={users}
              onNotify={notify}
              onDone={() => navigate('leads')}
            />
          )}
          {page === 'pipeline' && (
            <PipelinePage
              key={refreshTick}
              users={users}
              onOpenLead={openLead}
              onNotify={notify}
            />
          )}
          {page === 'services' && (
            <ServicesPage
              user={user}
              services={services}
              onRefresh={loadReferenceData}
              onNotify={notify}
            />
          )}
          {page === 'plans' && (
            <PlansPage
              user={user}
              services={services}
              plans={plans}
              onRefresh={loadReferenceData}
              onNotify={notify}
            />
          )}
          {page === 'templates' && (
            <TemplatesPage
              user={user}
              templates={templates}
              onRefresh={loadReferenceData}
              onNotify={notify}
            />
          )}
          {page === 'proposals' && (
            <ProposalsPage
              key={refreshTick}
              users={users}
              onNewProposal={() => openCreateProposal()}
              onViewProposal={openViewProposal}
              onEditProposal={openEditProposal}
              onOpenWhatsApp={(p) => openWhatsApp(p)}
              onOpenLead={openLead}
              onNotify={notify}
            />
          )}
          {page === 'proposal-builder' && (
            <ProposalBuilderPage
              services={services}
              plans={plans}
              settings={settings}
              initialLead={builderLead}
              editingProposal={editingProposal}
              onBack={() => navigate('proposals')}
              onSaved={(prp, openWa) => {
                setRefreshTick((t) => t + 1);
                if (openWa) {
                  setViewingProposal(prp);
                  setPage('proposal-view');
                  openWhatsApp(prp, builderLead || undefined);
                } else {
                  setViewingProposal(prp);
                  setPage('proposal-view');
                }
              }}
              onNotify={notify}
            />
          )}
          {page === 'proposal-view' && viewingProposal && (
            <ProposalViewPage
              proposal={viewingProposal}
              settings={settings}
              preparedBy={(() => {
                const u = users.find((x) => x.id === viewingProposal.createdBy);
                return u ? { name: u.name, designation: u.designation, mobile: u.mobile, email: u.email } : null;
              })()}
              onBack={() => navigate('proposals')}
              onOpenWhatsApp={(p) => openWhatsApp(p)}
            />
          )}
          {page === 'followups' && (
            <FollowupsPage
              key={refreshTick}
              users={users}
              onOpenLead={openLead}
              onNotify={notify}
            />
          )}
          {page === 'clients' && (
            <ClientsPage
              key={refreshTick}
              users={users}
              onOpenLead={openLead}
              onNotify={notify}
            />
          )}
          {page === 'employees' && (
            <EmployeesPage
              currentUser={user}
              users={users}
              onRefresh={loadReferenceData}
              onNotify={notify}
            />
          )}
          {page === 'reports' && (
            <ReportsPage
              user={user}
              users={users}
              services={services}
              onNotify={notify}
            />
          )}
          {page === 'import-export' && (
            <ImportExportPage
              onGoUpload={() => navigate('upload-leads')}
              onNotify={notify}
            />
          )}
          {page === 'settings' && (
            <SettingsPage
              user={user}
              settings={settings}
              onSaved={(s) => setSettings(s)}
              onNotify={notify}
            />
          )}
          {page === 'profile' && (
            <ProfilePage
              user={user}
              onUserUpdated={(u) => {
                setUser(u);
                void loadReferenceData();
              }}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Global WhatsApp Modal */}
      <WhatsAppModal
        open={Boolean(waModalProposal)}
        proposal={waModalProposal}
        lead={waModalLead}
        templates={templates}
        user={user}
        settings={settings}
        onClose={() => {
          setWaModalProposal(null);
          setWaModalLead(null);
        }}
        onUpdated={() => setRefreshTick((t) => t + 1)}
        onNotify={notify}
      />

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
