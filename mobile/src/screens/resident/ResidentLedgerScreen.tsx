import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BookOpenCheck } from 'lucide-react-native';
import { ApiError } from '../../api/client';
import {
  fetchResidentDashboard,
  fetchResidentLedger,
  fetchResidentSocietyLedger,
} from '../../api/endpoints';
import { LedgerRecord, SocietyTransparencyLedgerRecord } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import {
  Badge,
  Banner,
  Button,
  Card,
  EmptyState,
  ScreenContainer,
} from '../../components/ui';
import { useTheme } from '../../theme/ThemeContext';
import { formatDisplayDate, formatDisplayDateTime, formatInrAmount } from '../../utils/format';
import { TYPOGRAPHY } from '../../theme/tokens';

export function ResidentLedgerScreen() {
  const { colors } = useTheme();
  const { activeMembership } = useAuth();
  const societyId = activeMembership?.society_id;

  const [tab, setTab] = useState<'personal' | 'society'>('personal');
  const [societyLedgerEnabled, setSocietyLedgerEnabled] = useState(false);
  const [personalItems, setPersonalItems] = useState<LedgerRecord[]>([]);
  const [societyItems, setSocietyItems] = useState<SocietyTransparencyLedgerRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!societyId) return;
    setLoading(true);
    setError(null);
    try {
      const [dash, personal] = await Promise.all([
        fetchResidentDashboard(societyId),
        fetchResidentLedger(societyId, 1, 30),
      ]);
      const enabled = Boolean(dash.society?.resident_society_ledger_enabled);
      setSocietyLedgerEnabled(enabled);
      setPersonalItems(personal.items);

      if (enabled) {
        try {
          const soc = await fetchResidentSocietyLedger(societyId, 1, 30);
          setSocietyItems(soc.items);
        } catch {
          setSocietyItems([]);
        }
      } else {
        setSocietyItems([]);
        if (tab === 'society') setTab('personal');
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load ledger.');
    } finally {
      setLoading(false);
    }
  }, [societyId, tab]);

  useEffect(() => {
    const t = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <ScreenContainer refreshing={loading} onRefresh={load}>
      <View style={styles.headerRow}>
        <BookOpenCheck size={20} color={colors.primary} />
        <Text style={[styles.title, { color: colors.text }]}>Payment Ledger</Text>
      </View>

      {societyLedgerEnabled && (
        <View style={styles.tabRow}>
          <Button
            title="My Flat Ledger"
            variant={tab === 'personal' ? 'primary' : 'secondary'}
            onPress={() => setTab('personal')}
            style={{ flex: 1, minHeight: 42 }}
          />
          <Button
            title="Society Ledger"
            variant={tab === 'society' ? 'primary' : 'secondary'}
            onPress={() => setTab('society')}
            style={{ flex: 1, minHeight: 42 }}
          />
        </View>
      )}

      {error && <Banner tone="danger" message={error} onRetry={load} />}

      {tab === 'personal' ? (
        !loading && personalItems.length === 0 ? (
          <EmptyState
            title="No credited payments yet"
            subtitle="Verified payments approved by your society admin or treasurer appear here."
          />
        ) : (
          personalItems.map((entry) => (
            <Card key={entry.id}>
              <View style={styles.rowTop}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.amount, { color: colors.success }]}>
                    {formatInrAmount(entry.amount_credited, '₹0')}
                  </Text>
                  <Text style={[styles.meta, { color: colors.textMuted }]}>
                    Flat {entry.unit_number} • Paid {formatDisplayDate(entry.payment_date)}
                  </Text>
                </View>
                <Badge label="Credited" tone="success" />
              </View>
              <Text style={[styles.utr, { color: colors.textSecondary }]}>
                UTR: {entry.normalized_utr}
              </Text>
              <Text style={[styles.meta, { color: colors.textMuted }]}>
                Method: {entry.verification_method} • Posted {formatDisplayDateTime(entry.posted_at)}
              </Text>
            </Card>
          ))
        )
      ) : (
        <>
          <Banner
            tone="info"
            message="Privacy-redacted transparency view: shows unit, payment date, settled amount, and billing periods without resident names, UTRs, or proofs."
          />
          {!loading && societyItems.length === 0 ? (
            <EmptyState
              title="No society ledger entries yet"
              subtitle="Settled society payments will appear here when recorded."
            />
          ) : (
            societyItems.map((row, idx) => (
              <Card key={`${row.flat_unit}-${row.payment_date}-${idx}`}>
                <View style={styles.rowTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.unitTitle, { color: colors.text }]}>
                      Flat {row.flat_unit}
                    </Text>
                    <Text style={[styles.meta, { color: colors.textMuted }]}>
                      {formatDisplayDate(row.payment_date)}
                      {row.billing_periods ? ` • Periods: ${row.billing_periods}` : ''}
                    </Text>
                  </View>
                  <Text style={[styles.amount, { color: colors.success }]}>
                    {formatInrAmount(row.amount_credited, '₹0')}
                  </Text>
                </View>
              </Card>
            ))
          )}
        </>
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
  tabRow: {
    flexDirection: 'row',
    gap: 8,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  amount: {
    fontSize: 18,
    fontWeight: '800',
  },
  unitTitle: { ...TYPOGRAPHY.h3 },
  utr: {
    fontSize: 13,
    fontWeight: '700',
  },
  meta: {
    ...TYPOGRAPHY.micro,
  },
});
