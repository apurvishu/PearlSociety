import React, { useCallback, useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Receipt, X } from 'lucide-react-native';
import { ApiError, generateIdempotencyKey } from '../../api/client';
import {
  fetchAdminFlatsSummary,
  fetchAdminInvoices,
  manualSettleInvoice,
  previewReminder,
  sendReminder,
} from '../../api/endpoints';
import { AdminFlatSummary, InvoiceRecord } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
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
import { formatDisplayDate, formatInrAmount } from '../../utils/format';
import { SPACING, TYPOGRAPHY } from '../../theme/tokens';

export function FlatsBillingScreen() {
  const { colors } = useTheme();
  const { activeMembership } = useAuth();
  const societyId = activeMembership?.society_id;

  const [tab, setTab] = useState<'flats' | 'invoices'>('flats');
  const [flats, setFlats] = useState<AdminFlatSummary[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Manual settle modal
  const [settlingInv, setSettlingInv] = useState<InvoiceRecord | null>(null);
  const [settleAmount, setSettleAmount] = useState('');
  const [settleMethod, setSettleMethod] = useState('cash');
  const [settleRef, setSettleRef] = useState('');
  const [settleReason, setSettleReason] = useState('');
  const [settleIdemKey, setSettleIdemKey] = useState(() => generateIdempotencyKey('settle'));
  const [confirmSettle, setConfirmSettle] = useState(false);
  const [settling, setSettling] = useState(false);

  // Reminder modal
  const [reminderPreview, setReminderPreview] = useState<{
    flat_id: number;
    unit_number: string;
    resident_name: string;
    resident_has_email: boolean;
    recipient_masked_email: string | null;
    total_balance: number;
    message_preview: string;
    email_provider_configured: boolean;
    invoice_ids: number[];
  } | null>(null);
  const [sendingReminder, setSendingReminder] = useState(false);

  const load = useCallback(async () => {
    if (!societyId) return;
    setLoading(true);
    setError(null);
    try {
      const [flatRows, invRes] = await Promise.all([
        fetchAdminFlatsSummary(societyId),
        fetchAdminInvoices(societyId, { page: 1, pageSize: 60 }),
      ]);
      setFlats(flatRows);
      setInvoices(invRes.items);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load flats and billing.');
    } finally {
      setLoading(false);
    }
  }, [societyId]);

  useEffect(() => {
    const t = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(t);
  }, [load]);

  const openSettle = (inv: InvoiceRecord) => {
    setSettlingInv(inv);
    setSettleAmount(String(inv.balance_amount));
    setSettleMethod('cash');
    setSettleRef('');
    setSettleReason('');
    setSettleIdemKey(generateIdempotencyKey('settle'));
    setError(null);
  };

  const executeSettle = async () => {
    if (!societyId || !settlingInv) return;
    setSettling(true);
    setError(null);
    try {
      await manualSettleInvoice(societyId, settlingInv.id, {
        amount: Number(settleAmount),
        payment_method: settleMethod.trim(),
        reference_number: settleRef.trim(),
        reason: settleReason.trim(),
        idempotency_key: settleIdemKey,
      });
      setConfirmSettle(false);
      setSettlingInv(null);
      setFeedback(`Settled invoice #${settlingInv.id} (${settlingInv.unit_number}).`);
      await load();
    } catch (err) {
      setConfirmSettle(false);
      setError(err instanceof ApiError ? err.message : 'Manual settlement failed.');
    } finally {
      setSettling(false);
    }
  };

  const handleOpenReminder = async (flatId: number) => {
    if (!societyId) return;
    setError(null);
    setFeedback(null);
    const openInvIds = invoices
      .filter((i) => i.flat_id === flatId && i.status !== 'paid' && i.status !== 'cancelled')
      .map((i) => i.id);
    if (openInvIds.length === 0) {
      setError('No unpaid invoices found for this flat.');
      return;
    }
    try {
      const prev = await previewReminder(societyId, { flat_id: flatId, invoice_ids: openInvIds });
      setReminderPreview({ ...prev, invoice_ids: openInvIds });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not preview payment reminder.');
    }
  };

  const handleSendReminder = async () => {
    if (!societyId || !reminderPreview) return;
    setSendingReminder(true);
    setError(null);
    try {
      const res = await sendReminder(societyId, {
        flat_id: reminderPreview.flat_id,
        invoice_ids: reminderPreview.invoice_ids,
      });
      setReminderPreview(null);
      setFeedback(`Payment reminder sent to Flat ${res.unit_number} (${res.status}).`);
    } catch (err) {
      setReminderPreview(null);
      setError(err instanceof ApiError ? err.message : 'Failed to send reminder.');
    } finally {
      setSendingReminder(false);
    }
  };

  return (
    <ScreenContainer refreshing={loading} onRefresh={load}>
      <View style={styles.headerRow}>
        <Receipt size={20} color={colors.primary} />
        <Text style={[styles.title, { color: colors.text }]}>Flats & Invoices</Text>
      </View>

      <View style={styles.tabs}>
        <Button
          title={`Flats (${flats.length})`}
          variant={tab === 'flats' ? 'primary' : 'secondary'}
          onPress={() => setTab('flats')}
          style={{ flex: 1, minHeight: 40 }}
        />
        <Button
          title={`Invoices (${invoices.length})`}
          variant={tab === 'invoices' ? 'primary' : 'secondary'}
          onPress={() => setTab('invoices')}
          style={{ flex: 1, minHeight: 40 }}
        />
      </View>

      {error && <Banner tone="danger" message={error} onRetry={load} />}
      {feedback && <Banner tone="success" message={feedback} />}

      {tab === 'flats' ? (
        !loading && flats.length === 0 ? (
          <EmptyState title="No flats found" subtitle="Add flats in the Manage tab." />
        ) : (
          flats.map((f) => (
            <Card key={f.flat_id}>
              <View style={styles.rowTop}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.itemTitle, { color: colors.text }]}>
                    Flat {f.unit_number} {f.building_name ? `• ${f.building_name}` : ''}
                  </Text>
                  <Text style={[styles.meta, { color: colors.textMuted }]}>
                    Monthly: {formatInrAmount(f.monthly_maintenance, '₹0')} • Paid:{' '}
                    {formatInrAmount(f.total_paid, '₹0')}
                  </Text>
                </View>
                <Badge
                  label={f.outstanding > 0 ? `Due ${formatInrAmount(f.outstanding, '₹0')}` : 'Clear'}
                  tone={f.outstanding > 0 ? 'warning' : 'success'}
                />
              </View>
              {f.outstanding > 0 && (
                <Button
                  title="Send Payment Reminder"
                  variant="secondary"
                  onPress={() => handleOpenReminder(f.flat_id)}
                  style={{ minHeight: 40 }}
                />
              )}
            </Card>
          ))
        )
      ) : !loading && invoices.length === 0 ? (
        <EmptyState title="No invoices yet" subtitle="Generate monthly invoices from the Overview tab." />
      ) : (
        invoices.map((inv) => (
          <Card key={inv.id}>
            <View style={styles.rowTop}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.itemTitle, { color: colors.text }]}>
                  {inv.unit_number} • {inv.title || inv.billing_period}
                </Text>
                <Text style={[styles.meta, { color: colors.textMuted }]}>
                  Due {formatDisplayDate(inv.due_date)} • Total {formatInrAmount(inv.total_amount, '₹0')} •
                  Balance {formatInrAmount(inv.balance_amount, '₹0')}
                </Text>
              </View>
              <Badge label={inv.display_status || inv.status} tone={statusToBadgeTone(inv.status)} />
            </View>
            {inv.status !== 'paid' && inv.status !== 'cancelled' && inv.balance_amount > 0 && (
              <Button
                title="Manual Settle (Cash / Cheque)"
                variant="secondary"
                onPress={() => openSettle(inv)}
                style={{ minHeight: 40 }}
              />
            )}
          </Card>
        ))
      )}

      {/* Manual Settle Modal */}
      <Modal visible={Boolean(settlingInv)} animationType="slide" onRequestClose={() => setSettlingInv(null)}>
        {settlingInv && (
          <View style={[styles.modalRoot, { backgroundColor: colors.background }]}>
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                Settle {settlingInv.unit_number} ({settlingInv.billing_period})
              </Text>
              <Pressable onPress={() => setSettlingInv(null)} hitSlop={12}>
                <X size={22} color={colors.text} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
              <TextField
                label="Settlement Amount (₹)"
                value={settleAmount}
                onChangeText={setSettleAmount}
                keyboardType="decimal-pad"
              />
              <TextField
                label="Payment Method (cash / cheque / neft)"
                value={settleMethod}
                onChangeText={setSettleMethod}
              />
              <TextField
                label="Reference / Receipt Number"
                value={settleRef}
                onChangeText={setSettleRef}
                placeholder="e.g. CASH-2026-001"
              />
              <TextField
                label="Audit Reason"
                value={settleReason}
                onChangeText={setSettleReason}
                placeholder="Received by office cash receipt"
              />
              <Button
                title="Review & Settle"
                onPress={() => {
                  const amt = Number(settleAmount);
                  if (!Number.isFinite(amt) || amt <= 0) {
                    setError('Enter a positive settlement amount.');
                    return;
                  }
                  if (!settleMethod.trim() || !settleRef.trim() || !settleReason.trim()) {
                    setError('Method, reference number, and reason are required.');
                    return;
                  }
                  setConfirmSettle(true);
                }}
              />
            </ScrollView>

            <ConfirmDialog
              visible={confirmSettle}
              title="Confirm Manual Settlement?"
              message={`Record offline ${settleMethod.trim()} settlement of ${formatInrAmount(settleAmount, '₹0')} for Flat ${settlingInv.unit_number}?`}
              confirmLabel="Settle Invoice"
              loading={settling}
              onCancel={() => setConfirmSettle(false)}
              onConfirm={executeSettle}
            />
          </View>
        )}
      </Modal>

      <ConfirmDialog
        visible={reminderPreview !== null}
        title="Send Payment Reminder?"
        message={
          reminderPreview
            ? `Send reminder to ${reminderPreview.resident_name} (${
                reminderPreview.recipient_masked_email || 'no email'
              }) for Flat ${reminderPreview.unit_number}, total due ${formatInrAmount(
                reminderPreview.total_balance,
                '₹0'
              )}?\n\nPreview: ${reminderPreview.message_preview}`
            : ''
        }
        confirmLabel="Send Reminder"
        loading={sendingReminder}
        onCancel={() => setReminderPreview(null)}
        onConfirm={handleSendReminder}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { ...TYPOGRAPHY.h1 },
  tabs: { flexDirection: 'row', gap: 8 },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  itemTitle: { ...TYPOGRAPHY.h3 },
  meta: { ...TYPOGRAPHY.micro, marginTop: 2 },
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
  modalBody: { padding: SPACING.lg, gap: SPACING.md },
});
