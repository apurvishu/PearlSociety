import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { KeyRound } from 'lucide-react-native';
import { ApiError } from '../../api/client';
import { changeAdminPassword } from '../../api/endpoints';
import { useAuth } from '../../auth/AuthContext';
import { Banner, Button, Card, ScreenContainer, TextField } from '../../components/ui';
import { useTheme } from '../../theme/ThemeContext';
import { TYPOGRAPHY } from '../../theme/tokens';

export function ForcePasswordChangeScreen() {
  const { colors } = useTheme();
  const { activeMembership, markPasswordChanged, signOut } = useAuth();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setError(null);
    if (!activeMembership) return;
    if (!currentPassword) {
      setError('Enter your current temporary password.');
      return;
    }
    if (newPassword.length < 12) {
      setError('New admin/treasurer password must be at least 12 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await changeAdminPassword({
        society_id: activeMembership.society_id,
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      await markPasswordChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer>
      {error && <Banner tone="danger" message={error} />}

      <Card>
        <View style={styles.headerRow}>
          <KeyRound size={22} color={colors.warning} />
          <Text style={[styles.title, { color: colors.text }]}>Password Update Required</Text>
        </View>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>
          Your {activeMembership?.role} account for{' '}
          <Text style={{ fontWeight: '700', color: colors.text }}>
            {activeMembership?.society_name}
          </Text>{' '}
          uses a temporary password. Choose a strong password (minimum 12 characters) before entering the portal.
        </Text>

        <TextField
          label="Current Password"
          value={currentPassword}
          onChangeText={setCurrentPassword}
          secureTextEntry
          secureToggle
          autoCapitalize="none"
        />
        <TextField
          label="New Password (min 12 chars)"
          value={newPassword}
          onChangeText={setNewPassword}
          secureTextEntry
          secureToggle
          autoCapitalize="none"
        />
        <TextField
          label="Confirm New Password"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          secureTextEntry
          secureToggle
          autoCapitalize="none"
        />

        <Button title="Save Password & Continue" onPress={handleSubmit} loading={submitting} />
        <Button title="Sign Out" variant="ghost" onPress={signOut} />
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    ...TYPOGRAPHY.h1,
  },
  subtitle: {
    ...TYPOGRAPHY.body,
  },
});
