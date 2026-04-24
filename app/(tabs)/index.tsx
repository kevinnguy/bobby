import { Stack, router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, SectionList, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { IconSymbol } from '@/components/ui/icon-symbol';
import {
  MINI_APP_CREATE_TEMPLATES,
  type MiniAppCreateTemplate,
} from '@/constants/template-apps';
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
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState(MINI_APP_CREATE_TEMPLATES[0].id);

  const loadProjects = useCallback(() => {
    try {
      setProjects(seedMiniAppProjects(false));
      setError(null);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : String(nextError));
    }
  }, []);

  useFocusEffect(loadProjects);

  const selectedTemplate = useMemo(
    () =>
      MINI_APP_CREATE_TEMPLATES.find((template) => template.id === selectedTemplateId) ??
      MINI_APP_CREATE_TEMPLATES[0],
    [selectedTemplateId]
  );

  const previewFiles = useMemo(
    () => selectedTemplate.createFiles(selectedTemplate.name),
    [selectedTemplate]
  );

  const openCreateModal = useCallback(() => {
    setSelectedTemplateId(MINI_APP_CREATE_TEMPLATES[0].id);
    setIsCreateOpen(true);
  }, []);

  const createProject = useCallback(() => {
    try {
      const project = createMiniAppProject(selectedTemplate.id);
      setProjects(seedMiniAppProjects(false));
      setError(null);
      setIsCreateOpen(false);
      router.push(miniAppPath(project.id));
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : String(nextError));
    }
  }, [selectedTemplate.id]);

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
              onPress={openCreateModal}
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

      <CreateMiniAppModal
        isVisible={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreate={createProject}
        onSelectTemplate={setSelectedTemplateId}
        previewFiles={previewFiles}
        selectedTemplate={selectedTemplate}
        templates={MINI_APP_CREATE_TEMPLATES}
      />
    </ThemedView>
  );
}

type CreateMiniAppModalProps = {
  isVisible: boolean;
  onClose: () => void;
  onCreate: () => void;
  onSelectTemplate: (templateId: string) => void;
  previewFiles: Record<string, string>;
  selectedTemplate: MiniAppCreateTemplate;
  templates: MiniAppCreateTemplate[];
};

function CreateMiniAppModal({
  isVisible,
  onClose,
  onCreate,
  onSelectTemplate,
  previewFiles,
  selectedTemplate,
  templates,
}: CreateMiniAppModalProps) {
  const previewFileNames = Object.keys(previewFiles);
  const firstPreviewFile = previewFileNames[0] ? previewFiles[previewFileNames[0]] : '';
  const previewLineCount = firstPreviewFile.split('\n').length;

  return (
    <Modal animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet" visible={isVisible}>
      <ThemedView style={styles.modalScreen}>
        <View style={styles.modalHeader}>
          <View style={styles.modalTitleBlock}>
            <ThemedText type="title">New Mini App</ThemedText>
            <ThemedText style={styles.description}>Choose a starting template.</ThemedText>
          </View>
          <Pressable
            accessibilityLabel="Close create mini-app"
            accessibilityRole="button"
            hitSlop={10}
            onPress={onClose}
            style={({ pressed }) => [styles.headerButton, pressed && styles.buttonPressed]}>
            <IconSymbol name="xmark" size={22} color="#53606b" />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.modalContent}>
          <View style={styles.templateGrid}>
            {templates.map((template) => {
              const isSelected = template.id === selectedTemplate.id;

              return (
                <Pressable
                  accessibilityRole="button"
                  key={template.id}
                  onPress={() => onSelectTemplate(template.id)}
                  style={({ pressed }) => [
                    styles.templateOption,
                    isSelected && styles.templateSelected,
                    pressed && styles.rowPressed,
                  ]}>
                  <ThemedText
                    type="defaultSemiBold"
                    style={isSelected ? styles.templateTitleSelected : null}>
                    {template.name}
                  </ThemedText>
                  <ThemedText style={isSelected ? styles.templateDescriptionSelected : styles.description}>
                    {template.description}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.previewPanel}>
            <ThemedText type="subtitle">{selectedTemplate.name}</ThemedText>
            <ThemedText style={styles.description}>{selectedTemplate.preview}</ThemedText>
            <View style={styles.previewMetaRow}>
              <ThemedText style={styles.meta}>{previewFileNames.length} files</ThemedText>
              <ThemedText style={styles.meta}>{previewLineCount} lines in entry</ThemedText>
            </View>
            <View style={styles.previewFileList}>
              {previewFileNames.map((fileName) => (
                <View key={fileName} style={styles.previewFileRow}>
                  <IconSymbol name="doc.text" size={16} color="#53606b" />
                  <ThemedText style={styles.previewFileName}>{fileName}</ThemedText>
                </View>
              ))}
            </View>
          </View>
        </ScrollView>

        <View style={styles.modalFooter}>
          <Pressable
            accessibilityRole="button"
            onPress={onCreate}
            style={({ pressed }) => [styles.createButton, pressed && styles.buttonPressed]}>
            <ThemedText style={styles.createButtonText}>Create App</ThemedText>
          </Pressable>
        </View>
      </ThemedView>
    </Modal>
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
  modalScreen: {
    flex: 1,
  },
  modalHeader: {
    alignItems: 'center',
    borderBottomColor: '#d0d7de',
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
    padding: 16,
  },
  modalTitleBlock: {
    flex: 1,
    gap: 4,
  },
  modalContent: {
    gap: 16,
    padding: 16,
  },
  templateGrid: {
    gap: 10,
  },
  templateOption: {
    borderColor: '#d0d7de',
    borderRadius: 8,
    borderWidth: 1,
    gap: 6,
    padding: 12,
  },
  templateSelected: {
    backgroundColor: '#0a7ea4',
    borderColor: '#0a7ea4',
  },
  templateTitleSelected: {
    color: '#ffffff',
  },
  templateDescriptionSelected: {
    color: '#d9eef6',
    fontSize: 14,
    lineHeight: 19,
  },
  previewPanel: {
    borderColor: '#d0d7de',
    borderRadius: 8,
    borderWidth: 1,
    gap: 10,
    padding: 12,
  },
  previewMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  previewFileList: {
    gap: 8,
  },
  previewFileRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    minHeight: 28,
  },
  previewFileName: {
    color: '#172026',
    fontFamily: 'SpaceMono',
    fontSize: 12,
  },
  modalFooter: {
    borderTopColor: '#d0d7de',
    borderTopWidth: StyleSheet.hairlineWidth,
    padding: 16,
  },
  createButton: {
    alignItems: 'center',
    backgroundColor: '#0a7ea4',
    borderRadius: 8,
    minHeight: 44,
    justifyContent: 'center',
  },
  createButtonText: {
    color: '#ffffff',
    fontWeight: '800',
  },
});
