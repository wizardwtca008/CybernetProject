import JSZip from 'jszip';

export interface PhpFileEntry {
  path: string;
  description: string;
  content: string;
}

export function getPhpProjectFiles(): PhpFileEntry[] {
  const schemaSql = `-- CyberNet Service Proposal CRM Portal - MySQL 8+ / MariaDB Schema
-- Hostinger Shared Hosting Ready (InnoDB, utf8mb4)

SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS roles (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(30) NOT NULL UNIQUE,
  name VARCHAR(60) NOT NULL,
  description VARCHAR(255) DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO roles (slug, name, description) VALUES
  ('admin', 'Admin', 'Full system access across leads, services, plans, templates, users, reports, and settings'),
  ('employee', 'Employee / Sales Executive', 'Manage assigned leads, proposals, WhatsApp messaging, follow-ups, and own metrics')
ON DUPLICATE KEY UPDATE name = VALUES(name);

CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  role_id INT UNSIGNED NOT NULL,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  mobile VARCHAR(20) NOT NULL,
  designation VARCHAR(100) DEFAULT 'Sales Executive',
  password_hash VARCHAR(255) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  last_login_at DATETIME DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME DEFAULT NULL,
  INDEX idx_users_role (role_id),
  CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS lead_sources (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO lead_sources (name) VALUES
  ('Google Maps Research'), ('CSV Import'), ('Website Form'),
  ('Instagram Inquiry'), ('Referral'), ('Cold Call'),
  ('LinkedIn Outreach'), ('WhatsApp Direct')
ON DUPLICATE KEY UPDATE name = VALUES(name);

CREATE TABLE IF NOT EXISTS leads (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  lead_code VARCHAR(32) NOT NULL UNIQUE,
  business_name VARCHAR(180) NOT NULL,
  owner_name VARCHAR(120) NOT NULL,
  mobile VARCHAR(20) NOT NULL,
  alt_mobile VARCHAR(20) DEFAULT NULL,
  whatsapp_number VARCHAR(20) NOT NULL,
  email VARCHAR(160) DEFAULT NULL,
  category VARCHAR(120) DEFAULT 'General',
  gbp_url VARCHAR(500) DEFAULT NULL,
  website_url VARCHAR(500) DEFAULT NULL,
  address TEXT DEFAULT NULL,
  city VARCHAR(100) DEFAULT NULL,
  state VARCHAR(100) DEFAULT NULL,
  pin_code VARCHAR(15) DEFAULT NULL,
  source VARCHAR(100) DEFAULT 'Direct',
  remarks TEXT DEFAULT NULL,
  assigned_to INT UNSIGNED DEFAULT NULL,
  status ENUM(
    'New Lead','Verified Lead','Contacted','Proposal Generated',
    'Proposal Sent','Follow-up Pending','Interested','Negotiation',
    'Converted','Not Interested','Lost Lead'
  ) NOT NULL DEFAULT 'New Lead',
  stage_entered_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  last_contact_date DATE DEFAULT NULL,
  next_followup_date DATE DEFAULT NULL,
  proposal_sent_count INT UNSIGNED NOT NULL DEFAULT 0,
  created_by INT UNSIGNED DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME DEFAULT NULL,
  INDEX idx_leads_mobile (mobile),
  INDEX idx_leads_whatsapp (whatsapp_number),
  INDEX idx_leads_status (status),
  INDEX idx_leads_city (city),
  INDEX idx_leads_assigned (assigned_to),
  INDEX idx_leads_followup (next_followup_date),
  INDEX idx_leads_created (created_at),
  CONSTRAINT fk_leads_assigned FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_leads_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS lead_assignments (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  lead_id INT UNSIGNED NOT NULL,
  assigned_to INT UNSIGNED NOT NULL,
  assigned_by INT UNSIGNED DEFAULT NULL,
  notes VARCHAR(255) DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_la_lead FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE,
  CONSTRAINT fk_la_user FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS lead_business_profiles (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  lead_id INT UNSIGNED NOT NULL UNIQUE,
  gbp_available ENUM('Yes','No','Unknown') NOT NULL DEFAULT 'Unknown',
  gbp_optimized ENUM('Yes','No','Unknown') NOT NULL DEFAULT 'Unknown',
  website_available ENUM('Yes','No','Unknown') NOT NULL DEFAULT 'Unknown',
  website_quality ENUM('Good','Needs Improvement','Unknown') NOT NULL DEFAULT 'Unknown',
  social_media_presence ENUM('Yes','No','Unknown') NOT NULL DEFAULT 'Unknown',
  identified_services_json JSON DEFAULT NULL,
  opportunity_remarks TEXT DEFAULT NULL,
  instagram_url VARCHAR(500) DEFAULT NULL,
  facebook_url VARCHAR(500) DEFAULT NULL,
  linkedin_url VARCHAR(500) DEFAULT NULL,
  verified_by INT UNSIGNED DEFAULT NULL,
  verified_at DATETIME DEFAULT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_lbp_lead FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS services (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  service_code VARCHAR(32) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  short_description VARCHAR(255) DEFAULT NULL,
  detailed_description TEXT DEFAULT NULL,
  category VARCHAR(100) DEFAULT 'General',
  icon VARCHAR(60) DEFAULT 'fa-layer-group',
  default_price DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  features_json JSON DEFAULT NULL,
  delivery_timeline VARCHAR(100) DEFAULT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS service_plans (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  plan_code VARCHAR(32) NOT NULL UNIQUE,
  service_id INT UNSIGNED NOT NULL,
  name VARCHAR(140) NOT NULL,
  description TEXT DEFAULT NULL,
  regular_price DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  offer_price DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  gst_applicable TINYINT(1) NOT NULL DEFAULT 1,
  gst_percent DECIMAL(5,2) NOT NULL DEFAULT 18.00,
  delivery_timeline VARCHAR(100) DEFAULT NULL,
  validity VARCHAR(100) DEFAULT NULL,
  support_period VARCHAR(120) DEFAULT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME DEFAULT NULL,
  INDEX idx_plans_service (service_id),
  CONSTRAINT fk_plans_service FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS plan_features (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  plan_id INT UNSIGNED NOT NULL,
  feature_text VARCHAR(255) NOT NULL,
  sort_order INT UNSIGNED NOT NULL DEFAULT 0,
  CONSTRAINT fk_pf_plan FOREIGN KEY (plan_id) REFERENCES service_plans(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS proposal_templates (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(140) NOT NULL,
  category VARCHAR(80) DEFAULT 'General',
  description VARCHAR(255) DEFAULT NULL,
  body TEXT NOT NULL,
  is_default TINYINT(1) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_by INT UNSIGNED DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS proposals (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  proposal_code VARCHAR(40) NOT NULL UNIQUE,
  public_token VARCHAR(64) NOT NULL UNIQUE,
  version INT UNSIGNED NOT NULL DEFAULT 1,
  parent_proposal_id INT UNSIGNED DEFAULT NULL,
  lead_id INT UNSIGNED NOT NULL,
  subtotal DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  discount_total DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  tax_total DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  additional_charges DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  final_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  special_offer VARCHAR(255) DEFAULT NULL,
  remarks TEXT DEFAULT NULL,
  delivery_timeline VARCHAR(120) DEFAULT NULL,
  valid_until DATE DEFAULT NULL,
  payment_terms TEXT DEFAULT NULL,
  terms_conditions TEXT DEFAULT NULL,
  status ENUM('Draft','Generated','Sent','Viewed','Accepted','Rejected','Expired') NOT NULL DEFAULT 'Generated',
  whatsapp_status ENUM(
    'Not Sent','Proposal Generated','WhatsApp Opened',
    'Message Sent (Confirmed)','Reply Received',
    'Proposal Accepted','Proposal Rejected'
  ) NOT NULL DEFAULT 'Proposal Generated',
  created_by INT UNSIGNED DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME DEFAULT NULL,
  INDEX idx_prop_lead (lead_id),
  INDEX idx_prop_status (status),
  INDEX idx_prop_created (created_at),
  CONSTRAINT fk_prop_lead FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE,
  CONSTRAINT fk_prop_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS proposal_items (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  proposal_id INT UNSIGNED NOT NULL,
  service_id INT UNSIGNED DEFAULT NULL,
  service_name VARCHAR(160) NOT NULL,
  plan_id INT UNSIGNED DEFAULT NULL,
  plan_name VARCHAR(140) NOT NULL,
  features_json JSON DEFAULT NULL,
  regular_price DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  custom_price DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  discount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  gst_applicable TINYINT(1) NOT NULL DEFAULT 1,
  gst_percent DECIMAL(5,2) NOT NULL DEFAULT 18.00,
  delivery_timeline VARCHAR(100) DEFAULT NULL,
  CONSTRAINT fk_pi_proposal FOREIGN KEY (proposal_id) REFERENCES proposals(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS proposal_versions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  proposal_id INT UNSIGNED NOT NULL,
  version_number INT UNSIGNED NOT NULL,
  snapshot_json JSON NOT NULL,
  note VARCHAR(255) DEFAULT NULL,
  saved_by INT UNSIGNED DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_pv_proposal FOREIGN KEY (proposal_id) REFERENCES proposals(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS proposal_messages (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  proposal_id INT UNSIGNED NOT NULL,
  lead_id INT UNSIGNED NOT NULL,
  template_id INT UNSIGNED DEFAULT NULL,
  whatsapp_number VARCHAR(20) NOT NULL,
  message_text TEXT NOT NULL,
  whatsapp_status ENUM(
    'Proposal Generated','WhatsApp Opened','Message Sent (Confirmed)',
    'Reply Received','Proposal Accepted','Proposal Rejected'
  ) NOT NULL DEFAULT 'WhatsApp Opened',
  opened_at DATETIME DEFAULT NULL,
  sent_confirmed_at DATETIME DEFAULT NULL,
  reply_received_at DATETIME DEFAULT NULL,
  notes TEXT DEFAULT NULL,
  sent_by INT UNSIGNED DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_pm_proposal FOREIGN KEY (proposal_id) REFERENCES proposals(id) ON DELETE CASCADE,
  CONSTRAINT fk_pm_lead FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS followups (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  lead_id INT UNSIGNED NOT NULL,
  followup_date DATE NOT NULL,
  followup_time TIME DEFAULT '11:00:00',
  followup_type ENUM(
    'First Call','WhatsApp Follow-up','Proposal Discussion',
    'Price Discussion','Client Meeting','Final Follow-up'
  ) NOT NULL DEFAULT 'First Call',
  remarks TEXT DEFAULT NULL,
  assigned_to INT UNSIGNED DEFAULT NULL,
  status ENUM('Pending','Completed','Rescheduled','Cancelled') NOT NULL DEFAULT 'Pending',
  completed_at DATETIME DEFAULT NULL,
  outcome_notes TEXT DEFAULT NULL,
  created_by INT UNSIGNED DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_flw_date (followup_date, status),
  INDEX idx_flw_lead (lead_id),
  CONSTRAINT fk_flw_lead FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE,
  CONSTRAINT fk_flw_assigned FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS lead_activities (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  lead_id INT UNSIGNED NOT NULL,
  activity_type VARCHAR(80) NOT NULL,
  description TEXT NOT NULL,
  user_id INT UNSIGNED DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_la_lead_date (lead_id, created_at),
  CONSTRAINT fk_act_lead FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS clients (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  client_code VARCHAR(32) NOT NULL UNIQUE,
  lead_id INT UNSIGNED NOT NULL,
  business_name VARCHAR(180) NOT NULL,
  owner_name VARCHAR(120) NOT NULL,
  mobile VARCHAR(20) NOT NULL,
  email VARCHAR(160) DEFAULT NULL,
  city VARCHAR(100) DEFAULT NULL,
  accepted_proposal_id INT UNSIGNED DEFAULT NULL,
  deal_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  paid_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  payment_status ENUM('Pending','Partial Payment','Paid','Refunded') NOT NULL DEFAULT 'Pending',
  project_status ENUM('Not Started','In Progress','Completed','On Hold') NOT NULL DEFAULT 'Not Started',
  assigned_to INT UNSIGNED DEFAULT NULL,
  conversion_date DATE NOT NULL,
  notes TEXT DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_cli_lead FOREIGN KEY (lead_id) REFERENCES leads(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS client_services (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  client_id INT UNSIGNED NOT NULL,
  service_name VARCHAR(160) NOT NULL,
  plan_name VARCHAR(140) DEFAULT NULL,
  CONSTRAINT fk_cs_client FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payments (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  client_id INT UNSIGNED NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  payment_date DATE NOT NULL,
  payment_mode VARCHAR(60) DEFAULT 'UPI',
  reference_no VARCHAR(100) DEFAULT NULL,
  notes TEXT DEFAULT NULL,
  recorded_by INT UNSIGNED DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_pay_client FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS import_history (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  file_name VARCHAR(255) NOT NULL,
  duplicate_mode ENUM('skip','update') NOT NULL DEFAULT 'skip',
  assigned_to INT UNSIGNED DEFAULT NULL,
  total_rows INT UNSIGNED NOT NULL DEFAULT 0,
  inserted_count INT UNSIGNED NOT NULL DEFAULT 0,
  updated_count INT UNSIGNED NOT NULL DEFAULT 0,
  skipped_count INT UNSIGNED NOT NULL DEFAULT 0,
  failed_count INT UNSIGNED NOT NULL DEFAULT 0,
  imported_by INT UNSIGNED DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS import_errors (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  import_id INT UNSIGNED NOT NULL,
  row_number INT UNSIGNED NOT NULL,
  business_name VARCHAR(180) DEFAULT NULL,
  mobile VARCHAR(30) DEFAULT NULL,
  error_reason VARCHAR(255) NOT NULL,
  CONSTRAINT fk_ie_import FOREIGN KEY (import_id) REFERENCES import_history(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS company_settings (
  id INT UNSIGNED PRIMARY KEY DEFAULT 1,
  company_name VARCHAR(180) NOT NULL,
  brand_name VARCHAR(100) NOT NULL,
  logo_url VARCHAR(255) DEFAULT NULL,
  email VARCHAR(160) DEFAULT NULL,
  mobile VARCHAR(30) DEFAULT NULL,
  whatsapp_number VARCHAR(30) DEFAULT NULL,
  address TEXT DEFAULT NULL,
  website VARCHAR(255) DEFAULT NULL,
  gst_number VARCHAR(30) DEFAULT NULL,
  proposal_footer TEXT DEFAULT NULL,
  terms_conditions TEXT DEFAULT NULL,
  default_followup_days INT UNSIGNED NOT NULL DEFAULT 2,
  default_proposal_validity_days INT UNSIGNED NOT NULL DEFAULT 14,
  default_currency VARCHAR(10) NOT NULL DEFAULT 'INR',
  default_tax_percent DECIMAL(5,2) NOT NULL DEFAULT 18.00,
  proposal_prefix VARCHAR(30) NOT NULL DEFAULT 'CN-P-2026',
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO company_settings (id, company_name, brand_name, email, mobile, whatsapp_number, address, website, proposal_footer, terms_conditions)
VALUES (
  1,
  'CyberNet Digital Solutions Pvt. Ltd.',
  'CyberNet',
  'proposals@cybernet.in',
  '+91 98201 12200',
  '919820112200',
  '402, Tech Park Plaza, Baner Road, Pune, Maharashtra 411045',
  'https://cybernet.in',
  'Thank you for considering CyberNet Digital Solutions.',
  '1. 50% advance payment to initiate; 50% upon delivery.\n2. Domain, hosting & ad budgets billed separately unless stated.\n3. Pricing valid until expiry date.'
) ON DUPLICATE KEY UPDATE company_name = VALUES(company_name);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED DEFAULT NULL,
  action VARCHAR(80) NOT NULL,
  entity_type VARCHAR(60) NOT NULL,
  entity_id VARCHAR(60) DEFAULT NULL,
  details TEXT DEFAULT NULL,
  ip_address VARCHAR(45) DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Default Services & Plans Seed
INSERT INTO services (service_code, name, short_description, category, default_price, delivery_timeline) VALUES
  ('SRV-001', 'Google Business Profile Optimization', 'Complete Google Maps optimization for local search growth.', 'Local SEO', 4999.00, '5-7 working days'),
  ('SRV-002', 'Website Development', 'Mobile-first business websites engineered for inquiries.', 'Web Development', 14999.00, '10-14 working days'),
  ('SRV-003', 'SEO Services', 'Organic search optimization and local citations.', 'Digital Marketing', 9999.00, 'Monthly retainer'),
  ('SRV-004', 'Social Media Management', 'Branded creatives and page growth.', 'Social Media', 8999.00, 'Monthly retainer'),
  ('SRV-005', 'WhatsApp Marketing', 'WhatsApp Business catalog and campaign flows.', 'Messaging & CRM', 4499.00, '3-5 working days'),
  ('SRV-006', 'Business Online Presence Package', 'Complete GBP + Website + WhatsApp bundle.', 'Bundles', 18999.00, '12-15 working days')
ON DUPLICATE KEY UPDATE name = VALUES(name);

INSERT INTO proposal_templates (name, category, description, body, is_default) VALUES
  ('Standard Service Proposal', 'General', 'Default WhatsApp proposal template',
   'Hello {{owner_name}},\n\nGreetings from {{company_name}}!\n\nWe prepared a personalized proposal for *{{business_name}}* ({{city}}).\n\n*Recommended Services:* {{service_name}}\n*Selected Plan:* {{plan_name}}\n*Features:*\n{{plan_features}}\n\n*Special Offer:* {{offer_price}}\n\nReview full proposal: {{proposal_link}}\n\nRegards,\n{{employee_name}} | {{employee_mobile}}', 1)
;

SET FOREIGN_KEY_CHECKS = 1;
`;

  const configPhp = `<?php
declare(strict_types=1);

// Hostinger Shared Hosting Database Configuration
define('DB_HOST', 'localhost');
define('DB_NAME', 'u000000000_cybernet_crm');
define('DB_USER', 'u000000000_crm_user');
define('DB_PASS', 'CHANGE_THIS_PASSWORD');
define('DB_CHARSET', 'utf8mb4');

define('APP_NAME', 'CyberNet Service Proposal CRM');
define('APP_URL', 'https://yourdomain.com/cybernet-crm');
define('UPLOAD_DIR', __DIR__ . '/../uploads');
define('SESSION_TIMEOUT', 28800); // 8 hours

date_default_timezone_set('Asia/Kolkata');

if (session_status() === PHP_SESSION_NONE) {
    ini_set('session.cookie_httponly', '1');
    ini_set('session.use_strict_mode', '1');
    if (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') {
        ini_set('session.cookie_secure', '1');
    }
    session_start();
}
`;

  const dbPhp = `<?php
declare(strict_types=1);
require_once __DIR__ . '/../config/config.php';

function db(): PDO {
    static $pdo = null;
    if ($pdo === null) {
        $dsn = sprintf('mysql:host=%s;dbname=%s;charset=%s', DB_HOST, DB_NAME, DB_CHARSET);
        $pdo = new PDO($dsn, DB_USER, DB_PASS, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
    }
    return $pdo;
}
`;

  const functionsPhp = `<?php
declare(strict_types=1);

function e(?string $value): string {
    return htmlspecialchars((string)($value ?? ''), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function csrf_token(): string {
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

function csrf_field(): string {
    return '<input type="hidden" name="csrf_token" value="' . e(csrf_token()) . '">';
}

function verify_csrf(): void {
    $token = $_POST['csrf_token'] ?? $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if (!hash_equals($_SESSION['csrf_token'] ?? '', $token)) {
        http_response_code(419);
        die('Invalid CSRF security token. Please refresh and try again.');
    }
}

function format_inr(float $amount): string {
    return '₹' . number_format($amount, 0, '.', ',');
}

function clean_phone(string $phone): string {
    $digits = preg_replace('/\\D+/', '', $phone) ?? '';
    if (strlen($digits) === 10) return '91' . $digits;
    return $digits;
}

function wa_link(string $phone, string $message): string {
    return 'https://wa.me/' . clean_phone($phone) . '?text=' . rawurlencode($message);
}

function flash(string $key, ?string $msg = null): ?string {
    if ($msg !== null) {
        $_SESSION['flash'][$key] = $msg;
        return null;
    }
    $value = $_SESSION['flash'][$key] ?? null;
    unset($_SESSION['flash'][$key]);
    return $value;
}

function log_lead_activity(PDO $pdo, int $leadId, string $type, string $description, int $userId): void {
    $stmt = $pdo->prepare('INSERT INTO lead_activities (lead_id, activity_type, description, user_id) VALUES (?, ?, ?, ?)');
    $stmt->execute([$leadId, $type, $description, $userId]);
}

function render_template(string $template, array $vars): string {
    $output = $template;
    foreach ($vars as $key => $val) {
        $output = str_replace('{{' . $key . '}}', (string)$val, $output);
    }
    return $output;
}

function get_settings(PDO $pdo): array {
    $stmt = $pdo->query('SELECT * FROM company_settings WHERE id = 1 LIMIT 1');
    return $stmt->fetch() ?: ['company_name' => 'CyberNet', 'brand_name' => 'CyberNet', 'proposal_prefix' => 'CN-P-2026', 'default_tax_percent' => 18];
}
`;

  const authPhp = `<?php
declare(strict_types=1);
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/functions.php';

function current_user(): ?array {
    if (empty($_SESSION['user_id'])) return null;
    if (!empty($_SESSION['last_activity']) && (time() - $_SESSION['last_activity'] > SESSION_TIMEOUT)) {
        session_unset();
        session_destroy();
        return null;
    }
    $_SESSION['last_activity'] = time();
    $stmt = db()->prepare('SELECT u.id, u.name, u.email, u.mobile, u.designation, u.is_active, r.slug AS role FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = ? AND u.deleted_at IS NULL LIMIT 1');
    $stmt->execute([$_SESSION['user_id']]);
    $user = $stmt->fetch();
    return ($user && (int)$user['is_active'] === 1) ? $user : null;
}

function require_login(): array {
    $user = current_user();
    if (!$user) {
        header('Location: ' . APP_URL . '/login.php');
        exit;
    }
    return $user;
}

function require_admin(): array {
    $user = require_login();
    if ($user['role'] !== 'admin') {
        http_response_code(403);
        die('Access denied: Administrator privileges required.');
    }
    return $user;
}
`;

  const permissionsPhp = `<?php
declare(strict_types=1);

function can_manage_users(array $user): bool {
    return $user['role'] === 'admin';
}

function can_delete_leads(array $user): bool {
    return $user['role'] === 'admin';
}

function can_access_lead(array $user, array $lead): bool {
    if ($user['role'] === 'admin') return true;
    return (int)($lead['assigned_to'] ?? 0) === (int)$user['id']
        || (int)($lead['created_by'] ?? 0) === (int)$user['id'];
}
`;

  const installPhp = `<?php
declare(strict_types=1);
require_once __DIR__ . '/includes/db.php';
require_once __DIR__ . '/includes/functions.php';

$lockFile = __DIR__ . '/config/installed.lock';
if (file_exists($lockFile)) {
    die('Installer is locked for security. Delete config/installed.lock only if re-installing.');
}

$error = '';
$success = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    verify_csrf();
    $name = trim($_POST['name'] ?? '');
    $email = trim($_POST['email'] ?? '');
    $mobile = trim($_POST['mobile'] ?? '');
    $password = (string)($_POST['password'] ?? '');

    if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 8) {
        $error = 'Enter a valid name, email address, and password (minimum 8 characters).';
    } else {
        try {
            $pdo = db();
            $roleId = (int)$pdo->query("SELECT id FROM roles WHERE slug = 'admin' LIMIT 1")->fetchColumn();
            $hash = password_hash($password, PASSWORD_DEFAULT);
            $stmt = $pdo->prepare('INSERT INTO users (role_id, name, email, mobile, designation, password_hash) VALUES (?, ?, ?, ?, ?, ?)');
            $stmt->execute([$roleId, $name, $email, $mobile, 'Administrator', $hash]);
            file_put_contents($lockFile, 'Installed on ' . date('c'));
            $success = 'Admin account created successfully! Please delete or keep install.php locked.';
        } catch (Throwable $ex) {
            $error = 'Database error: ' . $ex->getMessage();
        }
    }
}
?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Install CyberNet CRM</title>
  <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
</head>
<body class="bg-light">
<div class="container py-5" style="max-width:520px">
  <div class="card shadow-sm border-0">
    <div class="card-body p-4">
      <h4 class="fw-bold mb-1">CyberNet CRM Installer</h4>
      <p class="text-muted small mb-4">Ensure database/schema.sql is imported and config/config.php credentials are configured.</p>
      <?php if ($error): ?><div class="alert alert-danger"><?= e($error) ?></div><?php endif; ?>
      <?php if ($success): ?><div class="alert alert-success"><?= e($success) ?> <a href="login.php" class="alert-link">Go to Login</a></div><?php else: ?>
      <form method="post">
        <?= csrf_field() ?>
        <div class="mb-3"><label class="form-label">Admin Name</label><input type="text" name="name" class="form-control" required></div>
        <div class="mb-3"><label class="form-label">Admin Email</label><input type="email" name="email" class="form-control" required></div>
        <div class="mb-3"><label class="form-label">Mobile Number</label><input type="text" name="mobile" class="form-control" required></div>
        <div class="mb-3"><label class="form-label">Password (min 8 chars)</label><input type="password" name="password" class="form-control" required></div>
        <button class="btn btn-primary w-100">Create Admin Account & Lock Installer</button>
      </form>
      <?php endif; ?>
    </div>
  </div>
</div>
</body>
</html>
`;

  const loginPhp = `<?php
declare(strict_types=1);
require_once __DIR__ . '/includes/auth.php';

if (current_user()) {
    header('Location: dashboard.php');
    exit;
}

$error = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    verify_csrf();
    $email = trim($_POST['email'] ?? '');
    $password = (string)($_POST['password'] ?? '');
    $stmt = db()->prepare('SELECT u.*, r.slug AS role FROM users u JOIN roles r ON r.id = u.role_id WHERE u.email = ? AND u.deleted_at IS NULL LIMIT 1');
    $stmt->execute([$email]);
    $user = $stmt->fetch();
    if ($user && (int)$user['is_active'] === 1 && password_verify($password, $user['password_hash'])) {
        session_regenerate_id(true);
        $_SESSION['user_id'] = (int)$user['id'];
        $_SESSION['last_activity'] = time();
        db()->prepare('UPDATE users SET last_login_at = NOW() WHERE id = ?')->execute([$user['id']]);
        header('Location: dashboard.php');
        exit;
    }
    $error = 'Invalid email or password, or account inactive.';
}
?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Sign In | CyberNet CRM</title>
  <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
</head>
<body class="bg-light d-flex align-items-center min-vh-100">
<div class="container" style="max-width:420px">
  <div class="card border shadow-sm">
    <div class="card-body p-4">
      <h4 class="fw-bold mb-1 text-primary">CyberNet CRM</h4>
      <p class="text-muted small mb-4">Service Proposal & Lead Management Portal</p>
      <?php if ($error): ?><div class="alert alert-danger py-2 small"><?= e($error) ?></div><?php endif; ?>
      <form method="post">
        <?= csrf_field() ?>
        <div class="mb-3"><label class="form-label small fw-semibold">Email Address</label><input type="email" name="email" class="form-control" required autofocus></div>
        <div class="mb-3"><label class="form-label small fw-semibold">Password</label><input type="password" name="password" class="form-control" required></div>
        <button class="btn btn-primary w-100">Sign In</button>
      </form>
    </div>
  </div>
</div>
</body>
</html>
`;

  const logoutPhp = `<?php
declare(strict_types=1);
require_once __DIR__ . '/config/config.php';
$_SESSION = [];
if (ini_get('session.use_cookies')) {
    $params = session_get_cookie_params();
    setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'], $params['secure'], $params['httponly']);
}
session_destroy();
header('Location: login.php');
exit;
`;

  const headerPhp = `<?php
declare(strict_types=1);
require_once __DIR__ . '/auth.php';
require_once __DIR__ . '/permissions.php';
$user = require_login();
$settings = get_settings(db());
$pageTitle = $pageTitle ?? 'Dashboard';
?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title><?= e($pageTitle) ?> | <?= e($settings['brand_name']) ?> CRM</title>
  <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
  <link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css" rel="stylesheet">
  <link href="<?= APP_URL ?>/assets/css/style.css" rel="stylesheet">
</head>
<body class="bg-light text-dark">
<div class="d-flex min-vh-100">
  <?php require __DIR__ . '/sidebar.php'; ?>
  <div class="flex-grow-1 d-flex flex-column">
    <nav class="navbar bg-white border-bottom px-4 py-2">
      <div class="fw-semibold"><?= e($pageTitle) ?></div>
      <div class="d-flex align-items-center gap-3 small">
        <span><?= e($user['name']) ?> (<?= e(ucfirst($user['role'])) ?>)</span>
        <a href="<?= APP_URL ?>/logout.php" class="btn btn-outline-secondary btn-sm">Logout</a>
      </div>
    </nav>
    <main class="p-4 flex-grow-1">
`;

  const sidebarPhp = `<aside class="bg-white border-end p-3 d-none d-lg-flex flex-column" style="width:250px;">
  <a href="<?= APP_URL ?>/dashboard.php" class="text-decoration-none fw-bold fs-5 text-primary mb-4 px-2">CyberNet CRM</a>
  <nav class="nav flex-column gap-1 small">
    <a class="nav-link text-dark" href="<?= APP_URL ?>/dashboard.php"><i class="fa fa-chart-line me-2"></i>Dashboard</a>
    <a class="nav-link text-dark" href="<?= APP_URL ?>/modules/leads/upload.php"><i class="fa fa-upload me-2"></i>Upload Leads</a>
    <a class="nav-link text-dark" href="<?= APP_URL ?>/modules/leads/list.php"><i class="fa fa-address-book me-2"></i>All Leads</a>
    <a class="nav-link text-dark" href="<?= APP_URL ?>/modules/leads/pipeline.php"><i class="fa fa-columns me-2"></i>Lead Pipeline</a>
    <a class="nav-link text-dark" href="<?= APP_URL ?>/modules/services/index.php"><i class="fa fa-layer-group me-2"></i>Services</a>
    <a class="nav-link text-dark" href="<?= APP_URL ?>/modules/plans/index.php"><i class="fa fa-tags me-2"></i>Service Plans</a>
    <a class="nav-link text-dark" href="<?= APP_URL ?>/modules/proposals/create.php"><i class="fa fa-file-signature me-2"></i>New Proposal</a>
    <a class="nav-link text-dark" href="<?= APP_URL ?>/modules/proposals/history.php"><i class="fa fa-clock-rotate-left me-2"></i>Proposal History</a>
    <a class="nav-link text-dark" href="<?= APP_URL ?>/modules/proposals/templates.php"><i class="fa-brands fa-whatsapp me-2 text-success"></i>WA Templates</a>
    <a class="nav-link text-dark" href="<?= APP_URL ?>/modules/followups/index.php"><i class="fa fa-calendar-check me-2"></i>Follow-ups</a>
    <a class="nav-link text-dark" href="<?= APP_URL ?>/modules/clients/index.php"><i class="fa fa-handshake me-2"></i>Clients</a>
    <?php if (($user['role'] ?? '') === 'admin'): ?>
      <a class="nav-link text-dark" href="<?= APP_URL ?>/modules/users/index.php"><i class="fa fa-users me-2"></i>Employees</a>
      <a class="nav-link text-dark" href="<?= APP_URL ?>/modules/reports/index.php"><i class="fa fa-chart-bar me-2"></i>Reports</a>
      <a class="nav-link text-dark" href="<?= APP_URL ?>/modules/settings/index.php"><i class="fa fa-gear me-2"></i>Settings</a>
    <?php endif; ?>
    <a class="nav-link text-dark" href="<?= APP_URL ?>/modules/profile/index.php"><i class="fa fa-user me-2"></i>My Profile</a>
  </nav>
</aside>
`;

  const footerPhp = `    </main>
  </div>
</div>
<script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.3/dist/chart.umd.min.js"></script>
<script src="<?= APP_URL ?>/assets/js/app.js"></script>
</body>
</html>
`;

  const dashboardPhp = `<?php
$pageTitle = 'Dashboard';
require_once __DIR__ . '/includes/header.php';
$pdo = db();
$scope = $user['role'] === 'admin' ? '' : ' AND assigned_to = ' . (int)$user['id'];

$totalLeads = (int)$pdo->query("SELECT COUNT(*) FROM leads WHERE deleted_at IS NULL $scope")->fetchColumn();
$newLeads = (int)$pdo->query("SELECT COUNT(*) FROM leads WHERE deleted_at IS NULL AND status = 'New Lead' $scope")->fetchColumn();
$todaysLeads = (int)$pdo->query("SELECT COUNT(*) FROM leads WHERE deleted_at IS NULL AND DATE(created_at) = CURDATE() $scope")->fetchColumn();
$proposalsSent = (int)$pdo->query("SELECT COUNT(*) FROM proposals WHERE deleted_at IS NULL AND status IN ('Sent','Viewed','Accepted')")->fetchColumn();
$dueToday = (int)$pdo->query("SELECT COUNT(*) FROM followups WHERE status = 'Pending' AND followup_date = CURDATE() $scope")->fetchColumn();
$converted = (int)$pdo->query("SELECT COUNT(*) FROM clients")->fetchColumn();
$totalSales = (float)$pdo->query("SELECT COALESCE(SUM(deal_amount),0) FROM clients")->fetchColumn();
$pendingPay = (float)$pdo->query("SELECT COALESCE(SUM(deal_amount - paid_amount),0) FROM clients")->fetchColumn();
$recentLeads = $pdo->query("SELECT id, lead_code, business_name, owner_name, city, status, next_followup_date FROM leads WHERE deleted_at IS NULL $scope ORDER BY created_at DESC LIMIT 8")->fetchAll();
?>
<div class="row g-3 mb-4">
  <?php
  $cards = [
    ['Total Leads', $totalLeads],
    ['New Leads', $newLeads],
    ["Today's Leads", $todaysLeads],
    ['Proposals Sent', $proposalsSent],
    ['Follow-ups Today', $dueToday],
    ['Converted Clients', $converted],
    ['Total Sales', format_inr($totalSales)],
    ['Pending Payments', format_inr($pendingPay)],
  ];
  foreach ($cards as [$label, $val]): ?>
    <div class="col-6 col-md-3">
      <div class="card border shadow-sm h-100">
        <div class="card-body">
          <div class="text-muted small"><?= e($label) ?></div>
          <div class="fs-4 fw-bold mt-1"><?= e((string)$val) ?></div>
        </div>
      </div>
    </div>
  <?php endforeach; ?>
</div>
<div class="card border shadow-sm">
  <div class="card-header bg-white fw-semibold">Recent Leads</div>
  <div class="table-responsive">
    <table class="table table-hover mb-0 align-middle small">
      <thead class="table-light"><tr><th>ID</th><th>Business</th><th>Owner</th><th>City</th><th>Status</th><th>Follow-up</th></tr></thead>
      <tbody>
        <?php foreach ($recentLeads as $l): ?>
          <tr>
            <td><?= e($l['lead_code']) ?></td>
            <td class="fw-semibold"><a href="<?= APP_URL ?>/modules/leads/view.php?id=<?= (int)$l['id'] ?>"><?= e($l['business_name']) ?></a></td>
            <td><?= e($l['owner_name']) ?></td>
            <td><?= e($l['city']) ?></td>
            <td><?= e($l['status']) ?></td>
            <td><?= e($l['next_followup_date'] ?? '-') ?></td>
          </tr>
        <?php endforeach; ?>
      </tbody>
    </table>
  </div>
</div>
<?php require_once __DIR__ . '/includes/footer.php'; ?>
`;

  const indexPhp = `<?php
header('Location: dashboard.php');
exit;
`;

  const leadsListPhp = `<?php
$pageTitle = 'All Leads';
require_once __DIR__ . '/../../includes/header.php';
$pdo = db();
$search = trim($_GET['q'] ?? '');
$status = trim($_GET['status'] ?? '');
$params = [];
$where = 'WHERE l.deleted_at IS NULL';
if ($user['role'] !== 'admin') {
    $where .= ' AND (l.assigned_to = ? OR l.created_by = ?)';
    $params[] = $user['id'];
    $params[] = $user['id'];
}
if ($search !== '') {
    $where .= ' AND (l.business_name LIKE ? OR l.owner_name LIKE ? OR l.mobile LIKE ? OR l.lead_code LIKE ?)';
    $like = '%' . $search . '%';
    array_push($params, $like, $like, $like, $like);
}
if ($status !== '') {
    $where .= ' AND l.status = ?';
    $params[] = $status;
}
$stmt = $pdo->prepare("SELECT l.*, u.name AS assigned_name FROM leads l LEFT JOIN users u ON u.id = l.assigned_to $where ORDER BY l.created_at DESC LIMIT 100");
$stmt->execute($params);
$leads = $stmt->fetchAll();
?>
<form class="row g-2 mb-3">
  <div class="col-md-5"><input type="text" name="q" value="<?= e($search) ?>" class="form-control" placeholder="Search business, owner, mobile, Lead ID..."></div>
  <div class="col-md-3">
    <select name="status" class="form-select">
      <option value="">All Statuses</option>
      <?php foreach (['New Lead','Verified Lead','Contacted','Proposal Generated','Proposal Sent','Follow-up Pending','Interested','Negotiation','Converted','Not Interested','Lost Lead'] as $st): ?>
        <option value="<?= e($st) ?>" <?= $status === $st ? 'selected' : '' ?>><?= e($st) ?></option>
      <?php endforeach; ?>
    </select>
  </div>
  <div class="col-md-4 d-flex gap-2">
    <button class="btn btn-primary">Filter</button>
    <a href="upload.php" class="btn btn-outline-secondary">Upload CSV</a>
  </div>
</form>
<div class="card border shadow-sm">
  <div class="table-responsive">
    <table class="table table-hover align-middle mb-0 small">
      <thead class="table-light"><tr><th>Lead ID</th><th>Business</th><th>Owner</th><th>Mobile</th><th>City</th><th>Assigned</th><th>Status</th><th>Actions</th></tr></thead>
      <tbody>
        <?php foreach ($leads as $l): ?>
          <tr>
            <td><?= e($l['lead_code']) ?></td>
            <td class="fw-semibold"><?= e($l['business_name']) ?></td>
            <td><?= e($l['owner_name']) ?></td>
            <td><?= e($l['mobile']) ?></td>
            <td><?= e($l['city']) ?></td>
            <td><?= e($l['assigned_name'] ?? 'Unassigned') ?></td>
            <td><?= e($l['status']) ?></td>
            <td>
              <a class="btn btn-sm btn-outline-primary" href="../proposals/create.php?lead_id=<?= (int)$l['id'] ?>">Proposal</a>
            </td>
          </tr>
        <?php endforeach; ?>
      </tbody>
    </table>
  </div>
</div>
<?php require_once __DIR__ . '/../../includes/footer.php'; ?>
`;

  const uploadLeadsPhp = `<?php
$pageTitle = 'Upload Leads (CSV)';
require_once __DIR__ . '/../../includes/header.php';
$msg = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_FILES['csv_file'])) {
    verify_csrf();
    $file = $_FILES['csv_file'];
    $ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
    $mode = ($_POST['duplicate_mode'] ?? 'skip') === 'update' ? 'update' : 'skip';
    if ($ext !== 'csv' || $file['error'] !== UPLOAD_ERR_OK) {
        $msg = 'Please upload a valid CSV file.';
    } else {
        $pdo = db();
        $handle = fopen($file['tmp_name'], 'r');
        $headers = fgetcsv($handle) ?: [];
        $inserted = $updated = $skipped = $failed = 0;
        while (($row = fgetcsv($handle)) !== false) {
            $data = array_combine($headers, array_pad($row, count($headers), ''));
            $biz = trim($data['business_name'] ?? '');
            $mobile = trim($data['mobile'] ?? '');
            if ($biz === '' || $mobile === '') { $failed++; continue; }
            $dup = $pdo->prepare('SELECT id FROM leads WHERE mobile = ? AND deleted_at IS NULL LIMIT 1');
            $dup->execute([$mobile]);
            $existingId = $dup->fetchColumn();
            if ($existingId && $mode === 'skip') { $skipped++; continue; }
            if ($existingId && $mode === 'update') {
                $pdo->prepare('UPDATE leads SET business_name=?, owner_name=?, city=?, state=? WHERE id=?')
                    ->execute([$biz, trim($data['owner_name'] ?? ''), trim($data['city'] ?? ''), trim($data['state'] ?? ''), $existingId]);
                $updated++;
            } else {
                $code = 'CN-L-' . random_int(10000, 99999);
                $pdo->prepare('INSERT INTO leads (lead_code, business_name, owner_name, mobile, whatsapp_number, email, category, city, state, source, created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
                    ->execute([$code, $biz, trim($data['owner_name'] ?? ''), $mobile, trim($data['whatsapp_number'] ?? $mobile), trim($data['email'] ?? ''), trim($data['category'] ?? 'General'), trim($data['city'] ?? ''), trim($data['state'] ?? ''), 'CSV Import', $user['id']]);
                $inserted++;
            }
        }
        fclose($handle);
        $msg = "Import complete: $inserted inserted, $updated updated, $skipped skipped, $failed failed.";
    }
}
?>
<div class="card border shadow-sm" style="max-width:680px">
  <div class="card-body">
    <h5 class="fw-semibold mb-3">Bulk CSV Lead Import</h5>
    <?php if ($msg): ?><div class="alert alert-info small"><?= e($msg) ?></div><?php endif; ?>
    <form method="post" enctype="multipart/form-data">
      <?= csrf_field() ?>
      <div class="mb-3"><label class="form-label">CSV File</label><input type="file" name="csv_file" accept=".csv" class="form-control" required></div>
      <div class="mb-3"><label class="form-label">Duplicate Mobile Handling</label>
        <select name="duplicate_mode" class="form-select"><option value="skip">Skip Duplicates</option><option value="update">Update Existing</option></select>
      </div>
      <button class="btn btn-primary">Import Leads</button>
    </form>
  </div>
</div>
<?php require_once __DIR__ . '/../../includes/footer.php'; ?>
`;

  const htaccess = `Options -Indexes
RewriteEngine On

# Protect sensitive directories
RewriteRule ^(config|database)/ - [F,L]

# Security headers
<IfModule mod_headers.c>
  Header always set X-Frame-Options "SAMEORIGIN"
  Header always set X-Content-Type-Options "nosniff"
  Header always set Referrer-Policy "strict-origin-when-cross-origin"
</IfModule>

<FilesMatch "\\.(sql|lock|md|json)$">
  Order allow,deny
  Deny from all
</FilesMatch>
`;

  const styleCss = `body { font-family: system-ui, -apple-system, sans-serif; background: #f8fafc; color: #0f172a; }
.nav-link:hover { background: #f1f5f9; border-radius: 6px; }
`;

  const appJs = `// CyberNet CRM Frontend Helpers (Vanilla JS)
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-confirm]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      if (!confirm(btn.getAttribute('data-confirm') || 'Are you sure?')) e.preventDefault();
    });
  });
});
`;

  const readmeMd = `# CyberNet Service Proposal CRM Portal (Hostinger PHP 8+ / MySQL)

## Requirements
- PHP 8.0 or higher (PDO MySQL, JSON, mbstring enabled)
- MySQL 8.0+ or MariaDB 10.4+
- Hostinger Shared Hosting (hPanel)

## Hostinger Deployment Steps
1. Upload this entire folder into \`public_html/cybernet-crm/\` (or directly in \`public_html/\`).
2. In hPanel -> **Databases** -> Create a MySQL database, user, and strong password.
3. Open **phpMyAdmin**, select the new database, and import \`database/schema.sql\`.
4. Edit \`config/config.php\` with your \`DB_NAME\`, \`DB_USER\`, \`DB_PASS\`, and \`APP_URL\`.
5. Ensure \`uploads/leads/\` and \`uploads/proposals/\` are writable (\`755\`).
6. Visit \`https://yourdomain.com/cybernet-crm/install.php\` to create your first Admin account.
   The installer automatically creates \`config/installed.lock\` to prevent re-runs.
7. Sign in at \`login.php\`, configure Company Settings, add Services/Plans, and upload leads!

## Security Checklist
- All queries use PDO Prepared Statements.
- Passwords hashed with \`password_hash()\` / verified with \`password_verify()\`.
- CSRF protection via \`csrf_field()\` and \`verify_csrf()\`.
- Output escaped via \`e()\` (\`htmlspecialchars\`).
- \`.htaccess\` blocks direct access to \`config/\`, \`database/\`, \`.sql\`, and \`.lock\` files.

## WhatsApp Messaging
Initial version uses WhatsApp Click-to-Chat (\`wa.me\`). Status transitions are tracked honestly and manually confirmed (\`Proposal Generated\` -> \`WhatsApp Opened\` -> \`Message Sent (Confirmed)\` -> \`Reply Received\` -> \`Accepted/Rejected\`).
`;

  return [
    { path: 'cybernet-crm/database/schema.sql', description: 'Complete 23-table MySQL schema with PKs, FKs, indexes, and seed data', content: schemaSql },
    { path: 'cybernet-crm/config/config.php', description: 'Database credentials, session security, and timezone configuration', content: configPhp },
    { path: 'cybernet-crm/includes/db.php', description: 'Singleton PDO connection with strict error mode', content: dbPhp },
    { path: 'cybernet-crm/includes/functions.php', description: 'XSS escaping, CSRF helpers, INR formatting, WhatsApp wa.me generator', content: functionsPhp },
    { path: 'cybernet-crm/includes/auth.php', description: 'Session timeout and role-based login guards', content: authPhp },
    { path: 'cybernet-crm/includes/permissions.php', description: 'Admin vs Employee RBAC permission helpers', content: permissionsPhp },
    { path: 'cybernet-crm/includes/header.php', description: 'Bootstrap 5 Light Theme layout header', content: headerPhp },
    { path: 'cybernet-crm/includes/sidebar.php', description: 'Responsive CRM sidebar navigation', content: sidebarPhp },
    { path: 'cybernet-crm/includes/footer.php', description: 'Layout footer with Bootstrap & Chart.js', content: footerPhp },
    { path: 'cybernet-crm/index.php', description: 'Root redirect to dashboard', content: indexPhp },
    { path: 'cybernet-crm/install.php', description: 'One-time secure Admin installer with lock file protection', content: installPhp },
    { path: 'cybernet-crm/login.php', description: 'Secure login with password_verify() & session regeneration', content: loginPhp },
    { path: 'cybernet-crm/logout.php', description: 'Clean session destruction and cookie clearing', content: logoutPhp },
    { path: 'cybernet-crm/dashboard.php', description: 'Dynamic MySQL KPI dashboard & recent leads', content: dashboardPhp },
    { path: 'cybernet-crm/modules/leads/list.php', description: 'Searchable & role-scoped Leads listing module', content: leadsListPhp },
    { path: 'cybernet-crm/modules/leads/upload.php', description: 'CSV bulk lead import with duplicate skip/update', content: uploadLeadsPhp },
    { path: 'cybernet-crm/assets/css/style.css', description: 'Light theme CRM styles', content: styleCss },
    { path: 'cybernet-crm/assets/js/app.js', description: 'Vanilla JS confirmation & UI helpers', content: appJs },
    { path: 'cybernet-crm/.htaccess', description: 'Hostinger Apache security rules & directory protection', content: htaccess },
    { path: 'cybernet-crm/README.md', description: 'Hostinger installation, security, and WhatsApp guide', content: readmeMd },
  ];
}

export async function buildPhpZipBuffer(): Promise<Buffer> {
  const zip = new JSZip();
  for (const file of getPhpProjectFiles()) {
    zip.file(file.path, file.content);
  }
  // Ensure upload folders exist in ZIP
  zip.file('cybernet-crm/uploads/leads/.gitkeep', '');
  zip.file('cybernet-crm/uploads/proposals/.gitkeep', '');
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}
