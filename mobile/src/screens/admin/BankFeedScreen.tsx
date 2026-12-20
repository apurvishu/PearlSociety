import React, { useCallback, useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Landmark, Trash2, X } from 'lucide-react-native';
import { ApiError } from '../../api/client';
import {
  confirmBankImport,
  deleteBankTransaction,
  fetchBankStatements,
  fetchBankTransactions,
  importBankStatement,
  retryImportReconciliation,
  updateBankTransaction,
} from '../../api/endpoints';
import { BankImportRecord, BankTransactionRecord } from '../../api/types';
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
import { validateBankStatementFile } from '../../utils/fileValidation';
import { formatDisplayDate, formatDisplayDateTime, formatInrAmount } from '../../utils/format';
import { RADII, SPACING, TYPOGRAPHY } from '../../theme/tokens';

export function BankFeedScreen() {
  const { colors } = useTheme();
  const { activeMembership } = useAuth();
  const societyId = activeMembership?.society_id;

  const [imports, setImports] = useState<BankImportRecord[]>([]);
  const [transactions, setTransactions] = useState<BankTransactionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [confirmImportTarget, setConfirmImportTarget] = useState<BankImportRecord | null>(null);
  const [confirmingImport, setConfirmingImport] = useState(false);

  const [editingTx, setEditingTx] = useState<BankTransactionRecord | null>(null);
  const [editUtr, setEditUtr] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editPayer, setEditPayer] = useState('');
  const [savingTx, setSavingTx] = useState(false);
  const [deleteTxTarget, setDeleteTxTarget] = useState<BankTransactionRecord | null>(null);

  const load = useCallback(async () => {
    if (!societyId) return;
    setLoading(true);
    setError(null);
    try {
      const [impRes, txRes] = await Promise.all([
        fetchBankStatements(societyId, 1, 15),
        fetchBankTransactions(societyId, { page: 1, pageSize: 50 }),
      ]);
      setImports(impRes.items);
      setTransactions(txRes.items);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load bank feed.');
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

  const handleImportStatement = async () => {
    if (!societyId || importing) return;
    setError(null);
    setFeedback(null);

    const pick = await DocumentPicker.getDocumentAsync({
      type: [
        'text/csv',
        'text/comma-separated-values',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/pdf',
        'image/png',
        'image/jpeg',
        'image/webp',
      ],
      copyToCacheDirectory: true,
    });
    if (pick.canceled || !pick.assets?.[0]) return;

    const asset = pick.assets[0];
    const check = validateBankStatementFile({
      uri: asset.uri,
      name: asset.name,
      mimeType: asset.mimeType || null,
      size: asset.size ?? null,
    });
    if (!check.valid) {
      setError(check.error || 'Unsupported bank statement file.');
      return;
    }

    setImporting(true);
    try {
      const res = await importBankStatement(societyId, {
        uri: asset.uri,
        name: check.sanitizedName,
        type: check.resolvedMimeType,
      });

      const warnSuffix =
        res.warnings && res.warnings.length > 0 ? ` Warnings: ${res.warnings.slice(0, 2).join(' | ')}` : '';
      const circularWarn = res.circular_proof_warning
        ? ' CIRCULAR EVIDENCE WARNING: File matches a resident payment proof.'
        : '';

      setFeedback(
        `Imported "${res.original_filename}": ${res.transactions_imported} rows (${res.import_status}).${circularWarn}${warnSuffix}`
      );
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Bank statement import failed.');
    } finally {
      setImporting(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!societyId || !confirmImportTarget) return;
    setConfirmingImport(true);
    setError(null);
    try {
      const isReceipt = confirmImportTarget.document_type === 'transaction_receipt';
      const isCircular = Boolean(confirmImportTarget.circular_proof_warning);
      const res = await confirmBankImport(societyId, confirmImportTarget.id, {
        acknowledge_receipt_credit: isReceipt,
        acknowledge_circular_proof: isCircular,
      });
      setConfirmImportTarget(null);
      setFeedback(
        `Import #${res.import_id} confirmed. Newly matched submissions: ${res.newly_matched_submissions}.`
      );
      await load();
    } catch (err) {
      setConfirmImportTarget(null);
      setError(err instanceof ApiError ? err.message : 'Could not confirm bank import.');
    } finally {
      setConfirmingImport(false);
    }
  };

  const handleRetryReconcile = async (importId: number) => {
    if (!societyId) return;
    setError(null);
    try {
      const res = await retryImportReconciliation(societyId, importId);
      setFeedback(
        `Re-reconciled Import #${res.import_id}: ${res.newly_matched_submissions} newly matched.`
      );
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Retry reconciliation failed.');
    }
  };

  const openEditTx = (tx: BankTransactionRecord) => {
    setEditingTx(tx);
    setEditUtr(tx.raw_utr || tx.normalized_utr || '');
    setEditAmount(tx.amount !== null && tx.amount !== undefined ? String(tx.amount) : '');
    setEditDate(tx.transaction_date || '');
    setEditPayer(tx.payer_name || '');
  };

  const saveEditTx = async () => {
    if (!societyId || !editingTx) return;
    setSavingTx(true);
    setError(null);
    try {
      const parsedAmt = editAmount.trim() !== '' ? Number(editAmount.trim()) : undefined;
      if (parsedAmt !== undefined && (!Number.isFinite(parsedAmt) || parsedAmt <= 0)) {
        setError('Amount must be positive.');
        setSavingTx(false);
        return;
      }
      await updateBankTransaction(societyId, editingTx.id, {
        raw_utr: editUtr.trim() || undefined,
        amount: parsedAmt,
        transaction_date: editDate.trim() || undefined,
        payer_name: editPayer.trim() || undefined,
      });
      setEditingTx(null);
      setFeedback(`Updated bank transaction #${editingTx.id}.`);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update transaction.');
    } finally {
      setSavingTx(false);
    }
  };

  const confirmDeleteTx = async () => {
    if (!societyId || !deleteTxTarget) return;
    try {
      await deleteBankTransaction(societyId, deleteTxTarget.id);
      setFeedback(`Deleted unconfirmed bank transaction #${deleteTxTarget.id}.`);
      setDeleteTxTarget(null);
      await load();
    } catch (err) {
      setDeleteTxTarget(null);
      setError(err instanceof ApiError ? err.message : 'Could not delete transaction.');
    }
  };

  return (
    <ScreenContainer refreshing={loading} onRefresh={load}>
      <View style={styles.headerRow}>
        <Landmark size={20} color={colors.primary} />
        <Text style={[styles.title, { color: colors.text }]}>Bank Feed & Statements</Text>
      </View>

      {error && <Banner tone="danger" message={error} />}
      {feedback && <Banner tone="success" message={feedback} />}

      <Card>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Import Bank Statement</Text>
        <Text style={[styles.caption, { color: colors.textMuted }]}>
          Upload CSV, XLSX, PDF, PNG, JPEG, or WEBP (max 10 MB). Legacy .xls files are rejected.
        </Text>
        <Button
          title={importing ? 'Importing & Parsing...' : 'Pick Statement File'}
          onPress={handleImportStatement}
          loading={importing}
        />
      </Card>

      <Text style={[styles.sectionHeading, { color: colors.text }]}>Recent Imports</Text>
      {!loading && imports.length === 0 ? (
        <EmptyState
          title="No bank statements imported"
          subtitle="Upload a statement above to extract credit rows for reconciliation."
        />
      ) : (
        imports.map((imp) => (
          <Card key={imp.id}>
            <View style={styles.rowTop}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.itemTitle, { color: colors.text }]} numberOfLines={1}>
                  {imp.original_filename}
                </Text>
                <Text style={[styles.caption, { color: colors.textMuted }]}>
                  #{imp.id} • {imp.source_type.toUpperCase()} • {imp.transactions_imported} imported •{' '}
                  {formatDisplayDateTime(imp.created_at)}
                </Text>
              </View>
              <Badge label={imp.import_status} tone={statusToBadgeTone(imp.import_status)} />
            </View>

            {imp.circular_proof_warning && (
              <Banner
                tone="danger"
                message="Circular evidence warning: file hash matches a resident payment proof."
              />
            )}

            <View style={styles.actionRow}>
              {imp.import_status === 'awaiting_confirmation' && (
                <Button
                  title="Review & Confirm Import"
                  onPress={() => setConfirmImportTarget(imp)}
                  style={{ flex: 1, minHeight: 40 }}
                />
              )}
              <Button
                title="Retry Match"
                variant="secondary"
                onPress={() => handleRetryReconcile(imp.id)}
                style={{ flex: 1, minHeight: 40 }}
              />
            </View>
          </Card>
        ))
      )}

      <Text style={[styles.sectionHeading, { color: colors.text }]}>
        Bank Credit Transactions ({transactions.length})
      </Text>
      {!loading && transactions.length === 0 ? (
        <EmptyState
          title="No bank transactions yet"
          subtitle="Transactions from imported statements will appear here."
        />
      ) : (
        transactions.map((tx) => (
          <Card key={tx.id}>
            <View style={styles.rowTop}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.txAmount, { color: colors.text }]}>
                  {formatInrAmount(tx.amount, 'Amount Missing')}
                </Text>
                <Text style={[styles.caption, { color: colors.textSecondary }]}>
                  UTR: {tx.normalized_utr || tx.raw_utr || 'Missing'} •{' '}
                  {formatDisplayDate(tx.transaction_date)}
                </Text>
                {tx.payer_name && (
                  <Text style={[styles.caption, { color: colors.textMuted }]}>
                    Payer: {tx.payer_name}
                  </Text>
                )}
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <Badge
                  label={tx.is_consumed ? 'Consumed' : tx.is_confirmed === false ? 'Unconfirmed' : 'Available'}
                  tone={tx.is_consumed ? 'neutral' : tx.is_confirmed === false ? 'warning' : 'success'}
                />
              </View>
            </View>

            {tx.is_confirmed === false && !tx.is_consumed && (
              <View style={styles.actionRow}>
                <Button
                  title="Edit Row"
                  variant="secondary"
                  onPress={() => openEditTx(tx)}
                  style={{ flex: 1, minHeight: 40 }}
                />
                <Pressable
                  onPress={() => setDeleteTxTarget(tx)}
                  accessibilityRole="button"
                  accessibilityLabel={`Delete unconfirmed transaction ${tx.id}`}
                  style={[styles.trashBtn, { borderColor: colors.dangerBorder, backgroundColor: colors.dangerBg }]}
                >
                  <Trash2 size={18} color={colors.danger} />
                </Pressable>
              </View>
            )}
          </Card>
        ))
      )}

      <ConfirmDialog
        visible={confirmImportTarget !== null}
        title="Confirm Bank Statement Import"
        message={
          confirmImportTarget
            ? `Confirm import #${confirmImportTarget.id} (${confirmImportTarget.original_filename}) with ${confirmImportTarget.transactions_imported} rows? Confirmed rows become eligible for payment approvals.${
                confirmImportTarget.circular_proof_warning
                  ? ' WARNING: This file matches a resident payment proof!'
                  : ''
              }`
            : ''
        }
        confirmLabel="Confirm Import"
        loading={confirmingImport}
        onCancel={() => setConfirmImportTarget(null)}
        onConfirm={handleConfirmImport}
      />

      <ConfirmDialog
        visible={deleteTxTarget !== null}
        title="Delete Unconfirmed Transaction?"
        message={`Delete bank transaction #${deleteTxTarget?.id}? Only unconfirmed transactions can be deleted.`}
        confirmLabel="Delete"
        destructive
        onCancel={() => setDeleteTxTarget(null)}
        onConfirm={confirmDeleteTx}
      />

      {/* Edit Transaction Modal */}
      <Modal visible={Boolean(editingTx)} animationType="slide" onRequestClose={() => setEditingTx(null)}>
        <View style={[styles.modalRoot, { backgroundColor: colors.background }]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              Edit Transaction #{editingTx?.id}
            </Text>
            <Pressable onPress={() => setEditingTx(null)} hitSlop={12}>
              <X size={22} color={colors.text} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
            <TextField label="UTR / Reference" value={editUtr} onChangeText={setEditUtr} />
            <TextField
              label="Amount (₹)"
              value={editAmount}
              onChangeText={setEditAmount}
              keyboardType="decimal-pad"
            />
            <TextField
              label="Transaction Date (YYYY-MM-DD)"
              value={editDate}
              onChangeText={setEditDate}
            />
            <TextField label="Payer Name" value={editPayer} onChangeText={setEditPayer} />
            <Button title="Save Changes" onPress={saveEditTx} loading={savingTx} />
          </ScrollView>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { ...TYPOGRAPHY.h1 },
  sectionTitle: { ...TYPOGRAPHY.h3 },
  sectionHeading: { ...TYPOGRAPHY.h2, marginTop: 4 },
  caption: { ...TYPOGRAPHY.micro },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  itemTitle: { ...TYPOGRAPHY.h3 },
  txAmount: { fontSize: 16, fontWeight: '800' },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  trashBtn: {
    width: 44,
    height: 40,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
