import {
  BricolageGrotesque_600SemiBold,
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
} from '@expo-google-fonts/bricolage-grotesque';
import {
  InstrumentSans_400Regular,
  InstrumentSans_500Medium,
  InstrumentSans_600SemiBold,
  InstrumentSans_700Bold,
} from '@expo-google-fonts/instrument-sans';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, type ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { ReducedMotionConfig, ReduceMotion } from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Button, LogoMark, OfflineBanner, Text, ThemeProvider, ToastHost, space, useTheme } from '@/design';
import { onAlertOpened } from '@/features/alerts/engine';
import { isFullUser, startAuth, updateProfile, useAuth } from '@/features/auth';
import { useComfort } from '@/features/comfort/store';
import { ensureChannels, listenForTaps, registerPushToken } from '@/features/notifications';
import { persistOptions, queryClient } from '@/lib/query';
import { useT } from '@/i18n';

SplashScreen.preventAutoHideAsync();
startAuth();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    BricolageGrotesque_600SemiBold,
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
    InstrumentSans_400Regular,
    InstrumentSans_500Medium,
    InstrumentSans_600SemiBold,
    InstrumentSans_700Bold,
  });
  const hydrated = useComfort((s) => s.hydrated);
  const ready = (loaded || !!error) && hydrated;

  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
            <WebStage>
              <AppEffects />
              <Navigator />
              <OfflineBanner />
              <ToastHost />
            </WebStage>
          </PersistQueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/** Side effects that follow the signed-in person and their Comfort settings. */
function AppEffects() {
  const calm = useComfort((s) => s.calmMotion);
  const language = useComfort((s) => s.language);
  const session = useAuth((s) => s.session);
  const fullUser = isFullUser(session);

  useEffect(() => listenForTaps(onAlertOpened), []);
  useEffect(() => {
    void ensureChannels(language);
  }, [language]);
  useEffect(() => {
    if (!session) return;
    void updateProfile({ preferred_language: language }).catch(() => {});
  }, [session?.user.id, language]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (session) void registerPushToken();
  }, [session?.user.id, fullUser]); // eslint-disable-line react-hooks/exhaustive-deps

  return <ReducedMotionConfig mode={calm ? ReduceMotion.Always : ReduceMotion.System} />;
}

function Navigator() {
  const { c, scheme } = useTheme();
  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg }, animation: 'slide_from_right' }}>
        <Stack.Screen name="index" options={{ animation: 'fade' }} />
        <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
        <Stack.Screen name="filters" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="report" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="viewing" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="feature" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      </Stack>
    </>
  );
}

/** Shown instead of a blank screen if a screen crashes. Expo Router uses this export. */
export function ErrorBoundary({ retry }: { error: Error; retry: () => Promise<void> }) {
  return (
    <ThemeProvider>
      <CrashScreen retry={retry} />
    </ThemeProvider>
  );
}

function CrashScreen({ retry }: { retry: () => Promise<void> }) {
  const { c } = useTheme();
  const t = useT();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg, padding: space.xl, backgroundColor: c.bg }}>
      <LogoMark size={64} />
      <Text center tone="soft">
        {t('common.somethingWrong')}
      </Text>
      <Button label={t('common.retry')} onPress={() => void retry()} />
    </View>
  );
}

const IS_WEB = Platform.OS === 'web';

/**
 * The web canvas. Phones and tablets get the layout edge to edge; on larger
 * screens the app centres a 1280px stage on its own background, so lists,
 * maps and forms use desktop width the way a website does — never a phone
 * mock-up. Native renders children unchanged.
 */
function WebStage({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  if (!IS_WEB) return <>{children}</>;
  return (
    <View style={[webStyles.stage, { backgroundColor: c.bg }]}>
      <View style={webStyles.canvas}>{children}</View>
    </View>
  );
}

const webStyles = StyleSheet.create({
  stage: { flex: 1, alignItems: 'center' },
  canvas: { flex: 1, width: '100%', maxWidth: 1280, position: 'relative' },
});
