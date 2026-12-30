import { useState } from 'react';
import { useWindowDimensions, type LayoutChangeEvent } from 'react-native';

/**
 * Size of the view that wraps a screen, falling back to window dimensions
 * until the first layout pass. Components that place children relative to
 * the app — paging carousels, floating tags — should use this instead of
 * useWindowDimensions: on the web the app can run inside a centred column
 * that is narrower than the browser window.
 */
export function useMeasuredSize() {
  const dims = useWindowDimensions();
  const [measured, setMeasured] = useState<{ width: number; height: number } | null>(null);
  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setMeasured((prev) => (prev?.width === width && prev?.height === height ? prev : { width, height }));
  };
  return { width: measured?.width ?? dims.width, height: measured?.height ?? dims.height, onLayout };
}