import {
  ADVANCE_OPTIONS,
  AMENITIES,
  MAX_LISTING_PHOTOS,
  MIN_LISTING_PHOTOS,
  PROPERTY_TYPES,
  formatGhs,
  moveInCost,
  type AmenityKey,
  type PropertyTypeKey,
} from '@rent-alert/shared';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInRight, LinearTransition, ZoomIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Button,
  Chip,
  EmptyState,
  Field,
  Header,
  Icon,
  IconButton,
  ListingCard,
  MoveInCostCard,
  Segmented,
  Switch,
  Text,
  hasIcon,
  radius,
  space,
  toast,
  useRollingNumber,
  useTheme,
} from '@/design';
import { errorMessage, useProfile } from '@/features/auth';
import { addListingPhotos, createListing, publishListing, uploadImage, useMyProperties } from '@/features/landlord/api';
import { pickPhotos, takePhoto, type Picked } from '@/features/landlord/media';
import { periodLabel, typeLabel } from '@/features/listings/labels';
import { useT, type TKey } from '@/i18n';

const APP_STARTED_AT = Date.now();
const STEPS = ['place', 'type', 'price', 'amenities', 'photos', 'describe', 'review'] as const;
type Step = (typeof STEPS)[number];

export default function NewListing() {
  const params = useLocalSearchParams<{ property?: string }>();
  const { c } = useTheme();
  const t = useT();
  const { data: profile } = useProfile();
  const properties = useMyProperties();
  const [step, setStep] = useState(params.property ? 1 : 0);
  const [propertyId, setPropertyId] = useState<string | undefined>(params.property);
  const [type, setType] = useState<PropertyTypeKey>('chamber_hall_sc');
  const [bedrooms, setBedrooms] = useState(1);
  const [bathrooms, setBathrooms] = useState(1);
  const [rent, setRent] = useState('');
  const [advance, setAdvance] = useState(12);
  const [hasDeposit, setHasDeposit] = useState(false);
  const [deposit, setDeposit] = useState('');
  const [amenities, setAmenities] = useState<AmenityKey[]>([]);
  const [photos, setPhotos] = useState<Picked[]>([]);
  const [description, setDescription] = useState('');
  const [availableIn, setAvailableIn] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);

  const rentNum = Number(rent.replace(/[^\d]/g, '')) || 0;
  const depositNum = hasDeposit ? Number(deposit.replace(/[^\d]/g, '')) || 0 : 0;
  const total = moveInCost({ rentGhs: rentNum, advanceMonths: advance, depositGhs: depositNum }).total;
  const rolling = useRollingNumber(total);
  const needsBeds = PROPERTY_TYPES.find((p) => p.key === type)?.hasBedrooms ?? false;
  const current: Step = STEPS[step]!;

  const valid: Record<Step, boolean> = {
    place: !!propertyId,
    type: true,
    price: rentNum > 0 && rentNum <= 1_000_000,
    amenities: true,
    photos: photos.length >= MIN_LISTING_PHOTOS,
    describe: description.trim().length >= 30,
    review: true,
  };

  const availableFrom = () => {
    if (!availableIn) return null;
    const d = new Date();
    d.setDate(d.getDate() + availableIn);
    return d.toISOString().slice(0, 10);
  };

  const save = async (publish: boolean) => {
    if (!propertyId) return;
    setBusy(publish ? 'publish' : 'draft');
    try {
      const id = await createListing({
        propertyId,
        type,
        bedrooms: needsBeds ? bedrooms : null,
        bathrooms: needsBeds ? bathrooms : null,
        rentGhs: rentNum,
        advanceMonths: advance,
        depositGhs: depositNum || null,
        amenities,
        description,
        availableFrom: availableFrom(),
      });
      const uploaded = [];
      for (let i = 0; i < photos.length; i++) {
        setBusy(t('wizard.uploading', { index: i + 1, total: photos.length }));
        uploaded.push(await uploadImage('listing-photos', photos[i]!.uri, id));
      }
      await addListingPhotos(id, uploaded);
      if (publish && profile?.is_verified_landlord) {
        const status = await publishListing(id);
        toast(status === 'active' ? t('landlord.published') : t('landlord.sentForReview'), { icon: 'check' });
      } else if (publish) {
        toast(t('wizard.needVerification'), { icon: 'idCard' });
      }
      router.replace({ pathname: '/landlord/listing/[id]', params: { id } });
    } catch (e) {
      toast(errorMessage(e, t('errors.uploadFailed')), { tone: 'danger' });
    } finally {
      setBusy(null);
    }
  };

  const addPhotos = async (camera: boolean) => {
    const room = MAX_LISTING_PHOTOS - photos.length;
    if (room <= 0) return;
    const picked = camera ? [await takePhoto()].filter((p): p is Picked => !!p) : await pickPhotos(room);
    setPhotos((p) => [...p, ...picked].slice(0, MAX_LISTING_PHOTOS));
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <Header
        title={t('wizard.title')}
        subtitle={t('wizard.step', { step: step + 1, total: STEPS.length })}
        onBack={() => (step > (params.property ? 1 : 0) ? setStep(step - 1) : router.back())}
      />
      <View style={styles.progress}>
        {STEPS.map((s, i) => (
          <View key={s} style={[styles.bar, { backgroundColor: i <= step ? c.primary : c.line }]} />
        ))}
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: space.gutter, gap: space.xl, paddingBottom: space.xxl }} keyboardShouldPersistTaps="handled">
          <Animated.View key={current} entering={FadeInRight.springify().damping(20)} style={{ gap: space.lg }}>
            {current === 'place' ? (
              <>
                <Text variant="title">{t('wizard.choosePlace')}</Text>
                {(properties.data ?? []).length === 0 && !properties.isLoading ? (
                  <EmptyState icon="house" body={t('landlord.noPlaces')} />
                ) : (
                  (properties.data ?? []).map((p) => (
                    <Pressable
                      key={p.id}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: propertyId === p.id }}
                      onPress={() => setPropertyId(p.id)}
                      style={[styles.option, { borderColor: propertyId === p.id ? c.primary : c.line, backgroundColor: c.surface }]}
                    >
                      <Icon name="house" color={c.primary} />
                      <View style={{ flex: 1 }}>
                        <Text variant="bodyStrong">{p.name}</Text>
                        <Text variant="caption" tone="soft">
                          {`${p.town} · ${t(`property.status.${p.status}` as TKey)}`}
                        </Text>
                      </View>
                      {propertyId === p.id ? <Icon name="check" color={c.primary} strokeWidth={2.6} /> : null}
                    </Pressable>
                  ))
                )}
                <Button variant="secondary" leading={<Icon name="plus" size={18} />} label={t('landlord.addPlace')} onPress={() => router.push('/landlord/property/new')} />
              </>
            ) : null}

            {current === 'type' ? (
              <>
                <Text variant="title">{t('wizard.typeTitle')}</Text>
                <View style={{ gap: space.sm }}>
                  {PROPERTY_TYPES.map((p) => (
                    <Pressable
                      key={p.key}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: type === p.key }}
                      onPress={() => setType(p.key)}
                      style={[styles.option, { borderColor: type === p.key ? c.primary : c.line, backgroundColor: type === p.key ? c.primaryWash : c.surface }]}
                    >
                      <Text variant="bodyStrong" style={{ flex: 1 }}>
                        {typeLabel(t, p.key)}
                      </Text>
                      {type === p.key ? <Icon name="check" color={c.primary} strokeWidth={2.6} /> : null}
                    </Pressable>
                  ))}
                </View>
                {needsBeds ? (
                  <View style={{ gap: space.md }}>
                    <Text variant="heading">{t('wizard.bedrooms')}</Text>
                    <Segmented label={t('wizard.bedrooms')} value={bedrooms} onChange={setBedrooms} options={[1, 2, 3, 4, 5].map((n) => ({ value: n, label: n === 5 ? '5+' : String(n) }))} />
                    <Text variant="heading">{t('wizard.bathrooms')}</Text>
                    <Segmented label={t('wizard.bathrooms')} value={bathrooms} onChange={setBathrooms} options={[1, 2, 3, 4].map((n) => ({ value: n, label: n === 4 ? '4+' : String(n) }))} />
                  </View>
                ) : null}
              </>
            ) : null}

            {current === 'price' ? (
              <>
                <Text variant="title">{t('wizard.priceTitle')}</Text>
                <Field large label={t('wizard.rent')} prefix="₵" suffix={t('common.perMonth')} keyboardType="number-pad" value={rent} onChangeText={setRent} autoFocus />
                <View style={{ gap: space.sm }}>
                  <Text variant="label" style={{ fontFamily: 'InstrumentSans_600SemiBold' }}>
                    {t('wizard.advance')}
                  </Text>
                  <View style={styles.advanceGrid}>
                    {ADVANCE_OPTIONS.map((m) => {
                      const on = advance === m;
                      return (
                        <Pressable
                          key={m}
                          accessibilityRole="radio"
                          accessibilityLabel={periodLabel(t, m)}
                          accessibilityState={{ checked: on }}
                          onPress={() => setAdvance(m)}
                          style={[styles.advance, { backgroundColor: on ? c.ink : c.surface, borderColor: on ? c.ink : c.line, transform: [{ scale: on ? 1.06 : 1 }] }]}
                        >
                          <Text variant="heading" style={{ color: on ? c.bg : c.ink, fontFamily: 'BricolageGrotesque_700Bold' }}>
                            {String(m)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Text variant="caption" tone="soft">
                    {t('wizard.advanceHint')}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                  <View style={{ flex: 1 }}>
                    <Text variant="bodyStrong">{t('wizard.depositToggle')}</Text>
                    <Text variant="caption" tone="soft">
                      {t('wizard.depositBody')}
                    </Text>
                  </View>
                  <Switch label={t('wizard.depositToggle')} value={hasDeposit} onChange={setHasDeposit} />
                </View>
                {hasDeposit ? <Field label={t('wizard.depositAmount')} prefix="₵" keyboardType="number-pad" value={deposit} onChangeText={setDeposit} /> : null}
                <View style={[styles.preview, { backgroundColor: c.surface, borderColor: c.line }]}>
                  <Text variant="overline" tone="soft">
                    {t('wizard.tenantsSee')}
                  </Text>
                  <Text variant="bodyStrong">{`${formatGhs(rentNum)} ${t('common.perMonth')} · ${t('listing.advance', { months: periodLabel(t, advance) })}`}</Text>
                  <Text tone="soft">
                    {`${t('listing.toMoveIn')}: `}
                    <Text variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>
                      {formatGhs(rolling)}
                    </Text>
                  </Text>
                </View>
              </>
            ) : null}

            {current === 'amenities' ? (
              <>
                <Text variant="title">{t('wizard.amenitiesTitle')}</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                  {AMENITIES.map((a) => (
                    <Chip
                      key={a.key}
                      label={t(`amenities.${a.key}` as TKey)}
                      selected={amenities.includes(a.key)}
                      leading={hasIcon(a.key) ? <Icon name={a.key} size={18} color={amenities.includes(a.key) ? c.bg : c.ink} /> : undefined}
                      onPress={() => setAmenities((s) => (s.includes(a.key) ? s.filter((x) => x !== a.key) : [...s, a.key]))}
                    />
                  ))}
                </View>
              </>
            ) : null}

            {current === 'photos' ? (
              <>
                <Text variant="title">{t('wizard.photosTitle')}</Text>
                <Text tone="soft">{t('wizard.photosBody', { min: MIN_LISTING_PHOTOS })}</Text>
                <View style={styles.photoGrid}>
                  {photos.map((p, i) => (
                    <Animated.View key={p.uri} layout={LinearTransition} entering={ZoomIn.springify().damping(14)} style={[styles.photo, { backgroundColor: c.surfaceSunk }]}>
                      <Image source={{ uri: p.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
                      <View style={styles.photoRemove}>
                        <IconButton icon="close" size={32} label={t('common.remove')} onPress={() => setPhotos((s) => s.filter((_, j) => j !== i))} />
                      </View>
                      {i === 0 ? (
                        <View style={[styles.cover, { backgroundColor: c.alert }]}>
                          <Text variant="overline" style={{ color: c.onAlert }}>
                            {'1'}
                          </Text>
                        </View>
                      ) : null}
                    </Animated.View>
                  ))}
                </View>
                <Text variant="caption" tone="soft">
                  {t('wizard.photosCount', { count: photos.length, max: MAX_LISTING_PHOTOS })}
                </Text>
                <View style={{ flexDirection: 'row', gap: space.sm }}>
                  <Button style={{ flex: 1 }} variant="secondary" leading={<Icon name="image" size={18} />} label={t('wizard.addPhotos')} onPress={() => void addPhotos(false)} />
                  <Button variant="secondary" leading={<Icon name="camera" size={18} />} label={t('verify.takePhoto')} onPress={() => void addPhotos(true)} />
                </View>
                <Text variant="caption" tone="soft">
                  {t('wizard.photosTips')}
                </Text>
              </>
            ) : null}

            {current === 'describe' ? (
              <>
                <Text variant="title">{t('wizard.describeTitle')}</Text>
                <Field
                  label={t('wizard.describeTitle')}
                  hint={description.trim().length < 30 ? t('wizard.describeTooShort', { min: 30 }) : t('wizard.describeHint')}
                  value={description}
                  onChangeText={setDescription}
                  multiline
                  maxLength={2000}
                  style={{ minHeight: 140, textAlignVertical: 'top' }}
                />
                <Text variant="heading">{t('wizard.availableFrom')}</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                  {[0, 14, 30, 60].map((d) => (
                    <Chip
                      key={d}
                      label={d === 0 ? t('wizard.availableNow') : new Date(APP_STARTED_AT + d * 86_400_000).toLocaleDateString([], { day: 'numeric', month: 'short' })}
                      selected={availableIn === d}
                      onPress={() => setAvailableIn(d)}
                    />
                  ))}
                </View>
              </>
            ) : null}

            {current === 'review' ? (
              <>
                <Text variant="title">{t('wizard.reviewTitle')}</Text>
                <ListingCard
                  listing={{ id: 'draft', rentGhs: rentNum, advanceMonths: advance, type, bedrooms: needsBeds ? bedrooms : null, town: properties.data?.find((p) => p.id === propertyId)?.town ?? '', photoUrl: photos[0]?.uri ?? null }}
                />
                <MoveInCostCard rentGhs={rentNum} advanceMonths={advance} depositGhs={depositNum} />
                {!profile?.is_verified_landlord ? (
                  <View style={{ backgroundColor: c.alertWash, padding: space.lg, borderRadius: radius.md }}>
                    <Text>{t('wizard.needVerification')}</Text>
                  </View>
                ) : null}
              </>
            ) : null}
          </Animated.View>
        </ScrollView>
        <View style={{ padding: space.gutter, gap: space.sm }}>
          {current === 'review' ? (
            <>
              <Button size="lg" block loading={busy === 'publish'} disabled={!!busy} label={busy && busy !== 'draft' && busy !== 'publish' ? busy : t('wizard.publish')} onPress={() => void save(true)} />
              <Button size="lg" block variant="ghost" loading={busy === 'draft'} disabled={!!busy} label={t('wizard.saveDraft')} onPress={() => void save(false)} />
            </>
          ) : (
            <Button size="lg" block disabled={!valid[current]} label={t('wizard.continueTo')} onPress={() => setStep(step + 1)} />
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  progress: { flexDirection: 'row', gap: 6, paddingHorizontal: space.gutter },
  bar: { flex: 1, height: 4, borderRadius: 2 },
  option: { minHeight: 60, borderRadius: radius.md, borderWidth: 2, paddingHorizontal: space.lg, paddingVertical: space.md, flexDirection: 'row', alignItems: 'center', gap: space.md },
  advanceGrid: { flexDirection: 'row', gap: space.sm },
  advance: { flex: 1, height: 52, borderRadius: radius.md, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  preview: { borderRadius: radius.lg, borderWidth: 1, padding: space.lg, gap: space.xs },
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  photo: { width: '31.5%', aspectRatio: 1, borderRadius: radius.md, overflow: 'hidden' },
  photoRemove: { position: 'absolute', top: 4, right: 4 },
  cover: { position: 'absolute', left: 6, bottom: 6, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
});
