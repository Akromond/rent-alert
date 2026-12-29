import { normalizeGhanaPhone } from '@rent-alert/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Field, Header, Icon, Text, space, useTheme } from '@/design';
import { errorMessage, sendCode } from '@/features/auth';
import { useT } from '@/i18n';

export default function PhoneScreen() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  const { c } = useTheme();
  const t = useT();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const phone = normalizeGhanaPhone(value);
    if (!phone) {
      setError(t('auth.phoneInvalid'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const mode = await sendCode(phone);
      router.push({ pathname: '/sign-in/code', params: { phone, mode, next: next ?? '' } });
    } catch (e) {
      setError(/rate|too many|seconds/i.test(String((e as Error)?.message)) ? t('auth.tooManyTries') : errorMessage(e, t('common.somethingWrong')));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <Header />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={{ flex: 1, padding: space.gutter, gap: space.xl }}>
          <View style={{ gap: space.sm }}>
            <Text variant="hero" accessibilityRole="header">
              {t('auth.phoneTitle')}
            </Text>
            <Text tone="soft">{next === 'landlord' ? t('auth.needPhoneLandlord') : t('auth.phoneBody')}</Text>
          </View>
          <Field
            label={t('auth.phoneLabel')}
            prefix="+233"
            placeholder="24 123 4567"
            keyboardType="phone-pad"
            textContentType="telephoneNumber"
            autoComplete="tel"
            autoFocus
            value={value}
            onChangeText={(v) => {
              setValue(v);
              setError(null);
            }}
            onSubmitEditing={() => void submit()}
            error={error}
          />
          <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' }}>
            <Icon name="lock" size={20} color={c.inkSoft} />
            <Text variant="caption" tone="soft" style={{ flex: 1 }}>
              {t('auth.phoneBody')}
            </Text>
          </View>
        </View>
        <View style={{ padding: space.gutter }}>
          <Button size="lg" block loading={busy} label={t('auth.sendCode')} onPress={() => void submit()} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
