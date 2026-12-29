import { REGIONS, formatDistance, formatGhs } from '@rent-alert/shared';
import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { Button, Icon, Switch, Text, radius, space, toast, useTheme } from '@/design';
import { setSavedSearchNotify, useSavedSearches } from '@/features/listings/api';
import { typeLabel } from '@/features/listings/labels';
import { useT } from '@/i18n';

/** The person's area alerts with a switch each, and a way to add another. */
export function AreaList({ showHeader = true }: { showHeader?: boolean }) {
  const { c } = useTheme();
  const t = useT();
  const qc = useQueryClient();
  const areas = useSavedSearches();
  const list = areas.data ?? [];

  return (
    <View style={{ gap: space.md }}>
      {showHeader ? (
        <View style={{ gap: 2 }}>
          <Text variant="title" accessibilityRole="header">
            {t('areas.title')}
          </Text>
          <Text variant="caption" tone="soft">
            {t('areas.subtitle')}
          </Text>
        </View>
      ) : null}
      {list.length === 0 && !areas.isLoading ? (
        <View style={[styles.empty, { backgroundColor: c.surfaceSunk }]}>
          <Icon name="pin" color={c.primary} />
          <Text tone="soft" style={{ flex: 1 }}>
            {t('areas.empty')}
          </Text>
        </View>
      ) : null}
      {list.map((a, i) => {
        const where = a.region && !a.radius_m
          ? t('areas.allOf', { region: REGIONS.find((r) => r.key === a.region)?.label ?? a.region })
          : t('areas.around', { distance: formatDistance(a.radius_m ?? 2000), name: a.name });
        const what = [
          a.types.length ? a.types.map((k) => typeLabel(t, k)).join(', ') : null,
          a.max_rent ? t('map.underPrice', { price: formatGhs(Number(a.max_rent)) }) : null,
        ]
          .filter(Boolean)
          .join(' · ');
        return (
          <Animated.View key={a.id} entering={FadeInDown.delay(i * 40).springify().damping(18)} layout={LinearTransition}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${a.name}. ${where}`}
              onPress={() => router.push({ pathname: '/area/[id]', params: { id: a.id } })}
              style={({ pressed }) => [styles.row, { backgroundColor: c.surface, borderColor: c.line, opacity: pressed ? 0.8 : 1 }]}
            >
              <View style={[styles.icon, { backgroundColor: a.notify ? c.alertWash : c.surfaceSunk }]}>
                <Icon name="pin" color={a.notify ? c.primary : c.inkMuted} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="bodyStrong">{a.name}</Text>
                <Text variant="caption" tone="soft">
                  {where}
                </Text>
                {what ? (
                  <Text variant="caption" tone="soft">
                    {what}
                  </Text>
                ) : null}
              </View>
              <Switch
                label={`${t('areas.on')}: ${a.name}`}
                value={a.notify}
                onChange={async (v) => {
                  await setSavedSearchNotify(a.id, v).catch(() => toast(t('common.somethingWrong'), { tone: 'danger' }));
                  void qc.invalidateQueries({ queryKey: ['saved-searches'] });
                }}
              />
            </Pressable>
          </Animated.View>
        );
      })}
      <Button variant="secondary" leading={<Icon name="plus" size={18} />} label={t('areas.add')} onPress={() => router.push({ pathname: '/area/[id]', params: { id: 'new' } })} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.lg, borderWidth: 1 },
  icon: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  empty: { flexDirection: 'row', gap: space.md, padding: space.lg, borderRadius: radius.md, alignItems: 'flex-start' },
});
