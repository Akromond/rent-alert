import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Icon, KenteBand, Text, radius, space, useRollingNumber, useTheme, type IconName } from '@/design';
import { useProfile } from '@/features/auth';
import { useDashboardStats, useMyListings, useMyVerification } from '@/features/landlord/api';
import { money, typeLabel } from '@/features/listings/labels';
import { useT, type TKey } from '@/i18n';

const APP_STARTED_AT = Date.now();

function Stat({ icon, value, label, delay }: { icon: IconName; value: number; label: TKey; delay: number }) {
  const { c } = useTheme();
  const t = useT();
  const shown = useRollingNumber(value * 10) / 10;
  return (
    <Animated.View entering={FadeInDown.delay(delay).springify().damping(18)} style={[styles.stat, { backgroundColor: c.surface, borderColor: c.line }]}>
      <Icon name={icon} size={20} color={c.primary} />
      <Text variant="title" style={{ fontVariant: ['tabular-nums'] }}>
        {String(Math.round(shown))}
      </Text>
      <Text variant="caption" tone="soft">
        {t(label)}
      </Text>
    </Animated.View>
  );
}

export default function Dashboard() {
  const { c } = useTheme();
  const t = useT();
  const { data: profile } = useProfile();
  const verification = useMyVerification();
  const stats = useDashboardStats();
  const listings = useMyListings();
  const v = verification.data;
  const verified = !!profile?.is_verified_landlord;
  const soon = APP_STARTED_AT + 5 * 86_400_000;
  const attention = (listings.data ?? []).filter(
    (l) => l.status === 'draft' || (l.status === 'pending' && l.review_notes) || (l.status === 'active' && l.expires_at && new Date(l.expires_at).getTime() < soon),
  );

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ padding: space.gutter, gap: space.xl, paddingBottom: space.xxxl }}>
        <View style={{ gap: space.xs }}>
          <Text variant="overline" tone="soft">
            {t('landlord.dashboardTitle')}
          </Text>
          <Text variant="hero">{t('landlord.greeting', { name: (profile?.full_name ?? '').split(' ')[0] || t('profile.guest') })}</Text>
        </View>

        {!verified ? (
          <View style={[styles.banner, { backgroundColor: v?.status === 'rejected' ? c.primaryWash : c.verifiedWash }]}>
            <KenteBand height={5} />
            <View style={{ padding: space.lg, gap: space.sm }}>
              <Text variant="heading">
                {v?.status === 'pending' ? t('landlord.verifyPendingTitle') : v?.status === 'rejected' ? t('landlord.verifyRejectedTitle') : t('landlord.verifyBannerTitle')}
              </Text>
              <Text tone="soft">
                {v?.status === 'pending' ? t('landlord.verifyPendingBody') : v?.status === 'rejected' && v.review_notes ? t('landlord.reviewNotes', { notes: v.review_notes }) : t('landlord.verifyBannerBody')}
              </Text>
              {v?.status !== 'pending' ? <Button variant="verified" label={t('landlord.verify')} onPress={() => router.push('/landlord/verify')} /> : null}
            </View>
          </View>
        ) : null}

        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Stat icon="eye" value={stats.data?.views ?? 0} label="landlord.views7d" delay={60} />
          <Stat icon="phone" value={stats.data?.contacts ?? 0} label="landlord.leads7d" delay={120} />
          <Stat icon="calendar" value={stats.data?.viewings ?? 0} label="landlord.viewingsUpcoming" delay={180} />
        </View>

        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Button style={{ flex: 1 }} size="lg" leading={<Icon name="plus" size={20} color={c.onPrimary} />} label={t('landlord.addUnit')} onPress={() => router.push('/landlord/listing/new')} />
          <Button size="lg" variant="outline" leading={<Icon name="house" size={20} />} label={t('landlord.addPlace')} onPress={() => router.push('/landlord/property/new')} />
        </View>

        {attention.length ? (
          <View style={{ gap: space.sm }}>
            {attention.map((l) => (
              <Pressable
                key={l.id}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/landlord/listing/[id]', params: { id: l.id } })}
                style={[styles.row, { backgroundColor: c.surface, borderColor: c.line }]}
              >
                <Icon name={l.status === 'draft' ? 'pencil' : l.status === 'pending' ? 'warning' : 'clock'} color={c.primary} />
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong">{`${typeLabel(t, l.type, l.bedrooms)} · ${money(l.rent_ghs)}`}</Text>
                  <Text variant="caption" tone="soft">
                    {l.status === 'active' && l.expires_at
                      ? t('landlord.endsIn', { count: Math.max(1, Math.ceil((new Date(l.expires_at).getTime() - APP_STARTED_AT) / 86_400_000)) })
                      : l.review_notes
                        ? t('landlord.reviewNotes', { notes: l.review_notes })
                        : t(`landlord.status.${l.status}` as TKey)}
                  </Text>
                </View>
                <Icon name="forward" color={c.inkMuted} />
              </Pressable>
            ))}
          </View>
        ) : null}

        <Button variant="secondary" leading={<Icon name="calendar" size={18} />} label={t('profile.viewings')} onPress={() => router.push('/viewings')} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  banner: { borderRadius: radius.lg, overflow: 'hidden' },
  stat: { flex: 1, borderRadius: radius.lg, borderWidth: 1, padding: space.md, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.md, borderWidth: 1 },
});
