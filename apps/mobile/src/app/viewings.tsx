import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { FlatList, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, EmptyState, Header, ListingCard, Text, radius, space, toast, useTheme } from '@/design';
import { useAuth } from '@/features/auth';
import { setViewingStatus, useViewings, type Viewing } from '@/features/chat/api';
import { storageUrl } from '@/lib/supabase';
import { useT, type TKey } from '@/i18n';

export default function Viewings() {
  const { c } = useTheme();
  const t = useT();
  const qc = useQueryClient();
  const uid = useAuth((s) => s.session?.user.id);
  const viewings = useViewings();

  const act = async (v: Viewing, status: Viewing['status']) => {
    try {
      await setViewingStatus(v.id, status);
      void qc.invalidateQueries({ queryKey: ['viewings'] });
    } catch {
      toast(t('common.somethingWrong'), { tone: 'danger' });
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title={t('viewing.upcoming')} />
      <FlatList
        data={viewings.data ?? []}
        keyExtractor={(v) => v.id}
        contentContainerStyle={{ padding: space.gutter, gap: space.lg }}
        ListEmptyComponent={viewings.isLoading ? undefined : <EmptyState icon="calendar" body={t('viewing.none')} />}
        renderItem={({ item, index }) => {
          const landlord = item.landlord_id === uid;
          const d = new Date(item.proposed_for);
          return (
            <Animated.View entering={FadeInDown.delay(index * 50)} style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: c.line, padding: space.lg, gap: space.md }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text variant="heading">{t('viewing.on', { day: d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' }), time: d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) })}</Text>
                <Text variant="overline" tone={item.status === 'confirmed' ? 'verified' : 'soft'}>
                  {t(`viewing.status.${item.status}` as TKey)}
                </Text>
              </View>
              {item.listing ? (
                <ListingCard
                  layout="compact"
                  listing={{
                    id: item.listing.id,
                    rentGhs: Number(item.listing.rent_ghs),
                    advanceMonths: 12,
                    type: item.listing.type as never,
                    bedrooms: item.listing.bedrooms,
                    town: item.listing.town,
                    photoUrl: storageUrl(item.listing.cover_photo_path, { width: 240 }),
                  }}
                  onPress={() => router.push(`/listing/${item.listing!.id}`)}
                />
              ) : null}
              {item.note ? <Text tone="soft">{item.note}</Text> : null}
              {item.status === 'requested' && landlord ? (
                <View style={{ flexDirection: 'row', gap: space.sm }}>
                  <Button style={{ flex: 1 }} variant="verified" label={t('viewing.confirm')} onPress={() => void act(item, 'confirmed')} />
                  <Button style={{ flex: 1 }} variant="outline" label={t('viewing.decline')} onPress={() => void act(item, 'declined')} />
                </View>
              ) : null}
              {item.status === 'confirmed' && landlord && d < new Date() ? <Button variant="secondary" label={t('viewing.markDone')} onPress={() => void act(item, 'done')} /> : null}
              {['requested', 'confirmed'].includes(item.status) && !landlord ? <Button variant="ghost" label={t('viewing.cancelRequest')} onPress={() => void act(item, 'cancelled')} /> : null}
            </Animated.View>
          );
        }}
      />
    </SafeAreaView>
  );
}
