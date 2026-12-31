import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Header, Icon, IconButton, KenteBand, LogoMark, Text, radius, space, useTheme } from '@/design';
import { useComfort } from '@/features/comfort/store';
import { speakKey } from '@/features/voice';
import { coverage, useT } from '@/i18n';
import { WebColumn } from '@/lib/responsive';
import { LANGUAGES } from '@/i18n/languages';

/**
 * The very first screen: big, clear language choices, each with a "Hear it" button,
 * so someone who cannot read English can still find their language.
 */
export default function LanguageScreen() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const firstRun = from !== 'settings';
  const { c } = useTheme();
  const t = useT();
  const language = useComfort((s) => s.language);
  const update = useComfort((s) => s.update);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      {firstRun ? <KenteBand height={8} /> : <Header title={t('comfort.language')} />}
      <ScrollView contentContainerStyle={styles.body}>
        <WebColumn maxWidth={620}>
        {firstRun ? <LogoMark size={56} /> : null}
        <View style={{ gap: space.xs }}>
          <Text variant="hero" accessibilityRole="header">
            {t('language.title')}
          </Text>
          <Text tone="soft">{t('language.subtitle')}</Text>
        </View>

        <View accessibilityRole="radiogroup" style={{ gap: space.md }}>
          {LANGUAGES.map((l, i) => {
            const on = l.code === language;
            const status = l.status === 'complete' ? t('language.available') : l.status === 'draft' ? t('language.draft') : t('language.comingSoon');
            return (
              <Animated.View key={l.code} entering={FadeInDown.delay(i * 60).springify().damping(18)}>
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on, disabled: !l.available }}
                  accessibilityLabel={`${l.name}, ${l.english}, ${status}`}
                  disabled={!l.available}
                  onPress={() => {
                    if (!l.available) return;
                    update({ language: l.code });
                    void speakKey(l.code, 'comfort.sampleText');
                  }}
                  style={[
                    styles.card,
                    {
                      backgroundColor: on ? c.ink : c.surface,
                      borderColor: on ? c.ink : c.line,
                      opacity: l.available ? 1 : 0.55,
                    },
                  ]}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="title" style={{ color: on ? c.bg : c.ink }}>
                      {l.name}
                    </Text>
                    <Text variant="caption" style={{ color: on ? c.bg : c.inkSoft }}>
                      {l.english !== l.name ? `${l.english} · ` : ''}
                      {status}
                    </Text>
                  </View>
                  {l.available ? (
                    <IconButton
                      icon="speaker"
                      tone={on ? 'primary' : 'outline'}
                      label={`${t('language.hear')}: ${l.name}`}
                      onPress={() => void speakKey(l.code, 'comfort.sampleText')}
                    />
                  ) : (
                    <Icon name="clock" size={24} color={c.inkMuted} />
                  )}
                  {on ? <Icon name="check" size={26} color={c.alert} strokeWidth={2.6} /> : null}
                </Pressable>
              </Animated.View>
            );
          })}
        </View>

        {coverage(language) < 0.95 ? (
          <Text variant="caption" tone="soft">
            {t('language.reviewNote')}
          </Text>
        ) : null}
        </WebColumn>
      </ScrollView>
      <View style={styles.footer}>
        <Button
          size="lg"
          block
          label={firstRun ? t('common.continue') : t('common.done')}
          onPress={() => (firstRun ? router.push('/welcome') : router.back())}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  body: { padding: space.gutter, gap: space.xl, paddingTop: space.xl },
  card: {
    minHeight: 76,
    borderRadius: radius.lg,
    borderWidth: 2,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  footer: { padding: space.gutter, paddingTop: space.sm },
});
