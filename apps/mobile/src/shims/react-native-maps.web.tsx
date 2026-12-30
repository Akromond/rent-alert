/**
 * Web shim for react-native-maps, which has no browser implementation.
 * metro.config.js resolves 'react-native-maps' here when bundling for web;
 * native builds always use the real package.
 *
 * The map renders as a calm placeholder: everything around it (search,
 * filters, the results sheet) keeps working, markers and shapes render
 * nothing, and ref methods are no-ops so screens that drive the map still run.
 */
import { forwardRef, useImperativeHandle, type ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

type MapMethods = {
  animateToRegion: (region: unknown, duration?: number) => void;
  animateToCoordinate: (coordinate: unknown, duration?: number) => void;
  fitCoordinates: (...coordinates: unknown[]) => void;
  panBy: (delta: unknown, duration?: number) => void;
  setCenter: (coordinate: unknown, bounds?: unknown) => void;
};

type MapViewShimProps = {
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

const MapViewShim = forwardRef<MapMethods, MapViewShimProps>(function MapViewShim({ style }, ref) {
  useImperativeHandle(
    ref,
    () => ({
      animateToRegion: () => {},
      animateToCoordinate: () => {},
      fitCoordinates: () => {},
      panBy: () => {},
      setCenter: () => {},
    }),
    [],
  );
  return (
    <View style={StyleSheet.flatten([styles.wrap, style])}>
      <Text style={styles.title}>Map preview</Text>
      <Text style={styles.body}>
        The interactive map needs a native device. Open Rent Alert in Expo Go or a development build to pan the map
        and tap price pins. Search, filters and the results list below all work here.
      </Text>
    </View>
  );
});

/** Markers, shapes and tiles have no browser placement; they render nothing. */
export function Marker(): null {
  return null;
}

export function Circle(): null {
  return null;
}

export function Polyline(): null {
  return null;
}

export function Polygon(): null {
  return null;
}

export function UrlTile(): null {
  return null;
}

export function Callout(): null {
  return null;
}

export const PROVIDER_DEFAULT = 'default';
export const PROVIDER_GOOGLE = 'google';
export const MapType = {
  Standard: 'standard',
  Satellite: 'satellite',
  Hybrid: 'hybrid',
  Terrain: 'terrain',
  None: 'none',
} as const;

export default MapViewShim;

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    minHeight: 200,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#EDE4D3',
    padding: 24,
  },
  title: { fontSize: 15, fontWeight: '700', color: '#5B5248' },
  body: { fontSize: 13, lineHeight: 19, color: '#7A7062', textAlign: 'center', maxWidth: 420 },
});