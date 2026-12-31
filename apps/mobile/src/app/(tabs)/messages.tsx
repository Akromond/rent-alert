import { Image } from 'expo-image';
import { router } from 'expo-router';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmptyState, Text, VerifiedBadge, radius, space, useTheme } from '@/design';
import { useProfile } from '@/features/auth';
import { useConversations } from '@/features/chat/api';
import { money, typeLabel } from '@/features/listings/labels';
import { storageUrl } from '@/lib/supabase';
import { useT } from '@/i18n';
import { WebColumn } from '@/lib/responsive';

function when(iso: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  return Date.now() - d.getTime() < 86_400_000
    ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString([], { day: 'numeric', month: 'short' });
}

export default function Messages() {
  const { c } = useTheme();
  const t = useT();
  const { data: profile } = useProfile();
  const conversations = useConversations();

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <FlatList
        data={conversations.data ?? []}
        keyExtractor={(cv) => cv.id}
        refreshing={conversations.isRefetching}
        onRefresh={() => void conversations.refetch()}
        contentContainerStyle={{ padding: space.gutter, paddingBottom: space.xxl }}
        ListHeaderComponent={
          <Text variant="hero" style={{ marginBottom: space.lg }} accessibilityRole="header">
            {t('messages.title')}
          </Text>
        }
        ListEmptyComponent={
          conversations.isLoading ? undefined : (
            <EmptyState icon="chat" body={profile?.active_mode === 'landlord' ? t('messages.emptyLandlord') : t('messages.empty')} />
          )
        }
        renderItem={({ item, index }) => (
          <WebColumn maxWidth={900}>
          <Animated.View entering={FadeInDown.delay(index * 40).springify().damping(18)}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${item.other?.full_name ?? ''}. ${item.last_message_preview ?? ''}`}
              onPress={() => router.push(`/chat/${item.id}`)}
              style={({ pressed }) => [styles.row, { borderBottomColor: c.line, opacity: pressed ? 0.75 : 1 }]}
            >
              <View style={[styles.thumb, { backgroundColor: c.surfaceSunk }]}>
                {item.listing?.cover_photo_path ? (
                  <Image source={{ uri: storageUrl(item.listing.cover_photo_path, { width: 160 }) ?? undefined }} style={StyleSheet.absoluteFill} contentFit="cover" />
                ) : null}
              </View>
              <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                  <Text variant="bodyStrong" numberOfLines={1} style={{ flexShrink: 1 }}>
                    {item.other?.full_name ?? t('profile.guest')}
                  </Text>
                  {item.role === 'tenant' && item.other?.is_verified_landlord ? <VerifiedBadge compact /> : null}
                  <Text variant="caption" tone="soft" style={{ marginLeft: 'auto' }}>
                    {when(item.last_message_at)}
                  </Text>
                </View>
                {item.listing ? (
                  <Text variant="caption" tone="soft" numberOfLines={1}>
                    {`${typeLabel(t, item.listing.type, item.listing.bedrooms)} · ${item.listing.town} · ${money(item.listing.rent_ghs)}`}
                  </Text>
                ) : null}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                  <Text variant="label" numberOfLines={1} style={{ flex: 1, fontFamily: item.unread ? 'InstrumentSans_700Bold' : undefined }}>
                    {item.last_message_preview ?? ''}
                  </Text>
                  {item.unread ? (
                    <View style={[styles.unread, { backgroundColor: c.alert }]}>
                      <Text variant="overline" style={{ color: c.onAlert, letterSpacing: 0 }}>
                        {String(item.unread)}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>
            </Pressable>
          </Animated.View>
          </WebColumn>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.md, paddingVertical: space.md, borderBottomWidth: StyleSheet.hairlineWidth * 2, alignItems: 'center' },
  thumb: { width: 56, height: 56, borderRadius: radius.md, overflow: 'hidden' },
  unread: { minWidth: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
});
