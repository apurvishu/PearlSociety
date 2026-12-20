import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Bell, Building2, IndianRupee, Receipt, UploadCloud } from 'lucide-react-native';
import { ApiError } from '../../api/client';
import { fetchNotifications, fetchResidentDashboard } from '../../api/endpoints';
import { InvoiceRecord, ResidentDashboardData } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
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
import { formatDisplayDate, formatInrAmount } from '../../utils/format';
import { RADII, SPACING, TYPOGRAPHY } from '../../theme/tokens';

export function ResidentOverviewScreen({
  onGoToUpload,
  onOpenNotifications,
}: {
  onGoToUpload: () => void;
  onOpenNotifications: () => void;
}) {
  const { colors } = useTheme();
  const { activeMembership } = useAuth();
  const societyId = activeMembership?.society_id;

  const [data, setData] = useState<ResidentDashboardData | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filter, setFilter] = useState<'all' | 'open' | 'paid'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!societyId) return;
    setLoading(true);
    setError(null);
    try {
      const [dash, notifs] = await Promise.all([
        fetchResidentDashboard(societyId),
        fetchNotifications(false, 1, 10).catch(() => null),
      ]);
      setData(dash);
      setUnreadCount(notifs?.pagination?.total_items ?? 0);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load resident dashboard.');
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

  const totalOutstanding = useMemo(
    () => (data?.flats || []).reduce((sum, f) => sum + Number(f.outstanding_balance || 0), 0),
    [data]
  );

  const filteredInvoices = useMemo(() => {
    const list = data?.invoices || [];
    if (filter === 'open') {
      return list.filter((inv) => inv.status !== 'paid' && inv.status !== 'cancelled');
    }
    if (filter === 'paid') {
      return list.filter((inv) => inv.status === 'paid');
    }
    return list;
  }, [data, filter]);

  return (
    <ScreenContainer refreshing={loading} onRefresh={load}>
      {/* Society Header */}
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.societyName, { color: colors.text }]}>
            {data?.society?.name || activeMembership?.society_name || 'Pearl Society'}
          </Text>
          <Text style={[styles.subText, { color: colors.textMuted }]}>
            {data?.flats?.length
              ? `Flat ${data.flats.map((f) => f.unit_number).join(', ')}`
              : 'Resident Portal'}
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

      {/* Outstanding Summary */}
      <Card style={{ backgroundColor: colors.forestDeep, borderColor: colors.forestMid }}>
        <View style={styles.kpiTop}>
          <View>
            <Text style={styles.kpiLabel}>Total Outstanding Dues</Text>
            <Text style={styles.kpiAmount}>{formatInrAmount(totalOutstanding, '₹0')}</Text>
          </View>
          <View style={styles.kpiIconBox}>
            <IndianRupee size={22} color="#d9c9a0" />
          </View>
        </View>

        {data?.society?.upi_id && (
          <View style={styles.upiBanner}>
            <Building2 size={15} color="#d9c9a0" />
            <Text style={styles.upiText} selectable>
              Society UPI ID: {data.society.upi_id}
            </Text>
          </View>
        )}

        <Button
          title="Upload Payment Proof"
          onPress={onGoToUpload}
          style={{ backgroundColor: '#d9c9a0', borderColor: '#d9c9a0', marginTop: 4 }}
        />
      </Card>

      {/* Flats Breakdown */}
      {data?.flats && data.flats.length > 0 && (
        <View style={styles.flatRow}>
          {data.flats.map((flat) => (
            <Card key={flat.flat_id} style={{ flex: 1 }}>
              <Text style={[styles.flatUnit, { color: colors.text }]}>{flat.unit_number}</Text>
              <Text style={[styles.flatMeta, { color: colors.textMuted }]}>
                {flat.building_name || 'Unit'} • Monthly {formatInrAmount(flat.monthly_maintenance, '₹0')}
              </Text>
              <Text style={[styles.flatDue, { color: flat.outstanding_balance > 0 ? colors.warning : colors.success }]}>
                Due: {formatInrAmount(flat.outstanding_balance, '₹0')}
              </Text>
            </Card>
          ))}
        </View>
      )}

      {/* Invoices Section */}
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleWrap}>
          <Receipt size={18} color={colors.primary} />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Maintenance Invoices</Text>
        </View>
      </View>

      <View style={styles.filterRow}>
        {(['all', 'open', 'paid'] as const).map((key) => (
          <Pressable
            key={key}
            onPress={() => setFilter(key)}
            style={[
              styles.filterChip,
              {
                borderColor: filter === key ? colors.primary : colors.border,
                backgroundColor: filter === key ? colors.primarySoft : colors.surface,
              },
            ]}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: '700',
                color: filter === key ? colors.primary : colors.textSecondary,
                textTransform: 'capitalize',
              }}
            >
              {key === 'open' ? 'Unpaid / Due' : key}
            </Text>
          </Pressable>
        ))}
      </View>

      {!loading && filteredInvoices.length === 0 ? (
        <EmptyState
          title="No invoices found"
          subtitle={
            filter === 'open'
              ? 'All maintenance dues are settled.'
              : 'Invoices generated by your society admin will appear here.'
          }
        />
      ) : (
        filteredInvoices.map((inv: InvoiceRecord) => (
          <Card key={inv.id}>
            <View style={styles.invHeader}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.invTitle, { color: colors.text }]}>
                  {inv.title || inv.description || `Maintenance ${inv.billing_period}`}
                </Text>
                <Text style={[styles.invMeta, { color: colors.textMuted }]}>
                  Flat {inv.unit_number} • Period {inv.billing_period} • Due {formatDisplayDate(inv.due_date)}
                </Text>
              </View>
              <Badge label={inv.display_status || inv.status} tone={statusToBadgeTone(inv.status)} />
            </View>

            <View style={[styles.invAmounts, { borderTopColor: colors.border }]}>
              <View style={styles.amtCol}>
                <Text style={[styles.amtLabel, { color: colors.textMuted }]}>Total</Text>
                <Text style={[styles.amtVal, { color: colors.text }]}>
                  {formatInrAmount(inv.total_amount, '₹0')}
                </Text>
              </View>
              <View style={styles.amtCol}>
                <Text style={[styles.amtLabel, { color: colors.textMuted }]}>Paid</Text>
                <Text style={[styles.amtVal, { color: colors.success }]}>
                  {formatInrAmount(inv.paid_amount, '₹0')}
                </Text>
              </View>
              <View style={styles.amtCol}>
                <Text style={[styles.amtLabel, { color: colors.textMuted }]}>Balance</Text>
                <Text
                  style={[
                    styles.amtVal,
                    { color: inv.balance_amount > 0 ? colors.warning : colors.text },
                  ]}
                >
                  {formatInrAmount(inv.balance_amount, '₹0')}
                </Text>
              </View>
            </View>
          </Card>
        ))
      )}

      <Pressable
        onPress={onGoToUpload}
        style={[styles.quickUploadCard, { borderColor: colors.borderStrong, backgroundColor: colors.surfaceMuted }]}
      >
        <UploadCloud size={20} color={colors.primary} />
        <Text style={[styles.quickUploadText, { color: colors.text }]}>
          Paid via UPI? Tap to upload payment screenshot or PDF receipt
        </Text>
      </Pressable>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  societyName: { ...TYPOGRAPHY.h1 },
  subText: { ...TYPOGRAPHY.caption },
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
  bellDotText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '800',
  },
  kpiTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  kpiLabel: {
    color: 'rgba(243,238,226,0.78)',
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  kpiAmount: {
    color: '#fdfbf6',
    fontSize: 30,
    fontWeight: '800',
    marginTop: 4,
  },
  kpiIconBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  upiBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  upiText: {
    color: '#f3eee2',
    fontSize: 12,
    fontWeight: '600',
  },
  flatRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  flatUnit: { ...TYPOGRAPHY.h3 },
  flatMeta: { ...TYPOGRAPHY.micro },
  flatDue: { fontSize: 14, fontWeight: '800', marginTop: 2 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  sectionTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: { ...TYPOGRAPHY.h2 },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterChip: {
    flex: 1,
    minHeight: 38,
    borderRadius: RADII.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  invHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  invTitle: { ...TYPOGRAPHY.h3 },
  invMeta: { ...TYPOGRAPHY.micro, marginTop: 2 },
  invAmounts: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: 10,
    marginTop: 4,
  },
  amtCol: { flex: 1 },
  amtLabel: { ...TYPOGRAPHY.micro },
  amtVal: { fontSize: 14, fontWeight: '800', marginTop: 2 },
  quickUploadCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: RADII.lg,
    padding: SPACING.lg,
  },
  quickUploadText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
});
