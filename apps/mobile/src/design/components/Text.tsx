import { Text as RNText, type TextProps as RNTextProps } from 'react-native';
import { useComfort } from '@/features/comfort/store';
import { useTheme } from '../theme';
import { type as typeScale, type ThemeColors, type TypeVariant } from '../tokens';

export type Tone = 'ink' | 'soft' | 'muted' | 'primary' | 'onPrimary' | 'verified' | 'danger' | 'onAlert';

const toneKey: Record<Tone, keyof ThemeColors> = {
  ink: 'ink',
  soft: 'inkSoft',
  muted: 'inkMuted',
  primary: 'primary',
  onPrimary: 'onPrimary',
  verified: 'verified',
  danger: 'danger',
  onAlert: 'onAlert',
};

export type TextProps = RNTextProps & { variant?: TypeVariant; tone?: Tone; center?: boolean };

/**
 * All app text. Sizes follow the in-app Comfort text size on top of the phone's own
 * font-size setting, so older eyes get large type everywhere without layout surprises.
 */
export function Text({ variant = 'body', tone = 'ink', center, style, ...rest }: TextProps) {
  const { c } = useTheme();
  const scale = useComfort((s) => s.textScale);
  const base = typeScale[variant];
  const scaled = scale === 1 ? null : { fontSize: base.fontSize * scale, lineHeight: base.lineHeight * scale };
  return (
    <RNText
      maxFontSizeMultiplier={scale > 1 ? 1.4 : 1.6}
      {...rest}
      style={[base, scaled, { color: c[toneKey[tone]] }, center && { textAlign: 'center' }, style]}
    />
  );
}
