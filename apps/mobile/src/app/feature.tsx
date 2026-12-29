import { formatGhs } from '@rent-alert/shared';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, EmptyState, Header, Icon, Text, radius, space, toast, useTheme } from '@/design';
import { invalidateLandlord } from '@/features/landlord/api';
import { useAppConfig } from '@/lib/config';
import { supabase } from '@/lib/supabase';
import { useT } from '@/i18n';

/** Wait for the webhook to confirm the payment (the browser closing is not proof of payment). */
async function waitForPayment(reference: string, tries = 10): Promise<'success' | 'failed' | 'pending'> {
  for (let i = 0; i < tries; i++) {
    const { data } = await supabase.from('payments').select('status').eq('paystack_reference', reference).maybeSingle();
    if (data?.status === 'success') return 'success';
    if (data?.status === 'failed' || data?.status === 'abandoned') return 'failed';
    await new Promise((r) => setTimeout(r, 1500));
  }
  return 'pending';
}

export default function FeatureScreen() {
  const { listing, kind = 'boost' } = useLocalSearchParams<{ listing?: string; kind?: 'boost' | 'premium' }>();
  const { c } = useTheme();
  const t = useT();
  const config = useAppConfig();
  const plans = (kind === 'premium' ? config.data?.premium_plans : config.data?.boost_plans) ?? [];
  const [days, setDays] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const enabled = config.data?.payments_enabled && (kind !== 'premium' || config.data?.premium_enabled);

  const pay = async () => {
    if (!days) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke<{ reference: string; authorization_url: string }>('paystack-init', {
        body: { kind, listing_id: listing, days },
      });
      if (error || !data) throw error ?? new Error('no data');
      await WebBrowser.openAuthSessionAsync(data.authorization_url, 'rentalert://payments/done');
      const result = await waitForPayment(data.reference);
      if (result === 'success') {
        toast(t('payments.paid'), { icon: 'star' });
        await invalidateLandlord();
        router.back();
      } else if (result === 'failed') toast(t('payments.failed'), { tone: 'danger' });
    } catch {
      toast(t('payments.failed'), { tone: 'danger' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title={kind === 'premium' ? t('payments.premiumTitle') : t('payments.featureTitle')} />
      {!enabled ? (
        <EmptyState icon="star" body={t('payments.notOpen')} />
      ) : (
        <>
          <ScrollView contentContainerStyle={{ padding: space.gutter, gap: space.lg }}>
            <Text tone="soft">{kind === 'premium' ? t('payments.premiumBody') : t('payments.featureBody')}</Text>
            {plans.map((p) => {
              const on = days === p.days;
              return (
                <Pressable
                  key={p.days}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  onPress={() => setDays(p.days)}
                  style={{ minHeight: 64, borderRadius: radius.lg, borderWidth: 2, borderColor: on ? c.primary : c.line, backgroundColor: on ? c.primaryWash : c.surface, padding: space.lg, flexDirection: 'row', alignItems: 'center', gap: space.md }}
                >
                  <Icon name="star" color={on ? c.primary : c.inkSoft} />
                  <Text variant="bodyStrong" style={{ flex: 1 }}>
                    {t('payments.plan', { days: p.days, amount: formatGhs(p.amount_ghs) })}
                  </Text>
                  {on ? <Icon name="check" color={c.primary} strokeWidth={2.6} /> : null}
                </Pressable>
              );
            })}
          </ScrollView>
          <View style={{ padding: space.gutter }}>
            <Button size="lg" block disabled={!days} loading={busy} label={t('payments.pay')} onPress={() => void pay()} />
          </View>
        </>
      )}
    </SafeAreaView>
  );
}
