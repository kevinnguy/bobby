import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useMicroMetroRenderState } from '@/lib/micro-metro-render-state';

export default function GeneratedAppScreen() {
  const { renderedApp } = useMicroMetroRenderState();

  if (renderedApp == null) {
    return (
      <ThemedView style={styles.emptyContainer}>
        <ThemedText type="title">Rendered App</ThemedText>
        <ThemedText>No generated app is mounted yet.</ThemedText>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.navigate('/micro-metro')}
          style={({ pressed }) => [styles.primaryAction, pressed && styles.buttonPressed]}>
          <ThemedText style={styles.primaryActionText}>Open Micro Metro</ThemedText>
        </Pressable>
      </ThemedView>
    );
  }

  const RenderedApp = renderedApp.root;

  return (
    <View style={styles.container}>
      <ThemedView style={styles.statusBar}>
        <ThemedText type="defaultSemiBold">{renderedApp.appName}</ThemedText>
        <ThemedText style={styles.metaText}>Mounted {renderedApp.renderedAt}</ThemedText>
        {renderedApp.bundleArtifact ? (
          <ThemedText style={styles.pathText}>
            {renderedApp.bundleArtifact.latestNativePath}
          </ThemedText>
        ) : null}
      </ThemedView>
      <View style={styles.appSurface}>
        <RenderedApp />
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
