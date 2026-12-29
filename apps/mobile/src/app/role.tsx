import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Header, Icon, Text, radius, space, useTheme, type IconName } from '@/design';
import { useT, type TKey } from '@/i18n';

function Choice({ icon, title, body, onPress, delay, highlight }: { icon: IconName; title: TKey; body: TKey; onPress: () => void; delay: number; highlight?: boolean }) {
  const { c } = useTheme();
  const t = useT();
  return (
    <Animated.View entering={FadeInDown.delay(delay).springify().damping(18)}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t(title)}. ${t(body)}`}
        onPress={onPress}
        style={({ pressed }) => [
          styles.card,
          { backgroundColor: c.surface, borderColor: highlight ? c.primary : c.line, opacity: pressed ? 0.85 : 1 },
        ]}
      >
        <View style={[styles.icon, { backgroundColor: c.primaryWash }]}>
          <Icon name={icon} size={30} color={c.primary} />
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text variant="title">{t(title)}</Text>
          <Text tone="soft">{t(body)}</Text>
        </View>
        <Icon name="forward" color={c.inkMuted} />
      </Pressable>
    </Animated.View>
  );
}

export default function Role() {
  const { pick } = useLocalSearchParams<{ pick?: string }>();
  const { c } = useTheme();
  const t = useT();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <Header />
      <View style={{ padding: space.gutter, gap: space.lg }}>
        <Text variant="hero" accessibilityRole="header">
          {t('onboarding.roleTitle')}
        </Text>
        <Choice icon="search" title="onboarding.roleLooking" body="onboarding.roleLookingBody" delay={60} onPress={() => router.push('/permissions')} highlight={pick !== 'landlord'} />
        <Choice
          icon="house"
          title="onboarding.roleLandlord"
          body="onboarding.roleLandlordBody"
          delay={140}
          highlight={pick === 'landlord'}
          onPress={() => router.push({ pathname: '/sign-in/phone', params: { next: 'landlord' } })}
        />
        <Text variant="caption" tone="soft" center>
          {t('onboarding.switchLater')}
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 2, padding: space.lg, flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 104 },
  icon: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});
