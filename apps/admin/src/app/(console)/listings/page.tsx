import { formatGhs, propertyTypeLabel, type PropertyTypeKey } from '@rent-alert/shared';
import { publicPhotoUrl, requireAdmin } from '@/lib/supabase';
import { reviewListing } from '../actions';

export default async function Listings({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { sb } = await requireAdmin();
  const { data: rows } = await sb
    .from('listings')
    .select('id, type, bedrooms, rent_ghs, advance_months, description, town, review_notes, updated_at, owner_id, property:properties(name, status), listing_photos(path, position)')
    .eq('status', 'pending')
    .order('updated_at')
    .limit(50);
  const list = rows ?? [];

  return (
    <>
      <h1>Listings to review</h1>
      <p className="muted">A landlord&apos;s first listing, and any listing on a property without approved proof, waits here. Reported listings come back here too.</p>
      {error ? <p className="error">{error}</p> : null}
      {list.length === 0 ? <div className="empty">No listings waiting.</div> : null}
      {list.map((l) => (
        <article key={l.id} className="card">
          <div className="row">
            <h2>
              {formatGhs(Number(l.rent_ghs))}/month · {propertyTypeLabel(l.type as PropertyTypeKey, l.bedrooms)}
            </h2>
            <span className="muted">
              {l.town} · {l.advance_months} months advance · {l.property?.name}
            </span>
            <span className={`badge ${l.property?.status === 'approved' ? 'ok' : 'warn'}`}>Proof {l.property?.status}</span>
          </div>
          {l.review_notes ? <p className="badge bad">{l.review_notes}</p> : null}
          <div className="docs">
            {[...l.listing_photos]
              .sort((a, b) => a.position - b.position)
              .slice(0, 8)
              .map((p) => {
                const url = publicPhotoUrl(p.path);
                return url ? (
                  <a key={p.path} href={url} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt="Listing photo" />
                  </a>
                ) : null;
              })}
          </div>
          <p>{l.description}</p>
          <form action={reviewListing} className="inline">
            <input type="hidden" name="id" value={l.id} />
            <input type="text" name="notes" placeholder="Note to the landlord" style={{ flex: '1 1 280px' }} />
            <button className="ok" name="decision" value="approve" type="submit">
              Approve and publish
            </button>
            <button name="decision" value="reject" type="submit">
              Send back for changes
            </button>
            <button className="danger" name="decision" value="remove" type="submit">
              Remove
            </button>
          </form>
        </article>
      ))}
    </>
  );
}
