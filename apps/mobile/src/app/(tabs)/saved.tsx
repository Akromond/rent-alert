import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, ScrollView, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmptyState, ListingCard, Segmented, Text, space, useTheme } from '@/design';
import { AreaList } from '@/features/alerts/AreaList';
import { useFavorites } from '@/features/listings/api';
import { storageUrl } from '@/lib/supabase';
import { useT } from '@/i18n';
import { WebColumn } from '@/lib/responsive';

export default function Saved() {
  const { c } = useTheme();
  const t = useT();
  const [tab, setTab] = useState<'places' | 'searches'>('places');
  const favorites = useFavorites();

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ padding: space.gutter, gap: space.lg }}>
        <Text variant="hero" accessibilityRole="header">
          {t('saved.title')}
        </Text>
        <Segmented
          label={t('saved.title')}
          value={tab}
          onChange={setTab}
          options={[
            { value: 'places', label: t('saved.places') },
            { value: 'searches', label: t('areas.title') },
          ]}
        />
      </View>

      {tab === 'places' ? (
        <FlatList
          data={favorites.data ?? []}
          keyExtractor={(f) => f.listing!.id}
          contentContainerStyle={{ paddingHorizontal: space.gutter, gap: space.lg, paddingBottom: space.xxl }}
          refreshing={favorites.isRefetching}
          onRefresh={() => void favorites.refetch()}
          ListEmptyComponent={favorites.isLoading ? undefined : <EmptyState icon="heart" body={t('saved.emptyPlaces')} />}
          renderItem={({ item, index }) => {
            const l = item.listing!;
            const gone = l.status !== 'active';
            return (
              <WebColumn maxWidth={760}>
              <Animated.View entering={FadeInDown.delay(index * 50).springify().damping(18)} style={{ opacity: gone ? 0.55 : 1 }}>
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
                {gone ? (
                  <Text variant="caption" tone="danger">
                    {t('listing.unavailable')}
                  </Text>
                ) : null}
              </Animated.View>
              </WebColumn>
            );
          }}
        />
      ) : (
        <ScrollView contentContainerStyle={{ paddingHorizontal: space.gutter, paddingBottom: space.xxl }}>
          <WebColumn maxWidth={760}>
            <AreaList showHeader={false} />
          </WebColumn>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
