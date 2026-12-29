import { useId } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Mask, Path, Rect, Stop } from 'react-native-svg';
import { useTheme } from '../theme';
import { palette, space } from '../tokens';
import { Text } from './Text';

/**
 * Rent Alert mark: a home with a kente-gold notification badge cut into its roof corner
 * ("a home is calling you") and a warm, lit doorway.
 * Geometry is identical to brand/svg/rent-alert-mark.svg (512 box). Keep them in sync.
 */
const HOUSE = 'M92 250 L248 110 L404 250 L404 440 L92 440 Z';
const DOOR = 'M206 468 L206 372 A42 42 0 0 1 290 372 L290 468 Z';
const BADGE = { cx: 372, cy: 168, r: 62, gap: 84 };
/** Badge on light grounds and the lit-door gradient (see brand/README.md). */
const GOLD_ON_LIGHT = '#E0981C';
const DOOR_TOP = '#F7C55B';

type Variant = 'auto' | 'light' | 'dark';

export function LogoMark({
  size = 40,
  mono,
  variant = 'auto',
}: {
  size?: number;
  /** One-colour version (door and badge gap are knocked out). */
  mono?: string;
  /** 'light' = for light grounds, 'dark' = for dark grounds, 'auto' follows the theme. */
  variant?: Variant;
}) {
  const { scheme } = useTheme();
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const onDark = variant === 'dark' || (variant === 'auto' && scheme === 'dark');
  const house = mono ?? (onDark ? palette.shea : palette.laterite);
  const badge = mono ?? (onDark ? palette.kenteGold : GOLD_ON_LIGHT);

  return (
    <Svg width={size} height={size} viewBox="0 0 512 512" accessibilityLabel="Rent Alert">
      <Defs>
        <Mask id={`${id}-m`} maskUnits="userSpaceOnUse" x={-64} y={-64} width={640} height={640}>
          <Rect x={-64} y={-64} width={640} height={640} fill="#fff" />
          <Circle cx={BADGE.cx} cy={BADGE.cy} r={BADGE.gap} fill="#000" />
          {mono ? <Path d={DOOR} fill="#000" /> : null}
        </Mask>
        <LinearGradient id={`${id}-d`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={DOOR_TOP} />
          <Stop offset="1" stopColor={GOLD_ON_LIGHT} />
        </LinearGradient>
      </Defs>
      <G transform="translate(7 -19)">
        <G mask={`url(#${id}-m)`}>
          <Path d={HOUSE} fill={house} stroke={house} strokeWidth={56} strokeLinejoin="round" />
          {mono ? null : <Path d={DOOR} fill={`url(#${id}-d)`} />}
        </G>
        <Circle cx={BADGE.cx} cy={BADGE.cy} r={BADGE.r} fill={badge} />
      </G>
    </Svg>
  );
}

export function Wordmark({ size = 22, variant = 'auto' }: { size?: number; variant?: Variant }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <LogoMark size={size * 1.7} variant={variant} />
      <Text variant="title" style={{ fontSize: size, lineHeight: size * 1.1, letterSpacing: -0.02 * size }}>
        Rent Alert
      </Text>
    </View>
  );
}
