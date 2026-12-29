import { useQuery } from '@tanstack/react-query';
import { supabase } from './supabase';

export type Plan = { days: number; amount_ghs: number };
export type AppConfig = {
  payments_enabled: boolean;
  premium_enabled: boolean;
  listing_ttl_days: number;
  boost_plans: Plan[];
  premium_plans: Plan[];
};

const DEFAULTS: AppConfig = { payments_enabled: false, premium_enabled: false, listing_ttl_days: 30, boost_plans: [], premium_plans: [] };

/** Feature flags and prices, controlled from the admin console. */
export function useAppConfig() {
  return useQuery({
    queryKey: ['app-config'],
    staleTime: 10 * 60_000,
    queryFn: async (): Promise<AppConfig> => {
      const { data, error } = await supabase.from('app_config').select('key, value');
      if (error) throw error;
      return { ...DEFAULTS, ...Object.fromEntries((data ?? []).map((r) => [r.key, r.value])) } as AppConfig;
    },
  });
}
