import { DIGITAL_ADDRESS_RE, REGIONS, distanceMeters, isInGhana, normalizeDigitalAddress, type LatLng, type RegionKey } from '@rent-alert/shared';
import { Image } from 'expo-image';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import MapView from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Chip, Field, Header, Icon, Text, radius, space, toast, useTheme } from '@/design';
import { useProfile } from '@/features/auth';
import { createProperty, uploadImage, useMyVerification } from '@/features/landlord/api';
import { pickPhotos, takePhoto, type Picked } from '@/features/landlord/media';
import { FALLBACK_CENTER, useLocation } from '@/features/location';
import { MAP_STYLE_DARK, MAP_STYLE_LIGHT, mapProvider } from '@/features/map/style';
import { useT } from '@/i18n';

const nearestRegion = (p: LatLng): RegionKey =>
  REGIONS.reduce((best, r) => (distanceMeters(p, r.center) < distanceMeters(p, best.center) ? r : best), REGIONS[0]).key;

function DocButton({ value, onPick, label }: { value: Picked | null; onPick: (p: Picked) => void; label: string }) {
  const { c } = useTheme();
  const t = useT();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      <View style={[styles.docThumb, { backgroundColor: c.surfaceSunk, borderColor: c.line }]}>
        {value ? <Image source={{ uri: value.uri }} style={StyleSheet.absoluteFill} contentFit="cover" /> : <Icon name="document" color={c.inkMuted} />}
      </View>
      <View style={{ flex: 1, gap: space.xs }}>
        <Text variant="bodyStrong">{label}</Text>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Button size="sm" variant="secondary" leading={<Icon name="camera" size={16} />} label={t('verify.takePhoto')} onPress={async () => { const p = await takePhoto(); if (p) onPick(p); }} />
          <Button size="sm" variant="ghost" label={t('verify.choose')} onPress={async () => { const [p] = await pickPhotos(1); if (p) onPick(p); }} />
        </View>
      </View>
    </View>
  );
}

export default function NewProperty() {
  const { c, scheme } = useTheme();
  const t = useT();
  const coords = useLocation((s) => s.coords);
  const { data: profile } = useProfile();
  const verification = useMyVerification();
  const caretaker = verification.data?.kind === 'caretaker' || (profile?.roles.includes('caretaker') && !profile.roles.includes('landlord'));
  const map = useRef<MapView>(null);
  const [pin, setPin] = useState<LatLng>(coords ?? FALLBACK_CENTER);
  const [region, setRegion] = useState<RegionKey>(nearestRegion(coords ?? FALLBACK_CENTER));
  const [name, setName] = useState('');
  const [gps, setGps] = useState('');
  const [town, setTown] = useState('');
  const [landmark, setLandmark] = useState('');
  const [ownership, setOwnership] = useState<Picked | null>(null);
  const [letter, setLetter] = useState<Picked | null>(null);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const movePin = async (p: LatLng) => {
    setPin(p);
    setRegion(nearestRegion(p));
    try {
      const [r] = await Location.reverseGeocodeAsync(p);
      if (r && !town) setTown(r.district || r.subregion || r.city || '');
    } catch {
      // Town can be typed.
    }
  };

  const save = async () => {
    const e: Record<string, string> = {};
    const address = gps ? normalizeDigitalAddress(gps) : '';
    if (name.trim().length < 2) e.name = t('auth.nameInvalid');
    if (town.trim().length < 2) e.town = t('auth.nameInvalid');
    if (address && !DIGITAL_ADDRESS_RE.test(address)) e.gps = t('property.digitalAddressInvalid');
    if (!isInGhana(pin)) e.pin = t('property.outsideGhana');
    if (!ownership || (caretaker && !letter)) e.docs = t('property.proofBody');
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const docs: { kind: 'ownership' | 'caretaker_authorization'; path: string }[] = [
        { kind: 'ownership', path: (await uploadImage('property-docs', ownership!.uri, 'property', 1800)).path },
      ];
      if (letter) docs.push({ kind: 'caretaker_authorization', path: (await uploadImage('property-docs', letter.uri, 'property', 1800)).path });
      const id = await createProperty({ name, location: pin, digitalAddress: address || undefined, region, town, landmark, docs });
      toast(t('property.saved'));
      router.replace({ pathname: '/landlord/listing/new', params: { property: id } });
    } catch {
      toast(t('common.somethingWrong'), { tone: 'danger' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title={t('property.newTitle')} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ paddingBottom: space.xxl, gap: space.lg }} keyboardShouldPersistTaps="handled">
          <View style={{ height: 260 }}>
            <MapView
              ref={map}
              provider={mapProvider}
              style={StyleSheet.absoluteFill}
              customMapStyle={scheme === 'dark' ? MAP_STYLE_DARK : MAP_STYLE_LIGHT}
              initialRegion={{ ...pin, latitudeDelta: 0.006, longitudeDelta: 0.006 }}
              showsUserLocation
              onRegionChangeComplete={(r) => void movePin({ latitude: r.latitude, longitude: r.longitude })}
            />
            <View pointerEvents="none" style={styles.pinWrap}>
              <Icon name="pin" size={44} color={c.primary} strokeWidth={2.4} />
            </View>
          </View>
          <View style={{ paddingHorizontal: space.gutter, gap: space.lg }}>
            <Text variant="caption" tone="soft">
              {t('property.pinHint')}
            </Text>
            {errors.pin ? <Text tone="danger">{errors.pin}</Text> : null}
            <Button
              variant="secondary"
              leading={<Icon name="locate" size={18} />}
              label={t('property.useMyLocation')}
              onPress={async () => {
                const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }).catch(() => null);
                if (!pos) return;
                const p = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
                map.current?.animateToRegion({ ...p, latitudeDelta: 0.004, longitudeDelta: 0.004 }, 500);
                void movePin(p);
              }}
            />
            <Field label={t('property.name')} placeholder={t('property.nameHint')} value={name} onChangeText={setName} error={errors.name} />
            <Field label={`${t('property.digitalAddress')} (${t('common.optional')})`} placeholder={t('property.digitalAddressHint')} autoCapitalize="characters" value={gps} onChangeText={setGps} error={errors.gps} />
            <View style={{ gap: space.sm }}>
              <Text variant="label" style={{ fontFamily: 'InstrumentSans_600SemiBold' }}>
                {t('property.region')}
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
                {REGIONS.map((r) => (
                  <Chip key={r.key} label={r.label} selected={region === r.key} onPress={() => setRegion(r.key)} />
                ))}
              </ScrollView>
            </View>
            <Field label={t('property.town')} value={town} onChangeText={setTown} error={errors.town} />
            <Field label={`${t('property.landmark')} (${t('common.optional')})`} placeholder={t('property.landmarkHint')} value={landmark} onChangeText={setLandmark} />

            <View style={{ gap: space.md, padding: space.lg, borderRadius: radius.lg, backgroundColor: c.surface, borderWidth: 1, borderColor: errors.docs ? c.danger : c.line }}>
              <Text variant="heading">{t('property.proofTitle')}</Text>
              <Text variant="caption" tone="soft">
                {t('property.proofBody')}
              </Text>
              <DocButton value={ownership} onPick={setOwnership} label={t('property.ownershipDoc')} />
              {caretaker ? <DocButton value={letter} onPick={setLetter} label={t('property.caretakerDoc')} /> : null}
            </View>
          </View>
        </ScrollView>
        <View style={{ padding: space.gutter }}>
          <Button size="lg" block loading={busy} label={t('property.save')} onPress={() => void save()} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  pinWrap: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', paddingBottom: 40 },
  docThumb: { width: 64, height: 64, borderRadius: radius.md, borderWidth: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
});
