// Deletes Ghana Card photos and selfies 90 days after the review decision.
// Runs daily from pg_cron with the service key.
import { adminClient, fail, isServiceCall, json } from '../_shared/http.ts';

Deno.serve(async (req) => {
  if (!isServiceCall(req)) return fail('Forbidden', 403);
  const admin = adminClient();
  const { data, error } = await admin.rpc('verification_docs_due');
  if (error) return fail(error.message, 500);
  const rows = (data ?? []) as { id: string; paths: string[] }[];
  if (!rows.length) return json({ purged: 0 });

  const paths = rows.flatMap((r) => r.paths).filter(Boolean);
  for (let i = 0; i < paths.length; i += 100) {
    const { error: removeError } = await admin.storage.from('verification-docs').remove(paths.slice(i, i + 100));
    if (removeError) return fail(removeError.message, 500);
  }
  await admin.rpc('mark_docs_purged', { p_ids: rows.map((r) => r.id) });
  return json({ purged: rows.length });
});
