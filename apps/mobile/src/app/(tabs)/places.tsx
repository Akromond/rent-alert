import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, EmptyState, Icon, Text, radius, space, useTheme } from '@/design';
import { useMyListings, useMyProperties } from '@/features/landlord/api';
import { money, typeLabel } from '@/features/listings/labels';
import { storageUrl } from '@/lib/supabase';
import { useT, type TKey } from '@/i18n';

export default function Places() {
  const { c } = useTheme();
  const t = useT();
  const properties = useMyProperties();
  const listings = useMyListings();
  const tone = (s: string) => (s === 'active' ? c.verified : s === 'pending' ? c.alert : s === 'draft' ? c.inkSoft : c.inkMuted);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ padding: space.gutter, gap: space.xl, paddingBottom: space.xxxl }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text variant="hero" style={{ flex: 1 }} accessibilityRole="header">
            {t('tabs.listings')}
          </Text>
          <Button size="sm" variant="secondary" leading={<Icon name="plus" size={16} />} label={t('landlord.addPlace')} onPress={() => router.push('/landlord/property/new')} />
        </View>

        {!properties.isLoading && !(properties.data ?? []).length ? (
          <EmptyState icon="house" body={t('landlord.noPlaces')} action={<Button label={t('landlord.addPlace')} onPress={() => router.push('/landlord/property/new')} />} />
        ) : null}

        {(properties.data ?? []).map((p, i) => {
          const units = (listings.data ?? []).filter((l) => l.property_id === p.id);
          return (
            <Animated.View key={p.id} entering={FadeInDown.delay(i * 60).springify().damping(18)} style={[styles.card, { backgroundColor: c.surface, borderColor: c.line }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                <View style={[styles.icon, { backgroundColor: c.primaryWash }]}>
                  <Icon name="house" color={c.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text variant="heading">{p.name}</Text>
                  <Text variant="caption" tone={p.status === 'rejected' ? 'danger' : 'soft'}>
                    {`${p.town} · ${t(`property.status.${p.status}` as TKey)}`}
                  </Text>
                </View>
              </View>
              {units.map((l) => (
                <Pressable
                  key={l.id}
                  accessibilityRole="button"
                  onPress={() => router.push({ pathname: '/landlord/listing/[id]', params: { id: l.id } })}
                  style={[styles.unit, { borderTopColor: c.line }]}
                >
                  <View style={[styles.thumb, { backgroundColor: c.surfaceSunk }]}>
                    {l.cover_photo_path ? <Image source={{ uri: storageUrl(l.cover_photo_path, { width: 160 }) ?? undefined }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="bodyStrong">{`${money(l.rent_ghs)} · ${typeLabel(t, l.type, l.bedrooms)}`}</Text>
                    <Text variant="caption" tone="soft">
                      {[t('landlord.views', { count: l.view_count }), t('landlord.leads', { count: l.leads7d })].join(' · ')}
                    </Text>
                  </View>
                  <View style={[styles.status, { borderColor: tone(l.status) }]}>
                    <Text variant="overline" style={{ color: tone(l.status) }}>
                      {t(`landlord.status.${l.status}` as TKey)}
                    </Text>
                  </View>
                </Pressable>
              ))}
              <Button variant="ghost" size="sm" leading={<Icon name="plus" size={16} color={c.primary} />} label={t('landlord.addUnit')} onPress={() => router.push({ pathname: '/landlord/listing/new', params: { property: p.id } })} />
            </Animated.View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 1, padding: space.lg, gap: space.sm },
  icon: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  unit: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth * 2 },
  thumb: { width: 52, height: 52, borderRadius: radius.sm, overflow: 'hidden' },
  status: { borderWidth: 1.5, borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 3 },
});
