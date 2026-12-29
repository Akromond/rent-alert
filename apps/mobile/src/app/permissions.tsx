import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Icon, ListenButton, RadarRings, Text, space, useTheme, type IconName } from '@/design';
import { startAlerts } from '@/features/alerts/engine';
import { ensureSession } from '@/features/auth';
import { useComfort } from '@/features/comfort/store';
import { requestBackground, requestForeground } from '@/features/location';
import { requestNotifications } from '@/features/notifications';
import { useT, type TKey } from '@/i18n';

type Step = { icon: IconName; title: TKey; body: TKey; action: TKey; run: () => Promise<unknown> };

/** One permission at a time, each explained in plain words before the system asks. */
export default function Permissions() {
  const { c } = useTheme();
  const t = useT();
  const update = useComfort((s) => s.update);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);

  const steps: Step[] = [
    { icon: 'pin', title: 'onboarding.locationTitle', body: 'onboarding.locationBody', action: 'onboarding.locationAllow', run: requestForeground },
    { icon: 'bell', title: 'onboarding.notificationsTitle', body: 'onboarding.notificationsBody', action: 'onboarding.notificationsAllow', run: requestNotifications },
    {
      icon: 'radar',
      title: 'onboarding.locationAlwaysTitle',
      body: 'onboarding.locationAlwaysBody',
      action: 'onboarding.locationAlways',
      run: async () => {
        if (await requestBackground()) await startAlerts().catch(() => {});
      },
    },
  ];

  const finish = async () => {
    update({ onboarded: true });
    await ensureSession().catch(() => {});
    router.replace('/home');
  };

  const next = async (run: boolean) => {
    const current = steps[step]!;
    setBusy(true);
    try {
      if (run) await current.run();
    } catch {
      // A refused permission is fine: the app works without it.
    }
    setBusy(false);
    if (step < steps.length - 1) setStep(step + 1);
    else await finish();
  };

  const s = steps[step]!;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ flex: 1, padding: space.gutter, justifyContent: 'center', gap: space.xl }}>
        <Animated.View key={`art-${step}`} entering={FadeIn.duration(400)} style={{ alignItems: 'center', justifyContent: 'center', height: 220 }}>
          <RadarRings size={220} />
          <View style={{ position: 'absolute', width: 84, height: 84, borderRadius: 42, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={s.icon} size={40} color={c.onPrimary} />
          </View>
        </Animated.View>
        <Animated.View key={`text-${step}`} entering={FadeInDown.springify().damping(18)} style={{ gap: space.md }}>
          <Text variant="overline" tone="soft">
            {`${step + 1} / ${steps.length}`}
          </Text>
          <Text variant="hero" accessibilityRole="header">
            {t(s.title)}
          </Text>
          <Text tone="soft">{t(s.body)}</Text>
          <ListenButton parts={[{ key: s.title }, { key: s.body }]} />
        </Animated.View>
      </View>
      <View style={{ padding: space.gutter, gap: space.sm }}>
        <Button size="lg" block loading={busy} label={t(s.action)} onPress={() => void next(true)} />
        <Button size="lg" block variant="ghost" label={t('common.notNow')} onPress={() => void next(false)} />
      </View>
    </SafeAreaView>
  );
}
