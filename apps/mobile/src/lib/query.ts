import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { QueryClient, onlineManager } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Mobile data in Ghana is metered: avoid refetch storms, keep results warm.
      staleTime: 60_000,
      gcTime: 3 * 24 * 60 * 60_000,
      retry: 2,
      refetchOnWindowFocus: false,
      networkMode: 'offlineFirst',
    },
  },
});

// Pause requests while offline instead of failing them; resume when the signal returns.
onlineManager.setEventListener((setOnline) =>
  NetInfo.addEventListener((state) => setOnline(state.isConnected !== false && state.isInternetReachable !== false)),
);

export const persister = createAsyncStoragePersister({ storage: AsyncStorage, key: 'rent-alert.query-cache', throttleTime: 2000 });

/** What is worth keeping on the phone for offline use. */
const KEEP = new Set(['search', 'listing', 'favorites', 'saved-searches', 'conversations', 'alert-inbox', 'profile', 'app-config', 'alert-prefs']);
export const persistOptions = {
  persister,
  maxAge: 3 * 24 * 60 * 60_000,
  buster: 'v1',
  dehydrateOptions: {
    shouldDehydrateQuery: (q: { queryKey: readonly unknown[]; state: { status: string } }) =>
      q.state.status === 'success' && KEEP.has(String(q.queryKey[0])),
  },
};
