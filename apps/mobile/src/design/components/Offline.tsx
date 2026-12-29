import { onlineManager } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT } from '@/i18n';
import { Icon } from '../icons';
import { useTheme } from '../theme';
import { radius, space } from '../tokens';
import { Text } from './Text';

/** A calm strip at the top when the phone has no internet. Saved results still show. */
export function OfflineBanner() {
  const online = useSyncExternalStore(
    (cb) => onlineManager.subscribe(cb),
    () => onlineManager.isOnline(),
  );
  const { c } = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  if (online) return null;
  return (
    <Animated.View
      entering={FadeInUp}
      exiting={FadeOutUp}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={{ position: 'absolute', top: insets.top + space.xs, left: space.lg, right: space.lg }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: c.ink, borderRadius: radius.md, paddingHorizontal: space.lg, paddingVertical: space.sm }}>
        <Icon name="warning" size={18} color={c.alert} />
        <Text variant="caption" style={{ color: c.bg, flex: 1 }}>
          {t('common.offline')}
        </Text>
      </View>
    </Animated.View>
  );
}
