import { Stack, router, useGlobalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { IconSymbol } from '@/components/ui/icon-symbol';
import {
  MANIFEST_FILE,
  getMiniAppProject,
  readMiniAppFile,
  seedMiniAppProjects,
  type MiniAppProject,
  updateMiniAppProjectMetadata,
  writeMiniAppFile,
} from '@/lib/mini-app-projects';

function searchParamToString(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) {
    return value[0] ?? null;
  }

  return value ?? null;
}

function fileKind(fileName: string): string {
  const extension = fileName.split('.').pop()?.toUpperCase();
  return extension ? extension : 'FILE';
}

function lineCount(text: string): number {
  if (!text) {
    return 1;
  }

  return text.split('\n').length;
}

function lineNumberText(text: string): string {
  return Array.from({ length: lineCount(text) }, (_, index) => String(index + 1)).join('\n');
}

export default function AppSettingsScreen() {
  const params = useGlobalSearchParams<{ appId?: string | string[] }>();
  const requestedAppId = searchParamToString(params.appId);
  const [project, setProject] = useState<MiniAppProject | null>(null);
  const [selectedFileName, setSelectedFileName] = useState('index.jsx');
  const [sourceText, setSourceText] = useState('');
  const [nameDraft, setNameDraft] = useState('');
  const [descriptionDraft, setDescriptionDraft] = useState('');
  const [editorContentHeight, setEditorContentHeight] = useState(440);
  const [isDirty, setIsDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const metadataDirty =
    project != null &&
    (nameDraft.trim() !== project.name || descriptionDraft.trim() !== project.description);
  const manifestEditorDirty = selectedFileName === MANIFEST_FILE && isDirty;
  const canSaveMetadata = metadataDirty && !manifestEditorDirty;
  const selectedFileLines = useMemo(() => lineNumberText(sourceText), [sourceText]);
  const selectedFileStats = useMemo(
    () => ({
      characters: sourceText.length,
      kind: fileKind(selectedFileName),
      lines: lineCount(sourceText),
    }),
    [selectedFileName, sourceText]
  );

  const returnToMiniAppList = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace('/');
  }, []);

  const loadFile = useCallback((targetProject: MiniAppProject, fileName: string) => {
    setSelectedFileName(fileName);
    setSourceText(readMiniAppFile(targetProject.id, fileName));
    setEditorContentHeight(440);
    setIsDirty(false);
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
      setStatusMessage(null);

      if (targetProject) {
        setNameDraft(targetProject.name);
        setDescriptionDraft(targetProject.description);
        loadFile(targetProject, targetProject.entryFile);
      }
    } catch (nextError) {
      setProject(null);
      setError(nextError instanceof Error ? nextError.message : String(nextError));
    }
  }, [loadFile, requestedAppId]);

  const selectFile = useCallback(
    (fileName: string) => {
      if (!project || fileName === selectedFileName) {
        return;
      }

      const openFile = () => {
        loadFile(project, fileName);
        setStatusMessage(null);
      };

      if (!isDirty) {
        openFile();
        return;
      }

      Alert.alert('Unsaved file changes', `Discard changes to ${selectedFileName}?`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Discard', onPress: openFile, style: 'destructive' },
      ]);
    },
    [isDirty, loadFile, project, selectedFileName]
  );

  const saveSource = useCallback(() => {
    if (!project) {
      return;
    }

    try {
      writeMiniAppFile(project.id, selectedFileName, sourceText);
      const refreshedProject = getMiniAppProject(project.id) ?? project;
      setProject(refreshedProject);
      setNameDraft(refreshedProject.name);
      setDescriptionDraft(refreshedProject.description);
      setIsDirty(false);
      setStatusMessage(`Saved ${selectedFileName}`);
      setError(null);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : String(nextError));
    }
  }, [project, selectedFileName, sourceText]);

  const revertSource = useCallback(() => {
    if (!project) {
      return;
    }

    loadFile(project, selectedFileName);
    setStatusMessage(`Reverted ${selectedFileName}`);
  }, [loadFile, project, selectedFileName]);

  const saveMetadata = useCallback(() => {
    if (!project) {
      return;
    }

    if (selectedFileName === MANIFEST_FILE && isDirty) {
      setError(`Save or revert ${MANIFEST_FILE} before saving app details.`);
      return;
    }

    try {
      const updatedProject = updateMiniAppProjectMetadata(project.id, {
        name: nameDraft,
        description: descriptionDraft,
      });
      setProject(updatedProject);
      setNameDraft(updatedProject.name);
      setDescriptionDraft(updatedProject.description);
      if (selectedFileName === MANIFEST_FILE) {
        setSourceText(readMiniAppFile(updatedProject.id, selectedFileName));
      }
      setStatusMessage('Saved app details');
      setError(null);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : String(nextError));
    }
  }, [descriptionDraft, isDirty, nameDraft, project, selectedFileName]);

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

      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled">
        <ThemedView style={styles.header}>
          <ThemedText type="title">App Settings</ThemedText>
          {project ? (
            <>
              <ThemedText style={styles.description}>{project.nativeRoot}</ThemedText>
              <ThemedText style={styles.meta}>
                {project.fileNames.length} files - {project.entryFile}
              </ThemedText>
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

        {statusMessage ? (
          <ThemedView style={styles.statusSection}>
            <ThemedText style={styles.statusText}>{statusMessage}</ThemedText>
          </ThemedView>
        ) : null}

        {project ? (
          <>
            <ThemedView style={styles.section}>
              <View style={styles.sectionHeader}>
                <ThemedText type="defaultSemiBold">Details</ThemedText>
                <Pressable
                  accessibilityRole="button"
                  disabled={!canSaveMetadata}
                  onPress={saveMetadata}
                  style={({ pressed }) => [
                    styles.compactButton,
                    pressed && styles.buttonPressed,
                    !canSaveMetadata && styles.buttonDisabled,
                  ]}>
                  <IconSymbol name="square.and.arrow.down" size={16} color="#0a7ea4" />
                  <ThemedText style={styles.compactButtonText}>Save</ThemedText>
                </Pressable>
              </View>

              <View style={styles.fieldGroup}>
                <ThemedText style={styles.fieldLabel}>App Name</ThemedText>
                <TextInput
                  onChangeText={setNameDraft}
                  placeholder="App name"
                  placeholderTextColor="#7b8792"
                  style={styles.textField}
                  value={nameDraft}
                />
              </View>

              <View style={styles.fieldGroup}>
                <ThemedText style={styles.fieldLabel}>Description</ThemedText>
                <TextInput
                  multiline
                  onChangeText={setDescriptionDraft}
                  placeholder="Description"
                  placeholderTextColor="#7b8792"
                  style={[styles.textField, styles.descriptionField]}
                  textAlignVertical="top"
                  value={descriptionDraft}
                />
              </View>

              {manifestEditorDirty ? (
                <ThemedText style={styles.warningText}>
                  Save or revert {MANIFEST_FILE} before saving app details.
                </ThemedText>
              ) : null}
            </ThemedView>

            <View style={styles.workspace}>
              <ThemedView style={[styles.section, styles.filePanel]}>
                <View style={styles.sectionHeader}>
                  <ThemedText type="defaultSemiBold">Files</ThemedText>
                  <ThemedText style={styles.meta}>{project.fileNames.length}</ThemedText>
                </View>
                <View style={styles.fileList}>
                  {project.fileNames.map((fileName) => {
                    const selected = selectedFileName === fileName;
                    const isEntry = fileName === project.entryFile;

                    return (
                      <Pressable
                        accessibilityRole="button"
                        key={fileName}
                        onPress={() => selectFile(fileName)}
                        style={({ pressed }) => [
                          styles.fileRow,
                          selected && styles.fileRowSelected,
                          pressed && styles.choicePressed,
                        ]}>
                        <IconSymbol
                          name="doc.text"
                          size={18}
                          color={selected ? '#0a7ea4' : '#53606b'}
                        />
                        <View style={styles.fileRowText}>
                          <ThemedText style={styles.fileName}>{fileName}</ThemedText>
                          <ThemedText style={styles.fileMeta}>
                            {fileKind(fileName)}
                            {isEntry ? ' - entry' : ''}
                            {selected && isDirty ? ' - unsaved' : ''}
                          </ThemedText>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </ThemedView>

              <ThemedView style={[styles.section, styles.editorPanel]}>
                <View style={styles.editorHeader}>
                  <View style={styles.editorTitle}>
                    <ThemedText type="defaultSemiBold">{selectedFileName}</ThemedText>
                    <ThemedText style={styles.meta}>
                      {selectedFileStats.kind} - {selectedFileStats.lines} lines -{' '}
                      {selectedFileStats.characters} chars
                    </ThemedText>
                  </View>
                  <View style={styles.editorActions}>
                    <Pressable
                      accessibilityRole="button"
                      disabled={!isDirty}
                      onPress={revertSource}
                      style={({ pressed }) => [
                        styles.compactButton,
                        pressed && styles.buttonPressed,
                        !isDirty && styles.buttonDisabled,
                      ]}>
                      <IconSymbol name="arrow.counterclockwise" size={16} color="#53606b" />
                      <ThemedText style={styles.secondaryButtonText}>Revert</ThemedText>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      disabled={!isDirty}
                      onPress={saveSource}
                      style={({ pressed }) => [
                        styles.compactButton,
                        pressed && styles.buttonPressed,
                        !isDirty && styles.buttonDisabled,
                      ]}>
                      <IconSymbol name="square.and.arrow.down" size={16} color="#0a7ea4" />
                      <ThemedText style={styles.compactButtonText}>Save</ThemedText>
                    </Pressable>
                  </View>
                </View>

                <View style={[styles.codeEditor, { minHeight: editorContentHeight }]}>
                  <View style={[styles.lineNumberScroll, { minHeight: editorContentHeight }]}>
                    <ThemedText style={styles.lineNumbers}>{selectedFileLines}</ThemedText>
                  </View>
                  <TextInput
                    autoCapitalize="none"
                    autoCorrect={false}
                    multiline
                    onContentSizeChange={(event) => {
                      setEditorContentHeight(
                        Math.max(440, event.nativeEvent.contentSize.height + 24)
                      );
                    }}
                    onChangeText={(nextText) => {
                      setSourceText(nextText);
                      setIsDirty(true);
                      setStatusMessage(null);
                    }}
                    scrollEnabled={false}
                    style={[styles.editor, { minHeight: editorContentHeight }]}
                    textAlignVertical="top"
                    value={sourceText}
                  />
                </View>
              </ThemedView>
            </View>
          </>
        ) : null}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
    padding: 16,
    paddingBottom: 28,
  },
  headerButton: {
    alignItems: 'center',
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  header: {
    gap: 6,
  },
  description: {
    color: '#53606b',
    fontSize: 14,
    lineHeight: 20,
  },
  meta: {
    color: '#697782',
    fontFamily: 'SpaceMono',
    fontSize: 12,
    lineHeight: 18,
  },
  section: {
    backgroundColor: '#ffffff',
    borderColor: '#d0d7de',
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 12,
    padding: 12,
  },
  sectionHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    color: '#53606b',
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  textField: {
    backgroundColor: '#f6f8fa',
    borderColor: '#d0d7de',
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    color: '#172026',
    fontSize: 16,
    lineHeight: 22,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  descriptionField: {
    minHeight: 78,
  },
  workspace: {
    gap: 16,
  },
  filePanel: {
    gap: 10,
  },
  fileList: {
    gap: 8,
  },
  fileRow: {
    alignItems: 'center',
    borderColor: '#d0d7de',
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: 10,
    minHeight: 52,
    paddingHorizontal: 10,
  },
  fileRowSelected: {
    backgroundColor: '#edf7fb',
    borderColor: '#0a7ea4',
  },
  fileRowText: {
    flex: 1,
    gap: 2,
  },
  fileName: {
    color: '#172026',
    fontFamily: 'SpaceMono',
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  fileMeta: {
    color: '#697782',
    fontSize: 12,
    lineHeight: 16,
  },
  editorPanel: {
    padding: 0,
  },
  editorHeader: {
    alignItems: 'center',
    borderBottomColor: '#d0d7de',
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
    padding: 12,
  },
  editorTitle: {
    flex: 1,
    gap: 2,
  },
  editorActions: {
    flexDirection: 'row',
    gap: 8,
  },
  compactButton: {
    alignItems: 'center',
    borderColor: '#d0d7de',
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 10,
  },
  compactButtonText: {
    color: '#0a7ea4',
    fontWeight: '800',
  },
  secondaryButtonText: {
    color: '#53606b',
    fontWeight: '800',
  },
  warningText: {
    color: '#8a5a16',
    fontSize: 13,
    lineHeight: 18,
  },
  codeEditor: {
    backgroundColor: '#101820',
    flexDirection: 'row',
    minHeight: 440,
  },
  lineNumberScroll: {
    backgroundColor: '#0b1218',
    borderRightColor: '#263440',
    borderRightWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 8,
    paddingVertical: 12,
  },
  lineNumbers: {
    color: '#6f8392',
    fontFamily: 'SpaceMono',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'right',
  },
  editor: {
    color: '#f4f7fb',
    flex: 1,
    fontFamily: 'SpaceMono',
    fontSize: 12,
    lineHeight: 18,
    minHeight: 440,
    padding: 12,
  },
  buttonPressed: {
    opacity: 0.82,
  },
  buttonDisabled: {
    opacity: 0.45,
  },
  choicePressed: {
    opacity: 0.82,
  },
  errorSection: {
    borderColor: '#c23b22',
  },
  statusSection: {
    backgroundColor: '#eef8ee',
    borderColor: '#b8d8c1',
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 10,
  },
  statusText: {
    color: '#2f6f3d',
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 20,
  },
});
