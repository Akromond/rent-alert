import { formatGhanaPhone } from '@rent-alert/shared';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Row, Text, VerifiedBadge, radius, space, toast, useTheme } from '@/design';
import { stopAlerts } from '@/features/alerts/engine';
import { deleteAccount, signOut, updateProfile, useIsFullUser, useProfile, useRefreshProfile } from '@/features/auth';
import { useComfort } from '@/features/comfort/store';
import { LANGUAGES } from '@/i18n/languages';
import { useAppConfig } from '@/lib/config';
import { useT } from '@/i18n';

export default function Profile() {
  const { c } = useTheme();
  const t = useT();
  const { data: profile } = useProfile();
  const refresh = useRefreshProfile();
  const fullUser = useIsFullUser();
  const language = useComfort((s) => s.language);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const landlordMode = profile?.active_mode === 'landlord';
  const config = useAppConfig();

  const switchMode = async () => {
    if (!landlordMode && !fullUser) {
      router.push({ pathname: '/sign-in/phone', params: { next: 'landlord' } });
      return;
    }
    await updateProfile({ active_mode: landlordMode ? 'tenant' : 'landlord' });
    await refresh();
    router.replace(landlordMode ? '/home' : '/dashboard');
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ padding: space.gutter, gap: space.xl, paddingBottom: space.xxxl }}>
        <View style={{ gap: space.sm }}>
          <Text variant="hero" accessibilityRole="header">
            {profile?.full_name ?? t('profile.guest')}
          </Text>
          {profile?.phone ? <Text tone="soft">{formatGhanaPhone(profile.phone)}</Text> : null}
          {profile?.is_verified_landlord ? <VerifiedBadge caretaker={profile.roles.includes('caretaker') && !profile.roles.includes('landlord')} /> : null}
          {!fullUser ? (
            <Button style={{ marginTop: space.sm }} label={t('profile.addPhone')} onPress={() => router.push({ pathname: '/sign-in/phone', params: { next: '/profile' } })} />
          ) : null}
        </View>

        <View>
          <Row icon="textSize" title={t('profile.comfort')} subtitle={t('profile.comfortBody')} onPress={() => router.push('/settings/comfort')} />
          <Row
            icon="globe"
            title={t('profile.language')}
            subtitle={LANGUAGES.find((l) => l.code === language)?.name}
            onPress={() => router.push({ pathname: '/language', params: { from: 'settings' } })}
          />
          {!landlordMode ? <Row icon="bell" title={t('profile.alertSettings')} onPress={() => router.push('/settings/alerts')} /> : null}
          <Row icon="calendar" title={t('profile.viewings')} onPress={() => router.push('/viewings')} />
          {!landlordMode && config.data?.premium_enabled && fullUser ? (
            <Row icon="star" title={t('profile.premium')} subtitle={t('payments.premiumBody')} onPress={() => router.push({ pathname: '/feature', params: { kind: 'premium' } })} />
          ) : null}
          <Row icon={landlordMode ? 'search' : 'house'} title={landlordMode ? t('profile.switchToTenant') : fullUser && profile?.roles.some((r) => r !== 'tenant') ? t('profile.switchToLandlord') : t('profile.becomeLandlord')} onPress={() => void switchMode()} />
        </View>

        <View>
          <Row icon="shield" title={t('profile.help')} onPress={() => router.push('/help')} />
          <Row icon="document" title={t('profile.terms')} onPress={() => router.push('/legal/terms')} />
          <Row icon="lock" title={t('profile.privacy')} onPress={() => router.push('/legal/privacy')} />
          {fullUser ? (
            <Row
              icon="logout"
              title={t('profile.signOut')}
              onPress={async () => {
                await stopAlerts();
                await signOut();
                router.replace('/');
              }}
            />
          ) : null}
          <Row icon="trash" danger title={t('profile.deleteAccount')} onPress={() => setConfirm(true)} />
        </View>

        <Text variant="caption" tone="muted" center>
          {t('profile.version', { version: Constants.expoConfig?.version ?? '1.0.0' })}
        </Text>
      </ScrollView>

      <Modal visible={confirm} transparent animationType="fade" onRequestClose={() => setConfirm(false)}>
        <View style={{ flex: 1, backgroundColor: c.scrim, justifyContent: 'center', padding: space.gutter }}>
          <View accessibilityViewIsModal style={{ backgroundColor: c.surface, borderRadius: radius.lg, padding: space.xl, gap: space.lg }}>
            <Text variant="title">{t('profile.deleteTitle')}</Text>
            <Text tone="soft">{t('profile.deleteBody')}</Text>
            <Button
              block
              variant="primary"
              style={{ backgroundColor: c.danger }}
              loading={busy}
              label={t('profile.deleteConfirm')}
              onPress={async () => {
                setBusy(true);
                try {
                  await stopAlerts();
                  await deleteAccount();
                  setConfirm(false);
                  useComfort.getState().update({ onboarded: false });
                  router.replace('/');
                } catch {
                  toast(t('common.somethingWrong'), { tone: 'danger' });
                } finally {
                  setBusy(false);
                }
              }}
            />
            <Button block variant="ghost" label={t('common.cancel')} onPress={() => setConfirm(false)} />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
