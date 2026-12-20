import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Building2, LogOut } from 'lucide-react-native';
import { ApiError } from '../../api/client';
import { listSocieties, listSocietyFlats, requestJoinSociety } from '../../api/endpoints';
import { SocietyFlatOption, SocietySummary } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import {
  Badge,
  Banner,
  Button,
  Card,
  ScreenContainer,
  statusToBadgeTone,
  TextField,
} from '../../components/ui';
import { useTheme } from '../../theme/ThemeContext';
import { RADII, TYPOGRAPHY } from '../../theme/tokens';

export function OnboardingScreen() {
  const { colors } = useTheme();
  const { user, refreshProfile, signOut } = useAuth();

  const [societies, setSocieties] = useState<SocietySummary[]>([]);
  const [selectedSocietyId, setSelectedSocietyId] = useState<number | null>(null);
  const [flats, setFlats] = useState<SocietyFlatOption[]>([]);
  const [flatUnitNumber, setFlatUnitNumber] = useState('');
  const [message, setMessage] = useState('');

  const [loadingSocieties, setLoadingSocieties] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listSocieties()
      .then((list) => {
        if (!active) return;
        setSocieties(list);
        if (list.length > 0) setSelectedSocietyId(list[0].id);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Unable to load societies.');
        }
      })
      .finally(() => {
        if (active) setLoadingSocieties(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedSocietyId) {
      return;
    }
    let active = true;
    listSocietyFlats(selectedSocietyId)
      .then((list) => {
        if (!active) return;
        setFlats(list);
        if (list.length > 0) setFlatUnitNumber(list[0].unit_number);
      })
      .catch(() => {
        if (active) setFlats([]);
      });
    return () => {
      active = false;
    };
  }, [selectedSocietyId]);

  const handleRefresh = async () => {
    setRefreshing(true);
    setError(null);
    try {
      await refreshProfile();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not refresh membership status.');
    } finally {
      setRefreshing(false);
    }
  };

  const handleJoin = async () => {
    if (!selectedSocietyId || !flatUnitNumber.trim()) {
      setError('Select a society and enter your flat unit number.');
      return;
    }
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      await requestJoinSociety(selectedSocietyId, {
        flat_unit_number: flatUnitNumber.trim(),
        message: message.trim() || undefined,
      });
      setSuccess(
        'Join request submitted. A society admin must approve your membership before you can access dues.'
      );
      setMessage('');
      await refreshProfile();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not submit join request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer refreshing={refreshing} onRefresh={handleRefresh}>
      <Card>
        <View style={styles.topRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: colors.text }]}>
              Welcome, {user?.full_name || 'Resident'}
            </Text>
            <Text style={[styles.subtitle, { color: colors.textMuted }]}>
              {user?.email} • Email verified
            </Text>
          </View>
          <Pressable
            onPress={signOut}
            accessibilityRole="button"
            accessibilityLabel="Sign out"
            style={[styles.signOutBtn, { borderColor: colors.border }]}
          >
            <LogOut size={16} color={colors.danger} />
            <Text style={[styles.signOutText, { color: colors.danger }]}>Sign Out</Text>
          </Pressable>
        </View>

        <Button
          title="Refresh Membership Status"
          variant="secondary"
          onPress={handleRefresh}
          loading={refreshing}
        />
      </Card>

      {error && <Banner tone="danger" message={error} />}
      {success && <Banner tone="success" message={success} />}

      {user && user.memberships.length > 0 && (
        <Card>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Your Society Membership Requests
          </Text>
          {user.memberships.map((m) => (
            <View
              key={m.membership_id}
              style={[
                styles.membershipRow,
                { backgroundColor: colors.surfaceMuted, borderColor: colors.border },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.societyName, { color: colors.text }]}>{m.society_name}</Text>
                <Text style={[styles.roleLabel, { color: colors.textMuted }]}>
                  Role: {m.role}
                  {m.flats?.length ? ` • Flat ${m.flats.map((f) => f.unit_number).join(', ')}` : ''}
                </Text>
              </View>
              <Badge label={m.status} tone={statusToBadgeTone(m.status)} />
            </View>
          ))}
        </Card>
      )}

      <Card>
        <View style={styles.sectionHeader}>
          <Building2 size={20} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Request to Join a Housing Society
            </Text>
            <Text style={[styles.subtitle, { color: colors.textMuted }]}>
              Select your society and flat unit for admin verification.
            </Text>
          </View>
        </View>

        {loadingSocieties ? (
          <Text style={{ color: colors.textMuted }}>Loading societies...</Text>
        ) : societies.length === 0 ? (
          <Text style={{ color: colors.textMuted }}>
            No active societies found. Contact your society administrator.
          </Text>
        ) : (
          <>
            <View style={styles.chipWrap}>
              {societies.map((s) => {
                const selected = s.id === selectedSocietyId;
                return (
                  <Pressable
                    key={s.id}
                    onPress={() => setSelectedSocietyId(s.id)}
                    style={[
                      styles.chip,
                      { borderColor: colors.border, backgroundColor: colors.surfaceMuted },
                      selected && { borderColor: colors.primary, backgroundColor: colors.primarySoft },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: '700',
                        color: selected ? colors.primary : colors.textSecondary,
                      }}
                    >
                      {s.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {flats.length > 0 && (
              <View style={{ gap: 6 }}>
                <Text style={[styles.helperLabel, { color: colors.textSecondary }]}>
                  Available Flats (Quick Select)
                </Text>
                <View style={styles.chipWrap}>
                  {flats.slice(0, 12).map((f) => {
                    const selected = flatUnitNumber === f.unit_number;
                    return (
                      <Pressable
                        key={f.id}
                        onPress={() => setFlatUnitNumber(f.unit_number)}
                        style={[
                          styles.chip,
                          { borderColor: colors.border, backgroundColor: colors.surfaceMuted },
                          selected && {
                            borderColor: colors.primary,
                            backgroundColor: colors.primarySoft,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: '700',
                            color: selected ? colors.primary : colors.textSecondary,
                          }}
                        >
                          {f.unit_number}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}

            <TextField
              label="Flat / Unit Number"
              value={flatUnitNumber}
              onChangeText={setFlatUnitNumber}
              placeholder="e.g. A-402"
              autoCapitalize="characters"
            />
            <TextField
              label="Note for Admin (Optional)"
              value={message}
              onChangeText={setMessage}
              placeholder="Owner / Tenant verification note"
            />
            <Button title="Submit Join Request" onPress={handleJoin} loading={submitting} />
          </>
        )}
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  title: {
    ...TYPOGRAPHY.h2,
  },
  subtitle: {
    ...TYPOGRAPHY.caption,
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  signOutText: {
    fontSize: 12,
    fontWeight: '700',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  sectionTitle: {
    ...TYPOGRAPHY.h3,
  },
  membershipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  societyName: {
    fontSize: 14,
    fontWeight: '700',
  },
  roleLabel: {
    ...TYPOGRAPHY.micro,
    marginTop: 2,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    borderRadius: RADII.pill,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  helperLabel: {
    ...TYPOGRAPHY.caption,
    fontWeight: '700',
  },
});
