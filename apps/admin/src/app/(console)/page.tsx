import Link from 'next/link';
import { requireAdmin } from '@/lib/supabase';

const CARDS: { key: string; label: string; href?: string }[] = [
  { key: 'pending_verifications', label: 'Ghana Card checks waiting', href: '/verifications' },
  { key: 'pending_properties', label: 'Property proof waiting', href: '/properties' },
  { key: 'pending_listings', label: 'Listings to review', href: '/listings' },
  { key: 'open_reports', label: 'Open reports', href: '/reports' },
  { key: 'active_listings', label: 'Live listings' },
  { key: 'verified_landlords', label: 'Verified landlords' },
  { key: 'users', label: 'People on Rent Alert' },
  { key: 'alerts_7d', label: 'Alerts sent, last 7 days' },
  { key: 'leads_7d', label: 'Contacts and views, last 7 days' },
];

export default async function Overview() {
  const { sb } = await requireAdmin();
  const { data } = await sb.rpc('admin_stats');
  const stats = (data ?? {}) as Record<string, number>;
  return (
    <>
      <h1>Overview</h1>
      <div className="kente" />
      <section className="stats" aria-label="Counts">
        {CARDS.map((c) => {
          const inner = (
            <>
              <b>{stats[c.key] ?? 0}</b>
              <span>{c.label}</span>
            </>
          );
          return c.href ? (
            <Link key={c.key} href={c.href} className="stat" style={{ textDecoration: 'none', color: 'inherit' }}>
              {inner}
            </Link>
          ) : (
            <div key={c.key} className="stat">
              {inner}
            </div>
          );
        })}
      </section>
    </>
  );
}
