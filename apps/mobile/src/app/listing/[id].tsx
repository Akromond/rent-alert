import { formatDistance, googleDirectionsUrl, type AmenityKey } from '@rent-alert/shared';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { FlatList, Linking, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { useMeasuredSize } from '@/lib/use-measured-size';
import { WebColumn } from '@/lib/responsive';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Button,
  EmptyState,
  Icon,
  IconButton,
  KenteBand,
  ListenButton,
  MoveInCostCard,
  PricePin,
  Skeleton,
  Text,
  VerifiedBadge,
  hasIcon,
  radius,
  space,
  toast,
  useTheme,
} from '@/design';
import { errorMessage, useIsFullUser } from '@/features/auth';
import { startConversation } from '@/features/chat/api';
import { useComfort } from '@/features/comfort/store';
import { recordLead, revealContact, useListing, useToggleFavorite } from '@/features/listings/api';
import { money, periodLabel, spokenListing, typeLabel } from '@/features/listings/labels';
import { distanceMeters } from '@rent-alert/shared';
import { useLocation } from '@/features/location';
import { MAP_STYLE_DARK, MAP_STYLE_LIGHT } from '@/features/map/style';
import { speakKeys } from '@/features/voice';
import { storageUrl } from '@/lib/supabase';
import { useLanguage, useT, type TKey } from '@/i18n';

export default function ListingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c, scheme } = useTheme();
  const t = useT();
  const lang = useLanguage();
  const insets = useSafeAreaInsets();
  const { width, onLayout } = useMeasuredSize();
  const simple = useComfort((s) => s.simpleView);
  const readAloud = useComfort((s) => s.readAloud);
  const fullUser = useIsFullUser();
  const coords = useLocation((s) => s.coords);
  const { data: l, isLoading, error } = useListing(id);
  const toggle = useToggleFavorite();
  const [photo, setPhoto] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const viewed = useRef(false);

  const distance = l && coords ? formatDistance(distanceMeters(coords, l)) : null;
  const kind = l ? typeLabel(t, l.type, l.bedrooms) : '';
  const spoken = l
    ? spokenListing(t, l, { distance: distance ?? '', landlord: l.landlord.full_name ?? '', verified: l.landlord.is_verified })
    : [];

  useEffect(() => {
    if (!l || viewed.current) return;
    viewed.current = true;
    if (!l.is_owner) void recordLead(l.id, 'view');
    if (readAloud) void speakKeys(lang, spoken);
  }, [l]); // eslint-disable-line react-hooks/exhaustive-deps

  if (isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, padding: space.gutter, paddingTop: insets.top + 60, gap: space.lg }}>
        <Skeleton width="100%" height={280} />
        <Skeleton width="60%" height={40} />
        <Skeleton width="100%" height={160} />
      </View>
    );
  }
  if (error || !l || (l.status !== 'active' && !l.is_owner)) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}>
        <View style={{ padding: space.sm }}>
          <IconButton icon="back" label={t('common.back')} onPress={() => router.back()} />
        </View>
        <EmptyState icon="house" body={t('listing.unavailable')} action={<Button label={t('home.seeOnMap')} onPress={() => router.replace('/map')} />} />
      </View>
    );
  }

  const needPhone = (next: () => Promise<void>) => async () => {
    if (!fullUser) {
      toast(t('auth.needPhone'), { icon: 'lock' });
      router.push({ pathname: '/sign-in/phone', params: { next: `/listing/${l.id}` } });
      return;
    }
    await next();
  };

  const withContact = (kindOfLead: 'call' | 'whatsapp') =>
    needPhone(async () => {
      setBusy(kindOfLead);
      try {
        const contact = await revealContact(l.id);
        void recordLead(l.id, kindOfLead);
        if (kindOfLead === 'call') await Linking.openURL(`tel:${contact.phone}`);
        else {
          const text = t('listing.whatsappHello', { type: kind, town: l.town });
          await Linking.openURL(`https://wa.me/${contact.whatsapp}?text=${encodeURIComponent(text)}`);
        }
      } catch (e) {
        toast(errorMessage(e, t('common.somethingWrong')), { tone: 'danger' });
      } finally {
        setBusy(null);
      }
    });

  const chat = needPhone(async () => {
    setBusy('chat');
    try {
      const conversation = await startConversation(l.id, t('messages.firstMessage'));
      router.push(`/chat/${conversation}`);
    } catch (e) {
      toast(errorMessage(e, t('common.somethingWrong')), { tone: 'danger' });
    } finally {
      setBusy(null);
    }
  });

  const navigate = (mode: 'driving' | 'walking' = 'driving') => {
    void recordLead(l.id, 'directions');
    void Linking.openURL(googleDirectionsUrl(l, mode));
  };

  const photos = l.photos.length ? l.photos : [{ path: '', width: null, height: null, blurhash: null }];

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }} onLayout={onLayout}>
      <ScrollView contentContainerStyle={{ paddingBottom: 140 + insets.bottom }} showsVerticalScrollIndicator={false}>
        <WebColumn maxWidth={960}>
        <View style={{ height: 340 }}>
          <FlatList
            data={photos}
            horizontal
            pagingEnabled
            keyExtractor={(p, i) => `${p.path}-${i}`}
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => setPhoto(Math.round(e.nativeEvent.contentOffset.x / width))}
            renderItem={({ item, index }) => (
              <View style={{ width, height: 340, backgroundColor: c.surfaceSunk }}>
                {item.path ? (
                  <Image
                    source={{ uri: storageUrl(item.path, { width: 1080 }) ?? undefined }}
                    placeholder={item.blurhash ? { blurhash: item.blurhash } : undefined}
                    style={StyleSheet.absoluteFill}
                    contentFit="cover"
                    transition={200}
                    accessibilityLabel={t('listing.photoOf', { index: index + 1, total: photos.length })}
                  />
                ) : null}
              </View>
            )}
          />
          <View style={[styles.topButtons, { top: insets.top + space.sm }]}>
            <IconButton icon="back" label={t('common.back')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <IconButton
                icon="share"
                label={t('common.share')}
                onPress={() =>
                  void Share.share({ message: `${t('notify.alertTitle', { rent: formatRent(l.rent_ghs), type: kind })}, ${l.town}. rentalert://listing/${l.id}` })
                }
              />
              <Animated.View key={String(l.is_favorite)} entering={l.is_favorite ? ZoomIn.springify().damping(8) : undefined}>
                <IconButton
                  icon={l.is_favorite ? 'heartFilled' : 'heart'}
                  color={l.is_favorite ? c.primary : undefined}
                  label={t('listing.save')}
                  onPress={() =>
                    toggle.mutate(
                      { listingId: l.id, saved: l.is_favorite },
                      { onSuccess: (saved) => toast(saved ? t('listing.saved') : t('listing.unsaved'), { icon: 'heart' }) },
                    )
                  }
                />
              </Animated.View>
            </View>
          </View>
          {photos.length > 1 ? (
            <View style={[styles.counter, { backgroundColor: 'rgba(28,25,21,0.78)' }]}>
              <Text variant="caption" style={{ color: '#F7F2EA' }}>
                {t('listing.photoOf', { index: photo + 1, total: photos.length })}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={[styles.body, { backgroundColor: c.bg }]}>
          <Animated.View entering={FadeInDown.springify().damping(18)} style={{ gap: space.sm }}>
            <Text variant="overline" tone="soft">
              {kind}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm }}>
              <Text variant="price" style={{ fontSize: 44, lineHeight: 48 }}>
                {formatRent(l.rent_ghs)}
              </Text>
              <Text variant="label" tone="soft">
                {t('common.perMonth')}
              </Text>
              {l.is_featured ? (
                <View style={[styles.featured, { backgroundColor: c.alert }]}>
                  <Text variant="overline" style={{ color: c.onAlert }}>
                    {t('listing.featured')}
                  </Text>
                </View>
              ) : null}
            </View>
            <View style={styles.chips}>
              <Pill tone="alert" text={t('listing.advance', { months: periodLabel(t, l.advance_months) })} />
              <Pill tone="verified" text={l.available_from && new Date(l.available_from) > new Date() ? t('listing.availableFrom', { date: new Date(l.available_from).toLocaleDateString() }) : t('listing.availableNow')} />
              {distance ? <Pill text={t('listing.fromYou', { distance })} /> : null}
            </View>
            <ListenButton parts={spoken} />
          </Animated.View>

          <View style={{ flexDirection: 'row', gap: space.md }}>
            <View style={[styles.iconBox, { backgroundColor: c.primaryWash }]}>
              <Icon name="pin" color={c.primary} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="bodyStrong">{[l.property.district, l.town].filter(Boolean).join(', ') || l.town}</Text>
              {l.property.landmark ? <Text tone="soft">{l.property.landmark}</Text> : null}
              {l.property.digital_address ? (
                <Text tone="soft">
                  {`${t('listing.gps')} `}
                  <Text variant="bodyStrong">{l.property.digital_address}</Text>
                </Text>
              ) : null}
            </View>
            {l.property.digital_address ? (
              <Button
                variant="ghost"
                size="sm"
                label={t('common.copy')}
                onPress={async () => {
                  await Clipboard.setStringAsync(l.property.digital_address ?? '');
                  toast(t('common.copied'));
                }}
              />
            ) : null}
          </View>

          <MoveInCostCard rentGhs={Number(l.rent_ghs)} advanceMonths={l.advance_months} depositGhs={l.deposit_ghs} />

          {l.amenities.length ? (
            <View style={{ gap: space.md }}>
              <Text variant="heading" accessibilityRole="header">
                {t('listing.whatsHere')}
              </Text>
              <View style={styles.amenities}>
                {l.amenities.map((a: AmenityKey) => (
                  <View key={a} style={styles.amenity}>
                    <View style={[styles.iconBox, { backgroundColor: c.surfaceSunk }]}>
                      <Icon name={hasIcon(a) ? a : 'check'} size={22} />
                    </View>
                    <Text variant="label" style={{ flex: 1 }}>
                      {t(`amenities.${a}` as TKey)}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {simple ? null : <Text style={{ color: c.inkSoft }}>{l.description}</Text>}

          <View style={[styles.landlord, { backgroundColor: c.surface, borderColor: c.line }]}>
            <KenteBand height={6} />
            <View style={{ padding: space.lg, gap: space.md }}>
              <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
                <View style={[styles.avatar, { backgroundColor: c.verified }]}>
                  <Text variant="heading" style={{ color: c.onVerified }}>
                    {(l.landlord.full_name ?? '?').split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text variant="heading">{l.landlord.full_name ?? t('listing.landlord')}</Text>
                  {l.landlord.is_verified ? <VerifiedBadge caretaker={l.landlord.is_caretaker} /> : null}
                </View>
              </View>
              <Text variant="caption" tone="soft">
                {[
                  t('listing.memberSince', { year: new Date(l.landlord.member_since).getFullYear() }),
                  t('listing.livePlaces', { count: l.landlord.live_listings }),
                ].join(' · ')}
              </Text>
              {!l.is_owner ? <Button variant="secondary" label={t('listing.askToView')} leading={<Icon name="calendar" size={18} />} onPress={needPhone(async () => router.push({ pathname: '/viewing', params: { listing: l.id, name: l.landlord.full_name ?? '' } }))} /> : null}
            </View>
          </View>

          <View style={{ gap: space.md }}>
            <Text variant="heading" accessibilityRole="header">
              {t('listing.gettingThere')}
            </Text>
            <View style={[styles.mapBox, { borderColor: c.line }]}>
              <MapView
                provider={PROVIDER_GOOGLE}
                style={StyleSheet.absoluteFill}
                liteMode
                pointerEvents="none"
                customMapStyle={scheme === 'dark' ? MAP_STYLE_DARK : MAP_STYLE_LIGHT}
                initialRegion={{ latitude: l.latitude, longitude: l.longitude, latitudeDelta: 0.012, longitudeDelta: 0.012 }}
              >
                <Marker coordinate={l} anchor={{ x: 0.5, y: 1 }} tracksViewChanges={false}>
                  <PricePin rentGhs={Number(l.rent_ghs)} state="selected" />
                </Marker>
              </MapView>
            </View>
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Button style={{ flex: 1 }} variant="secondary" label={t('listing.drivingRoute')} leading={<Icon name="car" size={18} />} onPress={() => navigate('driving')} />
              <Button style={{ flex: 1 }} variant="secondary" label={t('listing.walkingRoute')} leading={<Icon name="walk" size={18} />} onPress={() => navigate('walking')} />
            </View>
          </View>

          <View style={[styles.safety, { backgroundColor: c.surfaceSunk }]}>
            <Icon name="shield" />
            <View style={{ flex: 1, gap: space.sm }}>
              <Text variant="label">{t('listing.safety')}</Text>
              {!l.is_owner ? (
                <Pressable accessibilityRole="button" onPress={needPhone(async () => router.push({ pathname: '/report', params: { listing: l.id } }))}>
                  <Text variant="bodyStrong" tone="danger">
                    {t('listing.report')}
                  </Text>
                </Pressable>
              ) : (
                <Text variant="caption" tone="soft">
                  {t('listing.yourListing')}
                </Text>
              )}
            </View>
          </View>
        </View>
        </WebColumn>
      </ScrollView>

      {!l.is_owner ? (
        <View style={[styles.actions, { backgroundColor: c.surface, borderTopColor: c.line, paddingBottom: insets.bottom + space.sm }]}>
          {simple ? (
            <View style={{ flex: 1, gap: space.sm }}>
              <View style={{ flexDirection: 'row', gap: space.sm }}>
                <Button style={{ flex: 1 }} size="lg" label={t('listing.call')} loading={busy === 'call'} leading={<Icon name="phone" size={20} color={c.onPrimary} />} onPress={withContact('call')} />
                <Button style={{ flex: 1 }} size="lg" variant="verified" label={t('listing.directions')} leading={<Icon name="navigate" size={18} color={c.onVerified} />} onPress={() => navigate()} />
              </View>
            </View>
          ) : (
            <>
              <IconButton icon="phone" tone="outline" label={t('listing.callLandlord')} onPress={withContact('call')} size={52} />
              <IconButton icon="whatsapp" tone="verified" label={t('listing.whatsappLandlord')} onPress={withContact('whatsapp')} size={52} />
              <IconButton icon="chat" tone="outline" label={t('listing.chatInApp')} onPress={chat} size={52} />
              <Button style={{ flex: 1 }} size="lg" label={t('listing.navigate')} leading={<Icon name="navigate" size={18} color={c.onPrimary} />} onPress={() => navigate()} />
            </>
          )}
        </View>
      ) : null}
    </View>
  );
}

const formatRent = (v: number | string) => money(v);

function Pill({ text, tone }: { text: string; tone?: 'alert' | 'verified' }) {
  const { c } = useTheme();
  const bg = tone === 'alert' ? c.alertWash : tone === 'verified' ? c.verifiedWash : c.surfaceSunk;
  const fg = tone === 'verified' ? c.verified : c.ink;
  return (
    <View style={{ minHeight: 32, paddingHorizontal: space.md, borderRadius: radius.pill, backgroundColor: bg, justifyContent: 'center' }}>
      <Text variant="label" style={{ color: fg, fontFamily: 'InstrumentSans_600SemiBold' }}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  topButtons: { position: 'absolute', left: space.lg, right: space.lg, flexDirection: 'row', justifyContent: 'space-between' },
  counter: { position: 'absolute', right: space.lg, bottom: 38, paddingHorizontal: space.md, paddingVertical: 4, borderRadius: radius.pill },
  body: { marginTop: -24, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: space.gutter, paddingTop: space.xl, gap: space.xl },
  featured: { marginLeft: 'auto', paddingHorizontal: space.sm, paddingVertical: 4, borderRadius: radius.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  iconBox: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  amenities: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.md },
  amenity: { width: '50%', flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingRight: space.sm },
  landlord: { borderRadius: radius.lg, borderWidth: 1, overflow: 'hidden' },
  avatar: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  mapBox: { height: 170, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1 },
  safety: { flexDirection: 'row', gap: space.md, padding: space.lg, borderRadius: radius.md },
  actions: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth * 2 },
});
