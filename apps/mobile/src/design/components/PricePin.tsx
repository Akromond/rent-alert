import { formatGhs } from '@rent-alert/shared';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../theme';
import { palette, radius } from '../tokens';
import { useT } from '@/i18n';
import { Text } from './Text';

export type PinState = 'default' | 'inRadius' | 'selected' | 'seen';

/**
 * Map marker drawn as a price tag. Pins inside the user's alert radius glow Kente gold.
 * Keep this view cheap: react-native-maps snapshots it to a bitmap (tracksViewChanges=false).
 */
export function PricePin({ rentGhs, state = 'default', featured }: { rentGhs: number; state?: PinState; featured?: boolean }) {
  const { c } = useTheme();
  const t = useT();
  const bg =
    state === 'selected' ? c.ink : state === 'inRadius' ? palette.kenteGold : state === 'seen' ? c.surface : c.pin;
  const fg = state === 'selected' ? c.bg : state === 'inRadius' ? palette.charcoal : state === 'seen' ? c.inkSoft : c.onPin;
  return (
    <View style={styles.wrap} accessibilityLabel={`${formatGhs(rentGhs)} ${t('common.aMonth')}`}>
      {state === 'inRadius' && <View style={[styles.halo, { backgroundColor: palette.kenteGold }]} />}
      <View style={[styles.tag, { backgroundColor: bg, borderColor: state === 'seen' ? c.line : 'transparent' }]}>
        {featured && <View style={[styles.featured, { backgroundColor: state === 'inRadius' ? palette.laterite : palette.kenteGold }]} />}
        <Text variant="pin" style={{ color: fg }}>
          {formatGhs(rentGhs, { compact: true })}
        </Text>
      </View>
      <View style={[styles.notch, { borderTopColor: state === 'seen' ? c.line : bg }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', padding: 6 },
  halo: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 4, borderRadius: radius.pill, opacity: 0.28 },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    height: 26,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  featured: { width: 6, height: 6, borderRadius: 3 },
  notch: {
    width: 0,
    height: 0,
    marginTop: -1,
    borderLeftWidth: 5,
    borderRightWidth: 5,
    borderTopWidth: 6,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
});
