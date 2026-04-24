import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GeneratedAppHost } from '@/components/generated-app-host';
import { ThemedText } from '@/components/themed-text';
import { getMiniAppProject } from '@/lib/mini-app-projects';

const VIEWER_SAFE_AREA_EDGES = ['top'] as const;

function searchParamToString(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) {
    return value[0] ?? null;
  }

  return value ?? null;
}

function miniAppPath(appId: string): `/mini-app/${string}` {
  return `/mini-app/${encodeURIComponent(appId)}`;
}

export default function MiniAppViewerScreen() {
  const params = useLocalSearchParams<{ appId?: string | string[] }>();
  const appId = searchParamToString(params.appId);
  const project = useMemo(() => (appId ? getMiniAppProject(appId) : null), [appId]);
  const appName = project?.name ?? appId ?? 'Mini App';

  const returnToChat = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    if (!appId) {
      router.replace('/');
      return;
    }

    router.replace(miniAppPath(appId));
  };

  return (
    <SafeAreaView edges={VIEWER_SAFE_AREA_EDGES} style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <Pressable
        accessibilityRole="button"
        onPress={returnToChat}
        style={({ pressed }) => [styles.statusBar, pressed && styles.statusBarPressed]}>
        <ThemedText style={styles.statusText}>Viewing - {appName}</ThemedText>
      </Pressable>
      <View style={styles.appContainer}>
        <GeneratedAppHost chrome="fullscreen" />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: '#dfe6eb',
    flex: 1,
  },
  statusBar: {
    alignItems: 'center',
    backgroundColor: '#172026',
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  statusBarPressed: {
    opacity: 0.86,
  },
  statusText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  appContainer: {
    backgroundColor: '#ffffff',
    flex: 1,
    margin: 10,
    overflow: 'hidden',
  },
});
