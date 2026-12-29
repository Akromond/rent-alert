import type { AlertPrefs } from '@rent-alert/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { useAuth } from '@/features/auth';
import { useLocation } from '@/features/location';
import { supabase } from '@/lib/supabase';
import { checkNow, fetchPrefs, savePrefs, startAlerts, stopAlerts } from './engine';

export function useAlertPrefs() {
  const uid = useAuth((s) => s.session?.user.id);
  return useQuery({ queryKey: ['alert-prefs', uid], enabled: !!uid, queryFn: fetchPrefs });
}

export function useSaveAlertPrefs() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: AlertPrefs) => {
      await savePrefs(p);
      if (p.enabled) await startAlerts().catch(() => {});
      else await stopAlerts();
      return p;
    },
    onMutate: (p) => {
      const uid = useAuth.getState().session?.user.id;
      qc.setQueryData(['alert-prefs', uid], p);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['alert-prefs'] }),
  });
}

/** Start the engine once per app session, and check the live position while the app is open. */
export function useAlertEngine() {
  const uid = useAuth((s) => s.session?.user.id);
  const coords = useLocation((s) => s.coords);
  const speed = useLocation((s) => s.speed);
  const started = useRef<string | null>(null);
  const lastCheck = useRef(0);
  const status = useQuery({
    queryKey: ['alert-engine', uid],
    enabled: !!uid,
    staleTime: Infinity,
    queryFn: () => startAlerts().catch(() => 'error' as const),
  });

  useEffect(() => {
    if (!uid || !coords || started.current !== uid) {
      if (uid) started.current = uid;
      return;
    }
    const now = Date.now();
    if (now - lastCheck.current < 20_000) return;
    lastCheck.current = now;
    void checkNow(coords, speed);
  }, [uid, coords, speed]);

  return status.data;
}

export function useAlertInbox() {
  const uid = useAuth((s) => s.session?.user.id);
  return useQuery({
    queryKey: ['alert-inbox', uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('alert_events')
        .select('id, fired_at, opened_at, distance_m, source, listing:listings(id, type, bedrooms, town, rent_ghs, advance_months, cover_photo_path, status)')
        .order('fired_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      return (data ?? []).filter((e) => e.listing);
    },
  });
}
