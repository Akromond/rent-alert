import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Header, ListenButton, ListingCard, Row, Segmented, Switch, Text, radius, space, useTheme } from '@/design';
import { TEXT_SCALES, useComfort, type TextScale } from '@/features/comfort/store';
import { LANGUAGES } from '@/i18n/languages';
import { useT } from '@/i18n';

export default function ComfortScreen() {
  const { c } = useTheme();
  const t = useT();
  const s = useComfort();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title={t('comfort.title')} />
      <ScrollView contentContainerStyle={{ padding: space.gutter, gap: space.lg, paddingBottom: space.xxxl }}>
        <Text tone="soft">{t('comfort.subtitle')}</Text>

        <View style={{ gap: space.md }}>
          <Text variant="heading">{t('comfort.textSize')}</Text>
          <Segmented<TextScale>
            label={t('comfort.textSize')}
            value={s.textScale}
            onChange={(v) => s.update({ textScale: v })}
            options={TEXT_SCALES.map((v, i) => ({
              value: v,
              label: 'Aa',
              accessibilityLabel: [t('comfort.sizes.standard'), t('comfort.sizes.large'), t('comfort.sizes.largest')][i],
            }))}
          />
        </View>

        <View>
          <Row icon="simple" title={t('comfort.simpleView')} subtitle={t('comfort.simpleViewBody')} right={<Switch label={t('comfort.simpleView')} value={s.simpleView} onChange={(v) => s.update({ simpleView: v })} />} />
          <Row icon="speaker" title={t('comfort.readAloud')} subtitle={t('comfort.readAloudBody')} right={<Switch label={t('comfort.readAloud')} value={s.readAloud} onChange={(v) => s.update({ readAloud: v })} />} />
          <Row icon="bell" title={t('comfort.voiceAlerts')} subtitle={t('comfort.voiceAlertsBody')} right={<Switch label={t('comfort.voiceAlerts')} value={s.voiceAlerts} onChange={(v) => s.update({ voiceAlerts: v })} />} />
          <Row icon="wave" title={t('comfort.calmMotion')} subtitle={t('comfort.calmMotionBody')} right={<Switch label={t('comfort.calmMotion')} value={s.calmMotion} onChange={(v) => s.update({ calmMotion: v })} />} />
          <Row
            icon="globe"
            title={t('comfort.language')}
            subtitle={LANGUAGES.find((l) => l.code === s.language)?.name}
            onPress={() => router.push({ pathname: '/language', params: { from: 'settings' } })}
          />
        </View>

        <View style={{ gap: space.sm }}>
          <ListenButton label={t('comfort.sample')} parts={[{ key: 'comfort.sampleText' }]} />
          {s.language !== 'en' ? (
            <Text variant="caption" tone="soft">
              {t('comfort.voiceNote')}
            </Text>
          ) : null}
        </View>

        <View style={{ gap: space.sm }}>
          <Text variant="overline" tone="soft">
            {t('comfort.preview')}
          </Text>
          <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: c.line, padding: space.lg }}>
            <ListingCard
              layout="compact"
              listing={{ id: 'preview', rentGhs: 800, advanceMonths: 12, type: 'single_room_sc', bedrooms: null, town: 'Spintex', distanceM: 290, photoUrl: null, ownerVerified: true }}
            />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
