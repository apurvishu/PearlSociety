export type ThemeMode = 'light' | 'dark';

export interface ColorPalette {
  mode: ThemeMode;
  background: string;
  surface: string;
  surfaceMuted: string;
  surfaceElevated: string;
  border: string;
  borderStrong: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  primaryDark: string;
  primarySoft: string;
  onPrimary: string;
  accentGold: string;
  accentSage: string;
  pearl: string;
  ivory: string;
  forestDeep: string;
  forestMid: string;
  success: string;
  successBg: string;
  successBorder: string;
  warning: string;
  warningBg: string;
  warningBorder: string;
  danger: string;
  dangerBg: string;
  dangerBorder: string;
  info: string;
  infoBg: string;
  infoBorder: string;
}

export const LIGHT_PALETTE: ColorPalette = {
  mode: 'light',
  background: '#f6f4ee',
  surface: '#ffffff',
  surfaceMuted: '#f2efe7',
  surfaceElevated: '#fdfbf6',
  border: '#e2ddd0',
  borderStrong: '#cfc7b4',
  text: '#14241f',
  textSecondary: '#2d473e',
  textMuted: '#5b7269',
  primary: '#2f5b4d',
  primaryDark: '#1d3a33',
  primarySoft: '#e5efe9',
  onPrimary: '#fdfbf6',
  accentGold: '#d9c9a0',
  accentSage: '#8fa58a',
  pearl: '#fdfbf6',
  ivory: '#f3eee2',
  forestDeep: '#142a25',
  forestMid: '#1d3a33',
  success: '#15803d',
  successBg: '#ecfdf5',
  successBorder: '#a7f3d0',
  warning: '#b45309',
  warningBg: '#fffbeb',
  warningBorder: '#fde68a',
  danger: '#be123c',
  dangerBg: '#fff1f2',
  dangerBorder: '#fecdd3',
  info: '#0369a1',
  infoBg: '#f0f9ff',
  infoBorder: '#bae6fd',
};

export const DARK_PALETTE: ColorPalette = {
  mode: 'dark',
  background: '#0c1714',
  surface: '#13231e',
  surfaceMuted: '#192d27',
  surfaceElevated: '#1d352d',
  border: '#264139',
  borderStrong: '#34584e',
  text: '#f3eee2',
  textSecondary: '#cdd8d3',
  textMuted: '#8da59c',
  primary: '#3f7864',
  primaryDark: '#264b3e',
  primarySoft: '#1b352c',
  onPrimary: '#fdfbf6',
  accentGold: '#d9c9a0',
  accentSage: '#8fa58a',
  pearl: '#fdfbf6',
  ivory: '#f3eee2',
  forestDeep: '#0d1d18',
  forestMid: '#142a25',
  success: '#4ade80',
  successBg: '#0f2b1e',
  successBorder: '#1f5137',
  warning: '#fbbf24',
  warningBg: '#2a200d',
  warningBorder: '#574115',
  danger: '#fb7185',
  dangerBg: '#2e1219',
  dangerBorder: '#5f2130',
  info: '#38bdf8',
  infoBg: '#0f2533',
  infoBorder: '#1d4966',
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const RADII = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  pill: 999,
} as const;

export const TYPOGRAPHY = {
  hero: { fontSize: 26, fontWeight: '800' as const, letterSpacing: -0.5 },
  h1: { fontSize: 22, fontWeight: '800' as const, letterSpacing: -0.4 },
  h2: { fontSize: 18, fontWeight: '700' as const, letterSpacing: -0.2 },
  h3: { fontSize: 15, fontWeight: '700' as const },
  body: { fontSize: 14, fontWeight: '400' as const, lineHeight: 20 },
  bodyStrong: { fontSize: 14, fontWeight: '600' as const, lineHeight: 20 },
  caption: { fontSize: 12, fontWeight: '500' as const, lineHeight: 16 },
  micro: { fontSize: 11, fontWeight: '600' as const, lineHeight: 14 },
} as const;
