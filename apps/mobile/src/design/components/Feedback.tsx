import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { useComfort } from '@/features/comfort/store';
import { useSpeaker } from '@/features/voice';
import { useT, type TKey, type TParams } from '@/i18n';
import { Icon, type IconName } from '../icons';
import { useTheme } from '../theme';
import { radius, space } from '../tokens';
import { Text } from './Text';

// ---------------------------------------------------------------------------
// Toasts: short confirmations ("Saved", "Request sent"). Read out when Read aloud is on.
// ---------------------------------------------------------------------------
type ToastItem = { id: number; message: string; icon?: IconName; tone?: 'ink' | 'danger' };
const useToasts = create<{ items: ToastItem[] }>(() => ({ items: [] }));
let nextId = 1;

export function toast(message: string, opts: { icon?: IconName; tone?: 'ink' | 'danger' } = {}) {
  const item = { id: nextId++, message, ...opts };
  useToasts.setState((s) => ({ items: [...s.items.slice(-1), item] }));
  Haptics.notificationAsync(
    opts.tone === 'danger' ? Haptics.NotificationFeedbackType.Error : Haptics.NotificationFeedbackType.Success,
  ).catch(() => {});
  setTimeout(() => useToasts.setState((s) => ({ items: s.items.filter((i) => i.id !== item.id) })), 3600);
}

export function ToastHost() {
  const items = useToasts((s) => s.items);
  const insets = useSafeAreaInsets();
  const { c } = useTheme();
  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { paddingTop: insets.top + space.sm }]}>
      {items.map((i) => (
        <Animated.View
          key={i.id}
          entering={FadeInUp.springify().damping(18)}
          exiting={FadeOutUp.duration(200)}
          accessibilityLiveRegion="polite"
          accessibilityRole="alert"
          style={[styles.toast, { backgroundColor: i.tone === 'danger' ? c.danger : c.ink }]}
        >
          <Icon name={i.icon ?? (i.tone === 'danger' ? 'warning' : 'check')} size={20} color={c.alert} />
          <Text variant="label" style={{ color: c.bg, flex: 1 }}>
            {i.message}
          </Text>
        </Animated.View>
      ))}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Listen button: reads a sentence (or a whole place) aloud in the person's language.
// ---------------------------------------------------------------------------
function Bars({ active }: { active: boolean }) {
  const { c } = useTheme();
  const calm = useComfort((s) => s.calmMotion);
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = active && !calm ? withRepeat(withTiming(1, { duration: 450 }), -1, true) : withTiming(0);
  }, [active, calm, v]);
  const a1 = useAnimatedStyle(() => ({ transform: [{ scaleY: 0.4 + v.value * 0.6 }] }));
  const a2 = useAnimatedStyle(() => ({ transform: [{ scaleY: 1 - v.value * 0.6 }] }));
  const bar = { width: 3, height: 16, borderRadius: 2, backgroundColor: c.primary };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 16 }}>
      <Animated.View style={[bar, a1]} />
      <Animated.View style={[bar, a2]} />
      <Animated.View style={[bar, a1]} />
    </View>
  );
}

export function ListenButton({
  parts,
  label,
  compact,
}: {
  parts: { key: TKey; params?: TParams }[];
  label?: string;
  compact?: boolean;
}) {
  const t = useT();
  const { c } = useTheme();
  const { sayAll, stop, speaking } = useSpeaker();
  const text = speaking ? t('common.stop') : (label ?? t('common.listen'));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={text}
      onPress={() => (speaking ? stop() : sayAll(parts))}
      style={({ pressed }) => [
        styles.listen,
        { backgroundColor: c.alertWash, opacity: pressed ? 0.75 : 1 },
        compact && { paddingHorizontal: space.md },
      ]}
    >
      {speaking ? <Bars active /> : <Icon name="speaker" size={20} color={c.primary} />}
      {compact ? null : (
        <Text variant="label" style={{ fontFamily: 'InstrumentSans_600SemiBold' }}>
          {text}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  toast: {
    marginHorizontal: space.lg,
    marginBottom: space.sm,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  listen: {
    minHeight: 44,
    borderRadius: radius.pill,
    paddingHorizontal: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    alignSelf: 'flex-start',
  },
});
