import { REPORT_REASONS, type ReportReason } from '@rent-alert/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Field, Header, Icon, Text, radius, space, toast, useTheme } from '@/design';
import { errorMessage } from '@/features/auth';
import { reportListing } from '@/features/listings/api';
import { useT, type TKey } from '@/i18n';

export default function ReportScreen() {
  const { listing } = useLocalSearchParams<{ listing: string }>();
  const { c } = useTheme();
  const t = useT();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);

  const send = async () => {
    if (!reason || !listing) return;
    setBusy(true);
    try {
      await reportListing(listing, reason, details);
      toast(t('report.thanks'), { icon: 'shield' });
      router.back();
    } catch (e) {
      toast(errorMessage(e, t('common.somethingWrong')), { tone: 'danger' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title={t('report.title')} />
      <ScrollView contentContainerStyle={{ padding: space.gutter, gap: space.md }}>
        <Text tone="soft">{t('report.body')}</Text>
        <View accessibilityRole="radiogroup" style={{ gap: space.sm }}>
          {REPORT_REASONS.map((r) => {
            const on = reason === r.key;
            return (
              <Pressable
                key={r.key}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                onPress={() => setReason(r.key)}
                style={{ minHeight: 56, borderRadius: radius.md, borderWidth: 2, borderColor: on ? c.primary : c.line, backgroundColor: on ? c.primaryWash : c.surface, padding: space.md, flexDirection: 'row', alignItems: 'center', gap: space.md }}
              >
                <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: on ? c.primary : c.inkMuted, alignItems: 'center', justifyContent: 'center' }}>
                  {on ? <Icon name="check" size={14} color={c.primary} strokeWidth={3} /> : null}
                </View>
                <Text variant="bodyStrong" style={{ flex: 1 }}>
                  {t(`report.reasons.${r.key}` as TKey)}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Field label={`${t('report.details')} (${t('common.optional')})`} value={details} onChangeText={setDetails} multiline maxLength={1000} style={{ minHeight: 90, textAlignVertical: 'top' }} />
      </ScrollView>
      <View style={{ padding: space.gutter }}>
        <Button size="lg" block disabled={!reason} loading={busy} label={t('report.send')} onPress={() => void send()} />
      </View>
    </SafeAreaView>
  );
}
