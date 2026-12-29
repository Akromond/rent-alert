import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useTheme } from '../theme';
import { motion, palette } from '../tokens';

/**
 * Concentric pulses radiating from the user's position: the signature "radar" of the home screen.
 * Respects the OS reduce-motion setting (rings stay static).
 */
export function RadarRings({ size = 280, rings = 3, color }: { size?: number; rings?: number; color?: string }) {
  const { c } = useTheme();
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withRepeat(
      withTiming(1, { duration: motion.radarPeriodMs, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.System }),
      -1,
      false,
    );
  }, [progress]);

  const tint = color ?? palette.kenteGold;
  return (
    <View style={{ width: size, height: size }} pointerEvents="none">
      {Array.from({ length: rings }, (_, i) => (
        <Ring key={i} index={i} total={rings} size={size} progress={progress} color={tint} />
      ))}
      <View style={[styles.guide, { width: size * 0.66, height: size * 0.66, borderRadius: size, borderColor: c.line, left: size * 0.17, top: size * 0.17 }]} />
      <View style={[styles.guide, { width: size * 0.33, height: size * 0.33, borderRadius: size, borderColor: c.line, left: size * 0.335, top: size * 0.335 }]} />
      <View style={[styles.me, { left: size / 2 - 9, top: size / 2 - 9, borderColor: c.surface, backgroundColor: c.primary }]} />
    </View>
  );
}

function Ring({ index, total, size, progress, color }: { index: number; total: number; size: number; progress: SharedValue<number>; color: string }) {
  const style = useAnimatedStyle(() => {
    const p = (progress.value + index / total) % 1;
    return { transform: [{ scale: 0.12 + p * 0.88 }], opacity: (1 - p) * 0.55 };
  });
  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        { borderRadius: size / 2, borderWidth: 2, borderColor: color, backgroundColor: `${color}14` },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  guide: { position: 'absolute', borderWidth: StyleSheet.hairlineWidth * 2, borderStyle: 'dashed' },
  me: { position: 'absolute', width: 18, height: 18, borderRadius: 9, borderWidth: 3 },
});
