/**
 * Web shim for expo-haptics. Browsers have no vibration motor to speak of, so
 * every call is a no-op. metro.config.js resolves 'expo-haptics' here for
 * platform === 'web' only; native builds use the real package.
 */

export const ImpactFeedbackStyle = {
  None: 'none',
  Light: 'light',
  Medium: 'medium',
  Heavy: 'heavy',
  Soft: 'soft',
  Rigid: 'rigid',
} as const;

export const NotificationFeedbackType = {
  None: 'none',
  Success: 'success',
  Warning: 'warning',
  Error: 'error',
} as const;

export async function impactAsync(_style?: unknown): Promise<void> {}

export async function notificationAsync(_type?: unknown): Promise<void> {}

export async function selectionAsync(): Promise<void> {}