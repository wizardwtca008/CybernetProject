import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { createServer as createViteServer } from 'vite';
import {
  addActivity,
  addAudit,
  getDb,
  hashPassword,
  makeId,
  sanitizeUser,
  saveDb,
  todayISO,
  verifyPassword,
} from './server/db';
import { buildPhpZipBuffer, getPhpProjectFiles } from './server/phpBundle';
import {
  LEAD_STAGES,
  type DashboardSummary,
  type ImportErrorRow,
  type Lead,
  type Proposal,
  type ProposalItem,
  type StoredUser,
  type WhatsAppStatus,
} from './src/types';

declare global {
  namespace Express {
    interface Request {
      user?: StoredUser;
      sessionToken?: string;
    }
  }
}

const app = express();
app.use(express.json({ limit: '10mb' }));

// Security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

function parseCookies(header?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    out[k] = decodeURIComponent(v);
  }
  return out;
}

function getTokenFromReq(req: Request): string | null {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies.cn_session || null;
}

function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = getTokenFromReq(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  const db = getDb();
  const sess = db.sessions.find((s) => s.token === token);
  if (!sess || new Date(sess.expiresAt).getTime() < Date.now()) {
    return res.status(401).json({ error: 'Session expired. Please sign in again.' });
  }
  const user = db.users.find((u) => u.id === sess.userId && u.active);
  if (!user) {
    return res.status(401).json({ error: 'Account not found or inactive.' });
  }
  req.user = user;
  req.sessionToken = token;
  next();
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Administrator permission required.' });
  }
  next();
}

function canAccessLead(user: StoredUser, lead: Lead): boolean {
  if (user.role === 'admin') return true;
  return lead.assignedTo === user.id || lead.createdBy === user.id;
}

function computeProposalTotals(
  items: ProposalItem[],
  additionalCharges = 0
): { subtotal: number; discountTotal: number; taxTotal: number; finalAmount: number } {
  let subtotal = 0;
  let discountTotal = 0;
  let taxTotal = 0;
  for (const item of items) {
    const price = Math.max(0, Number(item.customPrice) || 0);
    const disc = Math.max(0, Math.min(price, Number(item.discount) || 0));
    const taxable = Math.max(0, price - disc);
    const tax = item.gstApplicable ? Math.round((taxable * (Number(item.gstPercent) || 0)) / 100) : 0;
    subtotal += price;
    discountTotal += disc;
    taxTotal += tax;
  }
  const extra = Math.max(0, Number(additionalCharges) || 0);
  const finalAmount = Math.round(subtotal - discountTotal + taxTotal + extra);
  return { subtotal: Math.round(subtotal), discountTotal: Math.round(discountTotal), taxTotal, finalAmount };
}

function normalizePhone(val?: string): string {
  return String(val || '').replace(/\D+/g, '');
}

// ---------- AUTH ----------

app.post('/api/auth/login', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }
  const db = getDb();
  const user = db.users.find((u) => u.email.toLowerCase() === email);
  if (!user || !verifyPassword(password, user.passwordHash, user.passwordSalt)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  if (!user.active) {
    return res.status(403).json({ error: 'Your account has been deactivated. Contact the administrator.' });
  }
  const token = crypto.randomBytes(24).toString('hex');
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  db.sessions = db.sessions.filter((s) => new Date(s.expiresAt).getTime() > Date.now());
  db.sessions.push({ token, userId: user.id, createdAt: new Date().toISOString(), expiresAt });
  addAudit(user, 'LOGIN', 'auth', `${user.name} signed in.`);
  saveDb();

  res.setHeader(
    'Set-Cookie',
    `cn_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${7 * 24 * 3600}`
  );
  return res.json({ token, user: sanitizeUser(user) });
});

app.post('/api/auth/logout', (req, res) => {
  const token = getTokenFromReq(req);
  if (token) {
    const db = getDb();
    db.sessions = db.sessions.filter((s) => s.token !== token);
    saveDb();
  }
  res.setHeader('Set-Cookie', 'cn_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: sanitizeUser(req.user!) });
});

app.put('/api/auth/profile', requireAuth, (req, res) => {
  const db = getDb();
  const user = db.users.find((u) => u.id === req.user!.id);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  const name = String(req.body?.name || '').trim();
  const mobile = String(req.body?.mobile || '').trim();
  const designation = String(req.body?.designation || '').trim();
  if (!name) return res.status(400).json({ error: 'Name is required.' });
  user.name = name;
  user.mobile = mobile || user.mobile;
  if (designation) user.designation = designation;
  user.updatedAt = new Date().toISOString();
  addAudit(user, 'PROFILE_UPDATE', 'user', `Updated profile for ${user.name}.`, user.id);
  saveDb();
  res.json({ user: sanitizeUser(user) });
});

app.post('/api/auth/change-password', requireAuth, (req, res) => {
  const currentPassword = String(req.body?.currentPassword || '');
  const newPassword = String(req.body?.newPassword || '');
  if (!currentPassword || newPassword.length < 6) {
    return res.status(400).json({ error: 'Enter current password and a new password (min 6 characters).' });
  }
  const db = getDb();
  const user = db.users.find((u) => u.id === req.user!.id);
  if (!user || !verifyPassword(currentPassword, user.passwordHash, user.passwordSalt)) {
    return res.status(400).json({ error: 'Current password is incorrect.' });
  }
  const hashed = hashPassword(newPassword);
  user.passwordHash = hashed.hash;
  user.passwordSalt = hashed.salt;
  user.updatedAt = new Date().toISOString();
  addAudit(user, 'PASSWORD_CHANGE', 'user', `Password updated for ${user.email}.`, user.id);
  saveDb();
  res.json({ ok: true });
});

app.post('/api/auth/forgot-password', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!email) return res.status(400).json({ error: 'Please provide your account email.' });
  const db = getDb();
  const exists = db.users.find((u) => u.email.toLowerCase() === email);
  if (exists) {
    addAudit(exists, 'PASSWORD_RESET_REQUEST', 'auth', `Password reset requested for ${email}.`);
    saveDb();
  }
  // Always return neutral confirmation to prevent email enumeration
  res.json({
    ok: true,
    message:
      'If an account matches this email, a reset request has been logged. Contact your CRM administrator to issue a temporary password.',
  });
});

// ---------- PUBLIC PROPOSAL VIEW ----------

app.get('/api/public/proposals/:token', (req, res) => {
  const db = getDb();
  const proposal = db.proposals.find((p) => p.publicToken === req.params.token);
  if (!proposal) return res.status(404).json({ error: 'Proposal not found or link expired.' });
  const lead = db.leads.find((l) => l.id === proposal.leadId);
  const creator = db.users.find((u) => u.id === proposal.createdBy);
  res.json({
    proposal,
    lead: lead
      ? {
          businessName: lead.businessName,
          ownerName: lead.ownerName,
          city: lead.city,
          state: lead.state,
          category: lead.category,
          address: lead.address,
          email: lead.email,
          mobile: lead.mobile,
        }
      : null,
    preparedBy: creator ? { name: creator.name, designation: creator.designation, mobile: creator.mobile, email: creator.email } : null,
    settings: db.settings,
  });
});

// ---------- DASHBOARD ----------

app.get('/api/dashboard', requireAuth, (req, res) => {
  const db = getDb();
  const user = req.user!;
  const today = todayISO(0);

  const visibleLeads = db.leads.filter((l) => !l.deletedAt && canAccessLead(user, l));
  const visibleLeadIds = new Set(visibleLeads.map((l) => l.id));
  const visibleProposals = db.proposals.filter((p) => user.role === 'admin' || visibleLeadIds.has(p.leadId));
  const visibleFollowups = db.followups.filter(
    (f) => user.role === 'admin' || f.assignedTo === user.id || visibleLeadIds.has(f.leadId)
  );
  const visibleClients = db.clients.filter((c) => user.role === 'admin' || c.assignedTo === user.id);

  const totalSales = visibleClients.reduce((sum, c) => sum + c.dealAmount, 0);
  const collectedPayments = visibleClients.reduce((sum, c) => sum + c.paidAmount, 0);
  const pendingPayments = Math.max(0, totalSales - collectedPayments);

  // Leads Added by Date (last 10 days)
  const leadsByDateMap = new Map<string, number>();
  for (let i = 9; i >= 0; i--) {
    leadsByDateMap.set(todayISO(-i), 0);
  }
  for (const l of visibleLeads) {
    const d = l.createdAt.slice(0, 10);
    if (leadsByDateMap.has(d)) leadsByDateMap.set(d, (leadsByDateMap.get(d) || 0) + 1);
  }
  const leadsByDate = Array.from(leadsByDateMap.entries()).map(([date, count]) => ({
    date: date.slice(5),
    count,
  }));

  // Proposal Sending Performance (last 4 weeks)
  const weeks = ['W-3', 'W-2', 'W-1', 'This Week'].map((label, idx) => {
    const start = todayISO(-(3 - idx) * 7 - 6);
    const end = todayISO(-(3 - idx) * 7);
    const inRange = visibleProposals.filter((p) => {
      const d = p.createdAt.slice(0, 10);
      return d >= start && d <= end;
    });
    return {
      date: label,
      generated: inRange.length,
      sent: inRange.filter((p) => ['Sent', 'Viewed', 'Accepted', 'Rejected'].includes(p.status)).length,
      accepted: inRange.filter((p) => p.status === 'Accepted').length,
    };
  });

  // Conversion Funnel
  const conversionFunnel = [
    { stage: 'New', count: visibleLeads.length },
    { stage: 'Verified', count: visibleLeads.filter((l) => l.profile.verifiedAt || l.status !== 'New Lead').length },
    { stage: 'Contacted', count: visibleLeads.filter((l) => ['Contacted', 'Proposal Generated', 'Proposal Sent', 'Follow-up Pending', 'Interested', 'Negotiation', 'Converted'].includes(l.status)).length },
    { stage: 'Proposed', count: visibleLeads.filter((l) => ['Proposal Generated', 'Proposal Sent', 'Follow-up Pending', 'Interested', 'Negotiation', 'Converted'].includes(l.status)).length },
    { stage: 'Interested', count: visibleLeads.filter((l) => ['Interested', 'Negotiation', 'Converted'].includes(l.status)).length },
    { stage: 'Converted', count: visibleLeads.filter((l) => l.status === 'Converted').length },
  ];

  // Service-Wise Leads
  const srvCount = new Map<string, number>();
  for (const l of visibleLeads) {
    for (const sid of l.profile.identifiedServiceIds || []) {
      const s = db.services.find((x) => x.id === sid);
      if (s) srvCount.set(s.name, (srvCount.get(s.name) || 0) + 1);
    }
  }
  const serviceWiseLeads = Array.from(srvCount.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 7)
    .map(([service, count]) => ({
      service: service.length > 20 ? service.slice(0, 18) + '…' : service,
      count,
    }));

  // Employee-Wise Performance
  const targetUsers = user.role === 'admin' ? db.users.filter((u) => u.active) : [user];
  const employeePerformance = targetUsers.map((u) => {
    const uLeads = db.leads.filter((l) => !l.deletedAt && l.assignedTo === u.id);
    const uProps = db.proposals.filter((p) => p.createdBy === u.id);
    const uClients = db.clients.filter((c) => c.assignedTo === u.id);
    return {
      name: u.name.split(' ')[0],
      leads: uLeads.length,
      proposals: uProps.length,
      converted: uClients.length,
      revenue: uClients.reduce((s, c) => s + c.dealAmount, 0),
    };
  });

  // Monthly Sales Revenue (last 6 months)
  const monthlySales: { month: string; revenue: number; collected: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - i);
    const key = d.toISOString().slice(0, 7);
    const label = d.toLocaleString('en-IN', { month: 'short' });
    const rev = visibleClients
      .filter((c) => c.conversionDate.slice(0, 7) === key)
      .reduce((s, c) => s + c.dealAmount, 0);
    const col = db.payments
      .filter((p) => p.paymentDate.slice(0, 7) === key && (user.role === 'admin' || visibleClients.some((c) => c.id === p.clientId)))
      .reduce((s, p) => s + p.amount, 0);
    monthlySales.push({ month: label, revenue: rev, collected: col });
  }

  const summary: DashboardSummary = {
    stats: {
      totalLeads: visibleLeads.length,
      newLeads: visibleLeads.filter((l) => l.status === 'New Lead').length,
      todaysLeads: visibleLeads.filter((l) => l.createdAt.slice(0, 10) === today).length,
      contactedLeads: visibleLeads.filter((l) => l.status === 'Contacted').length,
      proposalsSent: visibleProposals.filter((p) => ['Sent', 'Viewed', 'Accepted'].includes(p.status)).length,
      followupsDueToday: visibleFollowups.filter((f) => f.status === 'Pending' && f.followupDate === today).length,
      overdueFollowups: visibleFollowups.filter((f) => f.status === 'Pending' && f.followupDate < today).length,
      interestedLeads: visibleLeads.filter((l) => l.status === 'Interested').length,
      convertedClients: visibleClients.length,
      lostLeads: visibleLeads.filter((l) => l.status === 'Lost Lead').length,
      totalSales,
      collectedPayments,
      pendingPayments,
    },
    charts: {
      leadsByDate,
      proposalPerformance: weeks,
      conversionFunnel,
      serviceWiseLeads,
      employeePerformance,
      monthlySales,
    },
    recentLeads: [...visibleLeads].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6),
    todaysFollowups: visibleFollowups
      .filter((f) => f.status === 'Pending' && f.followupDate <= today)
      .sort((a, b) => `${a.followupDate} ${a.followupTime}`.localeCompare(`${b.followupDate} ${b.followupTime}`))
      .slice(0, 6),
    upcomingFollowups: visibleFollowups
      .filter((f) => f.status === 'Pending' && f.followupDate > today)
      .sort((a, b) => `${a.followupDate} ${a.followupTime}`.localeCompare(`${b.followupDate} ${b.followupTime}`))
      .slice(0, 5),
    recentProposals: [...visibleProposals].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5),
  };

  res.json(summary);
});

// ---------- USERS / EMPLOYEES ----------

app.get('/api/users', requireAuth, (req, res) => {
  const db = getDb();
  const list = db.users.map((u) => {
    const safe = sanitizeUser(u);
    const leadsCount = db.leads.filter((l) => !l.deletedAt && l.assignedTo === u.id).length;
    const proposalsCount = db.proposals.filter((p) => p.createdBy === u.id).length;
    const convertedCount = db.clients.filter((c) => c.assignedTo === u.id).length;
    const revenue = db.clients.filter((c) => c.assignedTo === u.id).reduce((s, c) => s + c.dealAmount, 0);
    return { ...safe, stats: { leadsCount, proposalsCount, convertedCount, revenue } };
  });
  res.json({ users: list });
});

app.post('/api/users', requireAuth, requireAdmin, (req, res) => {
  const db = getDb();
  const name = String(req.body?.name || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const mobile = String(req.body?.mobile || '').trim();
  const role = req.body?.role === 'admin' ? 'admin' : 'employee';
  const designation = String(req.body?.designation || 'Sales Executive').trim();
  const password = String(req.body?.password || '');

  if (!name || !email || !mobile || password.length < 6) {
    return res.status(400).json({ error: 'Name, email, mobile, and password (min 6 chars) are required.' });
  }
  if (db.users.some((u) => u.email.toLowerCase() === email)) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }
  const hashed = hashPassword(password);
  const newUser: StoredUser = {
    id: makeId('usr'),
    name,
    email,
    mobile,
    role,
    designation,
    active: true,
    passwordHash: hashed.hash,
    passwordSalt: hashed.salt,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  db.users.push(newUser);
  addAudit(req.user!, 'USER_CREATE', 'user', `Created ${role} account for ${email}.`, newUser.id);
  saveDb();
  res.status(201).json({ user: sanitizeUser(newUser) });
});

app.put('/api/users/:id', requireAuth, requireAdmin, (req, res) => {
  const db = getDb();
  const user = db.users.find((u) => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  if (req.body?.name !== undefined) user.name = String(req.body.name).trim() || user.name;
  if (req.body?.mobile !== undefined) user.mobile = String(req.body.mobile).trim() || user.mobile;
  if (req.body?.designation !== undefined) user.designation = String(req.body.designation).trim();
  if (req.body?.role === 'admin' || req.body?.role === 'employee') user.role = req.body.role;
  if (typeof req.body?.active === 'boolean') user.active = req.body.active;
  if (req.body?.newPassword && String(req.body.newPassword).length >= 6) {
    const hashed = hashPassword(String(req.body.newPassword));
    user.passwordHash = hashed.hash;
    user.passwordSalt = hashed.salt;
  }
  user.updatedAt = new Date().toISOString();
  addAudit(req.user!, 'USER_UPDATE', 'user', `Updated user ${user.email}.`, user.id);
  saveDb();
  res.json({ user: sanitizeUser(user) });
});

// ---------- LEADS ----------

app.get('/api/leads', requireAuth, (req, res) => {
  const db = getDb();
  const user = req.user!;
  const q = String(req.query.q || '').trim().toLowerCase();
  const status = String(req.query.status || '');
  const category = String(req.query.category || '');
  const city = String(req.query.city || '').toLowerCase();
  const state = String(req.query.state || '').toLowerCase();
  const pinCode = String(req.query.pinCode || '');
  const source = String(req.query.source || '');
  const assignedTo = String(req.query.assignedTo || '');
  const gbp = String(req.query.gbp || '');
  const website = String(req.query.website || '');
  const proposalSent = String(req.query.proposalSent || '');
  const followupDue = String(req.query.followupDue || '');
  const dateFrom = String(req.query.dateFrom || '');
  const dateTo = String(req.query.dateTo || '');
  const today = todayISO(0);

  let items = db.leads.filter((l) => !l.deletedAt && canAccessLead(user, l));

  if (q) {
    items = items.filter(
      (l) =>
        l.businessName.toLowerCase().includes(q) ||
        l.ownerName.toLowerCase().includes(q) ||
        l.mobile.includes(q) ||
        l.whatsappNumber.includes(q) ||
        (l.email || '').toLowerCase().includes(q) ||
        l.leadCode.toLowerCase().includes(q)
    );
  }
  if (status) items = items.filter((l) => l.status === status);
  if (category) items = items.filter((l) => l.category === category);
  if (city) items = items.filter((l) => l.city.toLowerCase().includes(city));
  if (state) items = items.filter((l) => l.state.toLowerCase().includes(state));
  if (pinCode) items = items.filter((l) => (l.pinCode || '').includes(pinCode));
  if (source) items = items.filter((l) => l.source === source);
  if (assignedTo) {
    items = assignedTo === 'unassigned' ? items.filter((l) => !l.assignedTo) : items.filter((l) => l.assignedTo === assignedTo);
  }
  if (gbp === 'yes') items = items.filter((l) => l.profile.gbpAvailable === 'Yes' || Boolean(l.gbpUrl));
  if (gbp === 'no') items = items.filter((l) => l.profile.gbpAvailable === 'No' || (!l.gbpUrl && l.profile.gbpAvailable !== 'Yes'));
  if (website === 'yes') items = items.filter((l) => l.profile.websiteAvailable === 'Yes' || Boolean(l.websiteUrl));
  if (website === 'no') items = items.filter((l) => l.profile.websiteAvailable === 'No' || (!l.websiteUrl && l.profile.websiteAvailable !== 'Yes'));
  if (proposalSent === 'yes') items = items.filter((l) => l.proposalSentCount > 0);
  if (proposalSent === 'no') items = items.filter((l) => l.proposalSentCount === 0);
  if (followupDue === 'today') items = items.filter((l) => l.nextFollowupDate === today);
  if (followupDue === 'overdue') items = items.filter((l) => Boolean(l.nextFollowupDate && l.nextFollowupDate < today && l.status !== 'Converted' && l.status !== 'Lost Lead'));
  if (dateFrom) items = items.filter((l) => l.createdAt.slice(0, 10) >= dateFrom);
  if (dateTo) items = items.filter((l) => l.createdAt.slice(0, 10) <= dateTo);

  items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  res.json({ leads: items, total: items.length });
});

app.get('/api/leads/:id', requireAuth, (req, res) => {
  const db = getDb();
  const lead = db.leads.find((l) => l.id === req.params.id && !l.deletedAt);
  if (!lead) return res.status(404).json({ error: 'Lead not found.' });
  if (!canAccessLead(req.user!, lead)) return res.status(403).json({ error: 'Not authorized to view this lead.' });
  const activities = db.leadActivities.filter((a) => a.leadId === lead.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const proposals = db.proposals.filter((p) => p.leadId === lead.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const followups = db.followups.filter((f) => f.leadId === lead.id).sort((a, b) => b.followupDate.localeCompare(a.followupDate));
  const messages = db.proposalMessages.filter((m) => m.leadId === lead.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const client = db.clients.find((c) => c.leadId === lead.id) || null;
  res.json({ lead, activities, proposals, followups, messages, client });
});

app.post('/api/leads', requireAuth, (req, res) => {
  const db = getDb();
  const b = req.body || {};
  const businessName = String(b.businessName || '').trim();
  const ownerName = String(b.ownerName || '').trim();
  const mobile = normalizePhone(b.mobile);
  if (!businessName || !ownerName || mobile.length < 10) {
    return res.status(400).json({ error: 'Business Name, Owner Name, and valid Mobile Number are required.' });
  }
  const now = new Date().toISOString();
  const leadCode = `CN-L-${db.counters.lead++}`;
  const assignedTo = req.user!.role === 'admin' ? (b.assignedTo || req.user!.id) : req.user!.id;
  const lead: Lead = {
    id: makeId('ld'),
    leadCode,
    businessName,
    ownerName,
    mobile,
    altMobile: b.altMobile ? normalizePhone(b.altMobile) : undefined,
    whatsappNumber: normalizePhone(b.whatsappNumber || mobile),
    email: b.email ? String(b.email).trim() : undefined,
    category: String(b.category || 'General').trim(),
    gbpUrl: String(b.gbpUrl || '').trim(),
    websiteUrl: String(b.websiteUrl || '').trim(),
    address: String(b.address || '').trim(),
    city: String(b.city || '').trim(),
    state: String(b.state || '').trim(),
    pinCode: String(b.pinCode || '').trim(),
    source: String(b.source || 'Direct').trim(),
    remarks: String(b.remarks || '').trim(),
    assignedTo,
    status: LEAD_STAGES.includes(b.status) ? b.status : 'New Lead',
    stageEnteredAt: now,
    nextFollowupDate: b.nextFollowupDate || todayISO(db.settings.defaultFollowupDays || 2),
    proposalSentCount: 0,
    profile: {
      gbpAvailable: b.profile?.gbpAvailable || 'Unknown',
      gbpOptimized: b.profile?.gbpOptimized || 'Unknown',
      websiteAvailable: b.profile?.websiteAvailable || 'Unknown',
      websiteQuality: b.profile?.websiteQuality || 'Unknown',
      socialMediaPresence: b.profile?.socialMediaPresence || 'Unknown',
      identifiedServiceIds: Array.isArray(b.profile?.identifiedServiceIds) ? b.profile.identifiedServiceIds : [],
      opportunityRemarks: String(b.profile?.opportunityRemarks || ''),
    },
    createdBy: req.user!.id,
    createdAt: now,
    updatedAt: now,
  };
  db.leads.unshift(lead);
  addActivity(lead.id, 'Lead Created', `Created lead ${lead.businessName} (${lead.leadCode}).`, req.user!);
  addAudit(req.user!, 'LEAD_CREATE', 'lead', `Added lead ${lead.businessName}`, lead.id);
  saveDb();
  res.status(201).json({ lead });
});

app.put('/api/leads/:id', requireAuth, (req, res) => {
  const db = getDb();
  const lead = db.leads.find((l) => l.id === req.params.id && !l.deletedAt);
  if (!lead) return res.status(404).json({ error: 'Lead not found.' });
  if (!canAccessLead(req.user!, lead)) return res.status(403).json({ error: 'Not authorized.' });

  const b = req.body || {};
  const oldStatus = lead.status;
  const oldAssigned = lead.assignedTo;

  const stringFields: (keyof Lead)[] = [
    'businessName', 'ownerName', 'email', 'category', 'gbpUrl', 'websiteUrl', 'address', 'city', 'state', 'pinCode', 'source', 'remarks', 'lastContactDate', 'nextFollowupDate',
  ];
  for (const field of stringFields) {
    if (b[field] !== undefined) {
      (lead as unknown as Record<string, unknown>)[field] = String(b[field] ?? '').trim();
    }
  }
  if (b.mobile !== undefined) lead.mobile = normalizePhone(b.mobile);
  if (b.altMobile !== undefined) lead.altMobile = normalizePhone(b.altMobile);
  if (b.whatsappNumber !== undefined) lead.whatsappNumber = normalizePhone(b.whatsappNumber);
  if (b.assignedTo !== undefined && req.user!.role === 'admin') {
    lead.assignedTo = b.assignedTo || undefined;
  }
  if (b.status && LEAD_STAGES.includes(b.status) && b.status !== oldStatus) {
    lead.status = b.status;
    lead.stageEnteredAt = new Date().toISOString();
    addActivity(lead.id, 'Lead Status Changed', `Moved lead from "${oldStatus}" to "${b.status}".`, req.user!);
  }
  if (b.assignedTo !== undefined && lead.assignedTo !== oldAssigned) {
    const emp = db.users.find((u) => u.id === lead.assignedTo);
    addActivity(lead.id, 'Employee Assigned', `Assigned lead to ${emp ? emp.name : 'Unassigned'}.`, req.user!);
  }
  if (b.status === oldStatus) {
    addActivity(lead.id, 'Lead Updated', `Updated lead details for ${lead.businessName}.`, req.user!);
  }
  lead.updatedAt = new Date().toISOString();
  saveDb();
  res.json({ lead });
});

app.put('/api/leads/:id/profile', requireAuth, (req, res) => {
  const db = getDb();
  const lead = db.leads.find((l) => l.id === req.params.id && !l.deletedAt);
  if (!lead) return res.status(404).json({ error: 'Lead not found.' });
  if (!canAccessLead(req.user!, lead)) return res.status(403).json({ error: 'Not authorized.' });

  const p = req.body || {};
  lead.profile = {
    gbpAvailable: ['Yes', 'No', 'Unknown'].includes(p.gbpAvailable) ? p.gbpAvailable : lead.profile.gbpAvailable,
    gbpOptimized: ['Yes', 'No', 'Unknown'].includes(p.gbpOptimized) ? p.gbpOptimized : lead.profile.gbpOptimized,
    websiteAvailable: ['Yes', 'No', 'Unknown'].includes(p.websiteAvailable) ? p.websiteAvailable : lead.profile.websiteAvailable,
    websiteQuality: ['Good', 'Needs Improvement', 'Unknown'].includes(p.websiteQuality) ? p.websiteQuality : lead.profile.websiteQuality,
    socialMediaPresence: ['Yes', 'No', 'Unknown'].includes(p.socialMediaPresence) ? p.socialMediaPresence : lead.profile.socialMediaPresence,
    identifiedServiceIds: Array.isArray(p.identifiedServiceIds) ? p.identifiedServiceIds : lead.profile.identifiedServiceIds,
    opportunityRemarks: String(p.opportunityRemarks ?? lead.profile.opportunityRemarks),
    instagramUrl: p.instagramUrl !== undefined ? String(p.instagramUrl).trim() : lead.profile.instagramUrl,
    facebookUrl: p.facebookUrl !== undefined ? String(p.facebookUrl).trim() : lead.profile.facebookUrl,
    linkedinUrl: p.linkedinUrl !== undefined ? String(p.linkedinUrl).trim() : lead.profile.linkedinUrl,
    verifiedBy: req.user!.id,
    verifiedAt: new Date().toISOString(),
  };
  if (lead.status === 'New Lead') {
    lead.status = 'Verified Lead';
    lead.stageEnteredAt = new Date().toISOString();
  }
  lead.updatedAt = new Date().toISOString();
  addActivity(
    lead.id,
    'Business Profile Verified',
    `Manually verified GBP (${lead.profile.gbpAvailable}/${lead.profile.gbpOptimized}), Website (${lead.profile.websiteAvailable}/${lead.profile.websiteQuality}), Social (${lead.profile.socialMediaPresence}).`,
    req.user!
  );
  saveDb();
  res.json({ lead });
});

app.post('/api/leads/:id/notes', requireAuth, (req, res) => {
  const db = getDb();
  const lead = db.leads.find((l) => l.id === req.params.id && !l.deletedAt);
  if (!lead) return res.status(404).json({ error: 'Lead not found.' });
  if (!canAccessLead(req.user!, lead)) return res.status(403).json({ error: 'Not authorized.' });
  const text = String(req.body?.note || '').trim();
  const type = String(req.body?.type || 'Manual Note').trim();
  if (!text) return res.status(400).json({ error: 'Note text is required.' });
  addActivity(lead.id, type, text, req.user!);
  lead.lastContactDate = todayISO(0);
  lead.updatedAt = new Date().toISOString();
  saveDb();
  res.status(201).json({ ok: true });
});

app.post('/api/leads/bulk', requireAuth, (req, res) => {
  const db = getDb();
  const ids: string[] = Array.isArray(req.body?.ids) ? req.body.ids : [];
  const action = String(req.body?.action || '');
  const value = req.body?.value;
  if (!ids.length) return res.status(400).json({ error: 'Select at least one lead.' });

  let affected = 0;
  for (const id of ids) {
    const lead = db.leads.find((l) => l.id === id && !l.deletedAt);
    if (!lead || !canAccessLead(req.user!, lead)) continue;
    if (action === 'status' && LEAD_STAGES.includes(value)) {
      const old = lead.status;
      lead.status = value;
      lead.stageEnteredAt = new Date().toISOString();
      lead.updatedAt = new Date().toISOString();
      addActivity(lead.id, 'Lead Status Changed', `Bulk changed from "${old}" to "${value}".`, req.user!);
      affected++;
    } else if (action === 'assign' && req.user!.role === 'admin') {
      lead.assignedTo = value || undefined;
      lead.updatedAt = new Date().toISOString();
      const emp = db.users.find((u) => u.id === value);
      addActivity(lead.id, 'Employee Assigned', `Bulk assigned to ${emp ? emp.name : 'Unassigned'}.`, req.user!);
      affected++;
    } else if (action === 'delete' && req.user!.role === 'admin') {
      lead.deletedAt = new Date().toISOString();
      affected++;
    }
  }
  saveDb();
  res.json({ ok: true, affected });
});

app.delete('/api/leads/:id', requireAuth, requireAdmin, (req, res) => {
  const db = getDb();
  const lead = db.leads.find((l) => l.id === req.params.id && !l.deletedAt);
  if (!lead) return res.status(404).json({ error: 'Lead not found.' });
  lead.deletedAt = new Date().toISOString();
  addAudit(req.user!, 'LEAD_DELETE', 'lead', `Soft-deleted lead ${lead.businessName}`, lead.id);
  saveDb();
  res.json({ ok: true });
});

app.post('/api/leads/import', requireAuth, (req, res) => {
  const db = getDb();
  const rows: Record<string, string>[] = Array.isArray(req.body?.rows) ? req.body.rows : [];
  const fileName = String(req.body?.fileName || 'leads_import.csv').trim();
  const duplicateMode: 'skip' | 'update' = req.body?.duplicateMode === 'update' ? 'update' : 'skip';
  const assignedTo = req.user!.role === 'admin' ? (req.body?.assignedTo || undefined) : req.user!.id;

  if (!rows.length) return res.status(400).json({ error: 'No rows provided for import.' });

  let insertedCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;
  let failedCount = 0;
  const errors: ImportErrorRow[] = [];
  const now = new Date().toISOString();

  rows.forEach((raw, idx) => {
    const rowNumber = idx + 2;
    const biz = String(raw.businessName || '').trim();
    const owner = String(raw.ownerName || '').trim() || 'Business Owner';
    const mobile = normalizePhone(raw.mobile);
    if (!biz) {
      failedCount++;
      errors.push({ rowNumber, businessName: biz, mobile, reason: 'Business Name is required' });
      return;
    }
    if (mobile.length < 10) {
      failedCount++;
      errors.push({ rowNumber, businessName: biz, mobile, reason: 'Valid 10-digit Mobile Number is required' });
      return;
    }

    const dup = db.leads.find(
      (l) => !l.deletedAt && (l.mobile === mobile || l.businessName.toLowerCase() === biz.toLowerCase())
    );
    if (dup) {
      if (duplicateMode === 'skip') {
        skippedCount++;
        errors.push({ rowNumber, businessName: biz, mobile, reason: 'Duplicate mobile or business skipped' });
        return;
      }
      dup.ownerName = owner || dup.ownerName;
      if (raw.email) dup.email = String(raw.email).trim();
      if (raw.city) dup.city = String(raw.city).trim();
      if (raw.state) dup.state = String(raw.state).trim();
      if (raw.category) dup.category = String(raw.category).trim();
      if (raw.remarks) dup.remarks = String(raw.remarks).trim();
      if (raw.gbpUrl) dup.gbpUrl = String(raw.gbpUrl).trim();
      if (raw.websiteUrl) dup.websiteUrl = String(raw.websiteUrl).trim();
      if (assignedTo) dup.assignedTo = assignedTo;
      dup.updatedAt = now;
      addActivity(dup.id, 'Lead Updated', `Updated via bulk import (${fileName}).`, req.user!);
      updatedCount++;
      return;
    }

    const lead: Lead = {
      id: makeId('ld'),
      leadCode: `CN-L-${db.counters.lead++}`,
      businessName: biz,
      ownerName: owner,
      mobile,
      altMobile: raw.altMobile ? normalizePhone(raw.altMobile) : undefined,
      whatsappNumber: normalizePhone(raw.whatsappNumber || mobile),
      email: raw.email ? String(raw.email).trim() : undefined,
      category: String(raw.category || 'General').trim(),
      gbpUrl: String(raw.gbpUrl || '').trim(),
      websiteUrl: String(raw.websiteUrl || '').trim(),
      address: String(raw.address || '').trim(),
      city: String(raw.city || '').trim(),
      state: String(raw.state || '').trim(),
      pinCode: String(raw.pinCode || '').trim(),
      source: String(raw.source || 'CSV Import').trim(),
      remarks: String(raw.remarks || '').trim(),
      assignedTo: assignedTo || req.user!.id,
      status: 'New Lead',
      stageEnteredAt: now,
      proposalSentCount: 0,
      profile: {
        gbpAvailable: 'Unknown',
        gbpOptimized: 'Unknown',
        websiteAvailable: 'Unknown',
        websiteQuality: 'Unknown',
        socialMediaPresence: 'Unknown',
        identifiedServiceIds: [],
        opportunityRemarks: '',
      },
      createdBy: req.user!.id,
      createdAt: now,
      updatedAt: now,
    };
    db.leads.unshift(lead);
    addActivity(lead.id, 'Lead Imported', `Imported from ${fileName}.`, req.user!);
    insertedCount++;
  });

  const history = {
    id: makeId('imp'),
    fileName,
    duplicateMode,
    assignedTo,
    totalRows: rows.length,
    insertedCount,
    updatedCount,
    skippedCount,
    failedCount,
    errors,
    importedBy: req.user!.id,
    importedByName: req.user!.name,
    createdAt: now,
  };
  db.importHistory.unshift(history);
  addAudit(req.user!, 'LEAD_IMPORT', 'import', `Imported ${fileName}: +${insertedCount} new, ${updatedCount} updated, ${skippedCount} skipped, ${failedCount} failed.`);
  saveDb();
  res.json({ history });
});

app.get('/api/imports', requireAuth, (_req, res) => {
  res.json({ imports: getDb().importHistory });
});

// ---------- CONVERT TO CLIENT ----------

app.post('/api/leads/:id/convert', requireAuth, (req, res) => {
  const db = getDb();
  const lead = db.leads.find((l) => l.id === req.params.id && !l.deletedAt);
  if (!lead) return res.status(404).json({ error: 'Lead not found.' });
  if (!canAccessLead(req.user!, lead)) return res.status(403).json({ error: 'Not authorized.' });

  const existing = db.clients.find((c) => c.leadId === lead.id);
  if (existing) return res.status(409).json({ error: 'Lead is already converted to a client.' });

  const dealAmount = Math.max(0, Number(req.body?.dealAmount) || 0);
  const initialPayment = Math.max(0, Math.min(dealAmount, Number(req.body?.initialPayment) || 0));
  const acceptedProposalId = req.body?.acceptedProposalId || undefined;
  const acceptedProp = acceptedProposalId ? db.proposals.find((p) => p.id === acceptedProposalId) : undefined;
  const selectedServices: string[] = Array.isArray(req.body?.selectedServices)
    ? req.body.selectedServices
    : acceptedProp
      ? Array.from(new Set(acceptedProp.items.map((i) => i.serviceName)))
      : [];

  const now = new Date().toISOString();
  const clientCode = `CN-C-${db.counters.client++}`;
  const paymentStatus = initialPayment === 0 ? 'Pending' : initialPayment >= dealAmount ? 'Paid' : 'Partial Payment';
  const client = {
    id: makeId('cli'),
    clientCode,
    leadId: lead.id,
    businessName: lead.businessName,
    ownerName: lead.ownerName,
    mobile: lead.mobile,
    email: lead.email,
    city: lead.city,
    acceptedProposalId: acceptedProp?.id,
    acceptedProposalCode: acceptedProp?.proposalCode,
    selectedServices,
    dealAmount,
    paidAmount: initialPayment,
    paymentStatus: paymentStatus as 'Pending' | 'Partial Payment' | 'Paid',
    projectStatus: 'Not Started' as const,
    assignedTo: lead.assignedTo || req.user!.id,
    conversionDate: todayISO(0),
    notes: String(req.body?.notes || '').trim(),
    createdAt: now,
    updatedAt: now,
  };
  db.clients.unshift(client);

  if (initialPayment > 0) {
    db.payments.unshift({
      id: makeId('pay'),
      clientId: client.id,
      amount: initialPayment,
      paymentDate: todayISO(0),
      mode: String(req.body?.paymentMode || 'UPI'),
      reference: String(req.body?.reference || ''),
      notes: 'Advance payment on conversion',
      recordedBy: req.user!.id,
      createdAt: now,
    });
  }

  lead.status = 'Converted';
  lead.stageEnteredAt = now;
  lead.updatedAt = now;
  if (acceptedProp) {
    acceptedProp.status = 'Accepted';
    acceptedProp.whatsappStatus = 'Proposal Accepted';
    acceptedProp.updatedAt = now;
  }
  addActivity(lead.id, 'Client Converted', `Converted ${lead.businessName} into client ${clientCode} (Deal: ₹${dealAmount.toLocaleString('en-IN')}).`, req.user!);
  saveDb();
  res.status(201).json({ client });
});

// ---------- SERVICES ----------

app.get('/api/services', requireAuth, (_req, res) => {
  res.json({ services: getDb().services });
});

app.post('/api/services', requireAuth, requireAdmin, (req, res) => {
  const db = getDb();
  const b = req.body || {};
  const name = String(b.name || '').trim();
  if (!name) return res.status(400).json({ error: 'Service name is required.' });
  const now = new Date().toISOString();
  const srv = {
    id: makeId('srv'),
    serviceCode: `SRV-${String(db.counters.service++).padStart(3, '0')}`,
    name,
    shortDescription: String(b.shortDescription || '').trim(),
    detailedDescription: String(b.detailedDescription || '').trim(),
    category: String(b.category || 'General').trim(),
    icon: String(b.icon || 'Layers'),
    defaultPrice: Math.max(0, Number(b.defaultPrice) || 0),
    features: Array.isArray(b.features) ? b.features.map((f: string) => String(f).trim()).filter(Boolean) : [],
    deliveryTimeline: String(b.deliveryTimeline || '').trim(),
    active: b.active !== false,
    createdAt: now,
    updatedAt: now,
  };
  db.services.unshift(srv);
  addAudit(req.user!, 'SERVICE_CREATE', 'service', `Added service ${srv.name}.`, srv.id);
  saveDb();
  res.status(201).json({ service: srv });
});

app.put('/api/services/:id', requireAuth, requireAdmin, (req, res) => {
  const db = getDb();
  const srv = db.services.find((s) => s.id === req.params.id);
  if (!srv) return res.status(404).json({ error: 'Service not found.' });
  const b = req.body || {};
  if (b.name !== undefined) srv.name = String(b.name).trim() || srv.name;
  if (b.shortDescription !== undefined) srv.shortDescription = String(b.shortDescription).trim();
  if (b.detailedDescription !== undefined) srv.detailedDescription = String(b.detailedDescription).trim();
  if (b.category !== undefined) srv.category = String(b.category).trim();
  if (b.icon !== undefined) srv.icon = String(b.icon);
  if (b.defaultPrice !== undefined) srv.defaultPrice = Math.max(0, Number(b.defaultPrice) || 0);
  if (Array.isArray(b.features)) srv.features = b.features.map((f: string) => String(f).trim()).filter(Boolean);
  if (b.deliveryTimeline !== undefined) srv.deliveryTimeline = String(b.deliveryTimeline).trim();
  if (typeof b.active === 'boolean') srv.active = b.active;
  srv.updatedAt = new Date().toISOString();
  saveDb();
  res.json({ service: srv });
});

app.delete('/api/services/:id', requireAuth, requireAdmin, (req, res) => {
  const db = getDb();
  db.services = db.services.filter((s) => s.id !== req.params.id);
  saveDb();
  res.json({ ok: true });
});

// ---------- SERVICE PLANS ----------

app.get('/api/plans', requireAuth, (_req, res) => {
  res.json({ plans: getDb().servicePlans });
});

app.post('/api/plans', requireAuth, requireAdmin, (req, res) => {
  const db = getDb();
  const b = req.body || {};
  if (!b.serviceId || !String(b.name || '').trim()) {
    return res.status(400).json({ error: 'Service and Plan Name are required.' });
  }
  const now = new Date().toISOString();
  const plan = {
    id: makeId('pln'),
    planCode: `PLN-${db.counters.plan++}`,
    serviceId: String(b.serviceId),
    name: String(b.name).trim(),
    description: String(b.description || '').trim(),
    regularPrice: Math.max(0, Number(b.regularPrice) || 0),
    offerPrice: Math.max(0, Number(b.offerPrice) || 0),
    gstApplicable: b.gstApplicable !== false,
    gstPercent: Number(b.gstPercent ?? db.settings.defaultTaxPercent ?? 18),
    features: Array.isArray(b.features) ? b.features.map((f: string) => String(f).trim()).filter(Boolean) : [],
    deliveryTimeline: String(b.deliveryTimeline || '').trim(),
    validity: String(b.validity || 'One-time setup').trim(),
    supportPeriod: String(b.supportPeriod || '30 days support').trim(),
    active: b.active !== false,
    createdAt: now,
    updatedAt: now,
  };
  db.servicePlans.unshift(plan);
  saveDb();
  res.status(201).json({ plan });
});

app.put('/api/plans/:id', requireAuth, requireAdmin, (req, res) => {
  const db = getDb();
  const plan = db.servicePlans.find((p) => p.id === req.params.id);
  if (!plan) return res.status(404).json({ error: 'Plan not found.' });
  const b = req.body || {};
  if (b.serviceId) plan.serviceId = String(b.serviceId);
  if (b.name !== undefined) plan.name = String(b.name).trim() || plan.name;
  if (b.description !== undefined) plan.description = String(b.description).trim();
  if (b.regularPrice !== undefined) plan.regularPrice = Math.max(0, Number(b.regularPrice) || 0);
  if (b.offerPrice !== undefined) plan.offerPrice = Math.max(0, Number(b.offerPrice) || 0);
  if (typeof b.gstApplicable === 'boolean') plan.gstApplicable = b.gstApplicable;
  if (b.gstPercent !== undefined) plan.gstPercent = Number(b.gstPercent) || 0;
  if (Array.isArray(b.features)) plan.features = b.features.map((f: string) => String(f).trim()).filter(Boolean);
  if (b.deliveryTimeline !== undefined) plan.deliveryTimeline = String(b.deliveryTimeline).trim();
  if (b.validity !== undefined) plan.validity = String(b.validity).trim();
  if (b.supportPeriod !== undefined) plan.supportPeriod = String(b.supportPeriod).trim();
  if (typeof b.active === 'boolean') plan.active = b.active;
  plan.updatedAt = new Date().toISOString();
  saveDb();
  res.json({ plan });
});

app.delete('/api/plans/:id', requireAuth, requireAdmin, (req, res) => {
  const db = getDb();
  db.servicePlans = db.servicePlans.filter((p) => p.id !== req.params.id);
  saveDb();
  res.json({ ok: true });
});

// ---------- PROPOSAL TEMPLATES ----------

app.get('/api/templates', requireAuth, (_req, res) => {
  res.json({ templates: getDb().proposalTemplates });
});

app.post('/api/templates', requireAuth, requireAdmin, (req, res) => {
  const db = getDb();
  const b = req.body || {};
  const name = String(b.name || '').trim();
  const body = String(b.body || '').trim();
  if (!name || !body) return res.status(400).json({ error: 'Template name and body are required.' });
  const now = new Date().toISOString();
  if (b.isDefault) db.proposalTemplates.forEach((t) => (t.isDefault = false));
  const tpl = {
    id: makeId('tpl'),
    name,
    category: String(b.category || 'General').trim(),
    description: String(b.description || '').trim(),
    body,
    isDefault: Boolean(b.isDefault),
    active: b.active !== false,
    createdBy: req.user!.id,
    createdAt: now,
    updatedAt: now,
  };
  db.proposalTemplates.unshift(tpl);
  saveDb();
  res.status(201).json({ template: tpl });
});

app.put('/api/templates/:id', requireAuth, requireAdmin, (req, res) => {
  const db = getDb();
  const tpl = db.proposalTemplates.find((t) => t.id === req.params.id);
  if (!tpl) return res.status(404).json({ error: 'Template not found.' });
  const b = req.body || {};
  if (b.isDefault) db.proposalTemplates.forEach((t) => (t.isDefault = false));
  if (b.name !== undefined) tpl.name = String(b.name).trim() || tpl.name;
  if (b.category !== undefined) tpl.category = String(b.category).trim();
  if (b.description !== undefined) tpl.description = String(b.description).trim();
  if (b.body !== undefined) tpl.body = String(b.body).trim() || tpl.body;
  if (typeof b.isDefault === 'boolean') tpl.isDefault = b.isDefault;
  if (typeof b.active === 'boolean') tpl.active = b.active;
  tpl.updatedAt = new Date().toISOString();
  saveDb();
  res.json({ template: tpl });
});

app.delete('/api/templates/:id', requireAuth, requireAdmin, (req, res) => {
  const db = getDb();
  db.proposalTemplates = db.proposalTemplates.filter((t) => t.id !== req.params.id);
  saveDb();
  res.json({ ok: true });
});

// ---------- PROPOSALS ----------

app.get('/api/proposals', requireAuth, (req, res) => {
  const db = getDb();
  const user = req.user!;
  const visibleLeadIds = new Set(db.leads.filter((l) => !l.deletedAt && canAccessLead(user, l)).map((l) => l.id));
  const list = db.proposals
    .filter((p) => user.role === 'admin' || visibleLeadIds.has(p.leadId))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  res.json({ proposals: list });
});

app.get('/api/proposals/:id', requireAuth, (req, res) => {
  const db = getDb();
  const proposal = db.proposals.find((p) => p.id === req.params.id);
  if (!proposal) return res.status(404).json({ error: 'Proposal not found.' });
  const lead = db.leads.find((l) => l.id === proposal.leadId);
  if (lead && !canAccessLead(req.user!, lead)) return res.status(403).json({ error: 'Not authorized.' });
  const messages = db.proposalMessages.filter((m) => m.proposalId === proposal.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({ proposal, lead, messages });
});

app.post('/api/proposals', requireAuth, (req, res) => {
  const db = getDb();
  const b = req.body || {};
  const lead = db.leads.find((l) => l.id === b.leadId && !l.deletedAt);
  if (!lead) return res.status(400).json({ error: 'Valid lead is required.' });
  if (!canAccessLead(req.user!, lead)) return res.status(403).json({ error: 'Not authorized.' });
  const items: ProposalItem[] = Array.isArray(b.items) ? b.items : [];
  if (!items.length) return res.status(400).json({ error: 'Add at least one service plan to the proposal.' });

  const additionalCharges = Math.max(0, Number(b.additionalCharges) || 0);
  const totals = computeProposalTotals(items, additionalCharges);
  const now = new Date().toISOString();
  const seq = String(db.counters.proposal++).padStart(3, '0');
  const proposalCode = `${db.settings.proposalPrefix || 'CN-P-2026'}-${seq}`;
  const slug = lead.businessName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 18);
  const publicToken = `${slug}-${crypto.randomBytes(4).toString('hex')}`;
  const isDraft = b.status === 'Draft';

  const proposal: Proposal = {
    id: makeId('prp'),
    proposalCode,
    publicToken,
    version: 1,
    leadId: lead.id,
    businessName: lead.businessName,
    ownerName: lead.ownerName,
    whatsappNumber: lead.whatsappNumber || lead.mobile,
    items: items.map((i) => ({ ...i, id: i.id || makeId('pi') })),
    ...totals,
    additionalCharges,
    specialOffer: String(b.specialOffer || '').trim(),
    remarks: String(b.remarks || '').trim(),
    deliveryTimeline: String(b.deliveryTimeline || items[0]?.deliveryTimeline || '7–14 working days').trim(),
    validUntil: b.validUntil || todayISO(db.settings.defaultProposalValidityDays || 14),
    paymentTerms: String(b.paymentTerms || '50% advance to initiate, 50% on final delivery.').trim(),
    termsAndConditions: String(b.termsAndConditions || db.settings.termsAndConditions).trim(),
    status: isDraft ? 'Draft' : 'Generated',
    whatsappStatus: isDraft ? 'Not Sent' : 'Proposal Generated',
    createdBy: req.user!.id,
    createdAt: now,
    updatedAt: now,
    versions: [],
  };
  db.proposals.unshift(proposal);

  if (!isDraft && ['New Lead', 'Verified Lead', 'Contacted'].includes(lead.status)) {
    lead.status = 'Proposal Generated';
    lead.stageEnteredAt = now;
  }
  lead.updatedAt = now;
  addActivity(lead.id, 'Proposal Generated', `Created ${proposal.status.toLowerCase()} proposal ${proposal.proposalCode} (₹${totals.finalAmount.toLocaleString('en-IN')}).`, req.user!);
  saveDb();
  res.status(201).json({ proposal });
});

app.put('/api/proposals/:id', requireAuth, (req, res) => {
  const db = getDb();
  const proposal = db.proposals.find((p) => p.id === req.params.id);
  if (!proposal) return res.status(404).json({ error: 'Proposal not found.' });
  const lead = db.leads.find((l) => l.id === proposal.leadId);
  if (lead && !canAccessLead(req.user!, lead)) return res.status(403).json({ error: 'Not authorized.' });

  const b = req.body || {};
  const now = new Date().toISOString();

  // Preserve original version snapshot if editing an already-sent/viewed proposal
  if (['Sent', 'Viewed', 'Accepted', 'Rejected'].includes(proposal.status)) {
    proposal.versions.unshift({
      version: proposal.version,
      items: JSON.parse(JSON.stringify(proposal.items)),
      subtotal: proposal.subtotal,
      discountTotal: proposal.discountTotal,
      taxTotal: proposal.taxTotal,
      additionalCharges: proposal.additionalCharges,
      finalAmount: proposal.finalAmount,
      specialOffer: proposal.specialOffer,
      remarks: proposal.remarks,
      savedBy: req.user!.id,
      savedAt: now,
      note: String(b.versionNote || `Revised after v${proposal.version} was ${proposal.status.toLowerCase()}.`),
    });
    proposal.version += 1;
  }

  if (Array.isArray(b.items) && b.items.length > 0) {
    proposal.items = b.items.map((i: ProposalItem) => ({ ...i, id: i.id || makeId('pi') }));
  }
  const extra = b.additionalCharges !== undefined ? Math.max(0, Number(b.additionalCharges) || 0) : proposal.additionalCharges;
  const totals = computeProposalTotals(proposal.items, extra);
  proposal.subtotal = totals.subtotal;
  proposal.discountTotal = totals.discountTotal;
  proposal.taxTotal = totals.taxTotal;
  proposal.additionalCharges = extra;
  proposal.finalAmount = totals.finalAmount;

  if (b.specialOffer !== undefined) proposal.specialOffer = String(b.specialOffer).trim();
  if (b.remarks !== undefined) proposal.remarks = String(b.remarks).trim();
  if (b.deliveryTimeline !== undefined) proposal.deliveryTimeline = String(b.deliveryTimeline).trim();
  if (b.validUntil !== undefined) proposal.validUntil = String(b.validUntil);
  if (b.paymentTerms !== undefined) proposal.paymentTerms = String(b.paymentTerms).trim();
  if (b.termsAndConditions !== undefined) proposal.termsAndConditions = String(b.termsAndConditions).trim();
  if (b.status) proposal.status = b.status;
  proposal.updatedAt = now;

  if (lead) {
    addActivity(lead.id, 'Proposal Updated', `Updated proposal ${proposal.proposalCode} to v${proposal.version} (₹${proposal.finalAmount.toLocaleString('en-IN')}).`, req.user!);
  }
  saveDb();
  res.json({ proposal });
});

app.post('/api/proposals/:id/duplicate', requireAuth, (req, res) => {
  const db = getDb();
  const src = db.proposals.find((p) => p.id === req.params.id);
  if (!src) return res.status(404).json({ error: 'Proposal not found.' });
  const now = new Date().toISOString();
  const seq = String(db.counters.proposal++).padStart(3, '0');
  const dup: Proposal = {
    ...JSON.parse(JSON.stringify(src)),
    id: makeId('prp'),
    proposalCode: `${db.settings.proposalPrefix || 'CN-P-2026'}-${seq}`,
    publicToken: `${src.businessName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 14)}-${crypto.randomBytes(4).toString('hex')}`,
    version: 1,
    parentProposalId: src.id,
    status: 'Draft',
    whatsappStatus: 'Not Sent',
    versions: [],
    createdBy: req.user!.id,
    createdAt: now,
    updatedAt: now,
  };
  db.proposals.unshift(dup);
  addActivity(src.leadId, 'Proposal Generated', `Duplicated ${src.proposalCode} into draft ${dup.proposalCode}.`, req.user!);
  saveDb();
  res.status(201).json({ proposal: dup });
});

// ---------- WHATSAPP PROPOSAL MESSAGES ----------

app.get('/api/proposals/:id/messages', requireAuth, (req, res) => {
  const db = getDb();
  res.json({ messages: db.proposalMessages.filter((m) => m.proposalId === req.params.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) });
});

app.post('/api/proposals/:id/messages', requireAuth, (req, res) => {
  const db = getDb();
  const proposal = db.proposals.find((p) => p.id === req.params.id);
  if (!proposal) return res.status(404).json({ error: 'Proposal not found.' });
  const lead = db.leads.find((l) => l.id === proposal.leadId);
  if (lead && !canAccessLead(req.user!, lead)) return res.status(403).json({ error: 'Not authorized.' });

  const now = new Date().toISOString();
  const msg = {
    id: makeId('msg'),
    proposalId: proposal.id,
    leadId: proposal.leadId,
    templateId: req.body?.templateId || undefined,
    whatsappNumber: normalizePhone(req.body?.whatsappNumber || proposal.whatsappNumber),
    selectedServiceNames: Array.from(new Set(proposal.items.map((i) => i.serviceName))),
    selectedPlanNames: Array.from(new Set(proposal.items.map((i) => i.planName))),
    messageText: String(req.body?.messageText || '').trim(),
    whatsappStatus: 'WhatsApp Opened' as WhatsAppStatus,
    openedAt: now,
    sentBy: req.user!.id,
    createdAt: now,
    updatedAt: now,
  };
  db.proposalMessages.unshift(msg);
  // IMPORTANT: Opening WhatsApp link does NOT mark proposal as Sent/Delivered!
  if (proposal.whatsappStatus === 'Not Sent' || proposal.whatsappStatus === 'Proposal Generated') {
    proposal.whatsappStatus = 'WhatsApp Opened';
    proposal.updatedAt = now;
  }
  if (lead) {
    addActivity(lead.id, 'WhatsApp Link Opened', `Opened WhatsApp click-to-chat for ${proposal.proposalCode} (${msg.whatsappNumber}). Awaiting manual send confirmation.`, req.user!);
  }
  saveDb();
  res.status(201).json({ message: msg, proposal });
});

app.put('/api/messages/:id/status', requireAuth, (req, res) => {
  const db = getDb();
  const msg = db.proposalMessages.find((m) => m.id === req.params.id);
  if (!msg) return res.status(404).json({ error: 'Message record not found.' });
  const proposal = db.proposals.find((p) => p.id === msg.proposalId);
  const lead = db.leads.find((l) => l.id === msg.leadId);
  const status = String(req.body?.whatsappStatus || '') as WhatsAppStatus;
  const notes = String(req.body?.notes || '').trim();
  const now = new Date().toISOString();

  msg.whatsappStatus = status;
  if (notes) msg.notes = notes;
  if (status === 'Message Sent (Confirmed)') msg.sentConfirmedAt = now;
  if (status === 'Reply Received') msg.replyReceivedAt = now;
  msg.updatedAt = now;

  if (proposal) {
    proposal.whatsappStatus = status;
    if (status === 'Message Sent (Confirmed)') {
      proposal.status = 'Sent';
      if (lead) {
        lead.proposalSentCount += 1;
        lead.lastContactDate = todayISO(0);
        if (['New Lead', 'Verified Lead', 'Contacted', 'Proposal Generated'].includes(lead.status)) {
          lead.status = 'Proposal Sent';
          lead.stageEnteredAt = now;
        }
        addActivity(lead.id, 'Message Manually Confirmed Sent', `Confirmed WhatsApp proposal ${proposal.proposalCode} sent.${notes ? ' ' + notes : ''}`, req.user!);
      }
    } else if (status === 'Reply Received' && lead) {
      lead.lastContactDate = todayISO(0);
      if (lead.status === 'Proposal Sent' || lead.status === 'Follow-up Pending') {
        lead.status = 'Interested';
        lead.stageEnteredAt = now;
      }
      addActivity(lead.id, 'Client Reply Recorded', `Client replied to ${proposal.proposalCode}.${notes ? ' ' + notes : ''}`, req.user!);
    } else if (status === 'Proposal Accepted') {
      proposal.status = 'Accepted';
      if (lead) addActivity(lead.id, 'Lead Status Changed', `Proposal ${proposal.proposalCode} marked Accepted.${notes ? ' ' + notes : ''}`, req.user!);
    } else if (status === 'Proposal Rejected') {
      proposal.status = 'Rejected';
      if (lead) addActivity(lead.id, 'Lead Status Changed', `Proposal ${proposal.proposalCode} marked Rejected.${notes ? ' ' + notes : ''}`, req.user!);
    }
    proposal.updatedAt = now;
  }
  saveDb();
  res.json({ message: msg, proposal });
});

// ---------- FOLLOW-UPS ----------

app.get('/api/followups', requireAuth, (req, res) => {
  const db = getDb();
  const user = req.user!;
  const list = db.followups
    .filter((f) => user.role === 'admin' || f.assignedTo === user.id || f.createdBy === user.id)
    .sort((a, b) => `${a.followupDate} ${a.followupTime}`.localeCompare(`${b.followupDate} ${b.followupTime}`));
  res.json({ followups: list });
});

app.post('/api/followups', requireAuth, (req, res) => {
  const db = getDb();
  const b = req.body || {};
  const lead = db.leads.find((l) => l.id === b.leadId && !l.deletedAt);
  if (!lead) return res.status(400).json({ error: 'Valid lead is required.' });
  const now = new Date().toISOString();
  const flw = {
    id: makeId('flw'),
    leadId: lead.id,
    businessName: lead.businessName,
    ownerName: lead.ownerName,
    followupDate: String(b.followupDate || todayISO(db.settings.defaultFollowupDays || 2)),
    followupTime: String(b.followupTime || '11:00'),
    type: b.type || 'First Call',
    remarks: String(b.remarks || '').trim(),
    assignedTo: req.user!.role === 'admin' ? (b.assignedTo || lead.assignedTo || req.user!.id) : req.user!.id,
    status: 'Pending' as const,
    createdBy: req.user!.id,
    createdAt: now,
    updatedAt: now,
  };
  db.followups.unshift(flw);
  lead.nextFollowupDate = flw.followupDate;
  lead.updatedAt = now;
  addActivity(lead.id, 'Follow-up Scheduled', `Scheduled ${flw.type} on ${flw.followupDate} at ${flw.followupTime}. ${flw.remarks}`, req.user!);
  saveDb();
  res.status(201).json({ followup: flw });
});

app.put('/api/followups/:id', requireAuth, (req, res) => {
  const db = getDb();
  const flw = db.followups.find((f) => f.id === req.params.id);
  if (!flw) return res.status(404).json({ error: 'Follow-up not found.' });
  const b = req.body || {};
  const now = new Date().toISOString();
  if (b.followupDate) flw.followupDate = String(b.followupDate);
  if (b.followupTime) flw.followupTime = String(b.followupTime);
  if (b.type) flw.type = b.type;
  if (b.remarks !== undefined) flw.remarks = String(b.remarks).trim();
  if (b.outcomeNotes !== undefined) flw.outcomeNotes = String(b.outcomeNotes).trim();
  if (b.assignedTo && req.user!.role === 'admin') flw.assignedTo = String(b.assignedTo);
  if (b.status) {
    flw.status = b.status;
    if (b.status === 'Completed') {
      flw.completedAt = now;
      const lead = db.leads.find((l) => l.id === flw.leadId);
      if (lead) {
        lead.lastContactDate = todayISO(0);
        addActivity(lead.id, 'Follow-up Completed', `Completed ${flw.type}.${flw.outcomeNotes ? ' ' + flw.outcomeNotes : ''}`, req.user!);
      }
    }
  }
  flw.updatedAt = now;
  saveDb();
  res.json({ followup: flw });
});

// ---------- CLIENTS & PAYMENTS ----------

app.get('/api/clients', requireAuth, (req, res) => {
  const db = getDb();
  const user = req.user!;
  const clients = db.clients
    .filter((c) => user.role === 'admin' || c.assignedTo === user.id)
    .map((c) => ({
      ...c,
      payments: db.payments.filter((p) => p.clientId === c.id).sort((a, b) => b.paymentDate.localeCompare(a.paymentDate)),
    }));
  res.json({ clients });
});

app.put('/api/clients/:id', requireAuth, (req, res) => {
  const db = getDb();
  const client = db.clients.find((c) => c.id === req.params.id);
  if (!client) return res.status(404).json({ error: 'Client not found.' });
  const b = req.body || {};
  if (b.projectStatus) client.projectStatus = b.projectStatus;
  if (b.paymentStatus) client.paymentStatus = b.paymentStatus;
  if (b.notes !== undefined) client.notes = String(b.notes).trim();
  if (b.assignedTo && req.user!.role === 'admin') client.assignedTo = String(b.assignedTo);
  client.updatedAt = new Date().toISOString();
  saveDb();
  res.json({ client });
});

app.post('/api/clients/:id/payments', requireAuth, (req, res) => {
  const db = getDb();
  const client = db.clients.find((c) => c.id === req.params.id);
  if (!client) return res.status(404).json({ error: 'Client not found.' });
  const amount = Math.max(0, Number(req.body?.amount) || 0);
  if (amount <= 0) return res.status(400).json({ error: 'Enter a valid payment amount.' });
  const now = new Date().toISOString();
  const pay = {
    id: makeId('pay'),
    clientId: client.id,
    amount,
    paymentDate: String(req.body?.paymentDate || todayISO(0)),
    mode: String(req.body?.mode || 'UPI'),
    reference: String(req.body?.reference || '').trim(),
    notes: String(req.body?.notes || '').trim(),
    recordedBy: req.user!.id,
    createdAt: now,
  };
  db.payments.unshift(pay);
  client.paidAmount = Math.round(client.paidAmount + amount);
  client.paymentStatus = client.paidAmount >= client.dealAmount ? 'Paid' : 'Partial Payment';
  client.updatedAt = now;
  addAudit(req.user!, 'PAYMENT_RECORDED', 'client', `Recorded ₹${amount} for ${client.businessName}.`, client.id);
  saveDb();
  res.status(201).json({ payment: pay, client });
});

// ---------- REPORTS ----------

app.get('/api/reports', requireAuth, (req, res) => {
  const db = getDb();
  const user = req.user!;
  const dateFrom = String(req.query.dateFrom || '');
  const dateTo = String(req.query.dateTo || '');
  const employeeId = String(req.query.employeeId || '');
  const serviceId = String(req.query.serviceId || '');
  const status = String(req.query.status || '');

  let leads = db.leads.filter((l) => !l.deletedAt && canAccessLead(user, l));
  let proposals = db.proposals.filter((p) => user.role === 'admin' || leads.some((l) => l.id === p.leadId));
  let followups = db.followups.filter((f) => user.role === 'admin' || f.assignedTo === user.id);
  let clients = db.clients.filter((c) => user.role === 'admin' || c.assignedTo === user.id);

  if (dateFrom) {
    leads = leads.filter((l) => l.createdAt.slice(0, 10) >= dateFrom);
    proposals = proposals.filter((p) => p.createdAt.slice(0, 10) >= dateFrom);
    followups = followups.filter((f) => f.followupDate >= dateFrom);
    clients = clients.filter((c) => c.conversionDate >= dateFrom);
  }
  if (dateTo) {
    leads = leads.filter((l) => l.createdAt.slice(0, 10) <= dateTo);
    proposals = proposals.filter((p) => p.createdAt.slice(0, 10) <= dateTo);
    followups = followups.filter((f) => f.followupDate <= dateTo);
    clients = clients.filter((c) => c.conversionDate <= dateTo);
  }
  if (employeeId) {
    leads = leads.filter((l) => l.assignedTo === employeeId);
    proposals = proposals.filter((p) => p.createdBy === employeeId);
    followups = followups.filter((f) => f.assignedTo === employeeId);
    clients = clients.filter((c) => c.assignedTo === employeeId);
  }
  if (serviceId) {
    leads = leads.filter((l) => l.profile.identifiedServiceIds.includes(serviceId));
    proposals = proposals.filter((p) => p.items.some((i) => i.serviceId === serviceId));
  }
  if (status) leads = leads.filter((l) => l.status === status);

  const userName = (id?: string) => db.users.find((u) => u.id === id)?.name || 'Unassigned';

  const serviceWise = db.services.map((s) => ({
    service: s.name,
    category: s.category,
    leadsIdentified: leads.filter((l) => l.profile.identifiedServiceIds.includes(s.id)).length,
    proposalsCreated: proposals.filter((p) => p.items.some((i) => i.serviceId === s.id)).length,
    proposedValue: proposals
      .flatMap((p) => p.items)
      .filter((i) => i.serviceId === s.id)
      .reduce((sum, i) => sum + (i.customPrice - i.discount), 0),
  }));

  const employeeWise = db.users
    .filter((u) => user.role === 'admin' || u.id === user.id)
    .map((u) => {
      const uLeads = leads.filter((l) => l.assignedTo === u.id);
      const uProps = proposals.filter((p) => p.createdBy === u.id);
      const uClients = clients.filter((c) => c.assignedTo === u.id);
      const convRate = uLeads.length ? Math.round((uClients.length / uLeads.length) * 100) : 0;
      return {
        employee: u.name,
        role: u.designation,
        totalLeads: uLeads.length,
        proposalsSent: uProps.filter((p) => ['Sent', 'Viewed', 'Accepted'].includes(p.status)).length,
        converted: uClients.length,
        conversionRate: convRate,
        salesAmount: uClients.reduce((s, c) => s + c.dealAmount, 0),
      };
    });

  const dailyUploadsMap = new Map<string, number>();
  for (const l of leads) {
    const d = l.createdAt.slice(0, 10);
    dailyUploadsMap.set(d, (dailyUploadsMap.get(d) || 0) + 1);
  }
  const dailyUploads = Array.from(dailyUploadsMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, count]) => ({ date, count }));

  const sentCount = proposals.filter((p) => ['Sent', 'Viewed', 'Accepted', 'Rejected'].includes(p.status)).length;
  const acceptedCount = proposals.filter((p) => p.status === 'Accepted').length;

  res.json({
    summary: {
      totalLeads: leads.length,
      proposalsGenerated: proposals.length,
      proposalsSent: sentCount,
      proposalsAccepted: acceptedCount,
      acceptanceRate: sentCount ? Math.round((acceptedCount / sentCount) * 100) : 0,
      conversionRate: leads.length ? Math.round((clients.length / leads.length) * 100) : 0,
      lostLeads: leads.filter((l) => l.status === 'Lost Lead').length,
      totalSales: clients.reduce((s, c) => s + c.dealAmount, 0),
      pendingPayments: clients.reduce((s, c) => s + Math.max(0, c.dealAmount - c.paidAmount), 0),
    },
    leads: leads.map((l) => ({ ...l, assignedName: userName(l.assignedTo) })),
    proposals: proposals.map((p) => ({ ...p, createdByName: userName(p.createdBy) })),
    followups: followups.map((f) => ({ ...f, assignedName: userName(f.assignedTo) })),
    clients: clients.map((c) => ({ ...c, assignedName: userName(c.assignedTo) })),
    serviceWise,
    employeeWise,
    dailyUploads,
  });
});

// ---------- SETTINGS & AUDIT ----------

app.get('/api/settings', requireAuth, (_req, res) => {
  res.json({ settings: getDb().settings });
});

app.put('/api/settings', requireAuth, requireAdmin, (req, res) => {
  const db = getDb();
  const b = req.body || {};
  db.settings = {
    ...db.settings,
    ...b,
    defaultFollowupDays: Math.max(0, Number(b.defaultFollowupDays ?? db.settings.defaultFollowupDays)),
    defaultProposalValidityDays: Math.max(1, Number(b.defaultProposalValidityDays ?? db.settings.defaultProposalValidityDays)),
    defaultTaxPercent: Math.max(0, Number(b.defaultTaxPercent ?? db.settings.defaultTaxPercent)),
    defaultCurrency: 'INR',
    updatedAt: new Date().toISOString(),
  };
  addAudit(req.user!, 'SETTINGS_UPDATE', 'settings', 'Updated company profile & CRM settings.');
  saveDb();
  res.json({ settings: db.settings });
});

app.get('/api/audit-logs', requireAuth, requireAdmin, (_req, res) => {
  res.json({ logs: getDb().auditLogs.slice(0, 100) });
});

// ---------- HOSTINGER PHP 8+ / MYSQL PACKAGE ----------

app.get('/api/php-package/files', requireAuth, (_req, res) => {
  res.json({ files: getPhpProjectFiles() });
});

app.get('/api/php-package/download', requireAuth, async (_req, res) => {
  try {
    const buffer = await buildPhpZipBuffer();
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="cybernet-crm-php-mysql.zip"');
    res.send(buffer);
  } catch (err) {
    console.error('ZIP export failed:', err);
    res.status(500).json({ error: 'Failed to generate PHP/MySQL package.' });
  }
});

// ---------- VITE / STATIC ----------

async function startServer() {
  const port = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve('dist/index.html'));

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve('dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve('dist/index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`CyberNet Service Proposal CRM running on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
