import { DEFAULT_ALERT_PREFS, PROPERTY_TYPES, formatDistance, type AlertPrefs } from '@rent-alert/shared';
import { Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Chip, Field, Header, Row, Segmented, Switch, Text, space, toast, useTheme } from '@/design';
import { sendTestAlert } from '@/features/alerts/engine';
import { useAlertPrefs, useSaveAlertPrefs } from '@/features/alerts/hooks';
import { useComfort } from '@/features/comfort/store';
import { typeLabel } from '@/features/listings/labels';
import { requestNotifications } from '@/features/notifications';
import { LANGUAGES } from '@/i18n/languages';
import { useT } from '@/i18n';

const QUIET: { key: string; start: string | null; end: string | null }[] = [
  { key: 'off', start: null, end: null },
  { key: 'night', start: '22:00', end: '06:30' },
  { key: 'long', start: '21:00', end: '07:00' },
];

export default function AlertSettings() {
  const { c } = useTheme();
  const t = useT();
  const prefsQ = useAlertPrefs();
  const save = useSaveAlertPrefs();
  const voiceAlerts = useComfort((s) => s.voiceAlerts);
  const language = useComfort((s) => s.language);
  const update = useComfort((s) => s.update);
  const p = prefsQ.data ?? DEFAULT_ALERT_PREFS;
  const set = (patch: Partial<AlertPrefs>) => save.mutate({ ...p, ...patch });
  const quietKey = QUIET.find((q) => q.start === p.quietStart)?.key ?? 'night';
  const num = (v: string) => {
    const n = Number(v.replace(/[^\d]/g, ''));
    return Number.isFinite(n) && n > 0 ? n : null;
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title={t('alertSettings.title')} />
      <ScrollView contentContainerStyle={{ padding: space.gutter, gap: space.xl, paddingBottom: space.xxxl }}>
        <View>
          <Row icon="bell" title={t('alertSettings.enable')} subtitle={t('alertSettings.enableBody')} right={<Switch label={t('alertSettings.enable')} value={p.enabled} onChange={(v) => set({ enabled: v })} />} />
          <Row
            icon="speaker"
            title={t('alertSettings.voice')}
            subtitle={t('alertSettings.voiceBody', { language: LANGUAGES.find((l) => l.code === language)?.name ?? 'English' })}
            right={<Switch label={t('alertSettings.voice')} value={voiceAlerts} onChange={(v) => update({ voiceAlerts: v })} />}
          />
        </View>

        <View style={{ gap: space.md, opacity: p.enabled ? 1 : 0.5 }}>
          <Text variant="heading">{t('alertSettings.radius')}</Text>
          <Segmented
            label={t('alertSettings.radius')}
            value={p.radiusM}
            onChange={(v) => set({ radiusM: v })}
            options={[150, 300, 500].map((m) => ({ value: m, label: formatDistance(m) }))}
          />
        </View>

        <View style={{ gap: space.md }}>
          <Row icon="car" title={t('alertSettings.driving')} subtitle={t('alertSettings.drivingBody')} right={<Switch label={t('alertSettings.driving')} value={p.drivingMode} onChange={(v) => set({ drivingMode: v })} />} />
          {p.drivingMode ? (
            <Segmented label={t('alertSettings.driving')} value={p.drivingRadiusM} onChange={(v) => set({ drivingRadiusM: v })} options={[400, 600, 800].map((m) => ({ value: m, label: formatDistance(m) }))} />
          ) : null}
          {Platform.OS === 'android' ? (
            <Text variant="caption" tone="soft">
              {t('alertSettings.drivingAndroid')}
            </Text>
          ) : null}
        </View>

        <View style={{ gap: space.md }}>
          <Text variant="heading">{t('alertSettings.quiet')}</Text>
          <Segmented
            label={t('alertSettings.quiet')}
            value={quietKey}
            onChange={(k) => {
              const q = QUIET.find((x) => x.key === k)!;
              set({ quietStart: q.start, quietEnd: q.end });
            }}
            options={QUIET.map((q) => ({ value: q.key, label: q.start ? `${q.start} - ${q.end}` : t('common.no') }))}
          />
          {p.quietStart ? (
            <Text variant="caption" tone="soft">
              {t('alertSettings.quietBody', { start: p.quietStart, end: p.quietEnd ?? '' })}
            </Text>
          ) : null}
        </View>

        <View style={{ gap: space.md }}>
          <Text variant="heading">{t('alertSettings.maxPerDay')}</Text>
          <Segmented label={t('alertSettings.maxPerDay')} value={p.maxPerDay} onChange={(v) => set({ maxPerDay: v })} options={[4, 8, 15].map((n) => ({ value: n, label: String(n) }))} />
        </View>

        <View style={{ gap: space.md }}>
          <Text variant="heading">{t('alertSettings.onlyTypes')}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {PROPERTY_TYPES.map((k) => (
              <Chip
                key={k.key}
                label={typeLabel(t, k.key)}
                selected={p.types.includes(k.key)}
                onPress={() => set({ types: p.types.includes(k.key) ? p.types.filter((x) => x !== k.key) : [...p.types, k.key] })}
              />
            ))}
          </View>
        </View>

        <View style={{ gap: space.md }}>
          <Text variant="heading">{t('alertSettings.priceRange')}</Text>
          <View style={{ flexDirection: 'row', gap: space.md }}>
            <View style={{ flex: 1 }}>
              <Field label={t('filters.min')} prefix="₵" keyboardType="number-pad" defaultValue={p.minRentGhs ? String(p.minRentGhs) : ''} onEndEditing={(e) => set({ minRentGhs: num(e.nativeEvent.text) })} />
            </View>
            <View style={{ flex: 1 }}>
              <Field label={t('filters.max')} prefix="₵" keyboardType="number-pad" defaultValue={p.maxRentGhs ? String(p.maxRentGhs) : ''} onEndEditing={(e) => set({ maxRentGhs: num(e.nativeEvent.text) })} />
            </View>
          </View>
        </View>

        <Button
          variant="secondary"
          block
          label={t('alertSettings.test')}
          onPress={async () => {
            if (await requestNotifications()) {
              await sendTestAlert();
              toast(t('alertSettings.testSent'));
            }
          }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}
