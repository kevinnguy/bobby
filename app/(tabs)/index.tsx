import { Stack, router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, SectionList, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { IconSymbol } from '@/components/ui/icon-symbol';
import {
  createMiniAppProject,
  seedMiniAppProjects,
  type MiniAppProject,
} from '@/lib/mini-app-projects';

type MiniAppSection = {
  title: string;
  data: MiniAppProject[];
};

function miniAppPath(appId: string): `/mini-app/${string}` {
  return `/mini-app/${encodeURIComponent(appId)}`;
}

export default function MiniAppsScreen() {
  const [projects, setProjects] = useState<MiniAppProject[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadProjects = useCallback(() => {
    try {
      setProjects(seedMiniAppProjects(false));
      setError(null);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : String(nextError));
    }
  }, []);

  useFocusEffect(loadProjects);

  const createProject = useCallback(() => {
    try {
      const project = createMiniAppProject();
      setProjects(seedMiniAppProjects(false));
      setError(null);
      router.push(miniAppPath(project.id));
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : String(nextError));
    }
  }, []);

  const sections = useMemo<MiniAppSection[]>(() => {
    const customProjects = projects.filter((project) => project.source === 'custom');
    const templateProjects = projects.filter((project) => project.source === 'template');

    return [
      customProjects.length > 0 ? { title: 'Created Apps', data: customProjects } : null,
      templateProjects.length > 0 ? { title: 'Starter Apps', data: templateProjects } : null,
    ].filter((section): section is MiniAppSection => section != null);
  }, [projects]);

  return (
    <ThemedView style={styles.screen}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable
              accessibilityLabel="Create mini-app"
              accessibilityRole="button"
              hitSlop={10}
              onPress={createProject}
              style={({ pressed }) => [styles.headerButton, pressed && styles.buttonPressed]}>
              <IconSymbol name="plus" size={24} color="#0a7ea4" />
            </Pressable>
          ),
        }}
      />

      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        renderSectionHeader={({ section }) => (
          <ThemedText type="defaultSemiBold" style={styles.sectionHeader}>
            {section.title}
          </ThemedText>
        )}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push(miniAppPath(item.id))}
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}>
            <View style={styles.rowText}>
              <ThemedText type="defaultSemiBold">{item.name}</ThemedText>
              <ThemedText style={styles.description}>{item.description}</ThemedText>
              <ThemedText style={styles.meta}>
                {item.entryFile} · {item.fileNames.length} files
              </ThemedText>
            </View>
            <IconSymbol name="chevron.right" size={22} color="#7b8792" />
          </Pressable>
        )}
        ListEmptyComponent={
          <ThemedView style={styles.emptyState}>
            <ThemedText type="subtitle">No mini-apps</ThemedText>
          </ThemedView>
        }
      />

      {error ? (
        <ThemedView style={styles.errorBanner}>
          <ThemedText style={styles.errorText}>{error}</ThemedText>
        </ThemedView>
      ) : null}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  listContent: {
    padding: 16,
    paddingBottom: 28,
  },
  sectionHeader: {
    color: '#53606b',
    fontSize: 13,
    letterSpacing: 0,
    lineHeight: 18,
    marginBottom: 8,
    marginTop: 12,
    textTransform: 'uppercase',
  },
  row: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderColor: '#d0d7de',
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: 12,
    marginBottom: 10,
    minHeight: 86,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  rowPressed: {
    opacity: 0.82,
  },
  rowText: {
    flex: 1,
    gap: 3,
  },
  description: {
    color: '#53606b',
    fontSize: 14,
    lineHeight: 19,
  },
  meta: {
    color: '#697782',
    fontFamily: 'SpaceMono',
    fontSize: 12,
    lineHeight: 16,
  },
  headerButton: {
    alignItems: 'center',
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  buttonPressed: {
    opacity: 0.7,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 220,
  },
  errorBanner: {
    borderTopColor: '#f0b7b7',
    borderTopWidth: StyleSheet.hairlineWidth,
    padding: 12,
  },
  errorText: {
    color: '#9d2424',
    fontSize: 14,
    lineHeight: 19,
  },
});
