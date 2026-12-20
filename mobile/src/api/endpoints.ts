import { apiRequest, generateIdempotencyKey, logoutSession, setAccessToken } from './client';
import {
  AdminDashboardData,
  AdminFlatRecord,
  AdminFlatSummary,
  ApprovalRequestRecord,
  AuditLogRecord,
  AuthSessionResponse,
  BankImportRecord,
  BankTransactionRecord,
  BuildingRecord,
  CurrentUser,
  DecisionRecord,
  InvoiceRecord,
  JoinRequestItem,
  LedgerRecord,
  MembershipListItem,
  NotificationRecord,
  PaginatedResult,
  PublicBuildingOption,
  PublicFlatOption,
  ResidentDashboardData,
  SocietyFlatOption,
  SocietySummary,
  SocietyTransparencyLedgerRecord,
  SubmissionRecord,
  UploadSubmissionResponse,
} from './types';

export interface MobileFileUpload {
  uri: string;
  name: string;
  type: string;
}

// --- Health ---

export function checkHealth() {
  return apiRequest<{ status: string; service: string; timestamp: string }>(
    '/health',
    { method: 'GET' },
    { auth: false }
  );
}

// --- Public Directory ---

export function listPublicSocieties(query?: string): Promise<SocietySummary[]> {
  const qs = query?.trim() ? `?query=${encodeURIComponent(query.trim())}` : '';
  return apiRequest<SocietySummary[]>(`/public/societies${qs}`, { method: 'GET' }, { auth: false });
}

export function listPublicBuildings(societyId: number): Promise<PublicBuildingOption[]> {
  return apiRequest<PublicBuildingOption[]>(
    `/public/societies/${societyId}/buildings`,
    { method: 'GET' },
    { auth: false }
  );
}

export function listPublicFlats(societyId: number, buildingId?: number): Promise<PublicFlatOption[]> {
  const qs = buildingId ? `?building_id=${buildingId}` : '';
  return apiRequest<PublicFlatOption[]>(
    `/public/societies/${societyId}/flats${qs}`,
    { method: 'GET' },
    { auth: false }
  );
}

// --- Auth & Account ---

export function residentSignup(payload: {
  full_name: string;
  email: string;
  phone?: string;
  society_id: number;
  building_id?: number;
  flat_id?: number;
  flat_unit_number?: string;
  password?: string;
}) {
  return apiRequest<{
    message: string;
    requires_email_verification: boolean;
    expires_in_seconds: number;
    resend_cooldown_seconds: number;
  }>('/auth/resident/signup', { method: 'POST', body: JSON.stringify(payload) }, { auth: false });
}

export async function residentLogin(payload: {
  email: string;
  password: string;
}): Promise<AuthSessionResponse> {
  const data = await apiRequest<AuthSessionResponse>(
    '/auth/resident/login',
    { method: 'POST', body: JSON.stringify(payload) },
    { auth: false, captureRefreshCookie: true }
  );
  setAccessToken(data.access_token);
  return data;
}

export function adminLogin(payload: { society_id: number; email: string; password: string }) {
  return apiRequest<{
    message: string;
    purpose: 'admin_login';
    society_id: number;
    must_change_password: boolean;
    expires_in_seconds: number;
    resend_cooldown_seconds: number;
  }>('/auth/admin/login', { method: 'POST', body: JSON.stringify(payload) }, { auth: false });
}

export function requestOtp(payload: {
  email: string;
  purpose: 'signup_verification' | 'login' | 'admin_login';
}) {
  return apiRequest<{
    message: string;
    expires_in_seconds: number;
    resend_cooldown_seconds: number;
  }>('/auth/otp/request', { method: 'POST', body: JSON.stringify(payload) }, { auth: false });
}

export async function verifyOtp(payload: {
  email: string;
  otp: string;
  purpose: 'signup_verification' | 'login' | 'admin_login';
  society_id?: number;
}): Promise<AuthSessionResponse> {
  const data = await apiRequest<AuthSessionResponse>(
    '/auth/otp/verify',
    { method: 'POST', body: JSON.stringify(payload) },
    { auth: false, captureRefreshCookie: true }
  );
  setAccessToken(data.access_token);
  return data;
}

export function residentForgotPassword(payload: { email: string }) {
  return apiRequest<{ message: string; expires_in_seconds: number; resend_cooldown_seconds: number }>(
    '/auth/resident/forgot-password',
    { method: 'POST', body: JSON.stringify(payload) },
    { auth: false }
  );
}

export function residentResetPassword(payload: {
  email: string;
  otp: string;
  new_password: string;
}) {
  return apiRequest<{ message: string }>(
    '/auth/resident/reset-password',
    { method: 'POST', body: JSON.stringify(payload) },
    { auth: false }
  );
}

export function setOrChangeResidentPassword(payload: {
  current_password?: string;
  new_password: string;
}) {
  return apiRequest<{ message: string }>('/auth/resident/password', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function changeAdminPassword(payload: {
  society_id: number;
  current_password: string;
  new_password: string;
}) {
  return apiRequest<{ message: string }>('/auth/admin/change-password', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function adminForgotPassword(payload: { society_id: number; email: string }) {
  return apiRequest<{ message: string; expires_in_seconds: number; resend_cooldown_seconds: number }>(
    '/auth/admin/forgot-password',
    { method: 'POST', body: JSON.stringify(payload) },
    { auth: false }
  );
}

export function adminResetPassword(payload: {
  society_id: number;
  email: string;
  otp: string;
  new_password: string;
}) {
  return apiRequest<{ message: string }>(
    '/auth/admin/reset-password',
    { method: 'POST', body: JSON.stringify(payload) },
    { auth: false }
  );
}

export function logout(): Promise<void> {
  return logoutSession();
}

export function fetchCurrentUser(): Promise<CurrentUser> {
  return apiRequest<CurrentUser>('/users/me');
}

// --- Societies & Onboarding ---

export function listSocieties(query?: string): Promise<SocietySummary[]> {
  const qs = query?.trim() ? `?query=${encodeURIComponent(query.trim())}` : '';
  return apiRequest<SocietySummary[]>(`/societies${qs}`);
}

export function listSocietyFlats(societyId: number): Promise<SocietyFlatOption[]> {
  return apiRequest<SocietyFlatOption[]>(`/societies/${societyId}/flats`);
}

export function requestJoinSociety(
  societyId: number,
  payload: { flat_unit_number: string; message?: string; building_id?: number }
) {
  return apiRequest<{ membership_id: number; society_id: number; status: string }>(
    `/societies/${societyId}/join-requests`,
    { method: 'POST', body: JSON.stringify(payload) }
  );
}

// --- Notifications ---

export function fetchNotifications(
  isRead?: boolean,
  page = 1,
  pageSize = 20
): Promise<PaginatedResult<NotificationRecord>> {
  const params = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
  if (isRead !== undefined) params.set('is_read', String(isRead));
  return apiRequest<PaginatedResult<NotificationRecord>>(`/notifications?${params.toString()}`);
}

export function markNotificationRead(notificationId: number) {
  return apiRequest(`/notifications/${notificationId}/read`, { method: 'PATCH' });
}

export function markAllNotificationsRead() {
  return apiRequest('/notifications/read-all', { method: 'POST' });
}

// --- Resident Portal ---

export function fetchResidentDashboard(societyId: number): Promise<ResidentDashboardData> {
  return apiRequest<ResidentDashboardData>(`/resident/societies/${societyId}/dashboard`);
}

export function fetchResidentInvoices(societyId: number, flatId?: number): Promise<InvoiceRecord[]> {
  const qs = flatId !== undefined ? `?flat_id=${flatId}` : '';
  return apiRequest<InvoiceRecord[]>(`/resident/societies/${societyId}/invoices${qs}`);
}

export function fetchResidentSubmissions(
  societyId: number,
  page = 1,
  pageSize = 20
): Promise<PaginatedResult<SubmissionRecord>> {
  return apiRequest<PaginatedResult<SubmissionRecord>>(
    `/resident/societies/${societyId}/payments/submissions?page=${page}&page_size=${pageSize}`
  );
}

export function fetchResidentSubmissionDetail(
  societyId: number,
  submissionId: number
): Promise<SubmissionRecord> {
  return apiRequest<SubmissionRecord>(
    `/resident/societies/${societyId}/payments/submissions/${submissionId}`
  );
}

export function fetchResidentLedger(
  societyId: number,
  page = 1,
  pageSize = 20
): Promise<PaginatedResult<LedgerRecord>> {
  return apiRequest<PaginatedResult<LedgerRecord>>(
    `/resident/societies/${societyId}/ledger?page=${page}&page_size=${pageSize}`
  );
}

export function fetchResidentSocietyLedger(
  societyId: number,
  page = 1,
  pageSize = 20
): Promise<PaginatedResult<SocietyTransparencyLedgerRecord>> {
  return apiRequest<PaginatedResult<SocietyTransparencyLedgerRecord>>(
    `/resident/societies/${societyId}/society-ledger?page=${page}&page_size=${pageSize}`
  );
}

export function uploadPaymentProof(
  societyId: number,
  file: MobileFileUpload,
  opts: { flatId?: number; hintText?: string; idempotencyKey?: string } = {}
): Promise<UploadSubmissionResponse> {
  const formData = new FormData();
  formData.append('file', {
    uri: file.uri,
    name: file.name,
    type: file.type,
  } as unknown as Blob);
  if (opts.flatId !== undefined) formData.append('flat_id', String(opts.flatId));
  if (opts.hintText?.trim()) formData.append('hint_text', opts.hintText.trim());

  const headers: Record<string, string> = {
    'X-Idempotency-Key': opts.idempotencyKey || generateIdempotencyKey('proof'),
  };

  return apiRequest<UploadSubmissionResponse>(
    `/resident/societies/${societyId}/payments/submissions`,
    { method: 'POST', body: formData, headers },
    { timeoutMs: 45000 }
  );
}

// --- Admin & Treasurer Shared Endpoints (requireAdminOrTreasurer) ---

export function fetchAdminSubmissions(
  societyId: number,
  status?: string,
  page = 1,
  pageSize = 20,
  flatId?: number
): Promise<PaginatedResult<SubmissionRecord>> {
  const params = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
  if (status && status !== 'all') params.set('status', status);
  if (flatId !== undefined) params.set('flat_id', String(flatId));
  return apiRequest<PaginatedResult<SubmissionRecord>>(
    `/admin/societies/${societyId}/submissions?${params.toString()}`
  );
}

export function fetchAdminSubmissionDetail(
  societyId: number,
  submissionId: number
): Promise<SubmissionRecord> {
  return apiRequest<SubmissionRecord>(`/admin/societies/${societyId}/submissions/${submissionId}`);
}

export function approveSubmission(
  societyId: number,
  submissionId: number,
  payload: {
    bank_transaction_id?: number;
    notes?: string;
    verified_utr?: string;
    verified_amount?: number;
    verified_date?: string;
  }
) {
  return apiRequest<{
    submission_id: number;
    status: string;
    decision_id?: number;
    ledger_entry?: Record<string, unknown>;
    allocations?: Record<string, unknown>[];
    advance_credit?: number;
  }>(`/admin/societies/${societyId}/submissions/${submissionId}/approve`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function rejectSubmission(societyId: number, submissionId: number, reason: string) {
  return apiRequest<{ submission_id: number; status: string }>(
    `/admin/societies/${societyId}/submissions/${submissionId}/reject`,
    { method: 'POST', body: JSON.stringify({ reason }) }
  );
}

export function fetchApprovalRequests(
  societyId: number,
  status = 'pending',
  page = 1,
  pageSize = 20
): Promise<PaginatedResult<ApprovalRequestRecord>> {
  return apiRequest<PaginatedResult<ApprovalRequestRecord>>(
    `/admin/societies/${societyId}/approval-requests?status=${encodeURIComponent(status)}&page=${page}&page_size=${pageSize}`
  );
}

export function importBankStatement(societyId: number, file: MobileFileUpload) {
  const formData = new FormData();
  formData.append('file', {
    uri: file.uri,
    name: file.name,
    type: file.type,
  } as unknown as Blob);

  return apiRequest<{
    import_id: number;
    source_type: string;
    document_type?: string;
    circular_proof_warning?: boolean;
    original_filename: string;
    total_rows_parsed: number;
    transactions_imported: number;
    duplicates_skipped: number;
    rows_skipped?: number;
    rows_failed: number;
    newly_matched_submissions: number;
    awaiting_confirmation?: boolean;
    ai_unavailable?: boolean;
    import_status: string;
    warnings: string[];
  }>(
    `/admin/societies/${societyId}/bank-statements/import`,
    { method: 'POST', body: formData },
    { timeoutMs: 60000 }
  );
}

export function confirmBankImport(
  societyId: number,
  importId: number,
  opts?: { acknowledge_receipt_credit?: boolean; acknowledge_circular_proof?: boolean }
) {
  return apiRequest<{
    import_id: number;
    confirmed: boolean;
    newly_matched_submissions: number;
    warnings: string[];
  }>(`/admin/societies/${societyId}/bank-statements/${importId}/confirm`, {
    method: 'POST',
    body: JSON.stringify(opts ?? {}),
  });
}

export function retryImportReconciliation(societyId: number, importId: number) {
  return apiRequest<{ import_id: number; newly_matched_submissions: number }>(
    `/admin/societies/${societyId}/bank-statements/${importId}/retry-reconcile`,
    { method: 'POST' }
  );
}

export function fetchBankStatements(
  societyId: number,
  page = 1,
  pageSize = 15
): Promise<PaginatedResult<BankImportRecord>> {
  return apiRequest<PaginatedResult<BankImportRecord>>(
    `/admin/societies/${societyId}/bank-statements?page=${page}&page_size=${pageSize}`
  );
}

export function fetchBankTransactions(
  societyId: number,
  opts: { isConsumed?: boolean; isConfirmed?: boolean; importId?: number; utr?: string; page?: number; pageSize?: number } = {}
): Promise<PaginatedResult<BankTransactionRecord>> {
  const params = new URLSearchParams({
    page: String(opts.page ?? 1),
    page_size: String(opts.pageSize ?? 50),
  });
  if (opts.isConsumed !== undefined) params.set('is_consumed', String(opts.isConsumed));
  if (opts.isConfirmed !== undefined) params.set('is_confirmed', String(opts.isConfirmed));
  if (opts.importId !== undefined) params.set('import_id', String(opts.importId));
  if (opts.utr?.trim()) params.set('utr', opts.utr.trim());

  return apiRequest<PaginatedResult<BankTransactionRecord>>(
    `/admin/societies/${societyId}/bank-transactions?${params.toString()}`
  );
}

export function updateBankTransaction(
  societyId: number,
  txId: number,
  payload: { raw_utr?: string; amount?: number; transaction_date?: string; payer_name?: string }
) {
  return apiRequest<BankTransactionRecord>(`/admin/societies/${societyId}/bank-transactions/${txId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteBankTransaction(societyId: number, txId: number) {
  return apiRequest<{ deleted: boolean; id: number; import_id: number | null }>(
    `/admin/societies/${societyId}/bank-transactions/${txId}`,
    { method: 'DELETE' }
  );
}

export function fetchAdminLedger(
  societyId: number,
  page = 1,
  pageSize = 30
): Promise<PaginatedResult<LedgerRecord>> {
  return apiRequest<PaginatedResult<LedgerRecord>>(
    `/admin/societies/${societyId}/ledger?page=${page}&page_size=${pageSize}`
  );
}

export function fetchAdminDecisions(
  societyId: number,
  page = 1,
  pageSize = 20
): Promise<PaginatedResult<DecisionRecord>> {
  return apiRequest<PaginatedResult<DecisionRecord>>(
    `/admin/societies/${societyId}/decisions?page=${page}&page_size=${pageSize}`
  );
}

export function fetchAdminAuditLogs(
  societyId: number,
  page = 1,
  pageSize = 20
): Promise<PaginatedResult<AuditLogRecord>> {
  return apiRequest<PaginatedResult<AuditLogRecord>>(
    `/admin/societies/${societyId}/audit-logs?page=${page}&page_size=${pageSize}`
  );
}

// --- Admin-Only Endpoints (requireSocietyAdmin — returns 403 for treasurer) ---

export function fetchAdminDashboard(societyId: number): Promise<AdminDashboardData> {
  return apiRequest<AdminDashboardData>(`/admin/societies/${societyId}/dashboard`);
}

export function fetchAdminFlatsSummary(societyId: number): Promise<AdminFlatSummary[]> {
  return apiRequest<AdminFlatSummary[]>(`/admin/societies/${societyId}/flats/summary`);
}

export function fetchAdminInvoices(
  societyId: number,
  opts: { billingPeriod?: string; status?: string; flatId?: number; page?: number; pageSize?: number } = {}
): Promise<PaginatedResult<InvoiceRecord>> {
  const params = new URLSearchParams({
    page: String(opts.page ?? 1),
    page_size: String(opts.pageSize ?? 50),
  });
  if (opts.billingPeriod) params.set('billing_period', opts.billingPeriod);
  if (opts.status && opts.status !== 'all') params.set('status', opts.status);
  if (opts.flatId !== undefined) params.set('flat_id', String(opts.flatId));
  return apiRequest<PaginatedResult<InvoiceRecord>>(
    `/admin/societies/${societyId}/invoices?${params.toString()}`
  );
}

export function generateMonthlyInvoices(
  societyId: number,
  payload: { billing_period: string; due_date: string; description?: string }
) {
  return apiRequest<{ billing_period: string; created_count: number; skipped_existing_count: number }>(
    `/admin/societies/${societyId}/invoices/generate`,
    { method: 'POST', body: JSON.stringify(payload) }
  );
}

export function previewBill(
  societyId: number,
  payload: {
    title: string;
    category: string;
    amount: number;
    due_date: string;
    applicability: 'single_flat' | 'all_active_flats';
    flat_id?: number;
  }
) {
  return apiRequest<{
    title: string;
    category: string;
    amount_per_flat: number;
    due_date: string;
    applicability: string;
    affected_flats_count: number;
    total_amount: number;
  }>(`/admin/societies/${societyId}/bills/preview`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function createBill(
  societyId: number,
  payload: {
    title: string;
    category: string;
    description?: string;
    amount: number;
    due_date: string;
    applicability: 'single_flat' | 'all_active_flats';
    flat_id?: number;
    idempotency_key: string;
  }
) {
  return apiRequest<{
    bill_batch_id: number;
    billing_period: string;
    title: string;
    category: string;
    amount_per_flat: number;
    total_amount: number;
    flats_billed_count: number;
  }>(`/admin/societies/${societyId}/bills`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function manualSettleInvoice(
  societyId: number,
  invoiceId: number,
  payload: {
    amount: number;
    payment_method: string;
    reference_number: string;
    reason: string;
    idempotency_key?: string;
  }
) {
  return apiRequest(`/admin/societies/${societyId}/invoices/${invoiceId}/settle`, {
    method: 'POST',
    body: JSON.stringify({
      ...payload,
      idempotency_key: payload.idempotency_key || generateIdempotencyKey('settle'),
    }),
  });
}

export function previewReminder(
  societyId: number,
  payload: { flat_id: number; invoice_ids: number[]; message?: string }
) {
  return apiRequest<{
    flat_id: number;
    unit_number: string;
    society_name: string;
    resident_name: string;
    resident_has_email: boolean;
    recipient_masked_email: string | null;
    total_balance: number;
    message_preview: string;
    email_provider_configured: boolean;
  }>(`/admin/societies/${societyId}/reminders/preview`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function sendReminder(
  societyId: number,
  payload: { flat_id: number; invoice_ids: number[]; message?: string }
) {
  return apiRequest<{
    reminder_id: number;
    status: string;
    flat_id: number;
    unit_number: string;
    invoice_count: number;
    total_balance: number;
  }>(`/admin/societies/${societyId}/reminders`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchAdminJoinRequests(societyId: number): Promise<JoinRequestItem[]> {
  return apiRequest<JoinRequestItem[]>(`/admin/societies/${societyId}/join-requests`);
}

export function fetchAdminMemberships(societyId: number): Promise<MembershipListItem[]> {
  return apiRequest<MembershipListItem[]>(`/admin/societies/${societyId}/memberships`);
}

export function approveJoinRequest(societyId: number, membershipId: number) {
  return apiRequest(`/admin/societies/${societyId}/memberships/${membershipId}/approve`, {
    method: 'POST',
  });
}

export function rejectJoinRequest(societyId: number, membershipId: number) {
  return apiRequest(`/admin/societies/${societyId}/memberships/${membershipId}/reject`, {
    method: 'POST',
  });
}

export function assignTreasurer(societyId: number, membershipId: number) {
  return apiRequest(`/admin/societies/${societyId}/memberships/${membershipId}/treasurer`, {
    method: 'POST',
  });
}

export function fetchAdminBuildings(societyId: number): Promise<BuildingRecord[]> {
  return apiRequest<BuildingRecord[]>(`/admin/societies/${societyId}/buildings`);
}

export function createAdminBuilding(societyId: number, name: string): Promise<BuildingRecord> {
  return apiRequest<BuildingRecord>(`/admin/societies/${societyId}/buildings`, {
    method: 'POST',
    body: JSON.stringify({ name }),
  });
}

export function fetchAdminFlats(societyId: number): Promise<AdminFlatRecord[]> {
  return apiRequest<AdminFlatRecord[]>(`/admin/societies/${societyId}/flats`);
}

export function createAdminFlat(
  societyId: number,
  payload: { building_id?: number; unit_number: string; floor_number?: number; monthly_maintenance: number }
): Promise<AdminFlatRecord> {
  return apiRequest<AdminFlatRecord>(`/admin/societies/${societyId}/flats`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateAdminFlat(
  societyId: number,
  flatId: number,
  payload: { monthly_maintenance?: number; active?: boolean }
): Promise<AdminFlatRecord> {
  return apiRequest<AdminFlatRecord>(`/admin/societies/${societyId}/flats/${flatId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}
