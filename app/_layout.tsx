// oxlint-disable-next-line eslint-plugin-import/no-unassigned-import
import '../global.css';

import {
  Vazirmatn_400Regular,
  Vazirmatn_500Medium,
  Vazirmatn_600SemiBold,
  Vazirmatn_700Bold,
  useFonts,
} from '@expo-google-fonts/vazirmatn';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { requireOptionalNativeModule } from 'expo';
import * as DevClient from 'expo-dev-client';
import {
  DarkTheme,
  DefaultTheme,
  ErrorBoundary as ExpoErrorBoundary,
  type ErrorBoundaryProps,
  SplashScreen,
  Stack,
  ThemeProvider,
} from 'expo-router';
import { HeroUINativeProvider, useThemeColor } from 'heroui-native';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { useUniwind } from 'uniwind';

import { InstallPrompt } from '@/components/InstallPrompt';
import { AppToast } from '@/components/jadidvand/AppToast';
import { BrandLoader } from '@/components/jadidvand/BrandLoader';
import { ThemeWipe } from '@/components/jadidvand/ThemeWipe';
import { patchExpoGoAssetUrls } from '@/lib/expoGoAssets';
import { initPostHog } from '@/lib/posthog';
import { registerColorTokens } from '@/lib/registerColorTokens';
import { registerServiceWorker } from '@/lib/registerServiceWorker';
import { reportErrorToParent } from '@/lib/reportPreviewError';
import { useSocialStore } from '@/lib/socialStore';
import { useUserStore } from '@/lib/userStore';

function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    if (Platform.OS === 'web' && error) {
      const message = [error.message, error.stack].filter(Boolean).join('\n');
      reportErrorToParent(message);
    }
  }, [error]);
  return <ExpoErrorBoundary error={error} retry={retry} />;
}

export { ErrorBoundary };

patchExpoGoAssetUrls();
registerColorTokens();

void SplashScreen.preventAutoHideAsync();

function AppNavigator() {
  const { theme } = useUniwind();
  const background = useThemeColor('background');

  return (
    <ThemeProvider value={theme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="player"
          options={{
            presentation: 'modal',
            headerShown: false,
            contentStyle: { backgroundColor: background },
          }}
        />
        <Stack.Screen
          name="search"
          options={{
            headerShown: false,
            contentStyle: { backgroundColor: background },
          }}
        />
        <Stack.Screen
          name="video/[id]"
          options={{
            headerShown: false,
            contentStyle: { backgroundColor: background },
          }}
        />
        <Stack.Screen
          name="ceremony/[id]"
          options={{
            headerShown: false,
            contentStyle: { backgroundColor: background },
          }}
        />
      </Stack>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 1000 * 60 * 3,
            gcTime: 1000 * 60 * 30,
            retry: 1,
          },
        },
      }),
  );

  const [fontsLoaded, fontError] = useFonts({
    Vazirmatn_400Regular,
    Vazirmatn_500Medium,
    Vazirmatn_600SemiBold,
    Vazirmatn_700Bold,
  });

  /* When the loader started — the 2.6s minimum counts from mount, not from
     the moment fonts finish loading, so the splash never feels stretched. */
  const mountAt = useRef(0);
  useEffect(() => {
    mountAt.current = Date.now();
  }, []);

  const hydrate = useUserStore((s) => s.hydrate);
  const hydrateSocial = useSocialStore((s) => s.hydrate);

  useEffect(() => {
    void hydrate();
    void hydrateSocial();
  }, [hydrate, hydrateSocial]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;

    const handleError = (event: ErrorEvent) => {
      const message = event.error?.stack ?? event.message ?? 'Unknown error';
      reportErrorToParent(message);
    };

    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      const err = event.reason;
      const message =
        err instanceof Error ? [err.message, err.stack].filter(Boolean).join('\n') : String(err);
      reportErrorToParent(message);
    };

    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleUnhandledRejection);
    return () => {
      window.removeEventListener('error', handleError);
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
    };
  }, []);

  useEffect(() => {
    if (__DEV__ && Platform.OS !== 'web' && requireOptionalNativeModule('ExpoDevMenu')) {
      const timer = setTimeout(() => {
        DevClient.closeMenu();
        DevClient.hideMenu();
      }, 1000);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') {
      initPostHog();
    }
  }, []);

  useEffect(() => {
    registerServiceWorker();
  }, []);

  const [showLoader, setShowLoader] = useState(true);

  useEffect(() => {
    if (fontsLoaded || fontError != null || Platform.OS === 'web') {
      void SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  /* Keep the brand loader up for at least 2.6s from mount; a font failure
     must never leave the app stuck behind it. */
  useEffect(() => {
    if (!(fontsLoaded || fontError != null || Platform.OS === 'web')) return undefined;
    const wait = Math.max(0, 2600 - (Date.now() - mountAt.current));
    const timer = setTimeout(() => setShowLoader(false), wait);
    return () => clearTimeout(timer);
  }, [fontsLoaded, fontError]);

  /* Failsafe: whatever happens, the loader goes away after 6s. */
  useEffect(() => {
    const failsafe = setTimeout(() => setShowLoader(false), 6000);
    return () => clearTimeout(failsafe);
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <KeyboardProvider>
          <HeroUINativeProvider>
            <AppNavigator />
            <InstallPrompt />
            <ThemeWipe />
            <AppToast />
            {showLoader ? <BrandLoader /> : null}
          </HeroUINativeProvider>
        </KeyboardProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
