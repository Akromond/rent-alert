import { REPORT_REASONS, formatGhs } from '@rent-alert/shared';
import { requireAdmin, serviceClient } from '@/lib/supabase';
import { resolveReport } from '../actions';

const reasonLabel = new Map<string, string>(REPORT_REASONS.map((r) => [r.key, r.label]));

export default async function Reports() {
  const { sb } = await requireAdmin();
  const { data: rows } = await sb
    .from('reports')
    .select('id, reason, details, created_at, listing_id, reported_user_id, listing:listings(id, town, rent_ghs, status)')
    .eq('status', 'open')
    .order('created_at')
    .limit(100);
  const list = rows ?? [];
  const userIds = [...new Set(list.map((r) => r.reported_user_id).filter((v): v is string => !!v))];
  const { data: people } = userIds.length
    ? await serviceClient().from('profiles').select('id, full_name, phone, banned_at').in('id', userIds)
    : { data: [] };
  const person = new Map((people ?? []).map((p) => [p.id, p]));

  return (
    <>
      <h1>Reports</h1>
      <p className="muted">Three agent, commission or scam reports from different people hide a listing automatically until you decide.</p>
      {list.length === 0 ? <div className="empty">No open reports.</div> : null}
      {list.map((r) => {
        const who = r.reported_user_id ? person.get(r.reported_user_id) : undefined;
        return (
          <article key={r.id} className="card">
            <div className="row">
              <span className={`badge ${['agent', 'commission', 'scam'].includes(r.reason) ? 'bad' : 'warn'}`}>{reasonLabel.get(r.reason) ?? r.reason}</span>
              <span className="muted">{new Date(r.created_at).toLocaleString('en-GB')}</span>
            </div>
            {r.listing ? (
              <p>
                Listing in {r.listing.town}, {formatGhs(Number(r.listing.rent_ghs))}/month, now {r.listing.status}
              </p>
            ) : null}
            {who ? (
              <p className="muted">
                Reported person: {who.full_name ?? 'no name'} · {who.phone ?? ''} {who.banned_at ? '· already suspended' : ''}
              </p>
            ) : null}
            {r.details ? <blockquote style={{ margin: 0 }}>&ldquo;{r.details}&rdquo;</blockquote> : null}
            <form action={resolveReport} className="inline">
              <input type="hidden" name="id" value={r.id} />
              <input type="hidden" name="listing" value={r.listing_id ?? ''} />
              <input type="hidden" name="user" value={r.reported_user_id ?? ''} />
              <input type="text" name="notes" placeholder="What you found" style={{ flex: '1 1 260px' }} />
              <button name="action" value="dismiss" type="submit">
                Dismiss
              </button>
              <button name="action" value="actioned" type="submit">
                Handled
              </button>
              {r.listing_id ? (
                <button className="danger" name="action" value="remove" type="submit">
                  Remove listing
                </button>
              ) : null}
              {r.reported_user_id ? (
                <button className="danger" name="action" value="ban" type="submit">
                  Suspend account
                </button>
              ) : null}
            </form>
          </article>
        );
      })}
    </>
  );
}
