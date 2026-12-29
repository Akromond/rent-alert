import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type PressableProps, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useTheme } from '../theme';
import { motion, radius, space } from '../tokens';
import { Text } from './Text';

type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'alert' | 'verified';
type Size = 'sm' | 'md' | 'lg';

const HEIGHT: Record<Size, number> = { sm: 36, md: 48, lg: 56 };

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type ButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  label: string;
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  leading?: ReactNode;
  trailing?: ReactNode;
  block?: boolean;
  style?: ViewStyle;
  haptic?: boolean;
};

export function Button({
  label,
  variant = 'primary',
  size = 'md',
  loading,
  leading,
  trailing,
  block,
  style,
  disabled,
  haptic = true,
  onPress,
  ...rest
}: ButtonProps) {
  const { c } = useTheme();
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const palette: Record<Variant, { bg: string; fg: string; border?: string }> = {
    primary: { bg: c.primary, fg: c.onPrimary },
    secondary: { bg: c.surfaceSunk, fg: c.ink },
    outline: { bg: 'transparent', fg: c.ink, border: c.line },
    ghost: { bg: 'transparent', fg: c.primary },
    alert: { bg: c.alert, fg: c.onAlert },
    verified: { bg: c.verified, fg: c.onVerified },
  };
  const p = palette[variant];
  const isDisabled = disabled || loading;

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
      disabled={isDisabled}
      onPressIn={() => scale.set(withSpring(motion.pressScale, motion.spring))}
      onPressOut={() => scale.set(withSpring(1, motion.spring))}
      onPress={(e) => {
        if (haptic) Haptics.selectionAsync().catch(() => {});
        onPress?.(e);
      }}
      style={[
        styles.base,
        {
          height: HEIGHT[size],
          paddingHorizontal: size === 'sm' ? space.md : space.xl,
          backgroundColor: p.bg,
          borderColor: p.border ?? 'transparent',
          borderWidth: p.border ? StyleSheet.hairlineWidth * 2 : 0,
          opacity: isDisabled && !loading ? 0.45 : 1,
          alignSelf: block ? 'stretch' : 'flex-start',
        },
        animated,
        style,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={p.fg} />
      ) : (
        <View style={styles.row}>
          {leading}
          <Text variant={size === 'sm' ? 'label' : 'bodyStrong'} style={{ color: p.fg }} numberOfLines={1}>
            {label}
          </Text>
          {trailing}
        </View>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
