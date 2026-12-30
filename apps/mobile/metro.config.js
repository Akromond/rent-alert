// Metro config for the Rent Alert mobile app.
//
// The only difference from the Expo default: five packages have no browser
// implementation (react-native-maps, expo-location, expo-notifications,
// expo-task-manager, expo-haptics). When bundling for web they resolve to the
// small shims in src/shims instead, so the app can run in a browser for
// testing. Native builds (iOS, Android, Expo Go) are completely unaffected —
// the shims are only used when platform === 'web'.
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

const WEB_SHIMS = {
  'react-native-maps': 'src/shims/react-native-maps.web.tsx',
  'expo-location': 'src/shims/expo-location.web.ts',
  'expo-notifications': 'src/shims/expo-notifications.web.ts',
  'expo-task-manager': 'src/shims/expo-task-manager.web.ts',
  'expo-haptics': 'src/shims/expo-haptics.web.ts',
};

const defaultResolveRequest = config.resolver.resolveRequest;

config.resolver.resolveRequest = (context, moduleName, platform, ...rest) => {
  const shim = platform === 'web' ? WEB_SHIMS[moduleName] : undefined;
  if (shim) {
    return context.resolveRequest(context, path.resolve(__dirname, shim), platform, ...rest);
  }
  if (defaultResolveRequest) {
    return defaultResolveRequest(context, moduleName, platform, ...rest);
  }
  return context.resolveRequest(context, moduleName, platform, ...rest);
};

module.exports = config;