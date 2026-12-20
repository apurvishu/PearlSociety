import React, { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { ExternalLink, KeyRound, Moon, Sun, UserCheck } from 'lucide-react-native';
import { ApiError } from '../../api/client';
import { changeAdminPassword, setOrChangeResidentPassword } from '../../api/endpoints';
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
import { APP_CONFIG } from '../../config/env';
import { useTheme } from '../../theme/ThemeContext';
import { RADII, TYPOGRAPHY } from '../../theme/tokens';

export function AccountScreen({
  onOpenNotifications,
}: {
  onOpenNotifications?: () => void;
}) {
  const { colors, mode, toggleMode } = useTheme();
  const {
    user,
    activeMemberships,
    activeMembership,
    selectMembership,
    refreshProfile,
    signOut,
  } = useAuth();

  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdSuccess, setPwdSuccess] = useState<string | null>(null);
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  const isStaff =
    activeMembership?.role === 'admin' || activeMembership?.role === 'treasurer';
  const minPwdLen = isStaff ? 12 : 8;
  const requiresCurrentPwd = isStaff || Boolean(user?.has_password);

  const handleSavePassword = async () => {
    setPwdError(null);
    setPwdSuccess(null);

    if (requiresCurrentPwd && !currentPwd) {
      setPwdError('Enter your current password.');
      return;
    }
    if (newPwd.length < minPwdLen) {
      setPwdError(`New password must be at least ${minPwdLen} characters.`);
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdError('New passwords do not match.');
      return;
    }

    setSavingPwd(true);
    try {
      if (isStaff && activeMembership) {
        const res = await changeAdminPassword({
          society_id: activeMembership.society_id,
          current_password: currentPwd,
          new_password: newPwd,
        });
        setPwdSuccess(res.message);
      } else {
        const res = await setOrChangeResidentPassword({
          current_password: user?.has_password ? currentPwd : undefined,
          new_password: newPwd,
        });
        setPwdSuccess(res.message);
        await refreshProfile();
      }
      setCurrentPwd('');
      setNewPwd('');
      setConfirmPwd('');
    } catch (err) {
      setPwdError(err instanceof ApiError ? err.message : 'Unable to save password.');
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <ScreenContainer>
      <Card>
        <View style={styles.profileHeader}>
          <View style={[styles.avatar, { backgroundColor: colors.primarySoft }]}>
            <UserCheck size={24} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.name, { color: colors.text }]}>{user?.full_name}</Text>
            <Text style={[styles.email, { color: colors.textMuted }]}>{user?.email}</Text>
          </View>
          {activeMembership && (
            <Badge label={activeMembership.role} tone="info" />
          )}
        </View>

        {activeMembership && (
          <View style={[styles.metaBox, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}>
            <Text style={[styles.metaText, { color: colors.textSecondary }]}>
              Active Society: <Text style={{ fontWeight: '800', color: colors.text }}>{activeMembership.society_name}</Text>
            </Text>
            {activeMembership.flats.length > 0 && (
              <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                Flats: {activeMembership.flats.map((f) => f.unit_number).join(', ')}
              </Text>
            )}
          </View>
        )}

        <View style={styles.quickRow}>
          {onOpenNotifications && (
            <Button
              title="Notifications"
              variant="secondary"
              onPress={onOpenNotifications}
              style={{ flex: 1 }}
            />
          )}
          <Pressable
            onPress={toggleMode}
            accessibilityRole="button"
            accessibilityLabel={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            style={[styles.themeBtn, { backgroundColor: colors.surfaceMuted, borderColor: colors.borderStrong }]}
          >
            {mode === 'dark' ? <Sun size={18} color={colors.accentGold} /> : <Moon size={18} color={colors.text} />}
            <Text style={[styles.themeBtnText, { color: colors.text }]}>
              {mode === 'dark' ? 'Light' : 'Dark'}
            </Text>
          </Pressable>
        </View>
      </Card>

      {activeMemberships.length > 1 && (
        <Card>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Switch Active Society / Role</Text>
          <Text style={[styles.caption, { color: colors.textMuted }]}>
            Switching membership resets cached society views so data never crosses society boundaries.
          </Text>
          {activeMemberships.map((m) => {
            const selected = m.membership_id === activeMembership?.membership_id;
            return (
              <Pressable
                key={m.membership_id}
                onPress={() => selectMembership(m.membership_id)}
                style={[
                  styles.membershipItem,
                  {
                    borderColor: selected ? colors.primary : colors.border,
                    backgroundColor: selected ? colors.primarySoft : colors.surfaceMuted,
                  },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.membershipName, { color: colors.text }]}>
                    {m.society_name}
                  </Text>
                  <Text style={[styles.caption, { color: colors.textMuted }]}>
                    Role: {m.role}
                    {m.flats.length > 0 ? ` • ${m.flats.map((f) => f.unit_number).join(', ')}` : ''}
                  </Text>
                </View>
                <Badge label={selected ? 'Active' : m.role} tone={selected ? 'success' : 'neutral'} />
              </Pressable>
            );
          })}
        </Card>
      )}

      <Card>
        <View style={styles.sectionHeader}>
          <KeyRound size={18} color={colors.primary} />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {isStaff
              ? 'Change Admin / Treasurer Password'
              : user?.has_password
              ? 'Change Resident Password'
              : 'Set Optional Resident Password'}
          </Text>
        </View>

        {pwdError && <Banner tone="danger" message={pwdError} />}
        {pwdSuccess && <Banner tone="success" message={pwdSuccess} />}

        {requiresCurrentPwd && (
          <TextField
            label="Current Password"
            value={currentPwd}
            onChangeText={setCurrentPwd}
            secureTextEntry
            secureToggle
            autoCapitalize="none"
          />
        )}
        <TextField
          label={`New Password (min ${minPwdLen} chars)`}
          value={newPwd}
          onChangeText={setNewPwd}
          secureTextEntry
          secureToggle
          autoCapitalize="none"
        />
        <TextField
          label="Confirm New Password"
          value={confirmPwd}
          onChangeText={setConfirmPwd}
          secureTextEntry
          secureToggle
          autoCapitalize="none"
        />
        <Button title="Save Password" onPress={handleSavePassword} loading={savingPwd} />
      </Card>

      <Card>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>App & Web Service</Text>
        <Text style={[styles.caption, { color: colors.textMuted }]}>
          Environment: {APP_CONFIG.env.toUpperCase()} • API: {APP_CONFIG.apiBaseUrl}
        </Text>
        <Pressable
          onPress={() => Linking.openURL(APP_CONFIG.webPortalUrl)}
          style={[styles.linkRow, { borderColor: colors.border }]}
        >
          <ExternalLink size={16} color={colors.primary} />
          <Text style={[styles.linkText, { color: colors.primary }]}>
            Open Pearl Society Web Portal
          </Text>
        </Pressable>
        <Button
          title="Sign Out"
          variant="danger"
          onPress={() => setConfirmSignOut(true)}
          style={{ marginTop: 4 }}
        />
      </Card>

      <ConfirmDialog
        visible={confirmSignOut}
        title="Sign Out of Pearl Society?"
        message="This will revoke your refresh session on the server and clear secure credentials on this device."
        confirmLabel="Sign Out"
        destructive
        onCancel={() => setConfirmSignOut(false)}
        onConfirm={() => {
          setConfirmSignOut(false);
          signOut();
        }}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { ...TYPOGRAPHY.h2 },
  email: { ...TYPOGRAPHY.caption },
  metaBox: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 12,
    gap: 4,
  },
  metaText: {
    fontSize: 13,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  themeBtn: {
    minHeight: 48,
    borderRadius: RADII.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  themeBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    ...TYPOGRAPHY.h3,
  },
  caption: {
    ...TYPOGRAPHY.caption,
  },
  membershipItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  membershipName: {
    fontSize: 14,
    fontWeight: '700',
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 12,
  },
  linkText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
