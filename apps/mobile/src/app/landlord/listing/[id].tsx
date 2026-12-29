import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Field, Header, Icon, ListingCard, MoveInCostCard, Skeleton, Text, radius, space, toast, useTheme } from '@/design';
import { errorMessage, useProfile } from '@/features/auth';
import { deleteDraft, publishListing, setListingStatus, updateRent, useMyListings } from '@/features/landlord/api';
import { useListing } from '@/features/listings/api';
import { storageUrl } from '@/lib/supabase';
import { useAppConfig } from '@/lib/config';
import { useT, type TKey } from '@/i18n';

export default function ManageListing() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  const t = useT();
  const { data: profile } = useProfile();
  const config = useAppConfig();
  const detail = useListing(id);
  const mine = useMyListings();
  const row = mine.data?.find((l) => l.id === id);
  const [rent, setRent] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const run = (key: string, fn: () => Promise<unknown>, ok?: string) => async () => {
    setBusy(key);
    try {
      await fn();
      if (ok) toast(ok);
      void detail.refetch();
    } catch (e) {
      toast(errorMessage(e, t('common.somethingWrong')), { tone: 'danger' });
    } finally {
      setBusy(null);
    }
  };

  if (!row || !detail.data) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg, padding: space.gutter, gap: space.lg }}>
        <Skeleton width="100%" height={220} />
        <Skeleton width="70%" height={30} />
      </SafeAreaView>
    );
  }
  const l = detail.data;
  const status = row.status;
  const featured = row.featured_until && new Date(row.featured_until) > new Date();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title={t(`landlord.status.${status}` as TKey)} subtitle={l.property.name} />
      <ScrollView contentContainerStyle={{ padding: space.gutter, gap: space.xl, paddingBottom: space.xxxl }}>
        <ListingCard
          listing={{ id: l.id, rentGhs: Number(l.rent_ghs), advanceMonths: l.advance_months, type: l.type, bedrooms: l.bedrooms, town: l.town, photoUrl: storageUrl(l.photos[0]?.path, { width: 720 }), isFeatured: !!featured }}
          onPress={() => router.push(`/listing/${l.id}`)}
        />
        <Text variant="caption" tone="soft">
          {[t('landlord.views', { count: row.view_count }), t('landlord.leads', { count: row.leads7d }), featured ? t('landlord.featuredUntil', { date: new Date(row.featured_until!).toLocaleDateString() }) : null].filter(Boolean).join(' · ')}
        </Text>
        {row.review_notes ? (
          <View style={{ backgroundColor: c.alertWash, padding: space.lg, borderRadius: radius.md }}>
            <Text>{t('landlord.reviewNotes', { notes: row.review_notes })}</Text>
          </View>
        ) : null}

        {status === 'draft' || status === 'rented' || status === 'expired' ? (
          <View style={{ gap: space.sm }}>
            {profile?.is_verified_landlord ? (
              <Button
                size="lg"
                block
                loading={busy === 'publish'}
                label={status === 'draft' ? t('landlord.publish') : t('landlord.renew')}
                onPress={run('publish', async () => {
                  const s = await publishListing(l.id);
                  toast(s === 'active' ? t('landlord.published') : t('landlord.sentForReview'));
                })}
              />
            ) : (
              <Button size="lg" block variant="verified" label={t('landlord.verify')} onPress={() => router.push('/landlord/verify')} />
            )}
            {status === 'draft' ? (
              <Button block variant="ghost" loading={busy === 'delete'} label={t('common.remove')} onPress={run('delete', async () => { await deleteDraft(l.id); router.back(); })} />
            ) : null}
          </View>
        ) : null}

        {status === 'active' ? (
          <View style={{ gap: space.md }}>
            <Button size="lg" block loading={busy === 'renew'} label={t('landlord.renew')} onPress={run('renew', () => publishListing(l.id), t('landlord.renewed'))} />
            <Button size="lg" block variant="secondary" loading={busy === 'rented'} label={t('landlord.markRented')} onPress={run('rented', () => setListingStatus(l.id, 'rented'), t('landlord.markRentedDone'))} />
            {config.data?.payments_enabled && !featured ? (
              <Button size="lg" block variant="alert" leading={<Icon name="star" size={18} />} label={t('landlord.feature')} onPress={() => router.push({ pathname: '/feature', params: { listing: l.id } })} />
            ) : null}
            <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'flex-end' }}>
              <View style={{ flex: 1 }}>
                <Field label={t('wizard.rent')} prefix="₵" keyboardType="number-pad" placeholder={String(Number(l.rent_ghs))} value={rent} onChangeText={setRent} />
              </View>
              <Button
                label={t('common.save')}
                disabled={!Number(rent)}
                loading={busy === 'rent'}
                onPress={run('rent', async () => {
                  await updateRent(l.id, Number(rent));
                  setRent('');
                }, t('common.done'))}
              />
            </View>
          </View>
        ) : null}

        <MoveInCostCard rentGhs={Number(l.rent_ghs)} advanceMonths={l.advance_months} depositGhs={l.deposit_ghs} />
      </ScrollView>
    </SafeAreaView>
  );
}
