import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, KenteBand, ListenButton, LogoMark, Text, radius, space, useTheme } from '@/design';
import { useT, type TKey } from '@/i18n';
import { useMeasuredSize } from '@/lib/use-measured-size';
import { WebColumn } from '@/lib/responsive';

const SLIDES: { title: TKey; body: TKey }[] = [
  { title: 'onboarding.slide1Title', body: 'onboarding.slide1Body' },
  { title: 'onboarding.slide2Title', body: 'onboarding.slide2Body' },
  { title: 'onboarding.slide3Title', body: 'onboarding.slide3Body' },
];

/** Price tags that pop in over the street photo, then float gently. */
function FloatingTag({ label, gold, x, y, delay }: { label: string; gold?: boolean; x: number; y: number; delay: number }) {
  const { c } = useTheme();
  const s = useSharedValue(0.4);
  const o = useSharedValue(0);
  const f = useSharedValue(0);
  useEffect(() => {
    s.value = withDelay(delay, withSpring(1, { damping: 9, stiffness: 180 }));
    o.value = withDelay(delay, withTiming(1, { duration: 250 }));
    f.value = withDelay(delay + 600, withRepeat(withSequence(withTiming(-5, { duration: 1700, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 1700, easing: Easing.inOut(Easing.sin) })), -1));
  }, [delay, f, o, s]);
  const a = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ translateY: f.value }, { scale: s.value }] }));
  return (
    <Animated.View style={[styles.tag, { left: x, top: y, backgroundColor: gold ? c.alert : '#B84F2A' }, a]}>
      <Text variant="pin" style={{ color: gold ? '#1C1915' : '#FFFFFF', fontSize: gold ? 16 : 13 }}>
        {label}
      </Text>
    </Animated.View>
  );
}

export default function Welcome() {
  const { c } = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const { width, height, onLayout } = useMeasuredSize();
  const [index, setIndex] = useState(0);
  const list = useRef<FlatList>(null);
  const heroH = Math.min(420, height * 0.46);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }} onLayout={onLayout}>
      <View style={{ height: heroH, overflow: 'hidden' }}>
        <Image
          source={require('../../assets/images/welcome.jpg')}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          accessibilityLabel="A red-earth road with palms leading to a hillside of homes in Accra"
        />
        <View style={[styles.logoPill, { top: insets.top + space.md, backgroundColor: c.bg }]}>
          <LogoMark size={28} variant="light" />
          <Text variant="heading" style={{ fontFamily: 'BricolageGrotesque_700Bold' }}>
            {t('common.appName')}
          </Text>
        </View>
        <FloatingTag label="₵1,300" gold x={width * 0.41} y={heroH * 0.41} delay={500} />
        <FloatingTag label="₵450" x={width * 0.19} y={heroH * 0.59} delay={800} />
        <FloatingTag label="₵2.6k" x={width * 0.72} y={heroH * 0.51} delay={1000} />
      </View>
      <KenteBand height={8} />

      <FlatList
        ref={list}
        data={SLIDES}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(s) => s.title}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        renderItem={({ item }) => (
          <Animated.View entering={FadeInDown.duration(500)} style={{ width, paddingHorizontal: space.gutter, paddingTop: space.lg }}>
            <WebColumn maxWidth={720} style={{ gap: space.md }}>
              <Text variant="hero" accessibilityRole="header">
                {t(item.title)}
              </Text>
              <Text tone="soft">{t(item.body)}</Text>
              <ListenButton parts={[{ key: item.title }, { key: item.body }]} />
            </WebColumn>
          </Animated.View>
        )}
      />

      <View style={[styles.footer, { paddingBottom: insets.bottom + space.lg }]}>
        <View style={styles.dots} accessibilityElementsHidden>
          {SLIDES.map((s, i) => (
            <View key={s.title} style={[styles.dot, { width: i === index ? 22 : 6, backgroundColor: i === index ? c.primary : c.line }]} />
          ))}
        </View>
        <Button
          size="lg"
          block
          label={index < SLIDES.length - 1 ? t('common.next') : t('onboarding.getStarted')}
          onPress={() => {
            if (index < SLIDES.length - 1) {
              list.current?.scrollToIndex({ index: index + 1 });
              setIndex(index + 1);
            } else router.push('/role');
          }}
        />
        <Button size="lg" block variant="outline" label={t('onboarding.imLandlord')} onPress={() => router.push({ pathname: '/role', params: { pick: 'landlord' } })} />
        <Text variant="caption" tone="soft" center>
          {t('onboarding.freeEverywhere')}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  logoPill: {
    position: 'absolute',
    left: space.gutter,
    height: 44,
    borderRadius: radius.pill,
    paddingLeft: space.sm,
    paddingRight: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  tag: { position: 'absolute', height: 32, paddingHorizontal: 12, borderRadius: radius.pill, justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 5 },
  footer: { paddingHorizontal: space.gutter, gap: space.md },
  dots: { flexDirection: 'row', gap: 6, marginBottom: space.xs },
  dot: { height: 6, borderRadius: 3 },
});
