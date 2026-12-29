import { formatGhanaPhone } from '@rent-alert/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Field, Header, Text, space, useTheme } from '@/design';
import { sendCode, verifyCode, type CodeMode } from '@/features/auth';
import { finishSignIn } from '@/features/auth/finish';
import { supabase } from '@/lib/supabase';
import { useT } from '@/i18n';

const RESEND_AFTER = 30;

export default function CodeScreen() {
  const params = useLocalSearchParams<{ phone: string; mode: CodeMode; next?: string }>();
  const { c } = useTheme();
  const t = useT();
  const [code, setCode] = useState('');
  const [mode, setMode] = useState<CodeMode>(params.mode ?? 'signin');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(RESEND_AFTER);

  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  const submit = async (value: string) => {
    if (value.length !== 6) return;
    setBusy(true);
    setError(null);
    try {
      await verifyCode(params.phone, value, mode);
      const { data } = await supabase.auth.getUser();
      const { data: profile } = await supabase.from('profiles').select('full_name').eq('id', data.user?.id ?? '').single();
      if (!profile?.full_name) router.replace({ pathname: '/sign-in/name', params: { next: params.next ?? '' } });
      else await finishSignIn(params.next || undefined);
    } catch {
      setError(t('auth.codeInvalid'));
      setCode('');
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
              {t('auth.codeTitle')}
            </Text>
            <Text tone="soft">{t('auth.codeBody', { phone: formatGhanaPhone(params.phone) })}</Text>
          </View>
          <Field
            large
            label={t('auth.codeLabel')}
            value={code}
            autoFocus
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="sms-otp"
            maxLength={6}
            style={{ letterSpacing: 10 }}
            onChangeText={(v) => {
              const digits = v.replace(/\D/g, '').slice(0, 6);
              setCode(digits);
              setError(null);
              if (digits.length === 6) void submit(digits);
            }}
            error={error}
          />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Button variant="ghost" size="sm" label={t('auth.changeNumber')} onPress={() => router.back()} />
            <Button
              variant="ghost"
              size="sm"
              disabled={wait > 0}
              label={wait > 0 ? t('auth.resendIn', { seconds: wait }) : t('auth.resend')}
              onPress={async () => {
                setWait(RESEND_AFTER);
                try {
                  setMode(await sendCode(params.phone));
                } catch {
                  setError(t('auth.tooManyTries'));
                }
              }}
            />
          </View>
        </View>
        <View style={{ padding: space.gutter }}>
          <Button size="lg" block loading={busy} disabled={code.length !== 6} label={t('common.continue')} onPress={() => void submit(code)} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
