import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Header, Icon, ListenButton, Text, radius, space, useTheme } from '@/design';
import { useT, type TKey } from '@/i18n';

export const SUPPORT_EMAIL = 'support@rentalert.app';

const TIPS: TKey[] = ['help.tip1', 'help.tip2', 'help.tip3', 'help.tip4', 'help.tip5'];

export default function Help() {
  const { c } = useTheme();
  const t = useT();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title={t('help.title')} />
      <ScrollView contentContainerStyle={{ padding: space.gutter, gap: space.xl, paddingBottom: space.xxxl }}>
        <View style={{ gap: space.md }}>
          <Text variant="title" accessibilityRole="header">
            {t('help.safetyTitle')}
          </Text>
          {TIPS.map((k) => (
            <View key={k} style={{ flexDirection: 'row', gap: space.md, alignItems: 'flex-start' }}>
              <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c.verifiedWash, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="check" size={18} color={c.verified} strokeWidth={2.4} />
              </View>
              <Text style={{ flex: 1 }}>{t(k)}</Text>
            </View>
          ))}
          <ListenButton parts={TIPS.map((key) => ({ key }))} />
        </View>

        {(['alerts', 'landlord'] as const).map((s) => (
          <View key={s} style={{ gap: space.sm, backgroundColor: c.surface, borderRadius: radius.lg, padding: space.lg, borderWidth: 1, borderColor: c.line }}>
            <Text variant="heading">{t(`help.${s}Title`)}</Text>
            <Text tone="soft">{t(`help.${s}Body`)}</Text>
          </View>
        ))}

        <View style={{ gap: space.sm }}>
          <Text variant="heading">{t('help.contactTitle')}</Text>
          <Text selectable tone="soft">
            {t('help.contactBody', { email: SUPPORT_EMAIL })}
          </Text>
        </View>
        <View style={{ gap: space.sm }}>
          <Text variant="heading">{t('help.creditsTitle')}</Text>
          <Text variant="caption" tone="soft">
            {t('help.creditsBody')}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
