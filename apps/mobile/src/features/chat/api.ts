import type { Tables } from '@rent-alert/shared';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useAuth } from '@/features/auth';
import { supabase } from '@/lib/supabase';

export type Conversation = Tables<'conversations'> & {
  listing: { id: string; type: string; bedrooms: number | null; town: string; rent_ghs: number; cover_photo_path: string | null } | null;
  other: { id: string; full_name: string | null; avatar_path: string | null; is_verified_landlord: boolean } | null;
  unread: number;
  role: 'tenant' | 'landlord';
};
export type Message = Tables<'messages'>;
export type Viewing = Tables<'viewings'> & {
  listing: { id: string; type: string; bedrooms: number | null; town: string; rent_ghs: number; cover_photo_path: string | null } | null;
};

const LISTING_COLS = 'id, type, bedrooms, town, rent_ghs, cover_photo_path';

export function useConversations() {
  const uid = useAuth((s) => s.session?.user.id);
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ['conversations', uid],
    enabled: !!uid,
    queryFn: async (): Promise<Conversation[]> => {
      const { data, error } = await supabase
        .from('conversations')
        .select(`*, listing:listings(${LISTING_COLS})`)
        .order('last_message_at', { ascending: false, nullsFirst: false });
      if (error) throw error;
      const rows = data ?? [];
      const otherIds = [...new Set(rows.map((r) => (r.tenant_id === uid ? r.landlord_id : r.tenant_id)))];
      const { data: people } = otherIds.length
        ? await supabase.from('public_profiles').select('id, full_name, avatar_path, is_verified_landlord').in('id', otherIds)
        : { data: [] };
      const byId = new Map((people ?? []).map((p) => [p.id, p]));
      return rows.map((r) => {
        const role = r.tenant_id === uid ? 'tenant' : 'landlord';
        const otherId = role === 'tenant' ? r.landlord_id : r.tenant_id;
        const other = byId.get(otherId);
        return {
          ...r,
          role,
          unread: role === 'tenant' ? r.tenant_unread : r.landlord_unread,
          other: other ? { id: otherId, full_name: other.full_name, avatar_path: other.avatar_path, is_verified_landlord: !!other.is_verified_landlord } : null,
        } as Conversation;
      });
    },
  });

  // New messages anywhere update the list and the tab badge.
  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    let channel: RealtimeChannel | null = null;
    void (async () => {
      // A re-run (Fast Refresh, tab remount, Strict Mode) can happen while the previous
      // channel is still being removed — removeChannel awaits the socket's leave ACK —
      // and supabase.channel() hands back any channel still registered for this topic.
      // Adding .on() to an already-subscribed channel throws and takes down the whole
      // tree, so wait for stale channels to finish tearing down before creating one.
      const stale = supabase.getChannels().filter((c) => c.topic === `realtime:conversations:${uid}`);
      if (stale.length) await Promise.all(stale.map((c) => supabase.removeChannel(c)));
      if (cancelled) return;
      try {
        channel = supabase
          .channel(`conversations:${uid}`)
          .on('postgres_changes', { event: '*', schema: 'public', table: 'conversations' }, () => {
            void qc.invalidateQueries({ queryKey: ['conversations'] });
          })
          .subscribe();
      } catch {
        // A missed subscription degrades live updates; it must never crash the screen.
      }
    })();
    return () => {
      cancelled = true;
      if (channel) void supabase.removeChannel(channel);
    };
  }, [uid, qc]);

  return query;
}

export function useUnreadCount() {
  const { data } = useConversations();
  return (data ?? []).reduce((sum, c) => sum + c.unread, 0);
}

export function useMessages(conversationId: string | undefined) {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ['messages', conversationId],
    enabled: !!conversationId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .eq('conversation_id', conversationId!)
        .order('created_at', { ascending: false })
        .limit(200);
      if (error) throw error;
      return data ?? [];
    },
  });

  useEffect(() => {
    if (!conversationId) return;
    let cancelled = false;
    let channel: RealtimeChannel | null = null;
    void (async () => {
      // Same re-run race as useConversations: wait out any stale channel for this
      // topic before creating a new one, and never let a subscription failure crash.
      const stale = supabase.getChannels().filter((c) => c.topic === `realtime:messages:${conversationId}`);
      if (stale.length) await Promise.all(stale.map((c) => supabase.removeChannel(c)));
      if (cancelled) return;
      try {
        channel = supabase
          .channel(`messages:${conversationId}`)
          .on(
            'postgres_changes',
            { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` },
            (payload) => {
              const msg = payload.new as Message;
              qc.setQueryData<Message[]>(['messages', conversationId], (old) =>
                old?.some((m) => m.id === msg.id) ? old : [msg, ...(old ?? [])],
              );
              void supabase.rpc('mark_conversation_read', { p_conversation_id: conversationId });
            },
          )
          .subscribe();
      } catch {
        // A missed subscription degrades live updates; it must never crash the screen.
      }
    })();
    return () => {
      cancelled = true;
      if (channel) void supabase.removeChannel(channel);
    };
  }, [conversationId, qc]);

  return query;
}

export async function sendMessage(conversationId: string, body: string) {
  const uid = useAuth.getState().session?.user.id;
  if (!uid) throw new Error('not signed in');
  const { data, error } = await supabase
    .from('messages')
    .insert({ conversation_id: conversationId, sender_id: uid, body: body.trim().slice(0, 2000) })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function startConversation(listingId: string, body: string): Promise<string> {
  const { data, error } = await supabase.rpc('start_conversation', { p_listing_id: listingId, p_body: body.trim() });
  if (error) throw error;
  return data;
}

export function markRead(conversationId: string) {
  return supabase.rpc('mark_conversation_read', { p_conversation_id: conversationId }).then(() => undefined, () => undefined);
}

export function useViewings() {
  const uid = useAuth((s) => s.session?.user.id);
  return useQuery({
    queryKey: ['viewings', uid],
    enabled: !!uid,
    queryFn: async (): Promise<Viewing[]> => {
      const { data, error } = await supabase
        .from('viewings')
        .select(`*, listing:listings(${LISTING_COLS})`)
        .order('proposed_for', { ascending: true });
      if (error) throw error;
      return (data ?? []) as Viewing[];
    },
  });
}

export async function setViewingStatus(id: string, status: Tables<'viewings'>['status']) {
  const { error } = await supabase.from('viewings').update({ status }).eq('id', id);
  if (error) throw error;
}
