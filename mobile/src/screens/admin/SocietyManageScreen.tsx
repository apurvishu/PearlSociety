import React, { useCallback, useEffect, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { Building2, Users } from 'lucide-react-native';
import { ApiError } from '../../api/client';
import {
  approveJoinRequest,
  assignTreasurer,
  createAdminBuilding,
  createAdminFlat,
  fetchAdminBuildings,
  fetchAdminFlats,
  fetchAdminJoinRequests,
  fetchAdminMemberships,
  rejectJoinRequest,
} from '../../api/endpoints';
import {
  AdminFlatRecord,
  BuildingRecord,
  JoinRequestItem,
  MembershipListItem,
} from '../../api/types';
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
import { APP_CONFIG } from '../../config/env';
import { useTheme } from '../../theme/ThemeContext';
import { formatInrAmount } from '../../utils/format';
import { TYPOGRAPHY } from '../../theme/tokens';

export function SocietyManageScreen() {
  const { colors } = useTheme();
  const { activeMembership } = useAuth();
  const societyId = activeMembership?.society_id;

  const [tab, setTab] = useState<'requests' | 'members' | 'structure'>('requests');
  const [joinRequests, setJoinRequests] = useState<JoinRequestItem[]>([]);
  const [memberships, setMemberships] = useState<MembershipListItem[]>([]);
  const [buildings, setBuildings] = useState<BuildingRecord[]>([]);
  const [flats, setFlats] = useState<AdminFlatRecord[]>([]);

  const [newBuildingName, setNewBuildingName] = useState('');
  const [newFlatUnit, setNewFlatUnit] = useState('');
  const [newFlatMaint, setNewFlatMaint] = useState('3000');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [confirmAction, setConfirmAction] = useState<{
    kind: 'approve_join' | 'reject_join' | 'promote_treasurer';
    membershipId: number;
    label: string;
  } | null>(null);
  const [acting, setActing] = useState(false);

  const load = useCallback(async () => {
    if (!societyId) return;
    setLoading(true);
    setError(null);
    try {
      const [joins, members, bldgs, flts] = await Promise.all([
        fetchAdminJoinRequests(societyId),
        fetchAdminMemberships(societyId),
        fetchAdminBuildings(societyId),
        fetchAdminFlats(societyId),
      ]);
      setJoinRequests(joins);
      setMemberships(members);
      setBuildings(bldgs);
      setFlats(flts);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load society management data.');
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

  const executeMemberAction = async () => {
    if (!societyId || !confirmAction) return;
    setActing(true);
    setError(null);
    try {
      if (confirmAction.kind === 'approve_join') {
        await approveJoinRequest(societyId, confirmAction.membershipId);
        setFeedback(`Approved join request for ${confirmAction.label}.`);
      } else if (confirmAction.kind === 'reject_join') {
        await rejectJoinRequest(societyId, confirmAction.membershipId);
        setFeedback(`Rejected join request for ${confirmAction.label}.`);
      } else {
        await assignTreasurer(societyId, confirmAction.membershipId);
        setFeedback(`Promoted ${confirmAction.label} to Treasurer.`);
      }
      setConfirmAction(null);
      await load();
    } catch (err) {
      setConfirmAction(null);
      setError(err instanceof ApiError ? err.message : 'Membership action failed.');
    } finally {
      setActing(false);
    }
  };

  const handleAddBuilding = async () => {
    if (!societyId || !newBuildingName.trim()) return;
    setError(null);
    try {
      await createAdminBuilding(societyId, newBuildingName.trim());
      setNewBuildingName('');
      setFeedback('Building added.');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not add building.');
    }
  };

  const handleAddFlat = async () => {
    if (!societyId || !newFlatUnit.trim()) return;
    const maint = Number(newFlatMaint);
    if (!Number.isFinite(maint) || maint < 0) {
      setError('Monthly maintenance must be zero or positive.');
      return;
    }
    setError(null);
    try {
      await createAdminFlat(societyId, {
        building_id: buildings[0]?.id,
        unit_number: newFlatUnit.trim(),
        monthly_maintenance: maint,
      });
      setNewFlatUnit('');
      setFeedback('Flat added.');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not add flat.');
    }
  };

  return (
    <ScreenContainer refreshing={loading} onRefresh={load}>
      <View style={styles.headerRow}>
        <Users size={20} color={colors.primary} />
        <Text style={[styles.title, { color: colors.text }]}>Members & Structure</Text>
      </View>

      <View style={styles.tabs}>
        <Button
          title={`Requests (${joinRequests.length})`}
          variant={tab === 'requests' ? 'primary' : 'secondary'}
          onPress={() => setTab('requests')}
          style={{ flex: 1, minHeight: 40, paddingHorizontal: 6 }}
        />
        <Button
          title={`Members (${memberships.length})`}
          variant={tab === 'members' ? 'primary' : 'secondary'}
          onPress={() => setTab('members')}
          style={{ flex: 1, minHeight: 40, paddingHorizontal: 6 }}
        />
        <Button
          title="Flats"
          variant={tab === 'structure' ? 'primary' : 'secondary'}
          onPress={() => setTab('structure')}
          style={{ flex: 1, minHeight: 40, paddingHorizontal: 6 }}
        />
      </View>

      {error && <Banner tone="danger" message={error} onRetry={load} />}
      {feedback && <Banner tone="success" message={feedback} />}

      {tab === 'requests' &&
        (!loading && joinRequests.length === 0 ? (
          <EmptyState
            title="No pending join requests"
            subtitle="New resident signup or join requests will appear here for approval."
          />
        ) : (
          joinRequests.map((req) => (
            <Card key={req.membership_id}>
              <Text style={[styles.itemTitle, { color: colors.text }]}>{req.full_name}</Text>
              <Text style={[styles.meta, { color: colors.textMuted }]}>
                {req.email} • Requested Flat {req.unit_number}
              </Text>
              <View style={styles.actionRow}>
                <Button
                  title="Approve"
                  onPress={() =>
                    setConfirmAction({
                      kind: 'approve_join',
                      membershipId: req.membership_id,
                      label: req.full_name,
                    })
                  }
                  style={{ flex: 1, minHeight: 40 }}
                />
                <Button
                  title="Reject"
                  variant="danger"
                  onPress={() =>
                    setConfirmAction({
                      kind: 'reject_join',
                      membershipId: req.membership_id,
                      label: req.full_name,
                    })
                  }
                  style={{ flex: 1, minHeight: 40 }}
                />
              </View>
            </Card>
          ))
        ))}

      {tab === 'members' &&
        memberships.map((m) => (
          <Card key={m.membership_id}>
            <View style={styles.rowTop}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.itemTitle, { color: colors.text }]}>{m.full_name}</Text>
                <Text style={[styles.meta, { color: colors.textMuted }]}>{m.email}</Text>
              </View>
              <Badge label={`${m.role} • ${m.status}`} tone={statusToBadgeTone(m.status)} />
            </View>
            {m.role === 'resident' && m.status === 'active' && (
              <Button
                title="Promote to Treasurer"
                variant="secondary"
                onPress={() =>
                  setConfirmAction({
                    kind: 'promote_treasurer',
                    membershipId: m.membership_id,
                    label: m.full_name,
                  })
                }
                style={{ minHeight: 40 }}
              />
            )}
          </Card>
        ))}

      {tab === 'structure' && (
        <>
          <Card>
            <View style={styles.headerRow}>
              <Building2 size={18} color={colors.primary} />
              <Text style={[styles.itemTitle, { color: colors.text }]}>
                Buildings ({buildings.length})
              </Text>
            </View>
            <TextField
              label="Add Building / Wing"
              value={newBuildingName}
              onChangeText={setNewBuildingName}
              placeholder="e.g. Wing B"
            />
            <Button title="Add Building" variant="secondary" onPress={handleAddBuilding} />
          </Card>

          <Card>
            <Text style={[styles.itemTitle, { color: colors.text }]}>
              Add Flat ({flats.length} total)
            </Text>
            <TextField
              label="Unit Number"
              value={newFlatUnit}
              onChangeText={setNewFlatUnit}
              placeholder="e.g. B-204"
            />
            <TextField
              label="Monthly Maintenance (₹)"
              value={newFlatMaint}
              onChangeText={setNewFlatMaint}
              keyboardType="decimal-pad"
            />
            <Button title="Create Flat" onPress={handleAddFlat} />
          </Card>

          {flats.map((fl) => (
            <Card key={fl.id}>
              <View style={styles.rowTop}>
                <Text style={[styles.itemTitle, { color: colors.text }]}>
                  {fl.unit_number} {fl.building_name ? `• ${fl.building_name}` : ''}
                </Text>
                <Text style={{ fontWeight: '700', color: colors.primary }}>
                  {formatInrAmount(fl.monthly_maintenance, '₹0')}/mo
                </Text>
              </View>
            </Card>
          ))}

          <Card>
            <Text style={[styles.meta, { color: colors.textMuted }]}>
              For bulk society setup or CSV-scale operations, use the Pearl Society web portal.
            </Text>
            <Button
              title="Open Web Portal"
              variant="ghost"
              onPress={() => Linking.openURL(APP_CONFIG.webPortalUrl)}
            />
          </Card>
        </>
      )}

      <ConfirmDialog
        visible={confirmAction !== null}
        title={
          confirmAction?.kind === 'approve_join'
            ? 'Approve Join Request?'
            : confirmAction?.kind === 'reject_join'
            ? 'Reject Join Request?'
            : 'Promote to Treasurer?'
        }
        message={
          confirmAction?.kind === 'promote_treasurer'
            ? `Grant Treasurer permissions (payment review & bank feed reconciliation) to ${confirmAction.label}?`
            : `${confirmAction?.kind === 'approve_join' ? 'Approve' : 'Reject'} ${confirmAction?.label}?`
        }
        destructive={confirmAction?.kind === 'reject_join'}
        loading={acting}
        onCancel={() => setConfirmAction(null)}
        onConfirm={executeMemberAction}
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
  meta: { ...TYPOGRAPHY.micro },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
});
