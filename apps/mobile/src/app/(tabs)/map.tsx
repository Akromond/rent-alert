import { formatDistance, formatGhs, googleDirectionsUrl, type PropertyTypeKey } from '@rent-alert/shared';
import { Image } from 'expo-image';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Linking, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import MapView, { Marker, type Region } from 'react-native-maps';
import Animated, { FadeIn, FadeInDown, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Supercluster from 'supercluster';
import { Button, Chip, Icon, IconButton, PricePin, Text, VerifiedBadge, radius, space, toast, useTheme } from '@/design';
import { useAlertPrefs } from '@/features/alerts/hooks';
import { useComfort } from '@/features/comfort/store';
import { recordLead, useSearch, type SearchHit } from '@/features/listings/api';
import { activeFilterCount, useFilters } from '@/features/listings/filters';
import { periodLabel, typeLabel } from '@/features/listings/labels';
import { FALLBACK_CENTER, useLiveLocation, useLocation } from '@/features/location';
import { MAP_STYLE_DARK, MAP_STYLE_LIGHT, mapProvider } from '@/features/map/style';
import { storageUrl } from '@/lib/supabase';
import { useT } from '@/i18n';

type Point = { id: string; hit: SearchHit };
const QUICK_TYPES: PropertyTypeKey[] = ['chamber_hall_sc', 'single_room_sc', 'apartment', 'house'];

const zoomOf = (r: Region) => Math.max(1, Math.min(20, Math.log2(360 / r.longitudeDelta)));
const bboxOf = (r: Region) => ({
  minLat: r.latitude - r.latitudeDelta / 2,
  maxLat: r.latitude + r.latitudeDelta / 2,
  minLng: r.longitude - r.longitudeDelta / 2,
  maxLng: r.longitude + r.longitudeDelta / 2,
});

export default function MapScreen() {
  const { c, scheme } = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const simple = useComfort((s) => s.simpleView);
  useLiveLocation(true);
  const coords = useLocation((s) => s.coords);
  const prefs = useAlertPrefs();
  const filters = useFilters();
  const map = useRef<MapView>(null);
  const movedRef = useRef(false);
  const [region, setRegion] = useState<Region>({
    ...(coords ?? FALLBACK_CENTER),
    latitudeDelta: 0.04,
    longitudeDelta: 0.04,
  });
  const [searchArea, setSearchArea] = useState(bboxOf(region));
  const [moved, setMoved] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const search = useSearch({
    bbox: searchArea,
    center: coords ?? undefined,
    types: filters.types,
    minRent: filters.minRent,
    maxRent: filters.maxRent,
    maxAdvance: filters.maxAdvance,
    minBedrooms: filters.minBedrooms,
    amenities: filters.amenities,
    sort: filters.sort === 'relevance' && coords ? 'relevance' : filters.sort,
    limit: 300,
  });
  const hits = useMemo(() => search.data ?? [], [search.data]);
  const alertRadius = prefs.data?.radiusM ?? 300;

  const index = useMemo(() => {
    const sc = new Supercluster<Point>({ radius: 56, maxZoom: 16 });
    sc.load(hits.map((h) => ({ type: 'Feature', properties: { id: h.id, hit: h }, geometry: { type: 'Point', coordinates: [h.longitude, h.latitude] } })));
    return sc;
  }, [hits]);
  const b = bboxOf(region);
  const clusters = index.getClusters([b.minLng, b.minLat, b.maxLng, b.maxLat], Math.round(zoomOf(region)));
  const current = hits.find((h) => h.id === selected) ?? null;

  useEffect(() => {
    // First fix of the person's position: centre the map on them.
    if (!coords || movedRef.current) return;
    const r = { ...coords, latitudeDelta: 0.04, longitudeDelta: 0.04 };
    map.current?.animateToRegion(r, 600);
    const frame = requestAnimationFrame(() => {
      setRegion(r);
      setSearchArea(bboxOf(r));
    });
    return () => cancelAnimationFrame(frame);
  }, [coords]);

  const goTo = async () => {
    Keyboard.dismiss();
    const text = query.trim();
    if (!text) return;
    try {
      const [hit] = await Location.geocodeAsync(`${text}, Ghana`);
      if (!hit) throw new Error('not found');
      const r = { latitude: hit.latitude, longitude: hit.longitude, latitudeDelta: 0.05, longitudeDelta: 0.05 };
      map.current?.animateToRegion(r, 700);
      setSearchArea(bboxOf(r));
      movedRef.current = false;
      setMoved(false);
    } catch {
      toast(t('map.noResults'), { tone: 'danger' });
    }
  };

  // Saving opens the area alert screen with what is on the map now, so people can adjust it.
  const saveSearch = () =>
    router.push({
      pathname: '/area/[id]',
      params: { id: 'new', lat: String(region.latitude), lng: String(region.longitude), radius: String(Math.min(5000, Math.max(500, Math.round((region.latitudeDelta * 110_540) / 2)))), name: query.trim() },
    });

  const filterCount = activeFilterCount(filters);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <MapView
        ref={map}
        provider={mapProvider}
        style={StyleSheet.absoluteFill}
        initialRegion={region}
        customMapStyle={scheme === 'dark' ? MAP_STYLE_DARK : MAP_STYLE_LIGHT}
        showsUserLocation
        showsMyLocationButton={false}
        toolbarEnabled={false}
        onPress={() => setSelected(null)}
        onRegionChangeComplete={(r) => {
          setRegion(r);
          movedRef.current = true;
          setMoved(true);
        }}
      >
        {clusters.map((f) => {
          const [lng, lat] = f.geometry.coordinates as [number, number];
          const props = f.properties as Point & { cluster?: boolean; point_count?: number; cluster_id?: number };
          if (props.cluster) {
            const n = props.point_count ?? 0;
            return (
              <Marker
                key={`c-${props.cluster_id}`}
                coordinate={{ latitude: lat, longitude: lng }}
                tracksViewChanges={false}
                accessibilityLabel={t('map.placesInView', { count: n })}
                onPress={() => {
                  const zoom = index.getClusterExpansionZoom(props.cluster_id!);
                  const delta = 360 / Math.pow(2, zoom);
                  map.current?.animateToRegion({ latitude: lat, longitude: lng, latitudeDelta: delta, longitudeDelta: delta }, 500);
                }}
              >
                <View style={[styles.cluster, { backgroundColor: c.primary, borderColor: c.surface }]}>
                  <Text variant="pin" style={{ color: c.onPrimary }}>
                    {String(n)}
                  </Text>
                </View>
              </Marker>
            );
          }
          const h = props.hit;
          const state = h.id === selected ? 'selected' : (h.distance_m ?? Infinity) <= alertRadius ? 'inRadius' : 'default';
          return (
            <Marker
              key={`${h.id}-${state}`}
              coordinate={{ latitude: h.latitude, longitude: h.longitude }}
              anchor={{ x: 0.5, y: 1 }}
              tracksViewChanges={false}
              zIndex={state === 'selected' ? 10 : 1}
              onPress={(e) => {
                e.stopPropagation();
                setSelected(h.id);
              }}
            >
              <PricePin rentGhs={Number(h.rent_ghs)} state={state} featured={h.is_featured} />
            </Marker>
          );
        })}
      </MapView>

      <View style={[styles.top, { paddingTop: insets.top + space.sm }]}>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <View style={[styles.search, { backgroundColor: c.surface, borderColor: c.line }]}>
            <Icon name="search" size={20} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={() => void goTo()}
              placeholder={t('map.searchPlaceholder')}
              placeholderTextColor={c.inkMuted}
              returnKeyType="search"
              accessibilityLabel={t('map.searchPlaceholder')}
              style={{ flex: 1, color: c.ink, fontFamily: 'InstrumentSans_400Regular', fontSize: 16 }}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={filterCount ? `${t('map.filters')}, ${filterCount}` : t('map.filters')}
            onPress={() => router.push('/filters')}
            style={[styles.filterBtn, { backgroundColor: c.ink }]}
          >
            <Icon name="filter" size={20} color={c.bg} />
            {filterCount ? (
              <View style={[styles.filterBadge, { backgroundColor: c.alert }]}>
                <Text variant="overline" style={{ color: c.onAlert, letterSpacing: 0 }}>
                  {String(filterCount)}
                </Text>
              </View>
            ) : null}
          </Pressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, paddingRight: space.gutter }}>
          <Chip
            label={t('map.underPrice', { price: formatGhs(1500) })}
            selected={filters.maxRent === 1500}
            onPress={() => filters.set({ maxRent: filters.maxRent === 1500 ? undefined : 1500 })}
          />
          {QUICK_TYPES.map((k) => (
            <Chip key={k} label={typeLabel(t, k)} selected={filters.types.includes(k)} onPress={() => filters.toggleType(k)} />
          ))}
        </ScrollView>
        {moved ? (
          <Animated.View entering={FadeIn} exiting={FadeOut} style={{ alignSelf: 'center' }}>
            <Button
              size="sm"
              variant="secondary"
              label={t('map.searchArea')}
              leading={<Icon name="refresh" size={16} />}
              onPress={() => {
                setSearchArea(bboxOf(region));
                movedRef.current = false;
                setMoved(false);
              }}
            />
          </Animated.View>
        ) : null}
      </View>

      <View style={[styles.side, { bottom: (current ? 250 : 120) + insets.bottom }]}>
        <IconButton icon="radar" label={t('map.backToRadar')} onPress={() => router.push('/home')} />
        <IconButton
          icon="locate"
          label={t('map.myLocation')}
          onPress={() => coords && map.current?.animateToRegion({ ...coords, latitudeDelta: 0.03, longitudeDelta: 0.03 }, 500)}
        />
      </View>

      <View style={[styles.sheet, { backgroundColor: c.surface, paddingBottom: space.md }]}>
        <View style={[styles.handle, { backgroundColor: c.line }]} />
        <View style={styles.sheetHead}>
          <Text variant="heading">{t('map.placesInView', { count: hits.length })}</Text>
          <Button size="sm" variant="ghost" label={t('map.saveSearch')} onPress={saveSearch} />
        </View>
        {current ? (
          <Animated.View key={current.id} entering={FadeInDown.springify().damping(18)} style={{ gap: space.md }}>
            <Pressable accessibilityRole="button" onPress={() => router.push(`/listing/${current.id}`)} style={{ flexDirection: 'row', gap: space.md }}>
              <View style={[styles.thumb, { backgroundColor: c.surfaceSunk }]}>
                {current.cover_photo_path ? (
                  <Image source={{ uri: storageUrl(current.cover_photo_path, { width: 240 }) ?? undefined }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
                ) : null}
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="title">
                  {formatGhs(Number(current.rent_ghs))}
                  <Text variant="label" tone="soft">
                    {` ${t('common.perMonth')}`}
                  </Text>
                </Text>
                <Text variant="bodyStrong" numberOfLines={1}>
                  {typeLabel(t, current.type, current.bedrooms)}
                </Text>
                <Text variant="caption" tone="soft" numberOfLines={1}>
                  {[current.town, current.distance_m != null ? formatDistance(current.distance_m) : null, t('listing.advance', { months: periodLabel(t, current.advance_months) })]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
                {current.owner_verified ? <VerifiedBadge compact /> : null}
              </View>
            </Pressable>
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Button
                style={{ flex: 1 }}
                size={simple ? 'lg' : 'md'}
                label={t('map.navigate')}
                leading={<Icon name="navigate" size={18} color={c.onPrimary} />}
                onPress={() => {
                  void recordLead(current.id, 'directions');
                  void Linking.openURL(googleDirectionsUrl(current));
                }}
              />
              <Button variant="outline" size={simple ? 'lg' : 'md'} label={t('map.details')} onPress={() => router.push(`/listing/${current.id}`)} />
            </View>
          </Animated.View>
        ) : hits.length === 0 && !search.isLoading ? (
          <Text tone="soft">{t('map.noResults')}</Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { position: 'absolute', left: space.lg, right: 0, gap: space.sm },
  search: { flex: 1, height: 50, borderRadius: radius.md, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md },
  filterBtn: { width: 50, height: 50, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', marginRight: space.lg },
  filterBadge: { position: 'absolute', top: -4, right: -4, minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  side: { position: 'absolute', right: space.lg, gap: space.sm },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: space.gutter,
    paddingTop: space.sm,
    gap: space.sm,
    shadowColor: '#1C1915',
    shadowOpacity: 0.12,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: -8 },
    elevation: 12,
  },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  thumb: { width: 104, height: 96, borderRadius: radius.md, overflow: 'hidden' },
  cluster: { minWidth: 40, height: 40, borderRadius: 20, borderWidth: 3, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
});
