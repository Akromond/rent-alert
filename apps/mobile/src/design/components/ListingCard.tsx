import { formatDistance, formatGhs, type PropertyTypeKey } from '@rent-alert/shared';
import { periodLabel, typeLabel } from '@/features/listings/labels';
import { useT } from '@/i18n';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from '../theme';
import { palette, radius, space } from '../tokens';
import { Text } from './Text';
import { VerifiedBadge } from './VerifiedBadge';

export type ListingCardData = {
  id: string;
  rentGhs: number;
  advanceMonths: number;
  type: PropertyTypeKey;
  bedrooms: number | null;
  town: string;
  distanceM?: number | null;
  photoUrl: string | null;
  blurhash?: string | null;
  isFeatured?: boolean;
  ownerVerified?: boolean;
};

/**
 * Editorial listing card: the photo carries the card, the price is set in display type,
 * and there is no drop shadow, so cards sit on the page like a printed property sheet.
 */
export function ListingCard({ listing, onPress, layout = 'full' }: { listing: ListingCardData; onPress?: () => void; layout?: 'full' | 'compact' }) {
  const { c } = useTheme();
  const t = useT();
  const compact = layout === 'compact';
  const kind = typeLabel(t, listing.type, listing.bedrooms);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${formatGhs(listing.rentGhs)} ${t('common.aMonth')}, ${kind}, ${listing.town}${listing.distanceM != null ? `, ${formatDistance(listing.distanceM)}` : ''}`}
      style={({ pressed }) => [compact ? styles.compact : styles.full, pressed && { opacity: 0.85 }]}
    >
      <View style={[compact ? styles.photoCompact : styles.photo, { backgroundColor: c.surfaceSunk }]}>
        {listing.photoUrl && (
          <Image
            source={{ uri: listing.photoUrl }}
            placeholder={listing.blurhash ? { blurhash: listing.blurhash } : undefined}
            contentFit="cover"
            transition={180}
            style={StyleSheet.absoluteFill}
            recyclingKey={listing.id}
          />
        )}
        {listing.isFeatured && !compact && (
          <View style={[styles.featured, { backgroundColor: palette.kenteGold }]}>
            <Text variant="overline" style={{ color: palette.charcoal }}>
              {t('listing.featured')}
            </Text>
          </View>
        )}
      </View>
      <View style={compact ? styles.metaCompact : styles.meta}>
        <View style={styles.priceRow}>
          <Text variant={compact ? 'heading' : 'title'} style={{ fontVariant: ['tabular-nums'] }}>
            {formatGhs(listing.rentGhs)}
          </Text>
          <Text variant="label" tone="soft">
            {t('common.perMonth')}
          </Text>
          {listing.ownerVerified && !compact && (
            <View style={{ marginLeft: 'auto' }}>
              <VerifiedBadge compact />
            </View>
          )}
        </View>
        <Text variant="bodyStrong" numberOfLines={1}>
          {kind}
        </Text>
        <Text variant="label" tone="soft" numberOfLines={1}>
          {listing.town}
          {listing.distanceM != null ? ` · ${formatDistance(listing.distanceM)}` : ''} · {t('listing.advance', { months: periodLabel(t, listing.advanceMonths) })}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  full: { gap: space.md },
  compact: { flexDirection: 'row', gap: space.md, alignItems: 'center' },
  photo: { aspectRatio: 4 / 3, borderRadius: radius.lg, overflow: 'hidden' },
  photoCompact: { width: 96, height: 84, borderRadius: radius.md, overflow: 'hidden' },
  featured: { position: 'absolute', left: space.md, top: space.md, paddingHorizontal: space.sm, paddingVertical: 4, borderRadius: radius.xs },
  meta: { gap: 2, paddingHorizontal: 2 },
  metaCompact: { flex: 1, gap: 2 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.xs },
});
