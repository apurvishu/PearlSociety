import type { ConfigContext, ExpoConfig } from 'expo/config';

const appEnv = (process.env.EXPO_PUBLIC_APP_ENV || 'local').trim().toLowerCase();
const isLocal = appEnv === 'local';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: appEnv === 'production' ? 'Pearl Society' : `Pearl Society (${appEnv})`,
  slug: 'pearl-society',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  scheme: 'pearlsociety',
  ios: {
    supportsTablet: false,
    bundleIdentifier: 'in.pearlsociety.app',
  },
  android: {
    package: 'in.pearlsociety.app',
    versionCode: 1,
    adaptiveIcon: {
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
      backgroundColor: '#142a25',
    },
    allowBackup: false,
    predictiveBackGestureEnabled: false,
    permissions: ['android.permission.INTERNET'],
    blockedPermissions: [
      'android.permission.RECORD_AUDIO',
      'android.permission.READ_CONTACTS',
      'android.permission.ACCESS_FINE_LOCATION',
      'android.permission.ACCESS_COARSE_LOCATION',
      ...(isLocal ? [] : ['android.permission.SYSTEM_ALERT_WINDOW']),
    ],
  },
  plugins: [
    './plugins/withReleaseSigning',
    [
      'expo-secure-store',
      {
        configureAndroidBackup: false,
      },
    ],
    [
      'expo-splash-screen',
      {
        backgroundColor: '#142a25',
        image: './assets/splash-icon.png',
        imageWidth: 160,
      },
    ],
    [
      'expo-image-picker',
      {
        photosPermission: 'Allow Pearl Society to access photos when uploading payment proof receipts.',
        cameraPermission: 'Allow Pearl Society to use the camera to photograph payment receipts.',
        microphonePermission: false,
      },
    ],
    [
      'expo-build-properties',
      {
        android: {
          minSdkVersion: 24,
          usesCleartextTraffic: isLocal,
        },
      },
    ],
  ],
  extra: {
    appEnv,
  },
});
