import type { ReactNode } from 'react';
import { Platform, View, type StyleProp, type ViewStyle } from 'react-native';

export const IS_WEB = Platform.OS === 'web';

/**
 * Centres and caps page content on the web so lists, forms and detail pages
 * read like a website instead of a stretched phone screen. On native — and on
 * web narrower than the cap — this is a layout-neutral full-width View, so the
 * mobile design does not change.
 */
export function WebColumn({ children, maxWidth = 960, style }: { children: ReactNode; maxWidth?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ width: '100%', maxWidth: IS_WEB ? maxWidth : undefined, alignSelf: 'center' }, style]}>{children}</View>;
}