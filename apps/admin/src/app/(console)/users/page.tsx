import { requireAdmin } from '@/lib/supabase';
import { setBan, setCap } from '../actions';

export default async function Users({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = '' } = await searchParams;
  const { sb } = await requireAdmin();
  const term = q.trim().replace(/[%,()]/g, '');
  let query = sb.from('profiles').select('id, full_name, phone, roles, is_verified_landlord, listing_cap, banned_at, ban_reason, created_at').order('created_at', { ascending: false }).limit(50);
  if (term) {
    const digits = term.replace(/\D/g, '');
    query = query.or(digits.length >= 6 ? `phone.ilike.%${digits.slice(-9)}%` : `full_name.ilike.%${term}%`);
  }
  const { data } = await query;

  return (
    <>
      <h1>People</h1>
      <form className="inline" role="search">
        <input type="search" name="q" defaultValue={q} placeholder="Name or phone number" aria-label="Search people" style={{ flex: '1 1 260px' }} />
        <button type="submit">Search</button>
      </form>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Person</th>
              <th>Roles</th>
              <th>Live listing limit</th>
              <th>Account</th>
            </tr>
          </thead>
          <tbody>
            {(data ?? []).map((p) => (
              <tr key={p.id}>
                <td>
                  <b>{p.full_name ?? 'Guest'}</b>
                  <br />
                  <span className="muted">{p.phone ?? 'no phone'}</span>
                </td>
                <td>
                  {p.roles.join(', ')} {p.is_verified_landlord ? <span className="badge ok">verified</span> : null}
                </td>
                <td>
                  <form action={setCap} className="inline">
                    <input type="hidden" name="id" value={p.id} />
                    <input type="number" name="cap" defaultValue={p.listing_cap} min={0} max={500} style={{ width: 90 }} aria-label="Live listing limit" />
                    <button type="submit">Save</button>
                  </form>
                </td>
                <td>
                  <form action={setBan} className="inline">
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="banned" value={p.banned_at ? 'false' : 'true'} />
                    {p.banned_at ? <span className="badge bad">Suspended</span> : <input type="text" name="notes" placeholder="Reason" style={{ width: 140 }} />}
                    <button className={p.banned_at ? 'ok' : 'danger'} type="submit">
                      {p.banned_at ? 'Restore' : 'Suspend'}
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
