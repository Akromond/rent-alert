import { Tabs } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, Text, motion, space, useTheme, type IconName } from '@/design';
import { useProfile } from '@/features/auth';
import { useUnreadCount } from '@/features/chat/api';
import { useComfort } from '@/features/comfort/store';
import { useT, type TKey } from '@/i18n';

type TabDef = { name: string; label: TKey; icon: IconName; also?: string[] };

const TENANT: TabDef[] = [
  { name: 'home', label: 'tabs.explore', icon: 'radar', also: ['map'] },
  { name: 'saved', label: 'tabs.saved', icon: 'heart' },
  { name: 'alerts', label: 'tabs.alerts', icon: 'bell' },
  { name: 'messages', label: 'tabs.messages', icon: 'chat' },
  { name: 'profile', label: 'tabs.profile', icon: 'user' },
];
const LANDLORD: TabDef[] = [
  { name: 'dashboard', label: 'tabs.dashboard', icon: 'house' },
  { name: 'places', label: 'tabs.listings', icon: 'list' },
  { name: 'messages', label: 'tabs.messages', icon: 'chat' },
  { name: 'profile', label: 'tabs.profile', icon: 'user' },
];
const ALL = ['home', 'map', 'saved', 'alerts', 'messages', 'profile', 'dashboard', 'places'];

function TabButton({ def, focused, onPress, badge }: { def: TabDef; focused: boolean; onPress: () => void; badge?: number }) {
  const { c } = useTheme();
  const t = useT();
  const simple = useComfort((s) => s.simpleView);
  const bar = useAnimatedStyle(() => ({ transform: [{ scaleX: withSpring(focused ? 1 : 0, motion.spring) }] }));
  const color = focused ? c.primary : c.inkSoft;
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={badge ? `${t(def.label)}, ${badge}` : t(def.label)}
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onPress();
      }}
      style={styles.tab}
    >
      <Animated.View style={[styles.indicator, { backgroundColor: c.primary }, bar]} />
      <View>
        <Icon name={def.icon} size={simple ? 30 : 26} color={color} strokeWidth={focused ? 2.1 : 1.8} />
        {badge ? (
          <View style={[styles.badge, { backgroundColor: c.alert }]}>
            <Text variant="overline" style={{ color: c.onAlert, letterSpacing: 0 }}>
              {badge > 9 ? '9+' : String(badge)}
            </Text>
          </View>
        ) : null}
      </View>
      <Text variant={simple ? 'label' : 'caption'} style={{ color, fontFamily: focused ? 'InstrumentSans_600SemiBold' : 'InstrumentSans_500Medium' }} numberOfLines={1}>
        {t(def.label)}
      </Text>
    </Pressable>
  );
}

export default function TabsLayout() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { data: profile } = useProfile();
  const unread = useUnreadCount();
  const landlord = profile?.active_mode === 'landlord';
  const visible = landlord ? LANDLORD : TENANT;

  return (
    <Tabs
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.bg }, animation: 'shift' }}
      tabBar={({ state, navigateToTab }) => {
        const current = state.routes[state.index]?.name ?? '';
        return (
          <View style={[styles.bar, { backgroundColor: c.surface, borderTopColor: c.line, paddingBottom: Math.max(insets.bottom, space.sm) }]} accessibilityRole="tablist">
            {visible.map((def) => (
              <TabButton
                key={def.name}
                def={def}
                focused={current === def.name || !!def.also?.includes(current)}
                badge={def.name === 'messages' ? unread : undefined}
                onPress={() => {
                  const route = state.routes.find((r) => r.name === def.name);
                  if (route) navigateToTab(route.key);
                }}
              />
            ))}
          </View>
        );
      }}
    >
      {ALL.map((name) => (
        <Tabs.Screen key={name} name={name} />
      ))}
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth * 2, paddingTop: space.sm },
  tab: { flex: 1, alignItems: 'center', gap: 3, minHeight: 52, justifyContent: 'center' },
  indicator: { position: 'absolute', top: -space.sm, width: 26, height: 3, borderRadius: 2 },
  badge: { position: 'absolute', right: -10, top: -4, minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
});
