export type UserRole = 'admin' | 'employee';

export interface User {
  id: string;
  name: string;
  email: string;
  mobile: string;
  role: UserRole;
  designation: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StoredUser extends User {
  passwordHash: string;
  passwordSalt: string;
}

export type LeadStatus =
  | 'New Lead'
  | 'Verified Lead'
  | 'Contacted'
  | 'Proposal Generated'
  | 'Proposal Sent'
  | 'Follow-up Pending'
  | 'Interested'
  | 'Negotiation'
  | 'Converted'
  | 'Not Interested'
  | 'Lost Lead';

export const LEAD_STAGES: LeadStatus[] = [
  'New Lead',
  'Verified Lead',
  'Contacted',
  'Proposal Generated',
  'Proposal Sent',
  'Follow-up Pending',
  'Interested',
  'Negotiation',
  'Converted',
  'Not Interested',
  'Lost Lead',
];

export type VerificationYesNoUnknown = 'Yes' | 'No' | 'Unknown';
export type WebsiteQuality = 'Good' | 'Needs Improvement' | 'Unknown';

export interface LeadBusinessProfile {
  gbpAvailable: VerificationYesNoUnknown;
  gbpOptimized: VerificationYesNoUnknown;
  websiteAvailable: VerificationYesNoUnknown;
  websiteQuality: WebsiteQuality;
  socialMediaPresence: VerificationYesNoUnknown;
  identifiedServiceIds: string[];
  opportunityRemarks: string;
  verifiedBy?: string;
  verifiedAt?: string;
  instagramUrl?: string;
  facebookUrl?: string;
  linkedinUrl?: string;
}

export interface Lead {
  id: string;
  leadCode: string;
  businessName: string;
  ownerName: string;
  mobile: string;
  altMobile?: string;
  whatsappNumber: string;
  email?: string;
  category: string;
  gbpUrl?: string;
  websiteUrl?: string;
  address?: string;
  city: string;
  state: string;
  pinCode?: string;
  source: string;
  remarks?: string;
  assignedTo?: string;
  status: LeadStatus;
  stageEnteredAt: string;
  lastContactDate?: string;
  nextFollowupDate?: string;
  proposalSentCount: number;
  profile: LeadBusinessProfile;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface Service {
  id: string;
  serviceCode: string;
  name: string;
  shortDescription: string;
  detailedDescription: string;
  category: string;
  icon: string;
  defaultPrice: number;
  features: string[];
  deliveryTimeline: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ServicePlan {
  id: string;
  planCode: string;
  serviceId: string;
  name: string;
  description: string;
  regularPrice: number;
  offerPrice: number;
  gstApplicable: boolean;
  gstPercent: number;
  features: string[];
  deliveryTimeline: string;
  validity: string;
  supportPeriod: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProposalTemplate {
  id: string;
  name: string;
  category: string;
  description: string;
  body: string;
  isDefault: boolean;
  active: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type ProposalStatus =
  | 'Draft'
  | 'Generated'
  | 'Sent'
  | 'Viewed'
  | 'Accepted'
  | 'Rejected'
  | 'Expired';

export type WhatsAppStatus =
  | 'Not Sent'
  | 'Proposal Generated'
  | 'WhatsApp Opened'
  | 'Message Sent (Confirmed)'
  | 'Reply Received'
  | 'Proposal Accepted'
  | 'Proposal Rejected';

export interface ProposalItem {
  id: string;
  serviceId: string;
  serviceName: string;
  planId: string;
  planName: string;
  features: string[];
  regularPrice: number;
  customPrice: number;
  discount: number;
  gstApplicable: boolean;
  gstPercent: number;
  deliveryTimeline: string;
}

export interface ProposalVersionSnapshot {
  version: number;
  items: ProposalItem[];
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  additionalCharges: number;
  finalAmount: number;
  specialOffer?: string;
  remarks?: string;
  savedBy: string;
  savedAt: string;
  note: string;
}

export interface Proposal {
  id: string;
  proposalCode: string;
  publicToken: string;
  version: number;
  parentProposalId?: string;
  leadId: string;
  businessName: string;
  ownerName: string;
  whatsappNumber: string;
  items: ProposalItem[];
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  additionalCharges: number;
  finalAmount: number;
  specialOffer?: string;
  remarks?: string;
  deliveryTimeline: string;
  validUntil: string;
  paymentTerms: string;
  termsAndConditions: string;
  status: ProposalStatus;
  whatsappStatus: WhatsAppStatus;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  versions: ProposalVersionSnapshot[];
}

export interface ProposalMessage {
  id: string;
  proposalId: string;
  leadId: string;
  templateId?: string;
  whatsappNumber: string;
  selectedServiceNames: string[];
  selectedPlanNames: string[];
  messageText: string;
  whatsappStatus: WhatsAppStatus;
  openedAt?: string;
  sentConfirmedAt?: string;
  replyReceivedAt?: string;
  notes?: string;
  sentBy: string;
  createdAt: string;
  updatedAt: string;
}

export type FollowupType =
  | 'First Call'
  | 'WhatsApp Follow-up'
  | 'Proposal Discussion'
  | 'Price Discussion'
  | 'Client Meeting'
  | 'Final Follow-up';

export type FollowupStatus = 'Pending' | 'Completed' | 'Rescheduled' | 'Cancelled';

export interface Followup {
  id: string;
  leadId: string;
  businessName: string;
  ownerName: string;
  followupDate: string; // YYYY-MM-DD
  followupTime: string; // HH:mm
  type: FollowupType;
  remarks: string;
  assignedTo: string;
  status: FollowupStatus;
  completedAt?: string;
  outcomeNotes?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type PaymentStatus = 'Pending' | 'Partial Payment' | 'Paid' | 'Refunded';
export type ProjectStatus = 'Not Started' | 'In Progress' | 'Completed' | 'On Hold';

export interface PaymentRecord {
  id: string;
  clientId: string;
  amount: number;
  paymentDate: string;
  mode: string;
  reference?: string;
  notes?: string;
  recordedBy: string;
  createdAt: string;
}

export interface Client {
  id: string;
  clientCode: string;
  leadId: string;
  businessName: string;
  ownerName: string;
  mobile: string;
  email?: string;
  city: string;
  acceptedProposalId?: string;
  acceptedProposalCode?: string;
  selectedServices: string[];
  dealAmount: number;
  paidAmount: number;
  paymentStatus: PaymentStatus;
  projectStatus: ProjectStatus;
  assignedTo: string;
  conversionDate: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LeadActivity {
  id: string;
  leadId: string;
  type: string;
  description: string;
  userId: string;
  userName: string;
  createdAt: string;
}

export interface ImportErrorRow {
  rowNumber: number;
  businessName?: string;
  mobile?: string;
  reason: string;
}

export interface ImportHistory {
  id: string;
  fileName: string;
  duplicateMode: 'skip' | 'update';
  assignedTo?: string;
  totalRows: number;
  insertedCount: number;
  updatedCount: number;
  skippedCount: number;
  failedCount: number;
  errors: ImportErrorRow[];
  importedBy: string;
  importedByName: string;
  createdAt: string;
}

export interface CompanySettings {
  companyName: string;
  brandName: string;
  logoUrl: string;
  email: string;
  mobile: string;
  whatsappNumber: string;
  address: string;
  website: string;
  gstNumber: string;
  proposalFooter: string;
  termsAndConditions: string;
  defaultFollowupDays: number;
  defaultProposalValidityDays: number;
  defaultCurrency: 'INR';
  defaultTaxPercent: number;
  proposalPrefix: string;
  leadSources: string[];
  businessCategories: string[];
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  userId: string;
  userName: string;
  action: string;
  entityType: string;
  entityId?: string;
  details: string;
  createdAt: string;
}

export interface SessionRecord {
  token: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

export interface DatabaseSchema {
  users: StoredUser[];
  sessions: SessionRecord[];
  leads: Lead[];
  services: Service[];
  servicePlans: ServicePlan[];
  proposalTemplates: ProposalTemplate[];
  proposals: Proposal[];
  proposalMessages: ProposalMessage[];
  followups: Followup[];
  clients: Client[];
  payments: PaymentRecord[];
  leadActivities: LeadActivity[];
  importHistory: ImportHistory[];
  auditLogs: AuditLog[];
  settings: CompanySettings;
  counters: {
    lead: number;
    service: number;
    plan: number;
    proposal: number;
    client: number;
  };
}

export interface DashboardSummary {
  stats: {
    totalLeads: number;
    newLeads: number;
    todaysLeads: number;
    contactedLeads: number;
    proposalsSent: number;
    followupsDueToday: number;
    overdueFollowups: number;
    interestedLeads: number;
    convertedClients: number;
    lostLeads: number;
    totalSales: number;
    collectedPayments: number;
    pendingPayments: number;
  };
  charts: {
    leadsByDate: { date: string; count: number }[];
    proposalPerformance: { date: string; generated: number; sent: number; accepted: number }[];
    conversionFunnel: { stage: string; count: number }[];
    serviceWiseLeads: { service: string; count: number }[];
    employeePerformance: { name: string; leads: number; proposals: number; converted: number; revenue: number }[];
    monthlySales: { month: string; revenue: number; collected: number }[];
  };
  recentLeads: Lead[];
  todaysFollowups: Followup[];
  upcomingFollowups: Followup[];
  recentProposals: Proposal[];
}
