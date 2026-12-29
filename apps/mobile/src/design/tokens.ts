/**
 * "Clay & Kente": Rent Alert design tokens.
 *
 * Laterite (the red earth of Ghanaian roads) is the brand colour, Kente gold marks
 * anything alert-related, forest green means verified/trusted. Light mode sits on warm
 * Shea instead of sterile white; dark mode on Indigo Night instead of pure black.
 *
 * Contrast notes (WCAG): white on laterite #B84F2A ≈ 5.0:1; ink on gold ≈ 10:1;
 * white on forest ≈ 10:1; inkSoft on bg ≈ 7:1. inkMuted is for non-essential text only.
 */

export const palette = {
  laterite: '#B84F2A',
  lateritePressed: '#9C4123',
  lateriteBright: '#E07A4F',
  lateriteWash: '#F3DDD2',
  kenteGold: '#F2B33D',
  kenteGoldDeep: '#C98A12',
  kenteGoldWash: '#FBEBC8',
  forest: '#1E4A3B',
  forestBright: '#5FB08E',
  forestWash: '#DCE8E1',
  indigoNight: '#161C2E',
  indigoDeep: '#0F1422',
  indigoRaised: '#1F2640',
  indigoLine: '#2C3452',
  shea: '#F7F2EA',
  sheaRaised: '#FFFDF9',
  sheaSunk: '#EFE7DA',
  sheaLine: '#E2D7C5',
  charcoal: '#1C1915',
  charcoalSoft: '#5B5248',
  charcoalMuted: '#8A7F72',
  bone: '#F4EEE4',
  crimson: '#A8233A',
  crimsonBright: '#F07A8C',
  white: '#FFFFFF',
} as const;

export type ColorScheme = 'light' | 'dark';

export type ThemeColors = {
  bg: string;
  surface: string;
  surfaceSunk: string;
  line: string;
  ink: string;
  inkSoft: string;
  inkMuted: string;
  primary: string;
  primaryPressed: string;
  onPrimary: string;
  primaryWash: string;
  alert: string;
  onAlert: string;
  alertWash: string;
  verified: string;
  onVerified: string;
  verifiedWash: string;
  danger: string;
  scrim: string;
  pin: string;
  onPin: string;
};

export const colors: Record<ColorScheme, ThemeColors> = {
  light: {
    bg: palette.shea,
    surface: palette.sheaRaised,
    surfaceSunk: palette.sheaSunk,
    line: palette.sheaLine,
    ink: palette.charcoal,
    inkSoft: palette.charcoalSoft,
    inkMuted: palette.charcoalMuted,
    primary: palette.laterite,
    primaryPressed: palette.lateritePressed,
    onPrimary: palette.white,
    primaryWash: palette.lateriteWash,
    alert: palette.kenteGold,
    onAlert: palette.charcoal,
    alertWash: palette.kenteGoldWash,
    verified: palette.forest,
    onVerified: palette.white,
    verifiedWash: palette.forestWash,
    danger: palette.crimson,
    scrim: 'rgba(28, 25, 21, 0.45)',
    pin: palette.laterite,
    onPin: palette.white,
  },
  dark: {
    bg: palette.indigoNight,
    surface: palette.indigoRaised,
    surfaceSunk: palette.indigoDeep,
    line: palette.indigoLine,
    ink: palette.bone,
    inkSoft: '#B9B2A6',
    inkMuted: '#8A8579',
    primary: palette.lateriteBright,
    primaryPressed: '#C86A43',
    onPrimary: palette.indigoNight,
    primaryWash: '#3A2620',
    alert: palette.kenteGold,
    onAlert: palette.charcoal,
    alertWash: '#3A3020',
    verified: palette.forestBright,
    onVerified: palette.indigoNight,
    verifiedWash: '#1D3A31',
    danger: palette.crimsonBright,
    scrim: 'rgba(8, 10, 18, 0.6)',
    pin: palette.lateriteBright,
    onPin: palette.indigoNight,
  },
};

/** Kente band stripe sequence, used sparingly (verified badge, alerts, onboarding). */
export const kenteStripe = [
  palette.kenteGold,
  palette.forest,
  palette.kenteGold,
  palette.laterite,
  palette.charcoal,
  palette.kenteGold,
  palette.forest,
] as const;

export const space = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
  gutter: 20,
} as const;

export const radius = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 18,
  xl: 28,
  pill: 999,
} as const;

export const fonts = {
  display: 'BricolageGrotesque_700Bold',
  displayHeavy: 'BricolageGrotesque_800ExtraBold',
  displaySemi: 'BricolageGrotesque_600SemiBold',
  body: 'InstrumentSans_400Regular',
  bodyMedium: 'InstrumentSans_500Medium',
  bodySemi: 'InstrumentSans_600SemiBold',
  bodyBold: 'InstrumentSans_700Bold',
} as const;

type TextStyleToken = {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing?: number;
  textTransform?: 'uppercase';
  fontVariant?: ('tabular-nums' | 'lining-nums')[];
};

export const type = {
  hero: { fontFamily: fonts.displayHeavy, fontSize: 40, lineHeight: 42, letterSpacing: -1.2 },
  price: { fontFamily: fonts.display, fontSize: 34, lineHeight: 38, letterSpacing: -0.8, fontVariant: ['tabular-nums'] },
  title: { fontFamily: fonts.display, fontSize: 24, lineHeight: 28, letterSpacing: -0.4 },
  heading: { fontFamily: fonts.displaySemi, fontSize: 18, lineHeight: 23, letterSpacing: -0.2 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23 },
  bodyStrong: { fontFamily: fonts.bodySemi, fontSize: 16, lineHeight: 23 },
  label: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 18 },
  caption: { fontFamily: fonts.body, fontSize: 13, lineHeight: 17 },
  overline: { fontFamily: fonts.bodySemi, fontSize: 11, lineHeight: 14, letterSpacing: 1.2, textTransform: 'uppercase' },
  pin: { fontFamily: fonts.display, fontSize: 13, lineHeight: 16, letterSpacing: -0.1, fontVariant: ['tabular-nums'] },
} as const satisfies Record<string, TextStyleToken>;

export type TypeVariant = keyof typeof type;

export const motion = {
  spring: { damping: 18, stiffness: 220, mass: 0.9 },
  springSoft: { damping: 22, stiffness: 140, mass: 1 },
  pressScale: 0.97,
  radarPeriodMs: 2600,
} as const;
