import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import * as Linking from 'expo-linking';
import { Stack, useGlobalSearchParams, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState } from 'react';
import 'react-native-reanimated';

import { useColorScheme } from '@/hooks/use-color-scheme';
import {
  isGeneratedAppFullscreenHref,
  rememberLastViewedRoute,
  routeHrefFromPathname,
} from '@/lib/last-viewed-route';
import { MicroMetroRenderProvider } from '@/lib/micro-metro-render-state';

export const unstable_settings = {
  anchor: '(tabs)',
};

function useRememberLastViewedRoute() {
  const pathname = usePathname();
  const params = useGlobalSearchParams();
  const launchedFromGeneratedAppRef = useRef(false);
  const handledInitialGeneratedAppRef = useRef(false);
  const [checkedInitialUrl, setCheckedInitialUrl] = useState(false);

  const href = useMemo(
    () => routeHrefFromPathname(pathname, params),
    [params, pathname]
  );

  useEffect(() => {
    let mounted = true;

    Linking.getInitialURL()
      .then((url) => {
        if (!mounted) {
          return;
        }

        launchedFromGeneratedAppRef.current =
          url != null && isGeneratedAppFullscreenHref(url);
        setCheckedInitialUrl(true);
      })
      .catch((error: unknown) => {
        console.log('[navigation]', 'Failed to inspect initial URL', {
          error: error instanceof Error ? error.message : String(error),
        });
        if (mounted) {
          setCheckedInitialUrl(true);
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!checkedInitialUrl) {
      return;
    }

    if (isGeneratedAppFullscreenHref(pathname)) {
      handledInitialGeneratedAppRef.current = true;
      return;
    }

    if (
      launchedFromGeneratedAppRef.current &&
      !handledInitialGeneratedAppRef.current &&
      pathname === '/'
    ) {
      return;
    }

    rememberLastViewedRoute(href);
  }, [checkedInitialUrl, href, pathname]);
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  useRememberLastViewedRoute();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <MicroMetroRenderProvider>
        <Stack>
          <Stack.Screen name="(tabs)" options={{ animation: 'fade', headerShown: false }} />
          <Stack.Screen
            name="generated-app-fullscreen"
            options={{ animation: 'fade', headerShown: false }}
          />
          <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
        </Stack>
        <StatusBar style="auto" />
      </MicroMetroRenderProvider>
    </ThemeProvider>
  );
}
