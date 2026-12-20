export type UserRole = 'resident' | 'treasurer' | 'admin';
export type MembershipStatus = 'pending' | 'active' | 'suspended' | 'removed' | 'rejected';

export interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  meta?: {
    requestId?: string;
    timestamp?: string;
  };
}

export interface PaginationMeta {
  page: number;
  page_size: number;
  total_items: number;
  total_pages: number;
}

export interface PaginatedResult<T> {
  items: T[];
  pagination: PaginationMeta;
}

export interface FlatLink {
  flat_id: number;
  unit_number: string;
  is_primary: boolean;
}

export interface MembershipInfo {
  membership_id: number;
  society_id: number;
  society_name: string;
  slug: string;
  role: UserRole;
  status: MembershipStatus;
  must_change_password?: boolean;
  flats: FlatLink[];
}

export interface CurrentUser {
  id: number;
  email: string;
  full_name: string;
  phone?: string;
  email_verified: boolean;
  has_password?: boolean;
  memberships: MembershipInfo[];
}

export interface AuthSessionResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  portal?: 'resident' | 'admin';
  must_change_password?: boolean;
  user: CurrentUser;
}

export interface PublicBuildingOption {
  id: number;
  name: string;
}

export interface PublicFlatOption {
  id: number;
  building_id?: number | null;
  building_name?: string | null;
  unit_number: string;
}

export interface SocietySummary {
  id: number;
  name: string;
  slug: string;
  registration_number?: string;
}

export interface SocietyFlatOption {
  id: number;
  unit_number: string;
  floor_number?: number;
  building_name?: string;
}

export interface InvoiceRecord {
  id: number;
  flat_id: number;
  unit_number: string;
  billing_period: string;
  category?: string;
  title?: string | null;
  bill_batch_id?: number | null;
  description?: string;
  due_date: string;
  total_amount: number;
  paid_amount: number;
  balance_amount: number;
  status: 'unpaid' | 'partially_paid' | 'paid' | 'overdue' | 'cancelled';
  display_status?: string;
  created_at: string;
}

export interface ResidentFlatSummary {
  flat_id: number;
  unit_number: string;
  building_name?: string;
  monthly_maintenance: number;
  is_primary: boolean;
  outstanding_balance: number;
}

export interface ResidentDashboardData {
  society: {
    id: number;
    name: string;
    slug: string;
    registration_number?: string;
    upi_id?: string;
    resident_society_ledger_enabled?: boolean;
  };
  flats: ResidentFlatSummary[];
  invoices: InvoiceRecord[];
}

export interface SocietyTransparencyLedgerRecord {
  flat_unit: string;
  payment_date: string;
  amount_credited: number;
  status: 'settled';
  billing_periods?: string | null;
}

export interface SubmissionRecord {
  id: number;
  flat_id: number;
  unit_number?: string;
  user_id?: number;
  resident_name?: string;
  resident_email?: string;
  proof_mime_type?: string;
  proof_size_bytes?: number;
  extracted_amount: number | null;
  extracted_utr: string | null;
  extracted_normalized_utr: string | null;
  extracted_date: string | null;
  extracted_time?: string | null;
  extracted_recipient?: string | null;
  extracted_payer?: string | null;
  extracted_payment_app?: string | null;
  extracted_displayed_status?: string | null;
  ai_confidence?: Record<string, number> | null;
  gemini_model?: string | null;
  ai_processing_status?: string | null;
  ai_error_message?: string | null;
  status: string;
  review_notes?: string | null;
  matched_bank_tx_id?: number | null;
  created_at: string;
  updated_at?: string;
}

export interface UploadSubmissionResponse {
  submission_id?: number;
  id?: number;
  flat_id: number;
  status: string;
  decision_case?: string;
  message?: string;
  review_notes?: string;
  ai_processing_status?: string;
  ai_error_message?: string;
  extraction?: {
    amount: number | null;
    utr: string | null;
    transaction_date: string | null;
    transaction_time?: string | null;
    recipient: string | null;
    payer_name: string | null;
    payment_app?: string | null;
    displayed_status?: string | null;
    confidence?: Record<string, number>;
    missing_fields?: string[];
  };
}

export interface LedgerRecord {
  id: number;
  flat_id: number;
  unit_number: string;
  submission_id: number;
  bank_transaction_id?: number;
  decision_id?: number;
  amount_credited: number;
  normalized_utr: string;
  payment_date: string;
  verification_method: string;
  posted_at: string;
}

export interface AdminDashboardData {
  society: {
    id: number;
    name: string;
    slug: string;
    registration_number?: string;
    upi_id?: string;
  };
  metrics: {
    total_flats: number;
    total_billed: number;
    total_collected: number;
    total_outstanding: number;
    unpaid_count: number;
    partially_paid_count: number;
    paid_count: number;
    overdue_count: number;
  };
}

export interface AdminFlatSummary {
  flat_id: number;
  unit_number: string;
  building_name?: string;
  monthly_maintenance: number;
  active: boolean;
  total_billed: number;
  total_paid: number;
  outstanding: number;
}

export interface BankImportRecord {
  id: number;
  source_type: 'csv' | 'xlsx' | 'pdf' | 'png' | 'jpg' | 'webp' | string;
  document_type?: 'bank_statement' | 'transaction_receipt' | 'mixed' | 'unreadable' | string;
  circular_proof_warning?: boolean;
  original_filename: string;
  total_rows_parsed: number;
  transactions_imported: number;
  duplicates_skipped: number;
  rows_skipped?: number;
  rows_failed: number;
  parse_warnings?: string[] | string | null;
  import_status: string;
  confirmed_at?: string | null;
  confirmed_by?: number | null;
  created_at: string;
}

export interface BankTransactionRecord {
  id: number;
  import_id: number;
  import_filename?: string | null;
  normalized_utr: string | null;
  raw_utr: string | null;
  amount: number | null;
  currency?: string;
  transaction_date: string | null;
  payer_name?: string;
  raw_narration?: string;
  record_type?: 'statement_row' | 'transaction_receipt' | string;
  direction?: 'credit' | 'debit' | 'unknown' | string;
  payment_app?: string | null;
  extraction_status?: string;
  missing_fields_json?: string[] | string | null;
  circular_proof_match?: boolean;
  is_consumed: boolean;
  is_confirmed?: boolean;
  consumed_by_ledger_id?: number | null;
  consumed_at?: string | null;
}

export interface DecisionRecord {
  id: number;
  submission_id: number;
  decided_by: number;
  decided_by_name: string;
  decision: 'approved' | 'rejected';
  reason?: string;
  linked_bank_transaction_id?: number;
  created_at: string;
}

export interface AuditLogRecord {
  id: number;
  actor_user_id?: number;
  actor_name?: string;
  action: string;
  entity_type: string;
  entity_id?: number;
  details?: unknown;
  request_id?: string;
  created_at: string;
}

export interface NotificationRecord {
  id: number;
  society_id: number;
  notification_type: string;
  title: string;
  body: string;
  reference_id?: number;
  reference_type?: string;
  is_read: boolean;
  created_at: string;
}

export interface JoinRequestItem {
  membership_id: number;
  user_id: number;
  full_name: string;
  email: string;
  flat_id: number;
  unit_number: string;
  created_at: string;
}

export interface MembershipListItem {
  membership_id: number;
  user_id: number;
  full_name: string;
  email: string;
  role: UserRole;
  status: MembershipStatus;
  approved_at?: string;
  created_at: string;
}

export interface BuildingRecord {
  id: number;
  name: string;
  active?: boolean;
}

export interface AdminFlatRecord {
  id: number;
  building_id?: number | null;
  building_name?: string | null;
  unit_number: string;
  floor_number?: number | null;
  monthly_maintenance: number;
  active: boolean;
}

export interface ApprovalRequestRecord {
  id: number;
  submission_id: number;
  bank_transaction_id: number;
  status: string;
  unit_number?: string;
  extracted_amount?: number | null;
  extracted_utr?: string | null;
  bank_amount?: number | null;
  bank_utr?: string | null;
  created_at: string;
}
