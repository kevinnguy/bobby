import * as Linking from 'expo-linking';
import { type Href, router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { GeneratedAppHost } from '@/components/generated-app-host';
import {
  hrefWithFadeRestoreTransition,
  isGeneratedAppFullscreenHref,
  readLastViewedRoute,
} from '@/lib/last-viewed-route';

const DIRECT_FOREGROUND_RETURN_DELAY_MS = 300;
const RECENT_WIDGET_URL_WINDOW_MS = 1500;

function isGeneratedAppFullscreenUrl(url: string): boolean {
  return isGeneratedAppFullscreenHref(url);
}

function useReturnToMicroMetroOnDirectForeground() {
  const shouldReturnOnActiveRef = useRef(false);
  const lastFullscreenUrlAtRef = useRef(0);

  useEffect(() => {
    let returnTimeout: ReturnType<typeof setTimeout> | null = null;

    const clearReturnTimeout = () => {
      if (returnTimeout != null) {
        clearTimeout(returnTimeout);
        returnTimeout = null;
      }
    };

    const linkingSubscription = Linking.addEventListener('url', ({ url }) => {
      if (isGeneratedAppFullscreenUrl(url)) {
        lastFullscreenUrlAtRef.current = Date.now();
      }
    });

    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'background') {
        shouldReturnOnActiveRef.current = true;
        lastFullscreenUrlAtRef.current = 0;
        clearReturnTimeout();
        return;
      }

      if (nextState !== 'active' || !shouldReturnOnActiveRef.current) {
        return;
      }

      shouldReturnOnActiveRef.current = false;
      clearReturnTimeout();
      returnTimeout = setTimeout(() => {
        const foregroundedFromWidget =
          Date.now() - lastFullscreenUrlAtRef.current <= RECENT_WIDGET_URL_WINDOW_MS;

        if (AppState.currentState !== 'active' || foregroundedFromWidget) {
          return;
        }

        const returnHref = hrefWithFadeRestoreTransition(readLastViewedRoute() ?? '/');
        console.log('[generated-app]', 'Returning to last viewed screen after direct app foreground', {
          returnHref,
        });
        router.replace(returnHref as Href);
      }, DIRECT_FOREGROUND_RETURN_DELAY_MS);
    });

    return () => {
      clearReturnTimeout();
      linkingSubscription.remove();
      appStateSubscription.remove();
    };
  }, []);
}

export default function GeneratedAppFullscreenScreen() {
  useReturnToMicroMetroOnDirectForeground();

  return <GeneratedAppHost chrome="fullscreen" />;
}
