import { PROPERTY_TYPES, REGIONS, formatDistance, type LatLng, type PropertyTypeKey, type RegionKey } from '@rent-alert/shared';
import { useQueryClient } from '@tanstack/react-query';
import * as Location from 'expo-location';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import MapView, { Circle } from 'react-native-maps';
import Animated, { FadeIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Chip, Field, Header, Icon, Segmented, Text, radius, space, toast, useTheme } from '@/design';
import { errorMessage } from '@/features/auth';
import { createSavedSearch, deleteSavedSearch, updateSavedSearch, useSavedArea, useSearch } from '@/features/listings/api';
import { typeLabel } from '@/features/listings/labels';
import { FALLBACK_CENTER, useLocation } from '@/features/location';
import { MAP_STYLE_DARK, MAP_STYLE_LIGHT, mapProvider } from '@/features/map/style';
import { useT } from '@/i18n';

const SIZES = [500, 1000, 2000, 5000];
type Size = number | 'region';

/** Create or edit an area alert: an area on the map (or a whole region) plus what to look for. */
export default function AreaScreen() {
  const params = useLocalSearchParams<{ id: string; lat?: string; lng?: string; radius?: string; name?: string }>();
  const isNew = params.id === 'new';
  const { c, scheme } = useTheme();
  const t = useT();
  const qc = useQueryClient();
  const here = useLocation((s) => s.coords);
  const existing = useSavedArea(params.id);
  const map = useRef<MapView>(null);

  const start: LatLng =
    params.lat && params.lng ? { latitude: Number(params.lat), longitude: Number(params.lng) } : (here ?? FALLBACK_CENTER);
  const [center, setCenter] = useState<LatLng>(start);
  const [size, setSize] = useState<Size>(params.radius ? Number(params.radius) : 2000);
  const [region, setRegion] = useState<RegionKey>('greater_accra');
  const [types, setTypes] = useState<PropertyTypeKey[]>([]);
  const [maxRent, setMaxRent] = useState('');
  const [name, setName] = useState(params.name ?? '');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    const a = existing.data;
    if (!a || loaded.current) return;
    loaded.current = true;
    const frame = requestAnimationFrame(() => {
      setName(a.name);
      setTypes(a.types);
      setMaxRent(a.max_rent ? String(Number(a.max_rent)) : '');
      if (a.region && a.latitude == null) {
        setSize('region');
        setRegion(a.region);
      } else if (a.latitude != null && a.longitude != null) {
        const p = { latitude: a.latitude, longitude: a.longitude };
        setCenter(p);
        setSize(a.radius_m ?? 2000);
        map.current?.animateToRegion({ ...p, latitudeDelta: deltaFor(a.radius_m ?? 2000), longitudeDelta: deltaFor(a.radius_m ?? 2000) }, 400);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [existing.data]);

  const radiusM = size === 'region' ? undefined : size;
  const rent = Number(maxRent.replace(/[^\d]/g, '')) || undefined;
  const count = useSearch(
    size === 'region'
      ? { region, types, maxRent: rent, limit: 500 }
      : { center, radiusM, types, maxRent: rent, limit: 500 },
  );

  const find = async () => {
    Keyboard.dismiss();
    const text = query.trim();
    if (!text) return;
    try {
      const [hit] = await Location.geocodeAsync(`${text}, Ghana`);
      if (!hit) throw new Error('not found');
      const p = { latitude: hit.latitude, longitude: hit.longitude };
      setCenter(p);
      if (!name) setName(text);
      if (size === 'region') setSize(2000);
      map.current?.animateToRegion({ ...p, latitudeDelta: deltaFor(radiusM ?? 2000), longitudeDelta: deltaFor(radiusM ?? 2000) }, 600);
    } catch {
      toast(t('areas.notFound'), { tone: 'danger' });
    }
  };

  const save = async () => {
    setBusy(true);
    const input = {
      name: name.trim() || (size === 'region' ? REGIONS.find((r) => r.key === region)!.label : query.trim() || t('areas.title')),
      center: size === 'region' ? undefined : center,
      radiusM,
      region: size === 'region' ? region : undefined,
      types,
      maxRent: rent,
    };
    try {
      if (isNew) await createSavedSearch(input);
      else await updateSavedSearch(params.id, input);
      await qc.invalidateQueries({ queryKey: ['saved-searches'] });
      toast(t('areas.saved'), { icon: 'bell' });
      router.back();
    } catch (e) {
      toast(errorMessage(e, t('common.somethingWrong')), { tone: 'danger' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title={isNew ? t('areas.newTitle') : t('areas.editTitle')} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ paddingBottom: space.xxl, gap: space.lg }} keyboardShouldPersistTaps="handled">
          <View style={{ paddingHorizontal: space.gutter }}>
            <View style={[styles.search, { backgroundColor: c.surface, borderColor: c.line }]}>
              <Icon name="search" size={20} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                onSubmitEditing={() => void find()}
                placeholder={t('areas.searchPlaceholder')}
                placeholderTextColor={c.inkMuted}
                returnKeyType="search"
                accessibilityLabel={t('areas.search')}
                style={{ flex: 1, color: c.ink, fontFamily: 'InstrumentSans_400Regular', fontSize: 16 }}
              />
              <Button size="sm" variant="secondary" label={t('areas.find')} onPress={() => void find()} />
            </View>
          </View>

          {size !== 'region' ? (
            <View style={{ height: 260 }}>
              <MapView
                ref={map}
                provider={mapProvider}
                style={StyleSheet.absoluteFill}
                customMapStyle={scheme === 'dark' ? MAP_STYLE_DARK : MAP_STYLE_LIGHT}
                initialRegion={{ ...center, latitudeDelta: deltaFor(radiusM ?? 2000), longitudeDelta: deltaFor(radiusM ?? 2000) }}
                onRegionChangeComplete={(r) => setCenter({ latitude: r.latitude, longitude: r.longitude })}
              >
                <Circle center={center} radius={radiusM ?? 2000} strokeColor="#C98A12" strokeWidth={2} fillColor="rgba(242,179,61,0.18)" />
              </MapView>
              <View pointerEvents="none" style={styles.pin}>
                <Icon name="pin" size={36} color={c.primary} strokeWidth={2.4} />
              </View>
            </View>
          ) : null}

          <View style={{ paddingHorizontal: space.gutter, gap: space.lg }}>
            {size !== 'region' ? (
              <Text variant="caption" tone="soft">
                {t('areas.moveMap')}
              </Text>
            ) : null}

            <View style={{ gap: space.sm }}>
              <Text variant="heading">{t('areas.size')}</Text>
              <Segmented<Size>
                label={t('areas.size')}
                value={size}
                onChange={(v) => {
                  setSize(v);
                  if (v !== 'region') map.current?.animateToRegion({ ...center, latitudeDelta: deltaFor(v), longitudeDelta: deltaFor(v) }, 400);
                }}
                options={[...SIZES.map((m) => ({ value: m as Size, label: formatDistance(m) })), { value: 'region' as Size, label: t('areas.region') }]}
              />
              {size === 'region' ? (
                <Animated.View entering={FadeIn} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                  {REGIONS.map((r) => (
                    <Chip key={r.key} label={r.label} selected={region === r.key} onPress={() => setRegion(r.key)} />
                  ))}
                </Animated.View>
              ) : null}
            </View>

            <View style={{ gap: space.sm }}>
              <Text variant="heading">{t('areas.lookingFor')}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                {PROPERTY_TYPES.map((p) => (
                  <Chip
                    key={p.key}
                    label={typeLabel(t, p.key)}
                    selected={types.includes(p.key)}
                    onPress={() => setTypes((s) => (s.includes(p.key) ? s.filter((x) => x !== p.key) : [...s, p.key]))}
                  />
                ))}
              </View>
            </View>

            <Field label={`${t('areas.maxRent')} (${t('common.optional')})`} prefix="₵" keyboardType="number-pad" value={maxRent} onChangeText={setMaxRent} />
            <Field label={t('areas.name')} placeholder={t('areas.namePlaceholder')} value={name} onChangeText={setName} maxLength={60} />

            <View style={[styles.count, { backgroundColor: c.alertWash }]}>
              <Icon name="house" color={c.primary} />
              <Text variant="bodyStrong" style={{ flex: 1 }}>
                {t('areas.placesNow', { count: count.data?.length ?? 0 })}
              </Text>
              {count.data?.length ? (
                <Button
                  size="sm"
                  variant="ghost"
                  label={t('areas.seeThem')}
                  onPress={() => router.push('/map')}
                />
              ) : null}
            </View>
          </View>
        </ScrollView>
        <View style={{ padding: space.gutter, gap: space.sm }}>
          <Button size="lg" block loading={busy} label={t('areas.save')} onPress={() => void save()} />
          {!isNew ? (
            <Button
              block
              variant="ghost"
              label={t('areas.remove')}
              onPress={async () => {
                await deleteSavedSearch(params.id).catch(() => undefined);
                await qc.invalidateQueries({ queryKey: ['saved-searches'] });
                toast(t('areas.removed'));
                router.back();
              }}
            />
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Map zoom that shows the whole circle with a little room around it. */
function deltaFor(radiusM: number) {
  return (radiusM * 2.6) / 111_000;
}

const styles = StyleSheet.create({
  search: { height: 52, borderRadius: radius.md, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: space.md, paddingRight: space.xs },
  pin: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center', paddingBottom: 32 },
  count: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.md },
});
