import { decryptCard } from '@/lib/crypto';
import { requireAdmin, serviceClient } from '@/lib/supabase';
import { reviewVerification } from '../actions';

// Under L.I. 2523 a Ghana Card is verified only by a biometric match with the National
// Identity Register. This queue never shows card images: the team sees the provider's result
// and can approve only a matched check. Everything else is declined with a note to try again.
type Badge = { label: string; tone: 'ok' | 'warn' | 'bad' };
const WAITING: Badge = { label: 'Waiting for provider', tone: 'warn' };
const RESULT: Record<string, Badge> = {
  match: { label: 'Biometric match', tone: 'ok' },
  no_match: { label: 'No match', tone: 'bad' },
  pending: WAITING,
  unavailable: { label: 'Provider not connected', tone: 'warn' },
  error: { label: 'Provider error', tone: 'bad' },
};

export default async function Verifications({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  await requireAdmin();
  const admin = serviceClient();
  const { data: rows } = await admin
    .from('landlord_verifications')
    .select(
      'id, user_id, kind, legal_name, ghana_card_last4, ghana_card_cipher, method, provider, provider_reference, match_result, match_score, verified_name, consent_at, submitted_at',
    )
    .eq('status', 'pending')
    .order('submitted_at')
    .limit(50);
  const list = rows ?? [];
  const ids = list.map((v) => v.user_id);
  const { data: people } = ids.length
    ? await admin.from('profiles').select('id, full_name, phone').in('id', ids)
    : { data: [] as { id: string; full_name: string | null; phone: string | null }[] };
  const person = new Map((people ?? []).map((p) => [p.id, p]));

  return (
    <>
      <h1>Ghana Card checks</h1>
      <p className="muted">
        Each check is a biometric match of the landlord&apos;s live selfie against the National Identity Register, done by the certified provider.
        Approve only a match where the register name is the same person as the name typed. Card photos are never collected.
      </p>
      {error ? <p className="error">{error}</p> : null}
      {list.length === 0 ? <div className="empty">Nothing waiting. Well done.</div> : null}
      {list.map((v) => {
        const p = person.get(v.user_id);
        const card = decryptCard(v.ghana_card_cipher);
        const legacy = v.method !== 'nia_biometric';
        const result = legacy ? ({ label: 'Old photo check, not allowed', tone: 'bad' } satisfies Badge) : (RESULT[v.match_result] ?? WAITING);
        const canApprove = !legacy && v.match_result === 'match';
        return (
          <article key={v.id} className="card">
            <div className="row">
              <h2>{v.legal_name}</h2>
              <span className="badge warn">{v.kind}</span>
              <span className={`badge ${result.tone}`}>{result.label}</span>
              <span className="muted">Submitted {new Date(v.submitted_at).toLocaleString('en-GB')}</span>
            </div>
            <dl className="facts">
              <dt>Card number</dt>
              <dd className="mono">{card ?? `Ending ${v.ghana_card_last4}`}</dd>
              <dt>Name on register</dt>
              <dd>{v.verified_name ?? 'Not returned'}</dd>
              <dt>Match score</dt>
              <dd>{v.match_score == null ? 'None' : `${v.match_score}%`}</dd>
              <dt>Provider</dt>
              <dd className="mono">
                {v.provider ?? 'None'}
                {v.provider_reference ? ` · ${v.provider_reference}` : ''}
              </dd>
              <dt>Consent</dt>
              <dd>{v.consent_at ? new Date(v.consent_at).toLocaleString('en-GB') : 'Not recorded'}</dd>
              <dt>Account</dt>
              <dd>
                {p?.full_name ?? 'No name'} · {p?.phone ?? 'No phone'}
              </dd>
            </dl>
            <form action={reviewVerification} className="inline">
              <input type="hidden" name="id" value={v.id} />
              <input
                type="text"
                name="notes"
                placeholder={canApprove ? 'Note to the landlord (needed when declining)' : 'Tell the landlord what to do, for example: Please try the check again.'}
                style={{ flex: '1 1 280px' }}
              />
              <button className="ok" name="decision" value="approve" type="submit" disabled={!canApprove} title={canApprove ? undefined : 'Only a biometric match can be approved'}>
                Approve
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
