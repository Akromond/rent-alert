import { formatDistance, type LatLng } from '@rent-alert/shared';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Button,
  EmptyState,
  ListenButton,
  ListingCard,
  PricePin,
  RadarRings,
  Skeleton,
  Switch,
  Text,
  radius,
  space,
  useTheme,
} from '@/design';
import { useAlertEngine, useAlertPrefs, useSaveAlertPrefs } from '@/features/alerts/hooks';
import { useProfile } from '@/features/auth';
import { useComfort } from '@/features/comfort/store';
import { useSearch, type SearchHit } from '@/features/listings/api';
import { requestForeground, useLiveLocation, useLocation } from '@/features/location';
import { storageUrl } from '@/lib/supabase';
import { useT } from '@/i18n';

const RADAR_M = 500;

/** Place each listing on the radar by its real bearing and distance from the person. */
function radarOffset(me: LatLng, p: { latitude: number; longitude: number }, size: number) {
  const dx = (p.longitude - me.longitude) * 111_320 * Math.cos((me.latitude * Math.PI) / 180);
  const dy = (p.latitude - me.latitude) * 110_540;
  const scale = size / 2 / RADAR_M;
  let x = dx * scale;
  let y = -dy * scale;
  const r = Math.hypot(x, y);
  const max = size / 2 - 18;
  if (r > max) {
    x = (x / r) * max;
    y = (y / r) * max;
  }
  return { left: size / 2 + x - 28, top: size / 2 + y - 18 };
}

/** The headline number rolls up from zero (instantly when Calm motion is on). */
function CountUp({ value }: { value: number }) {
  const calm = useComfort((s) => s.calmMotion);
  const [shown, setShown] = useState(calm ? value : 0);
  useEffect(() => {
    if (calm || value === 0) return;
    let n = 0;
    const id = setInterval(() => {
      n += 1;
      setShown(Math.min(n, value));
      if (n >= value) clearInterval(id);
    }, Math.max(40, 700 / value));
    return () => clearInterval(id);
  }, [value, calm]);
  const displayed = calm || value === 0 ? value : shown;
  return (
    <Text variant="hero" style={{ fontSize: 88, lineHeight: 84, letterSpacing: -4 }} accessibilityLabel={String(value)}>
      {String(displayed)}
    </Text>
  );
}

export default function Home() {
  const { c } = useTheme();
  const t = useT();
  useLiveLocation(true);
  const engine = useAlertEngine();
  const coords = useLocation((s) => s.coords);
  const status = useLocation((s) => s.status);
  const place = useLocation((s) => s.place);
  const { data: profile } = useProfile();
  const prefs = useAlertPrefs();
  const savePrefs = useSaveAlertPrefs();
  const search = useSearch(coords ? { center: coords, radiusM: 3000, sort: 'distance', limit: 60 } : null);

  const hits = useMemo(() => search.data ?? [], [search.data]);
  const near = useMemo(() => hits.filter((h) => (h.distance_m ?? Infinity) <= RADAR_M), [hits]);
  const alertRadius = prefs.data?.radiusM ?? 300;
  const inside = near.filter((h) => (h.distance_m ?? Infinity) <= alertRadius).length;
  const alertsOn = prefs.data?.enabled ?? true;
  const size = 250;
  const initials = (profile?.full_name ?? '').split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();

  if (status === 'denied' && !coords) {
    return (
      <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg, justifyContent: 'center' }}>
        <EmptyState
          icon="pin"
          title={t('home.locationOffTitle')}
          body={t('home.locationOffBody')}
          action={
            <View style={{ gap: space.sm, alignSelf: 'stretch' }}>
              <Button block size="lg" label={t('home.turnOnLocation')} onPress={() => void requestForeground()} />
              <Button block variant="ghost" label={t('home.searchInstead')} onPress={() => router.push('/map')} />
            </View>
          }
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: space.xl }} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="overline" tone="soft">
              {t('home.youreIn')}
            </Text>
            <Text variant="title" numberOfLines={1}>
              {place ?? t('home.findingYou')}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('tabs.profile')}
            onPress={() => router.push('/profile')}
            style={[styles.avatar, { backgroundColor: c.verified }]}
          >
            <Text variant="bodyStrong" style={{ color: c.onVerified }}>
              {initials || '·'}
            </Text>
          </Pressable>
        </View>

        <View style={[styles.alertPill, { backgroundColor: c.surface, borderColor: c.line }]}>
          <View style={[styles.liveDot, { backgroundColor: alertsOn ? c.alert : c.inkMuted }]} />
          <Text variant="label" style={{ flex: 1 }}>
            {alertsOn ? t('home.alertsOn', { distance: formatDistance(alertRadius) }) : t('home.alertsPaused')}
          </Text>
          <Switch
            label={t('home.alertsSwitch')}
            value={alertsOn}
            onChange={(v) => prefs.data && savePrefs.mutate({ ...prefs.data, enabled: v })}
          />
        </View>
        {engine === 'foreground-only' && alertsOn ? (
          <Pressable onPress={() => router.push('/alerts')} style={{ paddingHorizontal: space.gutter, paddingTop: space.sm }}>
            <Text variant="caption" tone="soft">
              {t('alerts.needAlways')}
            </Text>
          </Pressable>
        ) : null}

        <View style={{ width: size, height: size, alignSelf: 'center', marginTop: space.lg }}>
          {alertsOn ? <RadarRings size={size} /> : <RadarRings size={size} rings={0} />}
          {coords
            ? near.slice(0, 8).map((h, i) => (
                <Animated.View key={h.id} entering={ZoomIn.delay(250 + i * 90).springify().damping(12)} style={[{ position: 'absolute' }, radarOffset(coords, h, size)]}>
                  <Pressable accessibilityRole="button" onPress={() => router.push(`/listing/${h.id}`)}>
                    <PricePin rentGhs={Number(h.rent_ghs)} featured={h.is_featured} state={(h.distance_m ?? 0) <= alertRadius ? 'inRadius' : 'default'} />
                  </Pressable>
                </Animated.View>
              ))
            : null}
        </View>

        <View style={styles.countRow}>
          {search.isLoading || !coords ? <Skeleton width={70} height={76} /> : <CountUp value={near.length} />}
          <View style={{ flex: 1, gap: 4, paddingBottom: 6 }}>
            <Text variant="heading">
              {t('home.placesNear', { count: near.length })}
              {'\n'}
              {t('home.within', { distance: formatDistance(RADAR_M) })}
            </Text>
            <Text variant="caption" tone="soft">
              {t('home.insideRadius', { count: inside })}
            </Text>
          </View>
        </View>
        <View style={{ paddingHorizontal: space.gutter, paddingTop: space.md }}>
          <ListenButton parts={[{ key: 'home.spokenSummary', params: { count: near.length, distance: formatDistance(RADAR_M) } }]} />
        </View>

        <View style={styles.sectionHead}>
          <Text variant="heading" accessibilityRole="header">
            {t('home.closest')}
          </Text>
          <Button variant="ghost" size="sm" label={t('home.seeOnMap')} onPress={() => router.push('/map')} />
        </View>

        {search.isLoading ? (
          <View style={{ flexDirection: 'row', gap: space.md, paddingHorizontal: space.gutter }}>
            <Skeleton width={236} height={240} />
            <Skeleton width={236} height={240} />
          </View>
        ) : hits.length === 0 ? (
          <EmptyState
            icon="house"
            title={t('home.emptyTitle', { distance: formatDistance(3000) })}
            body={t('home.emptyBody')}
            action={
              coords ? (
                <Button
                  variant="secondary"
                  label={t('home.saveArea')}
                  onPress={() =>
                    router.push({ pathname: '/area/[id]', params: { id: 'new', lat: String(coords.latitude), lng: String(coords.longitude), radius: '2000', name: place ?? '' } })
                  }
                />
              ) : undefined
            }
          />
        ) : (
          <FlatList
            data={hits.slice(0, 12)}
            horizontal
            keyExtractor={(h) => h.id}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: space.gutter, gap: space.md }}
            renderItem={({ item, index }) => <ClosestCard hit={item} index={index} />}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function ClosestCard({ hit, index }: { hit: SearchHit; index: number }) {
  return (
    <Animated.View entering={FadeInDown.delay(150 + index * 70).springify().damping(18)} style={{ width: 236 }}>
      <ListingCard
        listing={{
          id: hit.id,
          rentGhs: Number(hit.rent_ghs),
          advanceMonths: hit.advance_months,
          type: hit.type,
          bedrooms: hit.bedrooms,
          town: hit.town,
          distanceM: hit.distance_m,
          photoUrl: storageUrl(hit.cover_photo_path, { width: 480 }),
          isFeatured: hit.is_featured,
          ownerVerified: hit.owner_verified,
        }}
        onPress={() => router.push(`/listing/${hit.id}`)}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.gutter, paddingTop: space.md },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  alertPill: {
    marginHorizontal: space.gutter,
    marginTop: space.md,
    minHeight: 52,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingLeft: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  liveDot: { width: 10, height: 10, borderRadius: 5 },
  countRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md, paddingHorizontal: space.gutter, marginTop: space.md },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.gutter, paddingTop: space.xl, paddingBottom: space.sm },
});
