import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Button, LogoMark, Text, useTheme } from '@/design';
import { ensureSession, useAuth, useProfile } from '@/features/auth';
import { useComfort } from '@/features/comfort/store';
import { useT } from '@/i18n';

/** Decides where the app opens: first-run flow, the tenant home or the landlord home. */
export default function Gate() {
  const { c } = useTheme();
  const t = useT();
  const onboarded = useComfort((s) => s.onboarded);
  const ready = useAuth((s) => s.ready);
  const session = useAuth((s) => s.session);
  const profile = useProfile();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (ready && !session && onboarded) {
      ensureSession().catch(() => setFailed(true));
    }
  }, [ready, session, onboarded]);

  if (!onboarded) return <Redirect href="/language" />;

  if (failed && !session) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24, backgroundColor: c.bg }}>
        <LogoMark size={64} />
        <Text center tone="soft">
          {t('common.somethingWrong')}
        </Text>
        <Button
          label={t('common.retry')}
          onPress={() => {
            setFailed(false);
            ensureSession().catch(() => setFailed(true));
          }}
        />
      </View>
    );
  }

  if (!ready || !session || profile.isLoading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 20, backgroundColor: c.bg }}>
        <LogoMark size={72} />
        <ActivityIndicator color={c.primary} />
      </View>
    );
  }

  return <Redirect href={profile.data?.active_mode === 'landlord' ? '/dashboard' : '/home'} />;
}
