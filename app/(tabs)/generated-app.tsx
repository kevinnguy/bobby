import { router, useGlobalSearchParams } from 'expo-router';
import {
  Component,
  type ErrorInfo,
  type PropsWithChildren,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MICRO_METRO_GENERATED_APPS } from '@/constants/micro-metro-generated-apps';
import {
  evaluateGeneratedBundle,
  latestGeneratedBundleArtifact,
  readLatestGeneratedBundle,
} from '@/lib/micro-metro-runtime';
import { useMicroMetroRenderState } from '@/lib/micro-metro-render-state';

function searchParamToString(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) {
    return value[0] ?? null;
  }

  return value ?? null;
}

type GeneratedAppErrorBoundaryProps = PropsWithChildren<{
  appId: string;
}>;

type GeneratedAppErrorBoundaryState = {
  error: string | null;
};

class GeneratedAppErrorBoundary extends Component<
  GeneratedAppErrorBoundaryProps,
  GeneratedAppErrorBoundaryState
> {
  state: GeneratedAppErrorBoundaryState = {
    error: null,
  };

  static getDerivedStateFromError(error: unknown): GeneratedAppErrorBoundaryState {
    return {
      error: error instanceof Error ? error.message : String(error),
    };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.log('[generated-app]', 'Render failed', {
      appId: this.props.appId,
      error: error instanceof Error ? error.message : String(error),
      componentStack: info.componentStack,
    });
  }

  render() {
    if (this.state.error) {
      return (
        <ThemedView style={styles.emptyContainer}>
          <ThemedText type="title">Render Failed</ThemedText>
          <ThemedText>{this.state.error}</ThemedText>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.navigate('/micro-metro')}
            style={({ pressed }) => [styles.primaryAction, pressed && styles.buttonPressed]}>
            <ThemedText style={styles.primaryActionText}>Open Micro Metro</ThemedText>
          </Pressable>
        </ThemedView>
      );
    }

    return this.props.children;
  }
}

export default function GeneratedAppScreen() {
  const params = useGlobalSearchParams<{ appId?: string | string[] }>();
  const requestedAppId = searchParamToString(params.appId);
  const { renderedApp, setRenderedApp } = useMicroMetroRenderState();
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadingAppId, setLoadingAppId] = useState<string | null>(null);

  const requestedTemplate = useMemo(
    () => MICRO_METRO_GENERATED_APPS.find((template) => template.id === requestedAppId) ?? null,
    [requestedAppId]
  );
  const visibleApp =
    requestedAppId && renderedApp?.appId !== requestedAppId ? null : renderedApp;

  useEffect(() => {
    if (!requestedAppId || renderedApp?.appId === requestedAppId) {
      setLoadingAppId(null);
      setLoadError(null);
      return;
    }

    console.log('[generated-app]', 'Loading generated app from deep link', {
      requestedAppId,
      mountedAppId: renderedApp?.appId ?? null,
    });
    setLoadingAppId(requestedAppId);
    setLoadError(null);

    try {
      const code = readLatestGeneratedBundle(requestedAppId);
      const root = evaluateGeneratedBundle(code);
      setRenderedApp({
        appId: requestedAppId,
        appName: requestedTemplate?.name ?? requestedAppId,
        root,
        bundleArtifact: latestGeneratedBundleArtifact(requestedAppId),
        renderedAt: new Date().toLocaleTimeString(),
      });
      console.log('[generated-app]', 'Loaded generated app from latest bundle', {
        requestedAppId,
        appName: requestedTemplate?.name ?? requestedAppId,
      });
      setLoadError(null);
    } catch (nextError) {
      const message = nextError instanceof Error ? nextError.message : String(nextError);
      console.log('[generated-app]', 'Load failed', {
        requestedAppId,
        error: message,
      });
      setRenderedApp(null);
      setLoadError(message);
    } finally {
      setLoadingAppId(null);
    }
  }, [renderedApp?.appId, requestedAppId, requestedTemplate?.name, setRenderedApp]);

  if (visibleApp == null) {
    return (
      <ThemedView style={styles.emptyContainer}>
        <ThemedText type="title">Rendered App</ThemedText>
        <ThemedText>
          {loadingAppId
            ? `Loading ${requestedTemplate?.name ?? loadingAppId}...`
            : loadError
              ? `Could not load ${requestedTemplate?.name ?? requestedAppId ?? 'generated app'}: ${loadError}`
              : 'No generated app is mounted yet.'}
        </ThemedText>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.navigate('/micro-metro')}
          style={({ pressed }) => [styles.primaryAction, pressed && styles.buttonPressed]}>
          <ThemedText style={styles.primaryActionText}>Open Micro Metro</ThemedText>
        </Pressable>
      </ThemedView>
    );
  }

  const RenderedApp = visibleApp.root;

  return (
    <View style={styles.container}>
      <ThemedView style={styles.statusBar}>
        <ThemedText type="defaultSemiBold">{visibleApp.appName}</ThemedText>
        <ThemedText style={styles.metaText}>Mounted {visibleApp.renderedAt}</ThemedText>
        {visibleApp.bundleArtifact ? (
          <ThemedText style={styles.pathText}>
            {visibleApp.bundleArtifact.latestNativePath}
          </ThemedText>
        ) : null}
      </ThemedView>
      <View style={styles.appSurface}>
        <GeneratedAppErrorBoundary key={visibleApp.appId} appId={visibleApp.appId}>
          <RenderedApp />
        </GeneratedAppErrorBoundary>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  emptyContainer: {
    flex: 1,
    gap: 14,
    justifyContent: 'center',
    padding: 20,
  },
  statusBar: {
    borderBottomColor: '#d0d7de',
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 4,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  metaText: {
    color: '#53606b',
    fontSize: 13,
    lineHeight: 18,
  },
  pathText: {
    color: '#697782',
    fontFamily: 'SpaceMono',
    fontSize: 11,
    lineHeight: 16,
  },
  appSurface: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  primaryAction: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#0a7ea4',
    borderRadius: 8,
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryActionText: {
    color: '#ffffff',
    fontWeight: '700',
  },
  buttonPressed: {
    opacity: 0.82,
  },
});
