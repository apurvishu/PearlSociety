import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Bell, Calendar, FilePlus2, TrendingUp } from 'lucide-react-native';
import { ApiError, generateIdempotencyKey } from '../../api/client';
import {
  createBill,
  fetchAdminDashboard,
  fetchAdminFlatsSummary,
  fetchNotifications,
  generateMonthlyInvoices,
  previewBill,
} from '../../api/endpoints';
import { AdminDashboardData, AdminFlatSummary } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import {
  Badge,
  Banner,
  Button,
  Card,
  ConfirmDialog,
  ScreenContainer,
  TextField,
} from '../../components/ui';
import { useTheme } from '../../theme/ThemeContext';
import { formatInrAmount } from '../../utils/format';
import { RADII, SPACING, TYPOGRAPHY } from '../../theme/tokens';

export function AdminOverviewScreen({
  onOpenNotifications,
}: {
  onOpenNotifications: () => void;
}) {
  const { colors } = useTheme();
  const { activeMembership } = useAuth();
  const societyId = activeMembership?.society_id;

  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);
  const [flats, setFlats] = useState<AdminFlatSummary[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Monthly invoice generation
  const [billingPeriod, setBillingPeriod] = useState(() => new Date().toISOString().slice(0, 7));
  const [dueDate, setDueDate] = useState(
    () => new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10)
  );
  const [confirmGen, setConfirmGen] = useState(false);
  const [generating, setGenerating] = useState(false);

  // Ad-hoc bill creation
  const [billTitle, setBillTitle] = useState('');
  const [billCategory, setBillCategory] = useState('water');
  const [billAmount, setBillAmount] = useState('');
  const [billDueDate, setBillDueDate] = useState(
    () => new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10)
  );
  const [billApplicability, setBillApplicability] = useState<'all_active_flats' | 'single_flat'>(
    'all_active_flats'
  );
  const [billFlatId, setBillFlatId] = useState<number | null>(null);
  const [billPreviewInfo, setBillPreviewInfo] = useState<{
    affected_flats_count: number;
    total_amount: number;
  } | null>(null);
  const [billIdemKey, setBillIdemKey] = useState(() => generateIdempotencyKey('bill'));
  const [confirmBill, setConfirmBill] = useState(false);
  const [creatingBill, setCreatingBill] = useState(false);

  const load = useCallback(async () => {
    if (!societyId) return;
    setLoading(true);
    setError(null);
    try {
      const [dash, flatRows, notifs] = await Promise.all([
        fetchAdminDashboard(societyId),
        fetchAdminFlatsSummary(societyId),
        fetchNotifications(false, 1, 5).catch(() => null),
      ]);
      setDashboard(dash);
      setFlats(flatRows);
      if (flatRows.length > 0 && billFlatId === null) {
        setBillFlatId(flatRows[0].flat_id);
      }
      setUnreadCount(notifs?.pagination?.total_items ?? 0);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load admin overview.');
    } finally {
      setLoading(false);
    }
  }, [societyId, billFlatId]);

  useEffect(() => {
    const t = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(t);
  }, [load]);

  const handleGenerateInvoices = async () => {
    if (!societyId) return;
    setGenerating(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await generateMonthlyInvoices(societyId, {
        billing_period: billingPeriod.trim(),
        due_date: dueDate.trim(),
      });
      setConfirmGen(false);
      setFeedback(
        `Period ${res.billing_period}: created ${res.created_count} invoice(s), skipped ${res.skipped_existing_count} existing.`
      );
      await load();
    } catch (err) {
      setConfirmGen(false);
      setError(err instanceof ApiError ? err.message : 'Invoice generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const handlePreviewBill = async () => {
    if (!societyId) return;
    setError(null);
    setFeedback(null);
    const amt = Number(billAmount);
    if (!billTitle.trim() || !Number.isFinite(amt) || amt <= 0) {
      setError('Enter a bill title and positive amount.');
      return;
    }
    if (billApplicability === 'single_flat' && !billFlatId) {
      setError('Select a target flat for single-flat billing.');
      return;
    }
    try {
      const prev = await previewBill(societyId, {
        title: billTitle.trim(),
        category: billCategory.trim() || 'other',
        amount: amt,
        due_date: billDueDate.trim(),
        applicability: billApplicability,
        flat_id: billApplicability === 'single_flat' ? billFlatId ?? undefined : undefined,
      });
      setBillPreviewInfo({
        affected_flats_count: prev.affected_flats_count,
        total_amount: prev.total_amount,
      });
      setConfirmBill(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Bill preview failed.');
    }
  };

  const handleCreateBill = async () => {
    if (!societyId) return;
    setCreatingBill(true);
    setError(null);
    try {
      const amt = Number(billAmount);
      const res = await createBill(societyId, {
        title: billTitle.trim(),
        category: billCategory.trim() || 'other',
        amount: amt,
        due_date: billDueDate.trim(),
        applicability: billApplicability,
        flat_id: billApplicability === 'single_flat' ? billFlatId ?? undefined : undefined,
        idempotency_key: billIdemKey,
      });
      setConfirmBill(false);
      setBillTitle('');
      setBillAmount('');
      setBillPreviewInfo(null);
      setBillIdemKey(generateIdempotencyKey('bill'));
      setFeedback(
        `Created bill "${res.title}" across ${res.flats_billed_count} flat(s) (Total ${formatInrAmount(res.total_amount, '₹0')}).`
      );
      await load();
    } catch (err) {
      setConfirmBill(false);
      setError(err instanceof ApiError ? err.message : 'Could not create bill.');
    } finally {
      setCreatingBill(false);
    }
  };

  const m = dashboard?.metrics;

  return (
    <ScreenContainer refreshing={loading} onRefresh={load}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.text }]}>
            {dashboard?.society?.name || activeMembership?.society_name || 'Admin Console'}
          </Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>
            Society Admin Overview
          </Text>
        </View>
        <Pressable
          onPress={onOpenNotifications}
          accessibilityRole="button"
          accessibilityLabel={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
          style={[styles.bellBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <Bell size={20} color={colors.text} />
          {unreadCount > 0 && (
            <View style={[styles.bellDot, { backgroundColor: colors.danger }]}>
              <Text style={styles.bellDotText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
            </View>
          )}
        </Pressable>
      </View>

      {error && <Banner tone="danger" message={error} onRetry={load} />}
      {feedback && <Banner tone="success" message={feedback} />}

      {m && (
        <View style={styles.kpiGrid}>
          <Card style={[styles.kpiCard, { backgroundColor: colors.forestDeep, borderColor: colors.forestMid }]}>
            <Text style={styles.kpiLightLabel}>Collected</Text>
            <Text style={styles.kpiLightVal}>{formatInrAmount(m.total_collected, '₹0')}</Text>
          </Card>
          <Card style={styles.kpiCard}>
            <Text style={[styles.kpiLabel, { color: colors.textMuted }]}>Outstanding</Text>
            <Text style={[styles.kpiVal, { color: colors.warning }]}>
              {formatInrAmount(m.total_outstanding, '₹0')}
            </Text>
          </Card>
          <Card style={styles.kpiCard}>
            <Text style={[styles.kpiLabel, { color: colors.textMuted }]}>Total Billed</Text>
            <Text style={[styles.kpiVal, { color: colors.text }]}>
              {formatInrAmount(m.total_billed, '₹0')}
            </Text>
          </Card>
          <Card style={styles.kpiCard}>
            <Text style={[styles.kpiLabel, { color: colors.textMuted }]}>Active Flats</Text>
            <Text style={[styles.kpiVal, { color: colors.text }]}>{m.total_flats}</Text>
          </Card>
        </View>
      )}

      {m && (
        <Card>
          <View style={styles.sectionHeader}>
            <TrendingUp size={18} color={colors.primary} />
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Invoice Status Summary</Text>
          </View>
          <View style={styles.badgeRow}>
            <Badge label={`Paid: ${m.paid_count}`} tone="success" />
            <Badge label={`Partial: ${m.partially_paid_count}`} tone="info" />
            <Badge label={`Unpaid: ${m.unpaid_count}`} tone="warning" />
            <Badge label={`Overdue: ${m.overdue_count}`} tone="danger" />
          </View>
        </Card>
      )}

      {/* Generate Monthly Maintenance */}
      <Card>
        <View style={styles.sectionHeader}>
          <Calendar size={18} color={colors.primary} />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Generate Monthly Maintenance
          </Text>
        </View>
        <TextField
          label="Billing Period (YYYY-MM)"
          value={billingPeriod}
          onChangeText={setBillingPeriod}
          placeholder="2026-12"
        />
        <TextField
          label="Due Date (YYYY-MM-DD)"
          value={dueDate}
          onChangeText={setDueDate}
          placeholder="2026-12-31"
        />
        <Button
          title="Generate Monthly Invoices"
          onPress={() => {
            setError(null);
            if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(billingPeriod.trim())) {
              setError('Billing period must use YYYY-MM format.');
              return;
            }
            if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate.trim())) {
              setError('Due date must use YYYY-MM-DD format.');
              return;
            }
            setConfirmGen(true);
          }}
        />
      </Card>

      {/* Separate Ad-hoc Bill */}
      <Card>
        <View style={styles.sectionHeader}>
          <FilePlus2 size={18} color={colors.primary} />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Create Ad-Hoc Bill</Text>
        </View>
        <TextField
          label="Bill Title"
          value={billTitle}
          onChangeText={setBillTitle}
          placeholder="e.g. Water Tank Cleaning"
        />
        <TextField
          label="Category"
          value={billCategory}
          onChangeText={setBillCategory}
          placeholder="water / repair / sinking_fund"
        />
        <TextField
          label="Amount per Flat (₹)"
          value={billAmount}
          onChangeText={setBillAmount}
          keyboardType="decimal-pad"
          placeholder="500"
        />
        <TextField
          label="Due Date (YYYY-MM-DD)"
          value={billDueDate}
          onChangeText={setBillDueDate}
        />

        <View style={styles.modeRow}>
          <Button
            title="All Active Flats"
            variant={billApplicability === 'all_active_flats' ? 'primary' : 'secondary'}
            onPress={() => setBillApplicability('all_active_flats')}
            style={{ flex: 1, minHeight: 40 }}
          />
          <Button
            title="Single Flat"
            variant={billApplicability === 'single_flat' ? 'primary' : 'secondary'}
            onPress={() => setBillApplicability('single_flat')}
            style={{ flex: 1, minHeight: 40 }}
          />
        </View>

        {billApplicability === 'single_flat' && flats.length > 0 && (
          <View style={styles.chipWrap}>
            {flats.slice(0, 16).map((f) => {
              const selected = f.flat_id === billFlatId;
              return (
                <Pressable
                  key={f.flat_id}
                  onPress={() => setBillFlatId(f.flat_id)}
                  style={[
                    styles.chip,
                    {
                      borderColor: selected ? colors.primary : colors.border,
                      backgroundColor: selected ? colors.primarySoft : colors.surfaceMuted,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: selected ? colors.primary : colors.text }}>
                    {f.unit_number}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}

        <Button title="Preview & Issue Bill" variant="secondary" onPress={handlePreviewBill} />
      </Card>

      <ConfirmDialog
        visible={confirmGen}
        title="Generate Monthly Invoices?"
        message={`Generate maintenance invoices for ${billingPeriod} due ${dueDate}? Existing invoices for that period are safely skipped.`}
        confirmLabel="Generate"
        loading={generating}
        onCancel={() => setConfirmGen(false)}
        onConfirm={handleGenerateInvoices}
      />

      <ConfirmDialog
        visible={confirmBill}
        title="Confirm Ad-Hoc Bill"
        message={
          billPreviewInfo
            ? `Issue "${billTitle.trim()}" to ${billPreviewInfo.affected_flats_count} flat(s) for total ${formatInrAmount(billPreviewInfo.total_amount, '₹0')}?`
            : 'Issue bill?'
        }
        confirmLabel="Issue Bill"
        loading={creatingBill}
        onCancel={() => setConfirmBill(false)}
        onConfirm={handleCreateBill}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  title: { ...TYPOGRAPHY.h1 },
  subtitle: { ...TYPOGRAPHY.caption },
  bellBtn: {
    width: 44,
    height: 44,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  bellDotText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  kpiCard: { width: '48%', flexGrow: 1 },
  kpiLightLabel: { color: 'rgba(243,238,226,0.75)', fontSize: 12, fontWeight: '700' },
  kpiLightVal: { color: '#fdfbf6', fontSize: 20, fontWeight: '800', marginTop: 2 },
  kpiLabel: { ...TYPOGRAPHY.micro, fontWeight: '700' },
  kpiVal: { fontSize: 19, fontWeight: '800', marginTop: 2 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionTitle: { ...TYPOGRAPHY.h3 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  modeRow: { flexDirection: 'row', gap: 8 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderRadius: RADII.pill, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6 },
});
