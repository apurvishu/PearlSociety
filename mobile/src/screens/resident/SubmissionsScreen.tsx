import React, { useCallback, useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CheckCircle2, Clock, FileCheck2, X, XCircle } from 'lucide-react-native';
import { ApiError } from '../../api/client';
import { fetchResidentSubmissionDetail, fetchResidentSubmissions } from '../../api/endpoints';
import { SubmissionRecord } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { ProofPreviewModal } from '../../components/payments/ProofPreviewModal';
import {
  Badge,
  Banner,
  Button,
  Card,
  EmptyState,
  ScreenContainer,
  statusToBadgeTone,
} from '../../components/ui';
import { useTheme } from '../../theme/ThemeContext';
import { formatDisplayDateTime, formatInrAmount, formatOptionalText } from '../../utils/format';
import { SPACING, TYPOGRAPHY } from '../../theme/tokens';

function buildTimeline(sub: SubmissionRecord) {
  const status = (sub.status || '').toLowerCase();
  const isApproved = status === 'approved';
  const isRejected = status === 'rejected';
  const isDuplicate = status === 'duplicate';
  const isFailed = status === 'failed';
  const isMatched = status === 'matched' || isApproved;

  return [
    { label: 'Proof Received', done: true },
    {
      label:
        sub.ai_processing_status === 'succeeded'
          ? 'AI Claim Extracted (Advisory)'
          : sub.ai_processing_status === 'not_configured'
          ? 'AI Unavailable (Queued for Manual Review)'
          : 'Extraction Checked',
      done: status !== 'received' && status !== 'processing',
    },
    {
      label: isMatched ? 'Matched With Bank Record' : 'Bank Matching / Review Queue',
      done: isMatched || isApproved || isRejected,
    },
    {
      label: isApproved
        ? 'Approved & Credited to Ledger'
        : isRejected
        ? 'Rejected by Admin / Treasurer'
        : isDuplicate
        ? 'Flagged as Duplicate'
        : isFailed
        ? 'Processing Failed'
        : 'Awaiting Authorized Approval',
      done: isApproved || isRejected || isDuplicate || isFailed,
      isTerminalBad: isRejected || isDuplicate || isFailed,
    },
  ];
}

export function SubmissionsScreen() {
  const { colors } = useTheme();
  const { activeMembership } = useAuth();
  const societyId = activeMembership?.society_id;

  const [items, setItems] = useState<SubmissionRecord[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selected, setSelected] = useState<SubmissionRecord | null>(null);
  const [proofSubId, setProofSubId] = useState<number | null>(null);

  const load = useCallback(
    async (targetPage = 1, append = false) => {
      if (!societyId) return;
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await fetchResidentSubmissions(societyId, targetPage, 15);
        setItems((prev) => (append ? [...prev, ...res.items] : res.items));
        setPage(res.pagination.page);
        setTotalPages(Math.max(1, res.pagination.total_pages));
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Unable to load submissions.');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [societyId]
  );

  useEffect(() => {
    const t = setTimeout(() => {
      void load(1, false);
    }, 0);
    return () => clearTimeout(t);
  }, [load]);

  const openDetail = async (sub: SubmissionRecord) => {
    setSelected(sub);
    if (!societyId) return;
    try {
      const fresh = await fetchResidentSubmissionDetail(societyId, sub.id);
      setSelected(fresh);
    } catch {
      // Keep list record if detail refresh fails
    }
  };

  return (
    <ScreenContainer refreshing={loading} onRefresh={() => load(1, false)}>
      <View style={styles.headerRow}>
        <FileCheck2 size={20} color={colors.primary} />
        <Text style={[styles.title, { color: colors.text }]}>My Payment Submissions</Text>
      </View>

      {error && <Banner tone="danger" message={error} onRetry={() => load(1, false)} />}

      {!loading && items.length === 0 ? (
        <EmptyState
          title="No submissions yet"
          subtitle="Uploaded payment screenshots and PDFs will appear here with real-time review status."
        />
      ) : (
        items.map((sub) => (
          <Pressable
            key={sub.id}
            onPress={() => openDetail(sub)}
            accessibilityRole="button"
            accessibilityLabel={`Submission ${sub.id}, status ${sub.status}`}
          >
            <Card>
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.subTitle, { color: colors.text }]}>
                    Submission #{sub.id} {sub.unit_number ? `• ${sub.unit_number}` : ''}
                  </Text>
                  <Text style={[styles.subDate, { color: colors.textMuted }]}>
                    {formatDisplayDateTime(sub.created_at)}
                  </Text>
                </View>
                <Badge label={sub.status} tone={statusToBadgeTone(sub.status)} />
              </View>

              <View style={styles.claimRow}>
                <Text style={[styles.claimText, { color: colors.textSecondary }]}>
                  Claim: {formatInrAmount(sub.extracted_amount)}
                </Text>
                <Text style={[styles.claimUtr, { color: colors.textMuted }]}>
                  UTR: {formatOptionalText(sub.extracted_utr)}
                </Text>
              </View>

              {sub.review_notes ? (
                <Text style={[styles.notesText, { color: colors.textMuted }]} numberOfLines={2}>
                  {sub.review_notes}
                </Text>
              ) : null}
            </Card>
          </Pressable>
        ))
      )}

      {page < totalPages && (
        <Button
          title="Load Older Submissions"
          variant="secondary"
          onPress={() => load(page + 1, true)}
          loading={loadingMore}
        />
      )}

      {/* Detail Modal */}
      <Modal
        visible={Boolean(selected)}
        animationType="slide"
        onRequestClose={() => setSelected(null)}
      >
        {selected && (
          <View style={[styles.modalRoot, { backgroundColor: colors.background }]}>
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                Submission #{selected.id}
              </Text>
              <Pressable
                onPress={() => setSelected(null)}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel="Close submission detail"
              >
                <X size={22} color={colors.text} />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={styles.modalBody}>
              <Card>
                <View style={styles.cardTop}>
                  <Text style={[styles.subTitle, { color: colors.text }]}>Status Timeline</Text>
                  <Badge label={selected.status} tone={statusToBadgeTone(selected.status)} />
                </View>

                {buildTimeline(selected).map((step, idx) => (
                  <View key={idx} style={styles.timelineRow}>
                    {step.isTerminalBad ? (
                      <XCircle size={18} color={colors.danger} />
                    ) : step.done ? (
                      <CheckCircle2 size={18} color={colors.success} />
                    ) : (
                      <Clock size={18} color={colors.textMuted} />
                    )}
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: step.done ? '700' : '500',
                        color: step.isTerminalBad
                          ? colors.danger
                          : step.done
                          ? colors.text
                          : colors.textMuted,
                      }}
                    >
                      {step.label}
                    </Text>
                  </View>
                ))}
              </Card>

              <Card>
                <Text style={[styles.subTitle, { color: colors.text }]}>
                  Extracted Payment Claim (Advisory)
                </Text>
                <Text style={[styles.detailLine, { color: colors.textSecondary }]}>
                  Amount: {formatInrAmount(selected.extracted_amount)}
                </Text>
                <Text style={[styles.detailLine, { color: colors.textSecondary }]}>
                  UTR / Reference: {formatOptionalText(selected.extracted_utr)}
                </Text>
                <Text style={[styles.detailLine, { color: colors.textSecondary }]}>
                  Date: {formatOptionalText(selected.extracted_date)}
                </Text>
                {selected.extracted_payer && (
                  <Text style={[styles.detailLine, { color: colors.textSecondary }]}>
                    Payer: {selected.extracted_payer}
                  </Text>
                )}
                {selected.extracted_recipient && (
                  <Text style={[styles.detailLine, { color: colors.textSecondary }]}>
                    Recipient: {selected.extracted_recipient}
                  </Text>
                )}
                {selected.review_notes && (
                  <Text style={[styles.detailLine, { color: colors.textMuted }]}>
                    Review Note: {selected.review_notes}
                  </Text>
                )}
                {selected.ai_error_message && (
                  <Banner tone="warning" message={selected.ai_error_message} />
                )}
              </Card>

              <Button
                title="View Uploaded Proof"
                onPress={() => setProofSubId(selected.id)}
              />
            </ScrollView>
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: { ...TYPOGRAPHY.h1 },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  subTitle: { ...TYPOGRAPHY.h3 },
  subDate: { ...TYPOGRAPHY.micro, marginTop: 2 },
  claimRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  claimText: { fontSize: 13, fontWeight: '700' },
  claimUtr: { fontSize: 12, fontWeight: '600' },
  notesText: { ...TYPOGRAPHY.caption },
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
    paddingBottom: 40,
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 4,
  },
  detailLine: {
    ...TYPOGRAPHY.body,
  },
});
