import React, { useEffect, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Building2, CheckCircle2, Receipt, ShieldCheck } from 'lucide-react-native';
import Svg, { Circle } from 'react-native-svg';
import { useTheme } from '../../theme/ThemeContext';
import { PearlMark } from './PearlMark';

const LOADING_STEPS = [
  'Connecting residents',
  'Securing your payments',
  'Preparing your dashboard',
];

interface PearlSplash3DProps {
  onSkip?: () => void;
  staticFallback?: boolean;
}

/**
 * Lightweight 3D-style Pearl Society splash/loading screen with orbital rings,
 * specular sheen, reduced-motion/low-end static fallback, and screen-reader status.
 */
export function PearlSplash3D({ onSkip, staticFallback = false }: PearlSplash3DProps) {
  const { reduceMotion } = useTheme();
  const disableAnimation = reduceMotion || staticFallback;
  const [stepIndex, setStepIndex] = useState(0);

  const [spinValue] = useState(() => new Animated.Value(0));
  const [pulseValue] = useState(() => new Animated.Value(1));
  const [orbitValue] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const stepTimer = setInterval(() => {
      setStepIndex((prev) => (prev + 1) % LOADING_STEPS.length);
    }, 1800);
    return () => clearInterval(stepTimer);
  }, []);

  useEffect(() => {
    if (disableAnimation) {
      spinValue.setValue(0);
      pulseValue.setValue(1);
      orbitValue.setValue(0);
      return;
    }

    const spinAnim = Animated.loop(
      Animated.timing(spinValue, {
        toValue: 1,
        duration: 2400,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );

    const pulseAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseValue, {
          toValue: 1.05,
          duration: 1400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseValue, {
          toValue: 1,
          duration: 1400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    const orbitAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(orbitValue, {
          toValue: 1,
          duration: 2200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(orbitValue, {
          toValue: 0,
          duration: 2200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    spinAnim.start();
    pulseAnim.start();
    orbitAnim.start();

    return () => {
      spinAnim.stop();
      pulseAnim.stop();
      orbitAnim.stop();
    };
  }, [disableAnimation, orbitValue, pulseValue, spinValue]);

  const spinInterpolate = spinValue.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const floatY = orbitValue.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -7],
  });

  return (
    <LinearGradient
      colors={['#2c5646', '#1d3a33', '#142a25']}
      locations={[0, 0.45, 1]}
      style={styles.container}
    >
      {/* Top pill header matching web PearlLoadingScreen */}
      <View style={styles.headerPill}>
        <View style={styles.brandRow}>
          <PearlMark size={30} />
          <Text style={styles.wordmark} accessibilityRole="header">
            PEARL <Text style={styles.wordmarkGold}>SOCIETY</Text>
          </Text>
        </View>
        <Text style={styles.tagline}>Secure and organised</Text>
      </View>

      {/* Center 3D Pearl Orbit Stage */}
      <View style={styles.stageWrap}>
        <View style={styles.orbitStage} accessible accessibilityLabel="Pearl Society 3D emblem">
          {/* Outer orbital rings */}
          <View style={[styles.orbitRing, styles.orbitOuter]} />
          <View style={[styles.orbitRing, styles.orbitMid]} />
          <View style={styles.glowDisc} />

          {/* Floating 3D-style Pearl Emblem */}
          <Animated.View
            style={[
              styles.centerCrest,
              !disableAnimation && {
                transform: [{ scale: pulseValue }, { translateY: floatY }],
              },
            ]}
          >
            <View style={styles.pearlSphereBackdrop}>
              <PearlMark size={92} />
            </View>
          </Animated.View>

          {/* Corner Feature Tiles */}
          <View style={[styles.featureTile, styles.tileTopLeft]}>
            <ShieldCheck size={18} color="#d9c9a0" />
          </View>
          <View style={[styles.featureTile, styles.tileTopRight]}>
            <Receipt size={18} color="#d9c9a0" />
          </View>
          <View style={[styles.featureTile, styles.tileBottomLeft]}>
            <Building2 size={18} color="#d9c9a0" />
          </View>
          <View style={[styles.featureTile, styles.tileBottomRight]}>
            <CheckCircle2 size={18} color="#d9c9a0" />
          </View>
        </View>

        <View style={styles.copyBlock}>
          <Text style={styles.headline}>A more organised society</Text>
          <Text style={styles.subheadline}>Getting your society ready…</Text>
        </View>

        {/* Status Pill with Rotating Arc Ring */}
        <View
          style={styles.statusPill}
          accessible
          accessibilityRole="progressbar"
          accessibilityLiveRegion="polite"
          accessibilityLabel={`Loading Pearl Society: ${LOADING_STEPS[stepIndex]}`}
        >
          <View style={styles.ringBox}>
            <Animated.View
              style={[
                styles.ringSpinner,
                !disableAnimation && { transform: [{ rotate: spinInterpolate }] },
              ]}
            >
              <Svg width={32} height={32} viewBox="0 0 36 36">
                <Circle
                  cx="18"
                  cy="18"
                  r="15"
                  fill="none"
                  stroke="rgba(255,255,255,0.16)"
                  strokeWidth="2"
                />
                <Circle
                  cx="18"
                  cy="18"
                  r="15"
                  fill="none"
                  stroke="#d9c9a0"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeDasharray="24 72"
                />
              </Svg>
            </Animated.View>
          </View>
          <Text style={styles.statusText}>{LOADING_STEPS[stepIndex]}</Text>
        </View>

        {onSkip && (
          <Pressable
            onPress={onSkip}
            accessibilityRole="button"
            accessibilityLabel="Skip loading animation"
            style={({ pressed }) => [styles.skipBtn, pressed && { opacity: 0.7 }]}
          >
            <Text style={styles.skipText}>Continue</Text>
          </Pressable>
        )}
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 48,
    paddingBottom: 32,
    justifyContent: 'space-between',
  },
  headerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    backgroundColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  wordmark: {
    color: '#f3eee2',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 2,
  },
  wordmarkGold: {
    color: '#d9c9a0',
  },
  tagline: {
    color: 'rgba(243,238,226,0.78)',
    fontSize: 11,
    fontWeight: '600',
  },
  stageWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
  },
  orbitStage: {
    width: 240,
    height: 240,
    borderRadius: 36,
    backgroundColor: '#17322a',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(253,251,246,0.14)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.35,
    shadowRadius: 24,
    elevation: 10,
  },
  orbitRing: {
    position: 'absolute',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(217,201,160,0.22)',
  },
  orbitOuter: {
    width: 204,
    height: 204,
  },
  orbitMid: {
    width: 152,
    height: 152,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  glowDisc: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(217,201,160,0.12)',
  },
  centerCrest: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pearlSphereBackdrop: {
    padding: 12,
    borderRadius: 32,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  featureTile: {
    position: 'absolute',
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(20,42,37,0.88)',
    borderWidth: 1,
    borderColor: 'rgba(217,201,160,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileTopLeft: { top: 18, left: 18 },
  tileTopRight: { top: 18, right: 18 },
  tileBottomLeft: { bottom: 18, left: 18 },
  tileBottomRight: { bottom: 18, right: 18 },
  copyBlock: {
    alignItems: 'center',
    gap: 6,
  },
  headline: {
    color: '#fdfbf6',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  subheadline: {
    color: 'rgba(243,238,226,0.78)',
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 999,
    paddingVertical: 10,
    paddingHorizontal: 18,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  ringBox: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringSpinner: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusText: {
    color: '#f3eee2',
    fontSize: 13,
    fontWeight: '600',
  },
  skipBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  skipText: {
    color: '#d9c9a0',
    fontSize: 13,
    fontWeight: '700',
  },
});
