import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useTheme } from '../theme';
import { radius, space } from '../tokens';
import { Text } from './Text';

/** Filter / tag chip. Selected chips invert to ink so they read clearly on a busy map. */
export function Chip({
  label,
  selected,
  onPress,
  leading,
  tone = 'neutral',
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  leading?: ReactNode;
  tone?: 'neutral' | 'alert' | 'verified';
}) {
  const { c } = useTheme();
  const bg = selected ? c.ink : tone === 'alert' ? c.alertWash : tone === 'verified' ? c.verifiedWash : c.surface;
  const fg = selected ? c.bg : tone === 'verified' ? c.verified : c.ink;
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={onPress ? { selected: !!selected } : undefined}
      disabled={!onPress}
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onPress?.();
      }}
      style={[styles.chip, { backgroundColor: bg, borderColor: selected ? c.ink : c.line }]}
    >
      {leading}
      <Text variant="label" style={{ color: fg }}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    height: 34,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
});
