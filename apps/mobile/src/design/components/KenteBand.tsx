import { useState } from 'react';
import { View, type ViewStyle } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { kenteStripe, palette } from '../tokens';

/**
 * A thin woven band: two rows of blocks offset by half a block, like strip-woven kente.
 * Use sparingly: verified badges, alert screens and onboarding only.
 */
export function KenteBand({ height = 6, block = 12, style }: { height?: number; block?: number; style?: ViewStyle }) {
  const [width, setWidth] = useState(0);
  const half = height / 2;
  const count = Math.ceil(width / block) + 1;
  return (
    <View
      style={[{ height, overflow: 'hidden' }, style]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {width > 0 && (
        <Svg width={width} height={height}>
          {Array.from({ length: count }, (_, i) => (
            <Rect key={`t${i}`} x={i * block} y={0} width={block - 1} height={half} fill={kenteStripe[i % kenteStripe.length]} />
          ))}
          {Array.from({ length: count }, (_, i) => (
            <Rect
              key={`b${i}`}
              x={i * block - block / 2}
              y={half}
              width={block - 1}
              height={half}
              fill={kenteStripe[(i + 3) % kenteStripe.length]}
            />
          ))}
          <Rect x={0} y={half - 0.5} width={width} height={1} fill={palette.charcoal} opacity={0.35} />
        </Svg>
      )}
    </View>
  );
}
