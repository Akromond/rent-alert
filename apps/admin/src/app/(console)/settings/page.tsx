import { requireAdmin } from '@/lib/supabase';
import { saveConfig } from '../actions';

export default async function Settings({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const params = await searchParams;
  const { sb } = await requireAdmin();
  const { data } = await sb.from('app_config').select('key, value');
  const cfg = Object.fromEntries((data ?? []).map((r) => [r.key, r.value])) as Record<string, unknown>;

  return (
    <>
      <h1>Settings</h1>
      {params.saved ? <p className="badge ok">Saved. The app picks this up within 10 minutes.</p> : null}
      {params.error ? <p className="error">The plans for {params.error} are not valid JSON.</p> : null}
      <form action={saveConfig} className="card">
        <h2>Payments</h2>
        <p className="muted">Rent Alert is free at launch. Turn these on when Paystack is set up and you are ready to charge.</p>
        <label className="row">
          <input type="checkbox" name="payments_enabled" defaultChecked={cfg.payments_enabled === true} /> Featured listings (landlords pay to show first)
        </label>
        <label className="row">
          <input type="checkbox" name="premium_enabled" defaultChecked={cfg.premium_enabled === true} /> Premium for tenants
        </label>
        <label>
          Featured listing plans
          <textarea name="boost_plans" defaultValue={JSON.stringify(cfg.boost_plans ?? [], null, 1)} />
        </label>
        <label>
          Premium plans
          <textarea name="premium_plans" defaultValue={JSON.stringify(cfg.premium_plans ?? [], null, 1)} />
        </label>
        <h2>Listings</h2>
        <label className="row">
          Days a listing stays live before it needs renewing
          <input type="number" name="listing_ttl_days" defaultValue={Number(cfg.listing_ttl_days ?? 30)} min={7} max={120} />
        </label>
        <div>
          <button className="primary" type="submit">
            Save settings
          </button>
        </div>
      </form>
    </>
  );
}
