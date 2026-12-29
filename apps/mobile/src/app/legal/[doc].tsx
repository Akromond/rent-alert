import { useLocalSearchParams } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Header, Text, space, useTheme } from '@/design';
import { PRIVACY, TERMS } from '@/content/legal';

export default function LegalScreen() {
  const { doc } = useLocalSearchParams<{ doc: string }>();
  const { c } = useTheme();
  const content = doc === 'privacy' ? PRIVACY : TERMS;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title={content.title} subtitle={content.updated} />
      <ScrollView contentContainerStyle={{ padding: space.gutter, gap: space.lg, paddingBottom: space.xxxl }}>
        {content.sections.map((s) => (
          <View key={s.heading} style={{ gap: space.xs }}>
            <Text variant="heading" accessibilityRole="header">
              {s.heading}
            </Text>
            <Text tone="soft" selectable>
              {s.body}
            </Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
