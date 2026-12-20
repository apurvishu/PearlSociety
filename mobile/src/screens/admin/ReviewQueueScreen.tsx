import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { FileCheck, ShieldAlert, X } from 'lucide-react-native';
import { ApiError } from '../../api/client';
import {
  approveSubmission,
  fetchAdminSubmissionDetail,
  fetchAdminSubmissions,
  fetchBankStatements,
  fetchBankTransactions,
  rejectSubmission,
} from '../../api/endpoints';
import { BankTransactionRecord, SubmissionRecord } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { ProofPreviewModal } from '../../components/payments/ProofPreviewModal';
import {
  Badge,
  Banner,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ScreenContainer,
  statusToBadgeTone,
  TextField,
} from '../../components/ui';
import { useTheme } from '../../theme/ThemeContext';
import {
  formatDisplayDate,
  formatDisplayDateTime,
  formatInrAmount,
  formatOptionalText,
  normalizeUtr,
  parseFiniteAmount,
} from '../../utils/format';
import { RADII, SPACING, TYPOGRAPHY } from '../../theme/tokens';

const STATUS_FILTERS = ['all', 'matched', 'pending_review', 'approved', 'rejected', 'duplicate'] as const;

export function ReviewQueueScreen() {
  const { colors } = useTheme();
  const { activeMembership } = useAuth();
  const societyId = activeMembership?.society_id;

  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [items, setItems] = useState<SubmissionRecord[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [eligibleBankTxs, setEligibleBankTxs] = useState<BankTransactionRecord[]>([]);
  const [hasUnconfirmedImports, setHasUnconfirmedImports] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Selected submission modal state
  const [selected, setSelected] = useState<SubmissionRecord | null>(null);
  const [proofSubId, setProofSubId] = useState<number | null>(null);
  const [selectedBankTxId, setSelectedBankTxId] = useState<number | null>(null);
  const [verifiedAmount, setVerifiedAmount] = useState('');
  const [verifiedUtr, setVerifiedUtr] = useState('');
  const [verifiedDate, setVerifiedDate] = useState('');
  const [notes, setNotes] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmKind, setConfirmKind] = useState<'approve' | 'reject' | null>(null);

  const load = useCallback(
    async (targetPage = 1, append = false) => {
      if (!societyId) return;
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError(null);
      try {
        const [subs, bankTxs, imports] = await Promise.all([
          fetchAdminSubmissions(societyId, statusFilter, targetPage, 20),
          fetchBankTransactions(societyId, { isConsumed: false, isConfirmed: true, pageSize: 100 }),
          fetchBankStatements(societyId, 1, 10),
        ]);
        setItems((prev) => (append ? [...prev, ...subs.items] : subs.items));
        setPage(subs.pagination.page);
        setTotalPages(Math.max(1, subs.pagination.total_pages));
        setEligibleBankTxs(bankTxs.items);
        setHasUnconfirmedImports(
          imports.items.some((imp) => imp.import_status === 'awaiting_confirmation')
        );
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Unable to load review queue.');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [societyId, statusFilter]
  );

  useEffect(() => {
    const t = setTimeout(() => {
      void load(1, false);
    }, 0);
    return () => clearTimeout(t);
  }, [load]);

  const openInspection = async (sub: SubmissionRecord) => {
    setActionError(null);
    setConfirmKind(null);
    setSelected(sub);

    const claimUtr = normalizeUtr(sub.extracted_normalized_utr || sub.extracted_utr);
    const suggestedTx =
      sub.matched_bank_tx_id ??
      (claimUtr
        ? eligibleBankTxs.find((tx) => normalizeUtr(tx.normalized_utr) === claimUtr)?.id ?? null
        : null);

    setSelectedBankTxId(suggestedTx);
    const amt = parseFiniteAmount(sub.extracted_amount);
    setVerifiedAmount(amt !== null ? String(amt) : '');
    setVerifiedUtr(formatOptionalText(sub.extracted_utr, ''));
    setVerifiedDate(formatOptionalText(sub.extracted_date, ''));
    setNotes('');
    setRejectReason('');

    if (societyId) {
      try {
        const fresh = await fetchAdminSubmissionDetail(societyId, sub.id);
        setSelected(fresh);
      } catch {
        // Keep current item
      }
    }
  };

  const isActionable = useMemo(
    () => Boolean(selected && (selected.status === 'matched' || selected.status === 'pending_review')),
    [selected]
  );

  const selectedBankTx = useMemo(
    () => eligibleBankTxs.find((tx) => tx.id === selectedBankTxId) || null,
    [eligibleBankTxs, selectedBankTxId]
  );

  const validateApprove = (): boolean => {
    setActionError(null);
    if (!selectedBankTxId) {
      setActionError('Select a confirmed, unconsumed bank transaction to approve.');
      return false;
    }
    if (verifiedAmount.trim() !== '') {
      const parsed = Number(verifiedAmount.trim());
      if (!Number.isFinite(parsed) || parsed <= 0) {
        setActionError('Verified amount must be a positive number.');
        return false;
      }
    }
    if (verifiedDate.trim() !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(verifiedDate.trim())) {
      setActionError('Verified date must use YYYY-MM-DD format.');
      return false;
    }
    return true;
  };

  const executeApprove = async () => {
    if (!societyId || !selected || !selectedBankTxId) return;
    setSubmitting(true);
    setActionError(null);
    try {
      const parsedAmt = verifiedAmount.trim() !== '' ? Number(verifiedAmount.trim()) : undefined;
      await approveSubmission(societyId, selected.id, {
        bank_transaction_id: selectedBankTxId,
        notes: notes.trim() || undefined,
        verified_utr: verifiedUtr.trim() || undefined,
        verified_amount: parsedAmt,
        verified_date: verifiedDate.trim() || undefined,
      });
      setConfirmKind(null);
      setSelected(null);
      setFeedback(`Submission #${selected.id} approved and credited to ledger.`);
      await load(1, false);
    } catch (err) {
      setConfirmKind(null);
      setActionError(err instanceof ApiError ? err.message : 'Approval failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const executeReject = async () => {
    if (!societyId || !selected) return;
    if (!rejectReason.trim()) {
      setConfirmKind(null);
      setActionError('Rejection reason is required.');
      return;
    }
    setSubmitting(true);
    setActionError(null);
    try {
      await rejectSubmission(societyId, selected.id, rejectReason.trim());
      setConfirmKind(null);
      setSelected(null);
      setFeedback(`Submission #${selected.id} rejected.`);
      await load(1, false);
    } catch (err) {
      setConfirmKind(null);
      setActionError(err instanceof ApiError ? err.message : 'Rejection failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer refreshing={loading} onRefresh={() => load(1, false)}>
      <View style={styles.headerRow}>
        <FileCheck size={20} color={colors.primary} />
        <Text style={[styles.title, { color: colors.text }]}>Review Queue</Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
        {STATUS_FILTERS.map((st) => {
          const active = statusFilter === st;
          return (
            <Pressable
              key={st}
              onPress={() => setStatusFilter(st)}
              style={[
                styles.filterChip,
                {
                  borderColor: active ? colors.primary : colors.border,
                  backgroundColor: active ? colors.primarySoft : colors.surface,
                },
              ]}
            >
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '700',
                  color: active ? colors.primary : colors.textSecondary,
                }}
              >
                {st.replace('_', ' ')}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {error && <Banner tone="danger" message={error} onRetry={() => load(1, false)} />}
      {feedback && <Banner tone="success" message={feedback} />}

      {!loading && items.length === 0 ? (
        <EmptyState
          title="No submissions in this filter"
          subtitle="Resident payment claims matching this filter will appear here."
        />
      ) : (
        items.map((sub) => (
          <Pressable
            key={sub.id}
            onPress={() => openInspection(sub)}
            accessibilityRole="button"
            accessibilityLabel={`Review submission ${sub.id}, flat ${sub.unit_number || sub.flat_id}`}
          >
            <Card>
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.subTitle, { color: colors.text }]}>
                    #{sub.id} • Flat {sub.unit_number || sub.flat_id}
                  </Text>
                  <Text style={[styles.subMeta, { color: colors.textMuted }]}>
                    {sub.resident_name || 'Resident'} • {formatDisplayDateTime(sub.created_at)}
                  </Text>
                </View>
                <Badge label={sub.status} tone={statusToBadgeTone(sub.status)} />
              </View>

              <View style={styles.claimRow}>
                <Text style={[styles.claimVal, { color: colors.text }]}>
                  {formatInrAmount(sub.extracted_amount)}
                </Text>
                <Text style={[styles.claimUtr, { color: colors.textSecondary }]}>
                  UTR: {formatOptionalText(sub.extracted_utr)}
                </Text>
              </View>

              {sub.matched_bank_tx_id && (
                <Text style={[styles.matchHint, { color: colors.info }]}>
                  Proposed Bank Match #{sub.matched_bank_tx_id}
                </Text>
              )}
            </Card>
          </Pressable>
        ))
      )}

      {page < totalPages && (
        <Button
          title="Load More Submissions"
          variant="secondary"
          onPress={() => load(page + 1, true)}
          loading={loadingMore}
        />
      )}

      {/* Inspection Modal */}
      <Modal
        visible={Boolean(selected)}
        animationType="slide"
        onRequestClose={() => setSelected(null)}
      >
        {selected && (
          <View style={[styles.modalRoot, { backgroundColor: colors.background }]}>
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <View>
                <Text style={[styles.modalTitle, { color: colors.text }]}>
                  Review Submission #{selected.id}
                </Text>
                <Text style={[styles.subMeta, { color: colors.textMuted }]}>
                  Flat {selected.unit_number || selected.flat_id} • {selected.resident_name || 'Resident'}
                </Text>
              </View>
              <Pressable
                onPress={() => setSelected(null)}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel="Close review dialog"
              >
                <X size={22} color={colors.text} />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
              {actionError && <Banner tone="danger" message={actionError} />}

              <Card>
                <View style={styles.cardTop}>
                  <Text style={[styles.subTitle, { color: colors.text }]}>Proof & AI Claim</Text>
                  <Badge label={selected.status} tone={statusToBadgeTone(selected.status)} />
                </View>

                <View style={[styles.advisoryRow, { backgroundColor: colors.infoBg, borderColor: colors.infoBorder }]}>
                  <ShieldAlert size={16} color={colors.info} />
                  <Text style={[styles.advisoryText, { color: colors.info }]}>
                    AI extraction is advisory only. Always inspect the private proof and confirm against a bank record.
                  </Text>
                </View>

                <Button
                  title="Inspect Private Proof Image / PDF"
                  variant="secondary"
                  onPress={() => setProofSubId(selected.id)}
                />

                {selected.ai_error_message && (
                  <Banner tone="warning" message={selected.ai_error_message} />
                )}

                {isActionable ? (
                  <>
                    <TextField
                      label="Verified Amount (₹)"
                      value={verifiedAmount}
                      onChangeText={setVerifiedAmount}
                      keyboardType="decimal-pad"
                      placeholder="Enter amount"
                    />
                    <TextField
                      label="Verified UTR / Reference"
                      value={verifiedUtr}
                      onChangeText={setVerifiedUtr}
                      autoCapitalize="characters"
                      placeholder="Enter UTR"
                    />
                    <TextField
                      label="Transaction Date (YYYY-MM-DD)"
                      value={verifiedDate}
                      onChangeText={setVerifiedDate}
                      placeholder="2026-11-18"
                    />
                  </>
                ) : (
                  <View style={{ gap: 4 }}>
                    <Text style={{ color: colors.textSecondary }}>
                      Amount: {formatInrAmount(selected.extracted_amount)}
                    </Text>
                    <Text style={{ color: colors.textSecondary }}>
                      UTR: {formatOptionalText(selected.extracted_utr)}
                    </Text>
                    <Text style={{ color: colors.textSecondary }}>
                      Date: {formatOptionalText(selected.extracted_date)}
                    </Text>
                    {selected.review_notes && (
                      <Text style={{ color: colors.textMuted }}>Notes: {selected.review_notes}</Text>
                    )}
                  </View>
                )}
              </Card>

              {isActionable && (
                <Card>
                  <Text style={[styles.subTitle, { color: colors.text }]}>
                    Select Confirmed Unconsumed Bank Transaction
                  </Text>

                  {eligibleBankTxs.length === 0 ? (
                    <Banner
                      tone="warning"
                      message={
                        hasUnconfirmedImports
                          ? 'An uploaded bank statement is awaiting confirmation in Bank Feed. Confirm it first.'
                          : 'No confirmed unconsumed bank transactions available. Import & confirm a statement in Bank Feed.'
                      }
                    />
                  ) : (
                    <View style={{ gap: 8 }}>
                      {eligibleBankTxs.slice(0, 25).map((tx) => {
                        const isPicked = tx.id === selectedBankTxId;
                        const utrMatches =
                          normalizeUtr(verifiedUtr) !== '' &&
                          normalizeUtr(tx.normalized_utr) === normalizeUtr(verifiedUtr);
                        return (
                          <Pressable
                            key={tx.id}
                            onPress={() => setSelectedBankTxId(tx.id)}
                            style={[
                              styles.txOption,
                              {
                                borderColor: isPicked ? colors.primary : colors.border,
                                backgroundColor: isPicked ? colors.primarySoft : colors.surfaceMuted,
                              },
                            ]}
                          >
                            <View style={styles.cardTop}>
                              <Text style={[styles.txTitle, { color: colors.text }]}>
                                #{tx.id} • {formatInrAmount(tx.amount, '₹0')}
                              </Text>
                              {utrMatches && <Badge label="UTR Match" tone="success" />}
                            </View>
                            <Text style={[styles.subMeta, { color: colors.textSecondary }]}>
                              UTR: {tx.normalized_utr || '—'} • {formatDisplayDate(tx.transaction_date)}
                            </Text>
                            {tx.payer_name && (
                              <Text style={[styles.subMeta, { color: colors.textMuted }]}>
                                Payer: {tx.payer_name}
                              </Text>
                            )}
                          </Pressable>
                        );
                      })}
                    </View>
                  )}

                  {selectedBankTx && (
                    <View style={[styles.summaryBox, { backgroundColor: colors.surfaceElevated, borderColor: colors.borderStrong }]}>
                      <Text style={[styles.subTitle, { color: colors.text }]}>
                        Selected Bank Row #{selectedBankTx.id}
                      </Text>
                      <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                        {formatInrAmount(selectedBankTx.amount)} • UTR {selectedBankTx.normalized_utr} •{' '}
                        {selectedBankTx.transaction_date}
                      </Text>
                    </View>
                  )}

                  <TextField
                    label="Approval Notes (Optional; required if date differs > 5 days)"
                    value={notes}
                    onChangeText={setNotes}
                    placeholder="Verified against bank statement"
                  />

                  <Button
                    title="Approve & Credit Ledger"
                    onPress={() => {
                      if (validateApprove()) setConfirmKind('approve');
                    }}
                    disabled={!selectedBankTxId || submitting}
                  />

                  <View style={[styles.rejectDivider, { borderTopColor: colors.border }]}>
                    <TextField
                      label="Rejection Reason (Required to reject)"
                      value={rejectReason}
                      onChangeText={setRejectReason}
                      placeholder="e.g. UTR not found in bank statement"
                    />
                    <Button
                      title="Reject Submission"
                      variant="danger"
                      onPress={() => {
                        setActionError(null);
                        if (!rejectReason.trim()) {
                          setActionError('A rejection reason is required.');
                          return;
                        }
                        setConfirmKind('reject');
                      }}
                      disabled={submitting}
                    />
                  </View>
                </Card>
              )}
            </ScrollView>

            <ConfirmDialog
              visible={confirmKind !== null}
              title={confirmKind === 'approve' ? 'Confirm Ledger Approval' : 'Confirm Rejection'}
              message={
                confirmKind === 'approve'
                  ? `Approve Submission #${selected.id} against Bank Tx #${selectedBankTxId} (${formatInrAmount(selectedBankTx?.amount)})? This writes an immutable ledger entry and settles open invoices.`
                  : `Reject Submission #${selected.id} with reason "${rejectReason.trim()}"?`
              }
              confirmLabel={confirmKind === 'approve' ? 'Approve & Settle' : 'Reject'}
              destructive={confirmKind === 'reject'}
              loading={submitting}
              onCancel={() => setConfirmKind(null)}
              onConfirm={confirmKind === 'approve' ? executeApprove : executeReject}
            />
          </View>
        )}
      </Modal>

      {societyId && (
        <ProofPreviewModal
          visible={proofSubId !== null}
          societyId={societyId}
          submissionId={proofSubId}
          onClose={() => setProofSubId(null)}
        />
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { ...TYPOGRAPHY.h1 },
  filterScroll: { gap: 8, paddingVertical: 2 },
  filterChip: {
    borderRadius: RADII.pill,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  subTitle: { ...TYPOGRAPHY.h3 },
  subMeta: { ...TYPOGRAPHY.micro, marginTop: 2 },
  claimRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  claimVal: { fontSize: 16, fontWeight: '800' },
  claimUtr: { fontSize: 12, fontWeight: '600' },
  matchHint: { fontSize: 12, fontWeight: '700' },
  modalRoot: { flex: 1 },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 48,
    paddingBottom: 14,
    paddingHorizontal: SPACING.lg,
    borderBottomWidth: 1,
  },
  modalTitle: { ...TYPOGRAPHY.h2 },
  modalBody: {
    padding: SPACING.lg,
    gap: SPACING.md,
    paddingBottom: 44,
  },
  advisoryRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 10,
  },
  advisoryText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  txOption: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 12,
    gap: 3,
  },
  txTitle: { fontSize: 14, fontWeight: '800' },
  summaryBox: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 10,
    gap: 2,
  },
  rejectDivider: {
    borderTopWidth: 1,
    paddingTop: SPACING.md,
    marginTop: SPACING.xs,
    gap: SPACING.sm,
  },
});
