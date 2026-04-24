import { File, Paths } from 'expo-file-system';

type RouteParamValue = string | string[] | undefined;
type RouteParams = Record<string, RouteParamValue>;

type LastViewedRouteSnapshot = {
  href: string;
  updatedAt: string;
};

const LAST_VIEWED_ROUTE_FILE = 'last-viewed-route.json';
const GENERATED_APP_FULLSCREEN_ROUTE = '/generated-app-fullscreen';
const RESTORE_TRANSITION_PARAM = 'restoreTransition';
const RESTORE_TRANSITION_FADE = 'fade';

function lastViewedRouteFile(): File {
  return new File(Paths.document, LAST_VIEWED_ROUTE_FILE);
}

export function isGeneratedAppFullscreenHref(href: string): boolean {
  return href.includes(GENERATED_APP_FULLSCREEN_ROUTE);
}

function queryValues(value: RouteParamValue): string[] {
  if (Array.isArray(value)) {
    return value.filter((nextValue) => nextValue.length > 0);
  }

  return value ? [value] : [];
}

function shouldIncludeQueryParam(pathname: string, key: string): boolean {
  if (key === RESTORE_TRANSITION_PARAM) {
    return false;
  }

  if (key === 'appId' && pathname.startsWith('/mini-app/')) {
    return false;
  }

  return true;
}

export function isFadeRestoreTransition(value: RouteParamValue): boolean {
  return queryValues(value).includes(RESTORE_TRANSITION_FADE);
}

export function hrefWithFadeRestoreTransition(href: string): string {
  const separator = href.includes('?') ? '&' : '?';
  return `${href}${separator}${RESTORE_TRANSITION_PARAM}=${RESTORE_TRANSITION_FADE}`;
}

export function routeHrefFromPathname(pathname: string, params: RouteParams): string {
  const query = Object.entries(params)
    .filter(([key]) => shouldIncludeQueryParam(pathname, key))
    .flatMap(([key, value]) =>
      queryValues(value).map(
        (nextValue) => `${encodeURIComponent(key)}=${encodeURIComponent(nextValue)}`
      )
    )
    .sort()
    .join('&');

  return query ? `${pathname}?${query}` : pathname;
}

export function rememberLastViewedRoute(href: string): void {
  if (!href || isGeneratedAppFullscreenHref(href)) {
    return;
  }

  try {
    const file = lastViewedRouteFile();
    file.create({ overwrite: true });
    file.write(
      `${JSON.stringify(
        {
          href,
          updatedAt: new Date().toISOString(),
        } satisfies LastViewedRouteSnapshot,
        null,
        2
      )}\n`
    );
  } catch (error) {
    console.log('[navigation]', 'Failed to remember last viewed route', {
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

export function readLastViewedRoute(): string | null {
  try {
    const file = lastViewedRouteFile();
    if (!file.exists) {
      return null;
    }

    const snapshot = JSON.parse(file.textSync()) as Partial<LastViewedRouteSnapshot>;
    if (!snapshot.href || isGeneratedAppFullscreenHref(snapshot.href)) {
      return null;
    }

    return snapshot.href;
  } catch (error) {
    console.log('[navigation]', 'Failed to read last viewed route', {
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}
