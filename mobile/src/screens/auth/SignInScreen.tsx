import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Moon, RefreshCw, ShieldCheck, Sun, User } from 'lucide-react-native';
import { ApiError } from '../../api/client';
import {
  adminForgotPassword,
  adminLogin,
  adminResetPassword,
  listPublicBuildings,
  listPublicSocieties,
  requestOtp,
  residentForgotPassword,
  residentLogin,
  residentResetPassword,
  residentSignup,
} from '../../api/endpoints';
import { PublicBuildingOption, SocietySummary } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { PearlMark } from '../../components/brand/PearlMark';
import { Banner, Button, Card, ScreenContainer, TextField } from '../../components/ui';
import { APP_CONFIG } from '../../config/env';
import { AuthStackParamList } from '../../navigation/types';
import { useTheme } from '../../theme/ThemeContext';
import { RADII, TYPOGRAPHY } from '../../theme/tokens';

type Props = NativeStackScreenProps<AuthStackParamList, 'SignIn'>;

export function SignInScreen({ navigation }: Props) {
  const { colors, mode, toggleMode } = useTheme();
  const { applyAuthSession, sessionMessage, clearSessionMessage } = useAuth();

  const [portal, setPortal] = useState<'resident' | 'admin'>('resident');
  const [residentTab, setResidentTab] = useState<'login' | 'signup'>('login');
  const [residentMethod, setResidentMethod] = useState<'otp' | 'password'>('otp');
  const [resetStage, setResetStage] = useState<'none' | 'request' | 'confirm'>('none');

  const [societies, setSocieties] = useState<SocietySummary[]>([]);
  const [selectedSocietyId, setSelectedSocietyId] = useState<number | null>(null);
  const [buildings, setBuildings] = useState<PublicBuildingOption[]>([]);
  const [selectedBuildingId, setSelectedBuildingId] = useState<number | null>(null);
  const [loadingDirectory, setLoadingDirectory] = useState(false);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [flatUnitNumber, setFlatUnitNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetOtp, setResetOtp] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const loadSocieties = async () => {
    setLoadingDirectory(true);
    try {
      const list = await listPublicSocieties();
      setSocieties(list);
      if (list.length > 0) {
        setSelectedSocietyId((prev) => prev ?? list[0].id);
      }
    } catch {
      setSocieties([]);
    } finally {
      setLoadingDirectory(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(() => {
      void loadSocieties();
    }, 0);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    let active = true;
    if (!selectedSocietyId) {
      Promise.resolve().then(() => {
        if (active) {
          setBuildings([]);
          setSelectedBuildingId(null);
        }
      });
      return () => {
        active = false;
      };
    }
    listPublicBuildings(selectedSocietyId)
      .then((list) => {
        if (!active) return;
        setBuildings(list);
        setSelectedBuildingId(list.length > 0 ? list[0].id : null);
      })
      .catch(() => {
        if (!active) return;
        setBuildings([]);
        setSelectedBuildingId(null);
      });
    return () => {
      active = false;
    };
  }, [selectedSocietyId]);

  const switchPortal = (nextPortal: 'resident' | 'admin') => {
    clearSessionMessage();
    setPortal(nextPortal);
    setResetStage('none');
    setPassword('');
    setConfirmPassword('');
    setResetOtp('');
    setError(null);
    setInfo(null);
  };

  const handleSubmit = async () => {
    clearSessionMessage();
    setError(null);
    setInfo(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      if (portal === 'admin') {
        if (!selectedSocietyId) {
          setError('Select your society to continue.');
          return;
        }
        if (resetStage === 'request') {
          const res = await adminForgotPassword({
            society_id: selectedSocietyId,
            email: trimmedEmail,
          });
          setInfo(res.message);
          setResetStage('confirm');
          return;
        }
        if (resetStage === 'confirm') {
          if (resetOtp.trim().length !== 6) {
            setError('Enter the 6-digit reset code from your email.');
            return;
          }
          if (password.length < 12) {
            setError('Admin password must be at least 12 characters.');
            return;
          }
          if (password !== confirmPassword) {
            setError('Passwords do not match.');
            return;
          }
          const res = await adminResetPassword({
            society_id: selectedSocietyId,
            email: trimmedEmail,
            otp: resetOtp.trim(),
            new_password: password,
          });
          setPassword('');
          setConfirmPassword('');
          setResetOtp('');
          setResetStage('none');
          setInfo(res.message);
          return;
        }

        if (!password) {
          setError('Enter your provisioned admin/treasurer password.');
          return;
        }

        const res = await adminLogin({
          society_id: selectedSocietyId,
          email: trimmedEmail,
          password,
        });
        setPassword('');
        navigation.navigate('OtpVerify', {
          email: trimmedEmail,
          purpose: 'admin_login',
          societyId: selectedSocietyId,
          cooldownSeconds: res.resend_cooldown_seconds || 60,
          infoMessage: res.message,
        });
        return;
      }

      // Resident portal
      if (residentTab === 'signup') {
        if (fullName.trim().length < 2) {
          setError('Full name must be at least 2 characters.');
          return;
        }
        if (!selectedSocietyId || !flatUnitNumber.trim()) {
          setError('Select your society and enter your flat / unit number.');
          return;
        }
        if (password.length < 8) {
          setError('Create a password of at least 8 characters.');
          return;
        }
        if (password !== confirmPassword) {
          setError('Passwords do not match.');
          return;
        }

        const res = await residentSignup({
          full_name: fullName.trim(),
          email: trimmedEmail,
          phone: phone.trim() || undefined,
          society_id: selectedSocietyId,
          building_id: selectedBuildingId ?? undefined,
          flat_unit_number: flatUnitNumber.trim(),
          password,
        });
        setPassword('');
        setConfirmPassword('');
        navigation.navigate('OtpVerify', {
          email: trimmedEmail,
          purpose: 'signup_verification',
          cooldownSeconds: res.resend_cooldown_seconds || 60,
          infoMessage: res.message,
        });
        return;
      }

      // Resident login
      if (residentMethod === 'password') {
        if (resetStage === 'request') {
          const res = await residentForgotPassword({ email: trimmedEmail });
          setInfo(res.message);
          setResetStage('confirm');
          return;
        }
        if (resetStage === 'confirm') {
          if (resetOtp.trim().length !== 6) {
            setError('Enter the 6-digit reset code from your email.');
            return;
          }
          if (password.length < 8) {
            setError('New password must be at least 8 characters.');
            return;
          }
          if (password !== confirmPassword) {
            setError('Passwords do not match.');
            return;
          }
          const res = await residentResetPassword({
            email: trimmedEmail,
            otp: resetOtp.trim(),
            new_password: password,
          });
          setPassword('');
          setConfirmPassword('');
          setResetOtp('');
          setResetStage('none');
          setInfo(res.message);
          return;
        }

        if (!password) {
          setError('Enter your password.');
          return;
        }
        const session = await residentLogin({ email: trimmedEmail, password });
        setPassword('');
        await applyAuthSession(session, selectedSocietyId ?? undefined);
        return;
      }

      // Resident Email OTP
      const res = await requestOtp({ email: trimmedEmail, purpose: 'login' });
      navigation.navigate('OtpVerify', {
        email: trimmedEmail,
        purpose: 'login',
        cooldownSeconds: res.resend_cooldown_seconds || 60,
        infoMessage: res.message,
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to reach authentication server.');
    } finally {
      setSubmitting(false);
    }
  };

  const submitTitle = (() => {
    if (resetStage === 'request') return 'Send Password Reset Code';
    if (resetStage === 'confirm') return 'Reset Password';
    if (portal === 'admin') return 'Verify Password & Send OTP';
    if (residentTab === 'signup') return 'Sign Up & Send Verification OTP';
    if (residentMethod === 'password') return 'Sign In with Password';
    return 'Send Sign-In OTP';
  })();

  return (
    <ScreenContainer>
      {/* Top Brand Header */}
      <View style={styles.brandHeader}>
        <View style={styles.brandLeft}>
          <PearlMark size={40} />
          <View>
            <Text style={[styles.brandWordmark, { color: colors.text }]}>
              PEARL <Text style={{ color: colors.primary }}>SOCIETY</Text>
            </Text>
            <Text style={[styles.brandSub, { color: colors.textMuted }]}>
              Smart Society • Seamless Payments
            </Text>
          </View>
        </View>
        <View style={styles.headerActions}>
          {!APP_CONFIG.isProduction && (
            <View
              style={[
                styles.envPill,
                { backgroundColor: colors.warningBg, borderColor: colors.warningBorder },
              ]}
            >
              <Text style={[styles.envText, { color: colors.warning }]}>
                {APP_CONFIG.env.toUpperCase()}
              </Text>
            </View>
          )}
          <Pressable
            onPress={toggleMode}
            accessibilityRole="button"
            accessibilityLabel={mode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            {mode === 'dark' ? <Sun size={18} color={colors.accentGold} /> : <Moon size={18} color={colors.text} />}
          </Pressable>
        </View>
      </View>

      {sessionMessage && <Banner tone="warning" message={sessionMessage} />}
      {error && <Banner tone="danger" message={error} />}
      {info && <Banner tone="info" message={info} />}

      {/* Portal Selector */}
      <Card>
        <Text style={[styles.heading, { color: colors.text }]}>
          {portal === 'admin' ? 'Society Admin & Treasurer' : 'Resident Portal'}
        </Text>
        <Text style={[styles.subheading, { color: colors.textMuted }]}>
          {portal === 'admin'
            ? 'Provisioned password + email OTP verification required.'
            : 'View dues, upload UPI proofs, and track verified ledger entries.'}
        </Text>

        <View style={[styles.segmentTrack, { backgroundColor: colors.surfaceMuted }]}>
          <Pressable
            onPress={() => switchPortal('resident')}
            accessibilityRole="tab"
            accessibilityState={{ selected: portal === 'resident' }}
            style={[
              styles.segmentBtn,
              portal === 'resident' && { backgroundColor: colors.primary },
            ]}
          >
            <User size={16} color={portal === 'resident' ? colors.onPrimary : colors.textMuted} />
            <Text
              style={[
                styles.segmentLabel,
                { color: portal === 'resident' ? colors.onPrimary : colors.textSecondary },
              ]}
            >
              Resident
            </Text>
          </Pressable>

          <Pressable
            onPress={() => switchPortal('admin')}
            accessibilityRole="tab"
            accessibilityState={{ selected: portal === 'admin' }}
            style={[
              styles.segmentBtn,
              portal === 'admin' && { backgroundColor: colors.forestDeep },
            ]}
          >
            <ShieldCheck
              size={16}
              color={portal === 'admin' ? colors.accentGold : colors.textMuted}
            />
            <Text
              style={[
                styles.segmentLabel,
                { color: portal === 'admin' ? colors.accentGold : colors.textSecondary },
              ]}
            >
              Admin / Treasurer
            </Text>
          </Pressable>
        </View>

        {portal === 'resident' && (
          <View style={styles.subTabsRow}>
            <Pressable
              onPress={() => {
                setResidentTab('login');
                setResetStage('none');
                setError(null);
                setInfo(null);
              }}
              style={[
                styles.pillTab,
                { borderColor: colors.border },
                residentTab === 'login' && { backgroundColor: colors.primarySoft, borderColor: colors.primary },
              ]}
            >
              <Text
                style={[
                  styles.pillTabText,
                  { color: residentTab === 'login' ? colors.primary : colors.textMuted },
                ]}
              >
                Sign In
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setResidentTab('signup');
                setResetStage('none');
                setError(null);
                setInfo(null);
              }}
              style={[
                styles.pillTab,
                { borderColor: colors.border },
                residentTab === 'signup' && { backgroundColor: colors.primarySoft, borderColor: colors.primary },
              ]}
            >
              <Text
                style={[
                  styles.pillTabText,
                  { color: residentTab === 'signup' ? colors.primary : colors.textMuted },
                ]}
              >
                Resident Sign Up
              </Text>
            </Pressable>
          </View>
        )}

        {portal === 'resident' && residentTab === 'login' && resetStage === 'none' && (
          <View style={styles.subTabsRow}>
            <Pressable
              onPress={() => {
                setResidentMethod('otp');
                setPassword('');
                setError(null);
              }}
              style={[
                styles.pillTab,
                { borderColor: colors.border },
                residentMethod === 'otp' && { backgroundColor: colors.surfaceMuted, borderColor: colors.borderStrong },
              ]}
            >
              <Text style={[styles.pillTabText, { color: colors.text }]}>Email OTP</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setResidentMethod('password');
                setError(null);
              }}
              style={[
                styles.pillTab,
                { borderColor: colors.border },
                residentMethod === 'password' && { backgroundColor: colors.surfaceMuted, borderColor: colors.borderStrong },
              ]}
            >
              <Text style={[styles.pillTabText, { color: colors.text }]}>Password</Text>
            </Pressable>
          </View>
        )}

        {/* Society Picker (Admin or Resident Signup) */}
        {(portal === 'admin' || residentTab === 'signup') && (
          <View style={styles.directoryBlock}>
            <View style={styles.directoryHeader}>
              <Text style={[styles.directoryLabel, { color: colors.textSecondary }]}>Society</Text>
              <Pressable
                onPress={loadSocieties}
                accessibilityRole="button"
                accessibilityLabel="Refresh society directory"
                style={styles.refreshLink}
              >
                <RefreshCw size={13} color={colors.primary} />
                <Text style={[styles.refreshLinkText, { color: colors.primary }]}>
                  {loadingDirectory ? 'Loading...' : 'Refresh'}
                </Text>
              </Pressable>
            </View>
            {societies.length === 0 ? (
              <Text style={[styles.emptyDirectoryText, { color: colors.textMuted }]}>
                {loadingDirectory
                  ? 'Fetching active societies...'
                  : 'No active societies reachable. Check network/API host.'}
              </Text>
            ) : (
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
                        style={[
                          styles.chipText,
                          { color: selected ? colors.primary : colors.textSecondary },
                        ]}
                      >
                        {s.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>
        )}

        {/* Resident Signup Extra Fields */}
        {portal === 'resident' && residentTab === 'signup' && (
          <>
            <TextField
              label="Full Name"
              value={fullName}
              onChangeText={setFullName}
              placeholder="Priya Patel"
              autoCapitalize="words"
            />
            <TextField
              label="Phone (Optional)"
              value={phone}
              onChangeText={setPhone}
              placeholder="+91 98200 00000"
              keyboardType="phone-pad"
            />
            {buildings.length > 0 && (
              <View style={styles.directoryBlock}>
                <Text style={[styles.directoryLabel, { color: colors.textSecondary }]}>
                  Building / Wing
                </Text>
                <View style={styles.chipWrap}>
                  {buildings.map((b) => {
                    const selected = b.id === selectedBuildingId;
                    return (
                      <Pressable
                        key={b.id}
                        onPress={() => setSelectedBuildingId(b.id)}
                        style={[
                          styles.chip,
                          { borderColor: colors.border, backgroundColor: colors.surfaceMuted },
                          selected && { borderColor: colors.primary, backgroundColor: colors.primarySoft },
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            { color: selected ? colors.primary : colors.textSecondary },
                          ]}
                        >
                          {b.name}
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
              placeholder="e.g. A-101"
              autoCapitalize="characters"
              helperText="Enter your exact flat number registered with the society."
            />
          </>
        )}

        <TextField
          label={portal === 'admin' ? 'Provisioned Admin / Treasurer Email' : 'Email Address'}
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
        />

        {/* Password or Reset Fields */}
        {resetStage === 'confirm' && (
          <>
            <TextField
              label="6-Digit Reset Code"
              value={resetOtp}
              onChangeText={setResetOtp}
              placeholder="123456"
              keyboardType="number-pad"
              maxLength={6}
            />
            <TextField
              label={portal === 'admin' ? 'New Password (min 12 chars)' : 'New Password (min 8 chars)'}
              value={password}
              onChangeText={setPassword}
              placeholder="Enter new password"
              secureTextEntry
              secureToggle
              autoCapitalize="none"
            />
            <TextField
              label="Confirm New Password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="Re-enter password"
              secureTextEntry
              secureToggle
              autoCapitalize="none"
            />
          </>
        )}

        {resetStage === 'none' &&
          (portal === 'admin' ||
            residentTab === 'signup' ||
            (residentTab === 'login' && residentMethod === 'password')) && (
            <>
              <TextField
                label={residentTab === 'signup' ? 'Create Password (min 8 chars)' : 'Password'}
                value={password}
                onChangeText={setPassword}
                placeholder="Enter password"
                secureTextEntry
                secureToggle
                autoCapitalize="none"
              />
              {residentTab === 'signup' && (
                <TextField
                  label="Confirm Password"
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder="Confirm password"
                  secureTextEntry
                  secureToggle
                  autoCapitalize="none"
                />
              )}
            </>
          )}

        {/* Forgot / Back links */}
        {((portal === 'admin' && resetStage === 'none') ||
          (portal === 'resident' &&
            residentTab === 'login' &&
            residentMethod === 'password' &&
            resetStage === 'none')) && (
          <Pressable
            onPress={() => {
              setResetStage('request');
              setPassword('');
              setError(null);
              setInfo(null);
            }}
            style={styles.inlineLink}
          >
            <Text style={[styles.inlineLinkText, { color: colors.primary }]}>Forgot password?</Text>
          </Pressable>
        )}

        {resetStage !== 'none' && (
          <Pressable
            onPress={() => {
              setResetStage('none');
              setResetOtp('');
              setPassword('');
              setConfirmPassword('');
              setError(null);
            }}
            style={styles.inlineLink}
          >
            <Text style={[styles.inlineLinkText, { color: colors.textMuted }]}>
              ← Back to Sign In
            </Text>
          </Pressable>
        )}

        <Button
          title={submitTitle}
          onPress={handleSubmit}
          loading={submitting}
          style={{ marginTop: 4 }}
        />
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  brandHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  brandLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandWordmark: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  brandSub: {
    ...TYPOGRAPHY.micro,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  envPill: {
    borderRadius: RADII.pill,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  envText: {
    fontSize: 10,
    fontWeight: '800',
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: {
    ...TYPOGRAPHY.h1,
  },
  subheading: {
    ...TYPOGRAPHY.caption,
    marginBottom: 4,
  },
  segmentTrack: {
    flexDirection: 'row',
    borderRadius: RADII.md,
    padding: 4,
    gap: 6,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: RADII.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  segmentLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  subTabsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  pillTab: {
    flex: 1,
    minHeight: 38,
    borderRadius: RADII.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillTabText: {
    fontSize: 12,
    fontWeight: '700',
  },
  directoryBlock: {
    gap: 6,
  },
  directoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  directoryLabel: {
    ...TYPOGRAPHY.caption,
    fontWeight: '700',
  },
  refreshLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  refreshLinkText: {
    fontSize: 12,
    fontWeight: '700',
  },
  emptyDirectoryText: {
    ...TYPOGRAPHY.caption,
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
    paddingVertical: 8,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '700',
  },
  inlineLink: {
    alignSelf: 'flex-end',
    paddingVertical: 4,
  },
  inlineLinkText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
