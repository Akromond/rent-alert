import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Chip, Field, Header, Segmented, Text, space, toast, useTheme } from '@/design';
import { errorMessage } from '@/features/auth';
import { requestViewing } from '@/features/listings/api';
import { useT } from '@/i18n';

const SLOTS = { morning: 9, afternoon: 13, evening: 17 } as const;
type Slot = keyof typeof SLOTS;

/** Pick a day and part of the day. No fiddly time pickers. */
export default function ViewingScreen() {
  const { listing, name } = useLocalSearchParams<{ listing: string; name?: string }>();
  const { c } = useTheme();
  const t = useT();
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i + 1);
    d.setHours(0, 0, 0, 0);
    return d;
  }), []);
  const [day, setDay] = useState(0);
  const [slot, setSlot] = useState<Slot>('morning');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const send = async () => {
    const when = new Date(days[day]!);
    when.setHours(SLOTS[slot], 0, 0, 0);
    setBusy(true);
    try {
      await requestViewing(listing, when, note);
      toast(t('viewing.sent', { name: name || t('listing.landlord') }), { icon: 'calendar' });
      router.back();
    } catch (e) {
      toast(errorMessage(e, t('common.somethingWrong')), { tone: 'danger' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title={t('viewing.title')} />
      <ScrollView contentContainerStyle={{ padding: space.gutter, gap: space.xl }}>
        <Text tone="soft">{t('viewing.body', { name: name || t('listing.landlord') })}</Text>
        <View style={{ gap: space.md }}>
          <Text variant="heading">{t('viewing.day')}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {days.map((d, i) => (
              <Chip key={d.toISOString()} label={d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })} selected={day === i} onPress={() => setDay(i)} />
            ))}
          </View>
        </View>
        <View style={{ gap: space.md }}>
          <Text variant="heading">{t('viewing.time')}</Text>
          <Segmented
            label={t('viewing.time')}
            value={slot}
            onChange={setSlot}
            options={[
              { value: 'morning', label: t('viewing.morning') },
              { value: 'afternoon', label: t('viewing.afternoon') },
              { value: 'evening', label: t('viewing.evening') },
            ]}
          />
        </View>
        <Field label={`${t('viewing.note')} (${t('common.optional')})`} value={note} onChangeText={setNote} multiline maxLength={500} />
      </ScrollView>
      <View style={{ padding: space.gutter }}>
        <Button size="lg" block loading={busy} label={t('viewing.send')} onPress={() => void send()} />
      </View>
    </SafeAreaView>
  );
}
