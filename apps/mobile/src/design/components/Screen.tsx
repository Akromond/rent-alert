import type { PropsWithChildren } from 'react';
import { ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { space } from '../tokens';

export function Screen({
  children,
  scroll,
  edges = ['top', 'bottom'],
  padded = true,
  style,
}: PropsWithChildren<{ scroll?: boolean; edges?: Edge[]; padded?: boolean; style?: ViewStyle }>) {
  const { c } = useTheme();
  const inner = [padded && styles.padded, style];
  return (
    <SafeAreaView edges={edges} style={[styles.root, { backgroundColor: c.bg }]}>
      {scroll ? (
        <ScrollView contentContainerStyle={inner} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.root, inner]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  padded: { paddingHorizontal: space.gutter },
});
