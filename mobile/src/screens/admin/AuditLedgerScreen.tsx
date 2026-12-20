import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ShieldCheck } from 'lucide-react-native';
import { ApiError } from '../../api/client';
import {
  fetchAdminAuditLogs,
  fetchAdminDecisions,
  fetchAdminLedger,
} from '../../api/endpoints';
import { AuditLogRecord, DecisionRecord, LedgerRecord } from '../../api/types';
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
import { formatDisplayDate, formatDisplayDateTime, formatInrAmount } from '../../utils/format';
import { TYPOGRAPHY } from '../../theme/tokens';

export function AuditLedgerScreen() {
  const { colors } = useTheme();
  const { activeMembership } = useAuth();
  const societyId = activeMembership?.society_id;

  const [tab, setTab] = useState<'ledger' | 'decisions' | 'audit'>('ledger');
  const [ledger, setLedger] = useState<LedgerRecord[]>([]);
  const [decisions, setDecisions] = useState<DecisionRecord[]>([]);
  const [audits, setAudits] = useState<AuditLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!societyId) return;
    setLoading(true);
    setError(null);
    try {
      const [l, d, a] = await Promise.all([
        fetchAdminLedger(societyId, 1, 30),
        fetchAdminDecisions(societyId, 1, 30),
        fetchAdminAuditLogs(societyId, 1, 30),
      ]);
      setLedger(l.items);
      setDecisions(d.items);
      setAudits(a.items);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load ledger and audit history.');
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

  return (
    <ScreenContainer refreshing={loading} onRefresh={load}>
      <View style={styles.headerRow}>
        <ShieldCheck size={20} color={colors.primary} />
        <Text style={[styles.title, { color: colors.text }]}>Ledger & Audit Trail</Text>
      </View>

      <View style={styles.tabs}>
        {(['ledger', 'decisions', 'audit'] as const).map((key) => (
          <Button
            key={key}
            title={key === 'ledger' ? 'Ledger' : key === 'decisions' ? 'Decisions' : 'Audit Logs'}
            variant={tab === key ? 'primary' : 'secondary'}
            onPress={() => setTab(key)}
            style={{ flex: 1, minHeight: 40, paddingHorizontal: 8 }}
          />
        ))}
      </View>

      {error && <Banner tone="danger" message={error} onRetry={load} />}

      {tab === 'ledger' &&
        (!loading && ledger.length === 0 ? (
          <EmptyState title="No ledger entries" subtitle="Approved payments appear here." />
        ) : (
          ledger.map((item) => (
            <Card key={item.id}>
              <View style={styles.rowTop}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.itemTitle, { color: colors.text }]}>
                    Flat {item.unit_number} • {formatInrAmount(item.amount_credited, '₹0')}
                  </Text>
                  <Text style={[styles.meta, { color: colors.textMuted }]}>
                    UTR: {item.normalized_utr} • Paid {formatDisplayDate(item.payment_date)}
                  </Text>
                </View>
                <Badge label="Credited" tone="success" />
              </View>
              <Text style={[styles.meta, { color: colors.textSecondary }]}>
                {item.verification_method} • Posted {formatDisplayDateTime(item.posted_at)}
              </Text>
            </Card>
          ))
        ))}

      {tab === 'decisions' &&
        (!loading && decisions.length === 0 ? (
          <EmptyState title="No decisions yet" subtitle="Approval and rejection records appear here." />
        ) : (
          decisions.map((d) => (
            <Card key={d.id}>
              <View style={styles.rowTop}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.itemTitle, { color: colors.text }]}>
                    Submission #{d.submission_id}
                  </Text>
                  <Text style={[styles.meta, { color: colors.textMuted }]}>
                    By {d.decided_by_name} • {formatDisplayDateTime(d.created_at)}
                  </Text>
                </View>
                <Badge label={d.decision} tone={statusToBadgeTone(d.decision)} />
              </View>
              {d.reason && (
                <Text style={[styles.meta, { color: colors.textSecondary }]}>Reason: {d.reason}</Text>
              )}
            </Card>
          ))
        ))}

      {tab === 'audit' &&
        (!loading && audits.length === 0 ? (
          <EmptyState title="No audit logs" subtitle="Immutable society actions are logged here." />
        ) : (
          audits.map((log) => (
            <Card key={log.id}>
              <View style={styles.rowTop}>
                <Text style={[styles.itemTitle, { color: colors.text, flex: 1 }]}>{log.action}</Text>
                <Badge label={log.entity_type} tone="neutral" />
              </View>
              <Text style={[styles.meta, { color: colors.textMuted }]}>
                {log.actor_name || 'System'} • {formatDisplayDateTime(log.created_at)}
              </Text>
            </Card>
          ))
        ))}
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
  meta: { ...TYPOGRAPHY.micro },
});
