import { Stack, router, useGlobalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { IconSymbol } from '@/components/ui/icon-symbol';
import {
  readMiniAppFile,
  seedMiniAppProjects,
  type MiniAppProject,
  writeMiniAppFile,
} from '@/lib/mini-app-projects';

function searchParamToString(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) {
    return value[0] ?? null;
  }

  return value ?? null;
}

export default function AppSettingsScreen() {
  const params = useGlobalSearchParams<{ appId?: string | string[] }>();
  const requestedAppId = searchParamToString(params.appId);
  const [project, setProject] = useState<MiniAppProject | null>(null);
  const [selectedFileName, setSelectedFileName] = useState('index.jsx');
  const [sourceText, setSourceText] = useState('');
  const [isDirty, setIsDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const returnToMiniAppList = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace('/');
  }, []);

  useEffect(() => {
    try {
      const projects = seedMiniAppProjects(false);
      const targetProject =
        (requestedAppId
          ? projects.find((nextProject) => nextProject.id === requestedAppId)
          : projects[0]) ?? null;

      setProject(targetProject);
      setError(null);

      if (targetProject) {
        setSelectedFileName(targetProject.entryFile);
        setSourceText(readMiniAppFile(targetProject.id, targetProject.entryFile));
        setIsDirty(false);
      }
    } catch (nextError) {
      setProject(null);
      setError(nextError instanceof Error ? nextError.message : String(nextError));
    }
  }, [requestedAppId]);

  const selectFile = (fileName: string) => {
    if (!project) {
      return;
    }

    setSelectedFileName(fileName);
    setSourceText(readMiniAppFile(project.id, fileName));
    setIsDirty(false);
  };

  const saveSource = () => {
    if (!project) {
      return;
    }

    writeMiniAppFile(project.id, selectedFileName, sourceText);
    setIsDirty(false);
  };

  return (
    <>
      <Stack.Screen
        options={{
          headerLeft: () => (
            <Pressable
              accessibilityLabel="Back to mini-app list"
              accessibilityRole="button"
              hitSlop={10}
              onPress={returnToMiniAppList}
              style={({ pressed }) => [styles.headerButton, pressed && styles.buttonPressed]}>
              <IconSymbol name="chevron.left" size={24} color="#0a7ea4" />
            </Pressable>
          ),
        }}
      />

      <ScrollView contentContainerStyle={styles.container}>
        <ThemedView style={styles.header}>
          <ThemedText type="title">App Settings</ThemedText>
          {project ? (
            <>
              <ThemedText type="subtitle">{project.name}</ThemedText>
              <ThemedText style={styles.description}>{project.description}</ThemedText>
              <ThemedText style={styles.mono}>{project.nativeRoot}</ThemedText>
            </>
          ) : (
            <ThemedText style={styles.description}>No mini-app is selected.</ThemedText>
          )}
        </ThemedView>

        {error ? (
          <ThemedView style={[styles.section, styles.errorSection]}>
            <ThemedText type="defaultSemiBold">Error</ThemedText>
            <ThemedText>{error}</ThemedText>
          </ThemedView>
        ) : null}

        {project ? (
          <>
            <ThemedView style={styles.section}>
              <ThemedText type="defaultSemiBold">Files</ThemedText>
              <View style={styles.choiceRow}>
                {project.fileNames.map((fileName) => (
                  <Pressable
                    accessibilityRole="button"
                    key={fileName}
                    onPress={() => selectFile(fileName)}
                    style={({ pressed }) => [
                      styles.fileChoice,
                      selectedFileName === fileName && styles.choiceSelected,
                      pressed && styles.choicePressed,
                    ]}>
                    <IconSymbol
                      name="doc.text"
                      size={16}
                      color={selectedFileName === fileName ? '#ffffff' : '#53606b'}
                    />
                    <ThemedText
                      style={[
                        styles.fileChoiceText,
                        selectedFileName === fileName && styles.choiceTextSelected,
                      ]}>
                      {fileName}
                    </ThemedText>
                  </Pressable>
                ))}
              </View>
            </ThemedView>

            <ThemedView style={styles.section}>
              <View style={styles.editorHeader}>
                <View style={styles.editorTitle}>
                  <ThemedText type="defaultSemiBold">{selectedFileName}</ThemedText>
                  <ThemedText style={styles.dirtyLabel}>
                    {isDirty ? 'Unsaved changes' : 'Saved'}
                  </ThemedText>
                </View>
                <Pressable
                  accessibilityRole="button"
                  disabled={!isDirty}
                  onPress={saveSource}
                  style={({ pressed }) => [
                    styles.saveButton,
                    pressed && styles.buttonPressed,
                    !isDirty && styles.buttonDisabled,
                  ]}>
                  <IconSymbol name="square.and.arrow.down" size={18} color="#0a7ea4" />
                  <ThemedText style={styles.saveButtonText}>Save</ThemedText>
                </Pressable>
              </View>
              <TextInput
                autoCapitalize="none"
                autoCorrect={false}
                multiline
                onChangeText={(nextText) => {
                  setSourceText(nextText);
                  setIsDirty(true);
                }}
                scrollEnabled
                style={styles.editor}
                textAlignVertical="top"
                value={sourceText}
              />
            </ThemedView>
          </>
        ) : null}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 18,
    padding: 20,
  },
  headerButton: {
    alignItems: 'center',
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  header: {
    gap: 8,
  },
  description: {
    color: '#53606b',
    fontSize: 15,
    lineHeight: 21,
  },
  section: {
    borderColor: '#d0d7de',
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 10,
    padding: 12,
  },
  choiceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  choiceSelected: {
    backgroundColor: '#0a7ea4',
    borderColor: '#0a7ea4',
  },
  choicePressed: {
    opacity: 0.82,
  },
  choiceTextSelected: {
    color: '#ffffff',
  },
  fileChoice: {
    alignItems: 'center',
    borderColor: '#b8c3cc',
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 10,
  },
  fileChoiceText: {
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 18,
  },
  editorHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  editorTitle: {
    flex: 1,
  },
  dirtyLabel: {
    color: '#697782',
    fontSize: 13,
    lineHeight: 18,
  },
  editor: {
    backgroundColor: '#101820',
    borderRadius: 8,
    color: '#f4f7fb',
    fontFamily: 'SpaceMono',
    fontSize: 12,
    lineHeight: 18,
    minHeight: 420,
    padding: 12,
  },
  saveButton: {
    alignItems: 'center',
    borderColor: '#0a7ea4',
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 12,
  },
  saveButtonText: {
    color: '#0a7ea4',
    fontWeight: '700',
  },
  buttonPressed: {
    opacity: 0.82,
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  errorSection: {
    borderColor: '#c23b22',
  },
  mono: {
    fontFamily: 'SpaceMono',
    fontSize: 12,
    lineHeight: 18,
  },
});
