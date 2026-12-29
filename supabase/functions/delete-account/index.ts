// In-app account deletion (required by the App Store and Google Play).
// Removes the person's uploads, then the auth user; database rows cascade.
import { adminClient, callerFrom, cors, fail, json } from '../_shared/http.ts';

const BUCKETS = ['listing-photos', 'avatars', 'property-docs', 'verification-docs'];

async function removeFolder(bucket: string, folder: string) {
  const admin = adminClient();
  const storage = admin.storage.from(bucket);
  const stack = [folder];
  while (stack.length) {
    const dir = stack.pop()!;
    const { data } = await storage.list(dir, { limit: 1000 });
    const files: string[] = [];
    for (const item of data ?? []) {
      if (item.id === null) stack.push(`${dir}/${item.name}`);
      else files.push(`${dir}/${item.name}`);
    }
    if (files.length) await storage.remove(files);
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const caller = await callerFrom(req);
  if (!caller) return fail('Sign in to continue.', 401);
  const uid = caller.user.id;
  for (const bucket of BUCKETS) {
    await removeFolder(bucket, uid).catch((e) => console.error('cleanup failed', bucket, e));
  }
  const { error } = await adminClient().auth.admin.deleteUser(uid);
  if (error) return fail('Could not delete the account. Try again.', 500);
  return json({ deleted: true });
});
