import { normalizeGhanaCard } from '@rent-alert/shared';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInRight } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Field, Header, Icon, ListenButton, Segmented, Text, radius, space, toast, useTheme } from '@/design';
import { submitVerification, uploadImage } from '@/features/landlord/api';
import { takePhoto, type Picked } from '@/features/landlord/media';
import { useT, type TKey } from '@/i18n';

const CARD_RE = /^GHA-\d{9}-\d$/;
const TOTAL = 3;
type Outcome = 'approved' | 'pending' | 'rejected';

/**
 * Ghana Card check under L.I. 2523: the card number and a live selfie go to the server,
 * which asks a certified provider to match them against the National Identity Register.
 * No photo of the card is ever taken, and the selfie can only come from the front camera.
 */
export default function Verify() {
  const { c } = useTheme();
  const t = useT();
  const [step, setStep] = useState(0);
  const [kind, setKind] = useState<'landlord' | 'caretaker'>('landlord');
  const [name, setName] = useState('');
  const [card, setCard] = useState('');
  const [cardError, setCardError] = useState<string | null>(null);
  const [selfie, setSelfie] = useState<Picked | null>(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  const cardOk = CARD_RE.test(normalizeGhanaCard(card));
  const canNext = step === 0 || (step === 1 && name.trim().length >= 3 && cardOk);

  const next = () => {
    if (step === 1 && !cardOk) {
      setCardError(t('verify.cardInvalid'));
      return;
    }
    setStep(step + 1);
  };

  const capture = async () => {
    const picked = await takePhoto({ selfie: true });
    if (picked) setSelfie(picked);
  };

  const submit = async () => {
    if (!selfie || !consent) return;
    setBusy(true);
    try {
      const shot = await uploadImage('verification-docs', selfie.uri, 'selfie', 1200);
      const res = await submitVerification({
        kind,
        legalName: name,
        ghanaCard: normalizeGhanaCard(card),
        selfiePath: shot.path,
        consent: true,
      });
      setOutcome(res.status);
    } catch (e) {
      toast(e instanceof Error && e.message.length < 140 ? e.message : t('common.somethingWrong'), { tone: 'danger' });
    } finally {
      setBusy(false);
    }
  };

  const retry = () => {
    setSelfie(null);
    setOutcome(null);
    setStep(2);
  };

  if (outcome) return <Result outcome={outcome} onRetry={retry} />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title={t('verify.title')} subtitle={t('wizard.step', { step: step + 1, total: TOTAL })} onBack={() => (step ? setStep(step - 1) : router.back())} />
      <View style={styles.progress}>
        {Array.from({ length: TOTAL }, (_, i) => (
          <View key={i} style={[styles.bar, { backgroundColor: i <= step ? c.primary : c.line }]} />
        ))}
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: space.gutter, gap: space.xl }}>
          <Animated.View key={step} entering={FadeInRight.springify().damping(20)} style={{ gap: space.lg }}>
            {step === 0 ? (
              <>
                <View style={[styles.hero, { backgroundColor: c.verifiedWash }]}>
                  <Icon name="idCard" size={48} color={c.verified} />
                </View>
                <Text variant="title">{t('verify.title')}</Text>
                <Text tone="soft">{t('verify.intro')}</Text>
                <ListenButton parts={[{ key: 'verify.intro' }, { key: 'verify.noPhotos' }]} />
                <Note icon="lock" text={t('verify.noPhotos')} />
                <Text variant="heading">{t('verify.kind')}</Text>
                <Segmented
                  label={t('verify.kind')}
                  value={kind}
                  onChange={setKind}
                  options={[
                    { value: 'landlord', label: t('verify.owner') },
                    { value: 'caretaker', label: t('verify.caretaker') },
                  ]}
                />
                {kind === 'caretaker' ? (
                  <Text variant="caption" tone="soft">
                    {t('verify.caretakerBody')}
                  </Text>
                ) : null}
              </>
            ) : step === 1 ? (
              <>
                <Field label={t('verify.legalName')} value={name} onChangeText={setName} autoCapitalize="words" textContentType="name" />
                <Field
                  label={t('verify.cardNumber')}
                  hint={t('verify.cardHint')}
                  value={card}
                  autoCapitalize="characters"
                  onChangeText={(v) => {
                    setCard(v.toUpperCase());
                    setCardError(null);
                  }}
                  onBlur={() => card && setCard(normalizeGhanaCard(card))}
                  error={cardError}
                />
                <Note icon="lock" text={t('verify.privacy')} />
              </>
            ) : (
              <>
                <Text variant="title">{t('verify.selfie')}</Text>
                <Text tone="soft">{t('verify.selfieHint')}</Text>
                <ListenButton parts={[{ key: 'verify.selfie' }, { key: 'verify.selfieHint' }]} />
                <Pressable
                  onPress={() => void capture()}
                  accessibilityRole="button"
                  accessibilityLabel={selfie ? t('verify.retake') : t('verify.takePhoto')}
                  style={[styles.selfie, { backgroundColor: c.surfaceSunk, borderColor: selfie ? c.verified : c.line }]}
                >
                  {selfie ? (
                    <Image source={{ uri: selfie.uri }} style={styles.fill} contentFit="cover" />
                  ) : (
                    <Icon name="user" size={72} color={c.inkMuted} />
                  )}
                </Pressable>
                <Button
                  variant="secondary"
                  leading={<Icon name="camera" size={18} />}
                  label={selfie ? t('verify.retake') : t('verify.takePhoto')}
                  onPress={() => void capture()}
                />
                <Pressable
                  onPress={() => setConsent((v) => !v)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: consent }}
                  style={[styles.consent, { borderColor: consent ? c.verified : c.line, backgroundColor: consent ? c.verifiedWash : c.surface }]}
                >
                  <View style={[styles.box, { borderColor: consent ? c.verified : c.inkMuted, backgroundColor: consent ? c.verified : 'transparent' }]}>
                    {consent ? <Icon name="check" size={18} color={c.onVerified} /> : null}
                  </View>
                  <Text style={{ flex: 1 }}>{t('verify.consent')}</Text>
                </Pressable>
              </>
            )}
          </Animated.View>
        </ScrollView>
        <View style={{ padding: space.gutter, gap: space.sm }}>
          {busy ? (
            <Animated.View entering={FadeIn}>
              <Text variant="caption" tone="soft" style={{ textAlign: 'center' }}>
                {t('verify.checking')}
              </Text>
            </Animated.View>
          ) : null}
          {step < TOTAL - 1 ? (
            <Button size="lg" block disabled={!canNext} label={t('common.continue')} onPress={next} />
          ) : (
            <Button size="lg" block loading={busy} disabled={!selfie || !consent} label={t('verify.submit')} onPress={() => void submit()} />
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Note({ icon, text }: { icon: 'lock' | 'shield'; text: string }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: space.sm }}>
      <Icon name={icon} size={18} color={c.inkSoft} />
      <Text variant="caption" tone="soft" style={{ flex: 1 }}>
        {text}
      </Text>
    </View>
  );
}

const RESULT: Record<Outcome, { key: TKey; icon: 'check' | 'clock' | 'warning' }> = {
  approved: { key: 'verify.approved', icon: 'check' },
  pending: { key: 'verify.pending', icon: 'clock' },
  rejected: { key: 'verify.noMatch', icon: 'warning' },
};

function Result({ outcome, onRetry }: { outcome: Outcome; onRetry: () => void }) {
  const { c } = useTheme();
  const t = useT();
  const r = RESULT[outcome];
  const tint = outcome === 'approved' ? c.verified : outcome === 'pending' ? c.alert : c.danger;
  const wash = outcome === 'approved' ? c.verifiedWash : outcome === 'pending' ? c.alertWash : c.surfaceSunk;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <Animated.View entering={FadeIn.duration(400)} style={styles.result}>
        <View style={[styles.hero, { backgroundColor: wash }]}>
          <Icon name={r.icon} size={48} color={tint} />
        </View>
        <Text variant="title" style={{ textAlign: 'center' }} accessibilityRole="header">
          {t(r.key)}
        </Text>
        <ListenButton parts={[{ key: r.key }]} />
      </Animated.View>
      <View style={{ padding: space.gutter, gap: space.sm }}>
        {outcome === 'rejected' ? (
          <>
            <Button size="lg" block label={t('verify.tryAgain')} onPress={onRetry} />
            <Button size="lg" block variant="ghost" label={t('common.close')} onPress={() => router.replace('/dashboard')} />
          </>
        ) : (
          <Button size="lg" block label={t('common.continue')} onPress={() => router.replace('/dashboard')} />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  progress: { flexDirection: 'row', gap: 6, paddingHorizontal: space.gutter },
  bar: { flex: 1, height: 4, borderRadius: 2 },
  hero: { width: 88, height: 88, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  selfie: {
    width: 220,
    height: 220,
    borderRadius: 110,
    borderWidth: 3,
    alignSelf: 'center',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  consent: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderWidth: 1.5, borderRadius: radius.lg },
  box: { width: 28, height: 28, borderRadius: 8, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  result: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg, padding: space.gutter },
});
