import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Field, Header, Text, space, useTheme } from '@/design';
import { updateProfile } from '@/features/auth';
import { finishSignIn } from '@/features/auth/finish';
import { useT } from '@/i18n';

export default function NameScreen() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  const { c } = useTheme();
  const t = useT();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const clean = name.trim().replace(/\s+/g, ' ');
    if (clean.length < 2) {
      setError(t('auth.nameInvalid'));
      return;
    }
    setBusy(true);
    try {
      await updateProfile({ full_name: clean.slice(0, 80) });
      await finishSignIn(next || undefined);
    } catch {
      setError(t('common.somethingWrong'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <Header back={false} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={{ flex: 1, padding: space.gutter, gap: space.xl }}>
          <View style={{ gap: space.sm }}>
            <Text variant="hero" accessibilityRole="header">
              {t('auth.nameTitle')}
            </Text>
            <Text tone="soft">{t('auth.nameBody')}</Text>
          </View>
          <Field
            label={t('auth.nameLabel')}
            value={name}
            autoFocus
            autoCapitalize="words"
            textContentType="name"
            autoComplete="name"
            maxLength={80}
            onChangeText={(v) => {
              setName(v);
              setError(null);
            }}
            onSubmitEditing={() => void submit()}
            error={error}
          />
        </View>
        <View style={{ padding: space.gutter }}>
          <Button size="lg" block loading={busy} label={t('common.continue')} onPress={() => void submit()} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
