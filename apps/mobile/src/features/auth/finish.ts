import { router } from 'expo-router';
import { useComfort } from '@/features/comfort/store';
import { queryClient } from '@/lib/query';
import { updateProfile } from './index';

/**
 * Where to go after signing in. `next` is either 'landlord' (start listing) or an
 * in-app path to return to (for example the listing someone wanted to contact).
 */
export async function finishSignIn(next?: string) {
  await queryClient.invalidateQueries({ queryKey: ['profile'] });
  if (next === 'landlord') {
    await updateProfile({ active_mode: 'landlord' }).catch(() => {});
    useComfort.getState().update({ onboarded: true });
    await queryClient.invalidateQueries({ queryKey: ['profile'] });
    router.replace('/dashboard');
    return;
  }
  useComfort.getState().update({ onboarded: true });
  if (next && next.startsWith('/')) router.replace(next as never);
  else router.replace('/');
}
