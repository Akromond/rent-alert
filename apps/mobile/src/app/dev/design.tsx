import { ScrollView, StyleSheet, View } from 'react-native';
import {
  Button,
  Chip,
  KenteBand,
  ListingCard,
  MoveInCostCard,
  PricePin,
  RadarRings,
  Screen,
  space,
  Text,
  useTheme,
  VerifiedBadge,
  Wordmark,
} from '@/design';

/** Living style guide: every core component in one place, in light and dark. */
export default function DesignSystemScreen() {
  const { c } = useTheme();
  return (
    <Screen scroll>
      <View style={styles.section}>
        <Wordmark />
        <KenteBand />
      </View>

      <View style={[styles.radarCard, { backgroundColor: c.surface, borderColor: c.line }]}>
        <RadarRings size={220} />
        <View style={styles.radarCopy}>
          <Text variant="hero">6</Text>
          <Text variant="bodyStrong">places for rent within 500 m</Text>
          <Text variant="label" tone="soft">
            Spintex · updated just now
          </Text>
        </View>
      </View>

      <Section title="Price pins">
        <View style={styles.row}>
          <PricePin rentGhs={850} />
          <PricePin rentGhs={1300} state="inRadius" featured />
          <PricePin rentGhs={3800} state="selected" />
          <PricePin rentGhs={450} state="seen" />
        </View>
      </Section>

      <Section title="Listing">
        <ListingCard
          listing={{
            id: 'demo',
            rentGhs: 1300,
            advanceMonths: 12,
            type: 'chamber_hall_sc',
            bedrooms: null,
            town: 'Spintex',
            distanceM: 240,
            photoUrl: 'https://picsum.photos/seed/rentalert-demo/1200/900',
            isFeatured: true,
            ownerVerified: true,
          }}
        />
        <VerifiedBadge />
        <MoveInCostCard rentGhs={1300} advanceMonths={12} depositGhs={0} />
      </Section>

      <Section title="Actions">
        <Button label="Navigate to this place" block />
        <Button label="Turn on Rent Alerts" variant="alert" block />
        <View style={styles.row}>
          <Button label="Call" variant="outline" size="sm" />
          <Button label="WhatsApp" variant="verified" size="sm" />
          <Button label="Save" variant="secondary" size="sm" />
        </View>
      </Section>

      <Section title="Filters">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
          <Chip label="Under ₵1,500" selected />
          <Chip label="Chamber & hall" />
          <Chip label="Self-contained" />
          <Chip label="Own meter" />
          <Chip label="Walled & gated" />
        </ScrollView>
      </Section>

      <Section title="Type">
        <Text variant="hero">Find a room as you move.</Text>
        <Text variant="price">₵1,300</Text>
        <Text variant="title">Chamber & hall self-contained</Text>
        <Text variant="heading">Kwame Mensah</Text>
        <Text variant="body" tone="soft">
          Newly built in a quiet walled compound. Own prepaid meter, steady water, tiled throughout.
        </Text>
        <Text variant="overline" tone="muted">
          Overline label
        </Text>
      </Section>
      <View style={{ height: space.xxxl }} />
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text variant="overline" tone="soft">
        {title}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.md, marginTop: space.xl },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  radarCard: {
    marginTop: space.xl,
    borderRadius: 28,
    borderWidth: StyleSheet.hairlineWidth * 2,
    padding: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  radarCopy: { position: 'absolute', right: space.xl, alignItems: 'flex-end', maxWidth: 150 },
});
