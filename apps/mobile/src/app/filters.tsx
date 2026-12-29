import { ADVANCE_OPTIONS, AMENITIES, PROPERTY_TYPES } from '@rent-alert/shared';
import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Chip, Field, Header, Segmented, Text, space, useTheme } from '@/design';
import { useSearch } from '@/features/listings/api';
import { useFilters } from '@/features/listings/filters';
import { periodLabel, typeLabel } from '@/features/listings/labels';
import { useLocation } from '@/features/location';
import { useT, type TKey } from '@/i18n';

export default function FiltersScreen() {
  const { c } = useTheme();
  const t = useT();
  const f = useFilters();
  const coords = useLocation((s) => s.coords);
  const count = useSearch(
    coords
      ? { center: coords, radiusM: 15_000, types: f.types, minRent: f.minRent, maxRent: f.maxRent, maxAdvance: f.maxAdvance, minBedrooms: f.minBedrooms, amenities: f.amenities, limit: 500 }
      : null,
  );
  const num = (v: string) => {
    const n = Number(v.replace(/[^\d]/g, ''));
    return Number.isFinite(n) && n > 0 ? n : undefined;
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title={t('filters.title')} right={<Button variant="ghost" size="sm" label={t('filters.clear')} onPress={f.reset} />} />
      <ScrollView contentContainerStyle={{ padding: space.gutter, gap: space.xl }}>
        <View style={{ gap: space.md }}>
          <Text variant="heading">{t('filters.type')}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {PROPERTY_TYPES.map((p) => (
              <Chip key={p.key} label={typeLabel(t, p.key)} selected={f.types.includes(p.key)} onPress={() => f.toggleType(p.key)} />
            ))}
          </View>
        </View>

        <View style={{ gap: space.md }}>
          <Text variant="heading">{t('filters.rent')}</Text>
          <View style={{ flexDirection: 'row', gap: space.md }}>
            <View style={{ flex: 1 }}>
              <Field label={t('filters.min')} prefix="₵" keyboardType="number-pad" value={f.minRent ? String(f.minRent) : ''} onChangeText={(v) => f.set({ minRent: num(v) })} />
            </View>
            <View style={{ flex: 1 }}>
              <Field label={t('filters.max')} prefix="₵" keyboardType="number-pad" value={f.maxRent ? String(f.maxRent) : ''} onChangeText={(v) => f.set({ maxRent: num(v) })} />
            </View>
          </View>
        </View>

        <View style={{ gap: space.md }}>
          <Text variant="heading">{t('filters.advance')}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            <Chip label={t('filters.any')} selected={f.maxAdvance == null} onPress={() => f.set({ maxAdvance: undefined })} />
            {ADVANCE_OPTIONS.map((m) => (
              <Chip key={m} label={periodLabel(t, m)} selected={f.maxAdvance === m} onPress={() => f.set({ maxAdvance: m })} />
            ))}
          </View>
        </View>

        <View style={{ gap: space.md }}>
          <Text variant="heading">{t('filters.bedrooms')}</Text>
          <Segmented
            label={t('filters.bedrooms')}
            value={f.minBedrooms ?? 0}
            onChange={(v) => f.set({ minBedrooms: v || undefined })}
            options={[
              { value: 0, label: t('filters.any') },
              { value: 1, label: '1+' },
              { value: 2, label: '2+' },
              { value: 3, label: '3+' },
            ]}
          />
        </View>

        <View style={{ gap: space.md }}>
          <Text variant="heading">{t('filters.amenities')}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {AMENITIES.map((a) => (
              <Chip key={a.key} label={t(`amenities.${a.key}` as TKey)} selected={f.amenities.includes(a.key)} onPress={() => f.toggleAmenity(a.key)} />
            ))}
          </View>
        </View>
      </ScrollView>
      <View style={{ padding: space.gutter, borderTopWidth: 1, borderTopColor: c.line }}>
        <Button
          size="lg"
          block
          loading={count.isFetching && !count.data}
          label={count.data ? t('filters.show', { count: count.data.length }) : t('filters.showPlaces')}
          onPress={() => router.back()}
        />
      </View>
    </SafeAreaView>
  );
}
