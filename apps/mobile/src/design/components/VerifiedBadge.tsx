import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '../theme';
import { radius, space } from '../tokens';
import { KenteBand } from './KenteBand';
import { useT } from '@/i18n';
import { Text } from './Text';

/** "Verified landlord" seal: forest green with a kente edge. Caretakers get their own label. */
export function VerifiedBadge({ caretaker, compact }: { caretaker?: boolean; compact?: boolean }) {
  const { c } = useTheme();
  const t = useT();
  const label = caretaker ? t('listing.verifiedCaretaker') : t('listing.verifiedLandlord');
  if (compact) {
    return (
      <View accessibilityLabel={label} style={[styles.dot, { backgroundColor: c.verified }]}>
        <Check color={c.onVerified} size={10} />
      </View>
    );
  }
  return (
    <View accessibilityLabel={label} style={[styles.badge, { backgroundColor: c.verifiedWash }]}>
      <View style={styles.row}>
        <View style={[styles.dot, { backgroundColor: c.verified }]}>
          <Check color={c.onVerified} size={10} />
        </View>
        <Text variant="label" tone="verified">
          {label}
        </Text>
      </View>
      <KenteBand height={3} block={8} />
    </View>
  );
}

function Check({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 12 12">
      <Path d="M2.5 6.2 L5 8.5 L9.5 3.5" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', borderRadius: radius.sm, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2, paddingHorizontal: space.sm + 2, paddingVertical: space.xs + 2 },
  dot: { width: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
});
