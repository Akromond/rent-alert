import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Chip, Header, Icon, IconButton, Text, radius, space, toast, useTheme } from '@/design';
import { useAuth } from '@/features/auth';
import { markRead, sendMessage, useConversations, useMessages, type Message } from '@/features/chat/api';
import { useComfort } from '@/features/comfort/store';
import { money, typeLabel } from '@/features/listings/labels';
import { speakText } from '@/features/voice';
import { useT, type TKey } from '@/i18n';
import { WebColumn } from '@/lib/responsive';

const QUICK: TKey[] = ['messages.quick.available', 'messages.quick.view', 'messages.quick.negotiable'];

export default function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  const t = useT();
  const qc = useQueryClient();
  const uid = useAuth((s) => s.session?.user.id);
  const readAloud = useComfort((s) => s.readAloud);
  const conversations = useConversations();
  const conversation = conversations.data?.find((cv) => cv.id === id);
  const messages = useMessages(id);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (id) void markRead(id).then(() => qc.invalidateQueries({ queryKey: ['conversations'] }));
  }, [id, qc]);

  const send = async (body: string) => {
    const clean = body.trim();
    if (!clean || !id) return;
    setSending(true);
    try {
      const msg = await sendMessage(id, clean);
      qc.setQueryData<Message[]>(['messages', id], (old) => (old?.some((m) => m.id === msg.id) ? old : [msg, ...(old ?? [])]));
      setText('');
    } catch {
      toast(t('common.somethingWrong'), { tone: 'danger' });
    } finally {
      setSending(false);
    }
  };

  const listing = conversation?.listing;
  const showQuick = conversation?.role === 'tenant' && (messages.data?.length ?? 0) < 3;

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: c.bg }}>
      <Header
        title={conversation?.other?.full_name ?? t('messages.title')}
        subtitle={listing ? `${typeLabel(t, listing.type, listing.bedrooms)} · ${listing.town} · ${money(listing.rent_ghs)}` : undefined}
        right={listing ? <IconButton icon="house" tone="plain" label={t('map.details')} onPress={() => router.push(`/listing/${listing.id}`)} /> : null}
      />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }} keyboardVerticalOffset={8}>
        <WebColumn maxWidth={820} style={{ flex: 1 }}>
        <FlatList
          inverted
          data={messages.data ?? []}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: space.lg, gap: space.sm }}
          renderItem={({ item }) => {
            const mine = item.sender_id === uid;
            return (
              <Animated.View entering={FadeInUp.springify().damping(20)} style={{ alignItems: mine ? 'flex-end' : 'flex-start' }}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.xs, maxWidth: '85%' }}>
                  <View style={[styles.bubble, mine ? { backgroundColor: c.primary, borderBottomRightRadius: 4 } : { backgroundColor: c.surface, borderBottomLeftRadius: 4, borderColor: c.line, borderWidth: 1 }]}>
                    <Text style={{ color: mine ? c.onPrimary : c.ink }}>{item.body}</Text>
                    <Text variant="caption" style={{ color: mine ? c.onPrimary : c.inkSoft, opacity: 0.8, alignSelf: 'flex-end' }}>
                      {new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      {mine && item.read_at ? ` · ${t('messages.seen')}` : ''}
                    </Text>
                  </View>
                  {!mine && readAloud ? (
                    // People write in any language; the phone's own voice reads it as written.
                    <IconButton icon="speaker" tone="plain" size={36} label={t('common.listen')} onPress={() => void speakText(item.body, 'en')} />
                  ) : null}
                </View>
              </Animated.View>
            );
          }}
        />
        {showQuick ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.lg, paddingBottom: space.sm }}>
            {QUICK.map((k) => (
              <Chip key={k} label={t(k)} onPress={() => void send(t(k))} />
            ))}
          </ScrollView>
        ) : null}
        <View style={[styles.composer, { borderTopColor: c.line, backgroundColor: c.surface }]}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={t('messages.write')}
            placeholderTextColor={c.inkMuted}
            multiline
            maxLength={2000}
            accessibilityLabel={t('messages.write')}
            style={[styles.input, { color: c.ink, backgroundColor: c.bg, borderColor: c.line }]}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('messages.send')}
            disabled={sending || !text.trim()}
            onPress={() => void send(text)}
            style={[styles.send, { backgroundColor: text.trim() ? c.primary : c.line }]}
          >
            <Icon name="send" size={22} color={c.onPrimary} />
          </Pressable>
        </View>
        </WebColumn>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  bubble: { borderRadius: radius.lg, paddingHorizontal: space.md, paddingVertical: space.sm, gap: 2 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, padding: space.md, borderTopWidth: StyleSheet.hairlineWidth * 2 },
  input: { flex: 1, minHeight: 48, maxHeight: 140, borderRadius: radius.lg, borderWidth: 1, paddingHorizontal: space.lg, paddingTop: 12, paddingBottom: 12, fontFamily: 'InstrumentSans_400Regular', fontSize: 16 },
  send: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
});
