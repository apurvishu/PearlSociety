import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ArrowLeft, KeyRound } from 'lucide-react-native';
import { ApiError } from '../../api/client';
import { requestOtp, verifyOtp } from '../../api/endpoints';
import { useAuth } from '../../auth/AuthContext';
import { Banner, Button, Card, ScreenContainer, TextField } from '../../components/ui';
import { AuthStackParamList } from '../../navigation/types';
import { useTheme } from '../../theme/ThemeContext';
import { SPACING, TYPOGRAPHY } from '../../theme/tokens';

type Props = NativeStackScreenProps<AuthStackParamList, 'OtpVerify'>;

export function OtpVerifyScreen({ navigation, route }: Props) {
  const { email, purpose, societyId, cooldownSeconds, infoMessage } = route.params;
  const { colors } = useTheme();
  const { applyAuthSession } = useAuth();

  const [otp, setOtp] = useState('');
  const [cooldown, setCooldown] = useState(cooldownSeconds || 60);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(infoMessage || null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleVerify = async () => {
    setError(null);
    const cleaned = otp.replace(/\D/g, '');
    if (cleaned.length !== 6) {
      setError('Enter the 6-digit verification code.');
      return;
    }

    setSubmitting(true);
    try {
      const session = await verifyOtp({
        email,
        otp: cleaned,
        purpose,
        society_id: purpose === 'admin_login' ? societyId : undefined,
      });
      await applyAuthSession(session, societyId);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || resending) return;
    setError(null);
    setResending(true);
    try {
      const res = await requestOtp({ email, purpose });
      setInfo(res.message);
      setCooldown(res.resend_cooldown_seconds || 60);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to resend code.');
    } finally {
      setResending(false);
    }
  };

  return (
    <ScreenContainer>
      <Pressable
        onPress={() => navigation.goBack()}
        accessibilityRole="button"
        accessibilityLabel="Back to sign in"
        style={styles.backRow}
      >
        <ArrowLeft size={18} color={colors.primary} />
        <Text style={[styles.backText, { color: colors.primary }]}>Back</Text>
      </Pressable>

      {error && <Banner tone="danger" message={error} />}
      {info && <Banner tone="info" message={info} />}

      <Card>
        <View style={styles.titleRow}>
          <KeyRound size={22} color={colors.primary} />
          <Text style={[styles.title, { color: colors.text }]}>Enter Verification Code</Text>
        </View>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>
          We sent a 6-digit code to <Text style={{ color: colors.text, fontWeight: '700' }}>{email}</Text>.
          The code expires in 5 minutes.
        </Text>

        <TextField
          label="6-Digit OTP"
          value={otp}
          onChangeText={(val) => setOtp(val.replace(/\D/g, '').slice(0, 6))}
          placeholder="000000"
          keyboardType="number-pad"
          maxLength={6}
          style={styles.otpInput}
        />

        <Button title="Verify & Continue" onPress={handleVerify} loading={submitting} />

        <View style={styles.resendWrap}>
          <Button
            title={cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend verification code'}
            variant="ghost"
            onPress={handleResend}
            disabled={cooldown > 0}
            loading={resending}
          />
        </View>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    alignSelf: 'flex-start',
  },
  backText: {
    fontSize: 14,
    fontWeight: '700',
  },
  titleRow: {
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
  otpInput: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 6,
    textAlign: 'center',
  },
  resendWrap: {
    marginTop: SPACING.xs,
  },
});
