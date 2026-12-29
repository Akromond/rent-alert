import { requireAdmin, serviceClient, signedUrls } from '@/lib/supabase';
import { reviewProperty } from '../actions';

export default async function Properties() {
  const { sb } = await requireAdmin();
  const { data: rows } = await sb
    .from('properties')
    .select('id, name, town, region, digital_address, landmark, created_at, owner_id, property_documents(kind, path)')
    .eq('status', 'pending')
    .order('created_at')
    .limit(50);
  const list = rows ?? [];
  const ownerIds = [...new Set(list.map((p) => p.owner_id))];
  const [{ data: owners }, links] = await Promise.all([
    ownerIds.length ? serviceClient().from('profiles').select('id, full_name, phone, is_verified_landlord').in('id', ownerIds) : Promise.resolve({ data: [] }),
    signedUrls('property-docs', list.flatMap((p) => p.property_documents.map((d) => d.path))),
  ]);
  const owner = new Map((owners ?? []).map((o) => [o.id, o]));

  return (
    <>
      <h1>Property proof</h1>
      <p className="muted">The name on the indenture, site plan, tenancy agreement or bill should match the verified landlord. Caretakers need the owner&apos;s signed letter.</p>
      {list.length === 0 ? <div className="empty">No property proof waiting.</div> : null}
      {list.map((p) => {
        const o = owner.get(p.owner_id);
        return (
          <article key={p.id} className="card">
            <div className="row">
              <h2>{p.name}</h2>
              <span className="muted">
                {p.town}, {p.region.replace('_', ' ')} {p.digital_address ? `· ${p.digital_address}` : ''}
              </span>
            </div>
            <div className="row">
              <span>
                {o?.full_name ?? 'Unknown'} · {o?.phone ?? ''}
              </span>
              <span className={`badge ${o?.is_verified_landlord ? 'ok' : 'warn'}`}>{o?.is_verified_landlord ? 'Ghana Card verified' : 'Not verified yet'}</span>
            </div>
            {p.landmark ? <p className="muted">Landmark: {p.landmark}</p> : null}
            <div className="docs">
              {p.property_documents.map((d) => {
                const url = links.get(d.path);
                return url ? (
                  <a key={d.path} href={url} target="_blank" rel="noreferrer" aria-label={`${d.kind}, opens full size`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt={d.kind} />
                  </a>
                ) : null;
              })}
            </div>
            <form action={reviewProperty} className="inline">
              <input type="hidden" name="id" value={p.id} />
              <input type="text" name="notes" placeholder="Note to the landlord" style={{ flex: '1 1 280px' }} />
              <button className="ok" name="decision" value="approve" type="submit">
                Approve proof
              </button>
              <button className="danger" name="decision" value="reject" type="submit">
                Decline
              </button>
            </form>
          </article>
        );
      })}
    </>
  );
}
