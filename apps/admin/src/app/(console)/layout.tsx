import Link from 'next/link';
import type { ReactNode } from 'react';
import { requireAdmin } from '@/lib/supabase';
import { signOut } from './actions';

const LINKS = [
  { href: '/', label: 'Overview' },
  { href: '/verifications', label: 'Ghana Card checks' },
  { href: '/properties', label: 'Property proof' },
  { href: '/listings', label: 'Listings to review' },
  { href: '/reports', label: 'Reports' },
  { href: '/users', label: 'People' },
  { href: '/settings', label: 'Settings' },
];

export default async function ConsoleLayout({ children }: { children: ReactNode }) {
  const { user } = await requireAdmin();
  return (
    <div className="shell">
      <nav className="nav" aria-label="Admin">
        <div className="brand">
          <svg width="28" height="28" viewBox="0 0 512 512" aria-hidden="true">
            <g transform="translate(7 -19)">
              <path d="M92 250 L248 110 L404 250 L404 440 L92 440 Z" fill="#F7F2EA" stroke="#F7F2EA" strokeWidth="56" strokeLinejoin="round" />
              <path d="M206 468 L206 372 A42 42 0 0 1 290 372 L290 468 Z" fill="#F2B33D" />
              <circle cx="372" cy="168" r="84" fill="#1C1915" />
              <circle cx="372" cy="168" r="62" fill="#F2B33D" />
            </g>
          </svg>
          Rent Alert
        </div>
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href}>
            {l.label}
          </Link>
        ))}
        <div style={{ marginTop: 'auto', padding: '12px', fontSize: 13, color: '#B9B2A6' }}>{user.email}</div>
        <form action={signOut}>
          <button type="submit" style={{ width: '100%' }}>
            Sign out
          </button>
        </form>
      </nav>
      <main className="main">{children}</main>
    </div>
  );
}
