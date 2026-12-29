import { formatGhs, moveInCost } from '@rent-alert/shared';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../theme';
import { radius, space } from '../tokens';
import { periodLabel } from '@/features/listings/labels';
import { useT } from '@/i18n';
import { Text } from './Text';

/**
 * The real number tenants care about in Ghana: rent × advance months (+ deposit).
 * Laid out like a receipt so the total reads as money you must have on hand.
 */
export function MoveInCostCard({ rentGhs, advanceMonths, depositGhs }: { rentGhs: number; advanceMonths: number; depositGhs?: number | null }) {
  const { c } = useTheme();
  const t = useT();
  const cost = moveInCost({ rentGhs, advanceMonths, depositGhs });
  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.line }]}>
      <Text variant="overline" tone="soft">
        {t('listing.moveInCost')}
      </Text>
      <Row label={t('listing.advanceLine', { rent: formatGhs(cost.monthlyRent), months: periodLabel(t, cost.advanceMonths) })} value={formatGhs(cost.advanceTotal)} />
      {cost.deposit > 0 && <Row label={t('listing.deposit')} value={formatGhs(cost.deposit)} />}
      <View style={[styles.perforation, { borderColor: c.line }]} />
      <View style={styles.totalRow}>
        <Text variant="bodyStrong">{t('listing.toMoveIn')}</Text>
        <Text variant="price" style={{ fontSize: 28, lineHeight: 32 }}>
          {formatGhs(cost.total)}
        </Text>
      </View>
      <Text variant="caption" tone="muted">
        {t('listing.payDirect')}
      </Text>
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text variant="label" tone="soft" style={{ flex: 1 }}>
        {label}
      </Text>
      <Text variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth * 2, padding: space.lg, gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  perforation: { borderTopWidth: 1.5, borderStyle: 'dashed', marginVertical: space.xs },
  totalRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
});
