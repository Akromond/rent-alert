import { createContext, useContext, useMemo, type PropsWithChildren } from 'react';
import { useColorScheme } from 'react-native';
import { colors, type ColorScheme, type ThemeColors } from './tokens';

type Theme = { scheme: ColorScheme; c: ThemeColors };

const ThemeContext = createContext<Theme>({ scheme: 'light', c: colors.light });

export function ThemeProvider({ children, scheme: forced }: PropsWithChildren<{ scheme?: ColorScheme }>) {
  const system = useColorScheme();
  const scheme: ColorScheme = forced ?? (system === 'dark' ? 'dark' : 'light');
  const value = useMemo(() => ({ scheme, c: colors[scheme] }), [scheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
