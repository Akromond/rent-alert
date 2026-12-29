import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { forwardRef, useEffect, type ComponentRef, type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useComfort } from '@/features/comfort/store';
import { useT } from '@/i18n';
import { Icon, type IconName } from '../icons';
import { useTheme } from '../theme';
import { fonts, motion, radius, space, type as typeScale } from '../tokens';
import { Text } from './Text';

const tap = () => Haptics.selectionAsync().catch(() => {});

/** On/off switch with a 44 pt touch area and a springy knob. */
export function Switch({
  value,
  onChange,
  label,
  disabled,
}: {
  value: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  const { c } = useTheme();
  const x = useSharedValue(value ? 1 : 0);
  useEffect(() => {
    x.value = withSpring(value ? 1 : 0, motion.spring);
  }, [value, x]);
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * 20 }] }));
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled: !!disabled }}
      disabled={disabled}
      hitSlop={8}
      onPress={() => {
        tap();
        onChange(!value);
      }}
      style={{ width: 56, height: 44, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.45 : 1 }}
    >
      <View style={[styles.track, { backgroundColor: value ? c.primary : c.line }]}>
        <Animated.View style={[styles.knob, knob]} />
      </View>
    </Pressable>
  );
}

/** Row of mutually exclusive options. */
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string; accessibilityLabel?: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  const { c } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.segmented}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="radio"
            accessibilityLabel={o.accessibilityLabel ?? o.label}
            accessibilityState={{ checked: on }}
            onPress={() => {
              tap();
              onChange(o.value);
            }}
            style={[
              styles.segment,
              { backgroundColor: on ? c.ink : c.surface, borderColor: on ? c.ink : c.line },
            ]}
          >
            <Text variant="bodyStrong" style={{ color: on ? c.bg : c.ink }} numberOfLines={1}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export type FieldProps = TextInputProps & {
  label: string;
  hint?: string;
  error?: string | null;
  prefix?: string;
  suffix?: string;
  large?: boolean;
};

/** Labelled text input. Large variant is for money and codes. */
export const Field = forwardRef<ComponentRef<typeof TextInput>, FieldProps>(function Field(
  { label, hint, error, prefix, suffix, large, style, ...rest },
  ref,
) {
  const { c } = useTheme();
  const scale = useComfort((s) => s.textScale);
  const base = large ? { fontFamily: fonts.display, fontSize: 32, lineHeight: 38 } : typeScale.body;
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="label" tone="ink" style={{ fontFamily: fonts.bodySemi }}>
        {label}
      </Text>
      <View
        style={[
          large ? styles.inputLarge : styles.input,
          large
            ? { borderBottomColor: error ? c.danger : c.primary }
            : { backgroundColor: c.surface, borderColor: error ? c.danger : c.line },
        ]}
      >
        {prefix ? (
          <Text variant={large ? 'title' : 'bodyStrong'} tone="soft">
            {prefix}
          </Text>
        ) : null}
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          accessibilityHint={hint}
          placeholderTextColor={c.inkMuted}
          maxFontSizeMultiplier={1.4}
          style={[
            base,
            { color: c.ink, flex: 1, minWidth: 0, fontSize: base.fontSize * scale, paddingVertical: 0 },
            style,
          ]}
          {...rest}
        />
        {suffix ? (
          <Text variant="label" tone="soft">
            {suffix}
          </Text>
        ) : null}
      </View>
      {error ? (
        <Text variant="caption" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" tone="soft">
          {hint}
        </Text>
      ) : null}
    </View>
  );
});

/** Round 44 pt icon button. Always pass a label for screen readers. */
export function IconButton({
  icon,
  label,
  onPress,
  tone = 'surface',
  size = 44,
  color,
}: {
  icon: IconName;
  label: string;
  onPress?: () => void;
  tone?: 'surface' | 'plain' | 'primary' | 'verified' | 'outline';
  size?: number;
  color?: string;
}) {
  const { c } = useTheme();
  const bg = { surface: c.surface, plain: 'transparent', primary: c.primary, verified: c.verified, outline: 'transparent' }[tone];
  const fg = color ?? (tone === 'primary' ? c.onPrimary : tone === 'verified' ? c.onVerified : c.ink);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      onPress={() => {
        tap();
        onPress?.();
      }}
      style={({ pressed }) => [
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: tone === 'outline' ? 2 : 0,
          borderColor: c.line,
          opacity: pressed ? 0.7 : 1,
        },
        tone === 'surface' && styles.floating,
      ]}
    >
      <Icon name={icon} size={size * 0.48} color={fg} />
    </Pressable>
  );
}

/** Screen header with a back button, title and optional right-hand action. */
export function Header({
  title,
  subtitle,
  right,
  onBack,
  back = true,
}: {
  title?: string;
  subtitle?: string;
  right?: ReactNode;
  onBack?: () => void;
  back?: boolean;
}) {
  const t = useT();
  return (
    <View style={styles.header}>
      {back ? (
        <IconButton
          icon="back"
          tone="plain"
          label={t('common.back')}
          onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}
        />
      ) : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        {title ? (
          <Text variant="bodyStrong" numberOfLines={1} accessibilityRole="header">
            {title}
          </Text>
        ) : null}
        {subtitle ? (
          <Text variant="caption" tone="soft" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
    </View>
  );
}

/** Settings / menu row. */
export function Row({
  icon,
  title,
  subtitle,
  right,
  onPress,
  danger,
}: {
  icon?: IconName;
  title: string;
  subtitle?: string;
  right?: ReactNode;
  onPress?: () => void;
  danger?: boolean;
}) {
  const { c } = useTheme();
  const content = (
    <>
      {icon ? (
        <View style={[styles.rowIcon, { backgroundColor: c.surfaceSunk }]}>
          <Icon name={icon} size={22} color={danger ? c.danger : c.ink} />
        </View>
      ) : null}
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text variant="bodyStrong" tone={danger ? 'danger' : 'ink'}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="caption" tone="soft">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ?? (onPress ? <Icon name="forward" size={20} color={c.inkMuted} /> : null)}
    </>
  );
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [styles.row, { borderTopColor: c.line, opacity: pressed ? 0.7 : 1 }]}
    >
      {content}
    </Pressable>
  ) : (
    <View style={[styles.row, { borderTopColor: c.line }]}>{content}</View>
  );
}

/** Friendly empty state: what will appear here and how to get it. */
export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: IconName;
  title?: string;
  body: string;
  action?: ReactNode;
}) {
  const { c } = useTheme();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: c.surfaceSunk }]}>
        <Icon name={icon} size={30} color={c.inkSoft} />
      </View>
      {title ? (
        <Text variant="heading" center>
          {title}
        </Text>
      ) : null}
      <Text variant="body" tone="soft" center style={{ maxWidth: 320 }}>
        {body}
      </Text>
      {action}
    </View>
  );
}

/** Soft pulsing placeholder while content loads. Still when Calm motion is on. */
export function Skeleton({ width, height, radius: r = radius.md, style }: { width: number | `${number}%`; height: number; radius?: number; style?: ViewStyle }) {
  const { c } = useTheme();
  const calm = useComfort((s) => s.calmMotion);
  const o = useSharedValue(0.55);
  useEffect(() => {
    if (calm) return;
    let up = true;
    const id = setInterval(() => {
      o.value = withTiming(up ? 1 : 0.55, { duration: 700 });
      up = !up;
    }, 700);
    return () => clearInterval(id);
  }, [calm, o]);
  const a = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[{ width, height, borderRadius: r, backgroundColor: c.surfaceSunk }, a, style]} />;
}

const styles = StyleSheet.create({
  track: { width: 50, height: 30, borderRadius: 15, padding: 3 },
  knob: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    shadowColor: '#1C1915',
    shadowOpacity: 0.25,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  segmented: { flexDirection: 'row', gap: space.sm },
  segment: {
    flex: 1,
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.sm,
  },
  input: {
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1.5,
    paddingHorizontal: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  inputLarge: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm, borderBottomWidth: 2.5, paddingBottom: space.xs },
  floating: {
    shadowColor: '#1C1915',
    shadowOpacity: 0.15,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 56, paddingHorizontal: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, borderTopWidth: StyleSheet.hairlineWidth * 2, minHeight: 64 },
  rowIcon: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', gap: space.md, paddingVertical: space.xxxl, paddingHorizontal: space.xl },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
});
