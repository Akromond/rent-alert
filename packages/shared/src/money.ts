/** Cedi formatting and move-in cost maths. Amounts are in Ghana cedis (GH₵). */

export const CEDI = '₵';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function groupThousands(n: number, decimals: number): string {
  const [int, frac] = n.toFixed(decimals).split('.');
  const grouped = (int ?? '0').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return frac ? `${grouped}.${frac}` : grouped;
}

/**
 * formatGhs(1200) → "₵1,200"; formatGhs(1250.5) → "₵1,250.50";
 * formatGhs(15400, { compact: true }) → "₵15.4k".
 */
export function formatGhs(amount: number, opts: { compact?: boolean } = {}): string {
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);
  if (opts.compact && abs >= 1000) {
    if (abs >= 1_000_000) return `${sign}${CEDI}${trimZero((abs / 1_000_000).toFixed(1))}m`;
    return `${sign}${CEDI}${trimZero((abs / 1000).toFixed(1))}k`;
  }
  const hasPesewas = Math.round(abs * 100) % 100 !== 0;
  return `${sign}${CEDI}${groupThousands(abs, hasPesewas ? 2 : 0)}`;
}

function trimZero(s: string): string {
  return s.endsWith('.0') ? s.slice(0, -2) : s;
}

export type MoveInCost = {
  monthlyRent: number;
  advanceMonths: number;
  advanceTotal: number;
  deposit: number;
  total: number;
};

/** What a tenant must pay before moving in: rent × advance months, plus any refundable deposit. */
export function moveInCost(input: { rentGhs: number; advanceMonths: number; depositGhs?: number | null }): MoveInCost {
  const monthlyRent = Math.max(0, input.rentGhs);
  const advanceMonths = Math.max(1, Math.floor(input.advanceMonths));
  const deposit = Math.max(0, input.depositGhs ?? 0);
  const advanceTotal = round2(monthlyRent * advanceMonths);
  return { monthlyRent, advanceMonths, advanceTotal, deposit, total: round2(advanceTotal + deposit) };
}
