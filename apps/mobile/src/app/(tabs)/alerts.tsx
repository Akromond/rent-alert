import { formatDistance } from '@rent-alert/shared';
import { useQuery } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { FlatList, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, EmptyState, IconButton, ListingCard, Text, radius, space, useTheme } from '@/design';
import { AreaList } from '@/features/alerts/AreaList';
import { useAlertInbox, useAlertPrefs, useSaveAlertPrefs } from '@/features/alerts/hooks';
import { hasBackground, requestBackground } from '@/features/location';
import { storageUrl } from '@/lib/supabase';
import { useT } from '@/i18n';

function ago(iso: string, t: ReturnType<typeof useT>) {
  const d = new Date(iso);
  const days = Math.floor((Date.now() - d.getTime()) / 86_400_000);
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (days === 0) return `${t('common.today')} ${time}`;
  if (days === 1) return `${t('common.yesterday')} ${time}`;
  return d.toLocaleDateString([], { day: 'numeric', month: 'short' });
}

export default function Alerts() {
  const { c } = useTheme();
  const t = useT();
  const inbox = useAlertInbox();
  const prefs = useAlertPrefs();
  const save = useSaveAlertPrefs();
  const bg = useQuery({ queryKey: ['bg-permission'], queryFn: hasBackground });

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <FlatList
        data={inbox.data ?? []}
        keyExtractor={(e) => e.id}
        contentContainerStyle={{ padding: space.gutter, gap: space.lg, paddingBottom: space.xxl }}
        refreshing={inbox.isRefetching}
        onRefresh={() => void inbox.refetch()}
        ListHeaderComponent={
          <View style={{ gap: space.lg }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text variant="hero" style={{ flex: 1 }} accessibilityRole="header">
                {t('alerts.title')}
              </Text>
              <IconButton icon="gear" label={t('alerts.settings')} onPress={() => router.push('/settings/alerts')} />
            </View>
            {prefs.data && !prefs.data.enabled ? (
              <View style={{ backgroundColor: c.surfaceSunk, borderRadius: radius.md, padding: space.lg, gap: space.md }}>
                <Text>{t('alerts.off')}</Text>
                <Button label={t('alerts.turnOn')} onPress={() => save.mutate({ ...prefs.data!, enabled: true })} />
              </View>
            ) : bg.data === false ? (
              <View style={{ backgroundColor: c.alertWash, borderRadius: radius.md, padding: space.lg, gap: space.md }}>
                <Text>{t('alerts.needAlways')}</Text>
                <Button
                  variant="alert"
                  label={t('alerts.fixPermission')}
                  onPress={async () => {
                    if (!(await requestBackground())) await Linking.openSettings();
                    void bg.refetch();
                  }}
                />
              </View>
            ) : null}
            <AreaList />
            {(inbox.data ?? []).length ? (
              <Text variant="title" accessibilityRole="header" style={{ marginTop: space.md }}>
                {t('alerts.passedTitle')}
              </Text>
            ) : null}
          </View>
        }
        ListEmptyComponent={inbox.isLoading ? undefined : <EmptyState icon="bell" body={t('alerts.empty')} />}
        renderItem={({ item, index }) => {
          const l = item.listing!;
          return (
            <Animated.View entering={FadeInDown.delay(index * 40).springify().damping(18)} style={{ gap: space.xs }}>
              <Text variant="overline" tone={item.opened_at ? 'soft' : 'primary'}>
                {t('alerts.passed', { time: ago(item.fired_at, t) })}
                {item.distance_m != null ? ` · ${formatDistance(item.distance_m)}` : ''}
              </Text>
              <ListingCard
                layout="compact"
                listing={{
                  id: l.id,
                  rentGhs: Number(l.rent_ghs),
                  advanceMonths: l.advance_months,
                  type: l.type,
                  bedrooms: l.bedrooms,
                  town: l.town,
                  photoUrl: storageUrl(l.cover_photo_path, { width: 240 }),
                }}
                onPress={() => router.push(`/listing/${l.id}`)}
              />
            </Animated.View>
          );
        }}
      />
    </SafeAreaView>
  );
}
