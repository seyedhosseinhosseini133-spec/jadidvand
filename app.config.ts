import type { ConfigContext, ExpoConfig } from '@expo/config';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const withBiltNotifications = require('@biltme/notifications-expo/app.plugin.cjs');

type ExpoPlugins = NonNullable<ExpoConfig['plugins']>;

export default ({ config }: ConfigContext): ExpoConfig => {
  const nativePlugins: ExpoPlugins =
    process.env.EXPO_PLATFORM === 'native'
      ? [['expo-dev-client', { launchMode: 'most-recent' }]]
      : [];

  return {
    ...config,
    name: 'جدیدوند | JADIDVAND',
    slug: 'jadidvand',
    version: process.env.BILT_APP_VERSION ?? '2.0.4',
    orientation: 'portrait',
    userInterfaceStyle: 'automatic',
    scheme: 'jadidvand',
    icon: './public/icons/icon-512.png',
    runtimeVersion: {
      policy: 'appVersion',
    },
    assetBundlePatterns: ['**/*'],
    ios: {
      deploymentTarget: '16.4',
      infoPlist: {
        ITSAppUsesNonExemptEncryption: false,
        UIBackgroundModes: ['audio'],
      },
      supportsTablet: true,
      bundleIdentifier: process.env.BILT_IOS_BUNDLE_ID ?? 'me.bilt.jadidvand',
    },
    android: {
      package: process.env.BILT_ANDROID_PACKAGE ?? 'me.bilt.jadidvand',
      // Used by local/CI (prebuild) builds. EAS builds with appVersionSource
      // remote override this with their own auto-incremented counter.
      versionCode: 9,
      adaptiveIcon: {
        foregroundImage: './public/icons/icon-512-maskable.png',
        backgroundColor: '#080a0d',
      },
    },
    web: {
      bundler: 'metro',
      // 'single' = SPA export: one index.html + client routing, so edge serving
      // needs only a single 404→index.html fallback rule.
      output: 'single',
      favicon: './public/icons/icon-192.png',
    },
    extra: {
      appStoreAppId: process.env.BILT_APP_STORE_APP_ID,
      eas: {
        projectId: 'bbabbbbe-babc-482d-ab55-50f41062e44f',
      },
    },
    owner: 'seyed333hossein333',
    plugins: [
      'expo-router',
      withBiltNotifications,
      'expo-audio',
      'expo-video',
      [
        'expo-image-picker',
        {
          photosPermission:
            'برای انتخاب عکس پروفایل، جدیدوند به گالری شما دسترسی می‌خواهد.',
        },
      ],
      [
        'expo-splash-screen',
        {
          image: './public/icons/icon-512.png',
          resizeMode: 'contain',
          backgroundColor: '#080a0d',
        },
      ],
      '@react-native-community/datetimepicker',
      [
        'expo-build-properties',
        {
          android: {
            // react-native-maps pins WorkManager 2.9.1, whose Room 2.5 database constructor R8 strips; Android release builds then crash at launch.
            extraProguardRules: '-keep class * extends androidx.room.RoomDatabase { <init>(); }',
          },
        },
      ],
      ...nativePlugins,
    ],
    experiments: {
      typedRoutes: true,
      reactCompiler: true,
      baseUrl: process.env.EXPO_BASE_URL ?? '',
    },
  };
};
