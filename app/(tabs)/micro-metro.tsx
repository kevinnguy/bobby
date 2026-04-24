import { Directory, File, Paths } from 'expo-file-system';
import { router } from 'expo-router';
import * as React from 'react';
import * as ReactJsxRuntime from 'react/jsx-runtime';
import * as ReactNative from 'react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import {
  bundleProject,
  isMicroMetroAvailable,
  type MicroMetroBundleResponse,
} from '@/modules/micro-metro-ios/src';
import {
  generatedAppManifest,
  MICRO_METRO_GENERATED_APPS,
  type MicroMetroGeneratedAppTemplate,
} from '@/constants/micro-metro-generated-apps';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { IconSymbol } from '@/components/ui/icon-symbol';
import {
  type GeneratedBundleArtifact,
  type GeneratedRootComponent,
  useMicroMetroRenderState,
} from '@/lib/micro-metro-render-state';

type StoredGeneratedApp = {
  id: string;
  name: string;
  description: string;
  entryFile: string;
  fileNames: string[];
  directoryUri: string;
  nativeRoot: string;
};

type BobbyGeneratedGlobal = typeof globalThis & {
  __BOBBY_GENERATED_EXTERNALS__?: Record<string, unknown>;
  __BOBBY_REGISTER_GENERATED_APP__?: (root: GeneratedRootComponent) => void;
};

const GENERATED_APPS_DIRECTORY = 'generated-apps';
const GENERATED_BUNDLES_DIRECTORY = 'generated-bundles';
const MANIFEST_FILE = 'bobby.app.json';
const PREVIEW_CODE_LIMIT = 700;
const ACTIVITY_LOG_LIMIT = 12;

const bobbyRuntime = {
  log(...messages: unknown[]) {
    console.log('[generated-app]', ...messages);
  },
};

function toNativePath(uri: string): string {
  return decodeURIComponent(uri.replace(/^file:\/\//, ''));
}

function generatedAppsRootDirectory(): Directory {
  return new Directory(Paths.document, GENERATED_APPS_DIRECTORY);
}

function generatedAppDirectory(appId: string): Directory {
  return new Directory(Paths.document, GENERATED_APPS_DIRECTORY, appId);
}

function generatedBundleDirectory(appId: string): Directory {
  return new Directory(Paths.document, GENERATED_BUNDLES_DIRECTORY, appId);
}

function templateFiles(template: MicroMetroGeneratedAppTemplate): Record<string, string> {
  return {
    ...template.files,
    [MANIFEST_FILE]: generatedAppManifest(template),
  };
}

function writeTextFile(
  directory: Directory,
  name: string,
  contents: string,
  overwrite: boolean
): void {
  const file = new File(directory, name);
  if (!overwrite && file.exists) {
    return;
  }

  file.create({ overwrite: true });
  file.write(contents);
}

function seedGeneratedApps(overwrite = false): StoredGeneratedApp[] {
  const appsRoot = generatedAppsRootDirectory();
  appsRoot.create({ idempotent: true, intermediates: true });

  return MICRO_METRO_GENERATED_APPS.map((template) => {
    const directory = generatedAppDirectory(template.id);
    directory.create({ idempotent: true, intermediates: true });

    const files = templateFiles(template);
    for (const [fileName, contents] of Object.entries(files)) {
      writeTextFile(directory, fileName, contents, overwrite);
    }

    return {
      id: template.id,
      name: template.name,
      description: template.description,
      entryFile: template.entryFile,
      fileNames: Object.keys(files),
      directoryUri: directory.uri,
      nativeRoot: toNativePath(directory.uri),
    };
  });
}

function readGeneratedAppFile(appId: string, fileName: string): string {
  const file = new File(generatedAppDirectory(appId), fileName);
  return file.exists ? file.textSync() : '';
}

function writeGeneratedAppFile(appId: string, fileName: string, contents: string): void {
  writeTextFile(generatedAppDirectory(appId), fileName, contents, true);
}

function bundleArtifactFileName(): string {
  const timestamp = new Date().toISOString().replace(/[^0-9A-Za-z]+/g, '-');
  return `${timestamp}.bundle.js`;
}

function writeGeneratedBundleArtifact(appId: string, code: string): GeneratedBundleArtifact {
  const directory = generatedBundleDirectory(appId);
  directory.create({ idempotent: true, intermediates: true });

  const fileName = bundleArtifactFileName();
  const bundleFile = new File(directory, fileName);
  bundleFile.create({ overwrite: true });
  bundleFile.write(code);

  const latestFile = new File(directory, 'latest.bundle.js');
  latestFile.create({ overwrite: true });
  latestFile.write(code);

  return {
    fileName,
    uri: bundleFile.uri,
    nativePath: toNativePath(bundleFile.uri),
    latestNativePath: toNativePath(latestFile.uri),
  };
}

function evaluateGeneratedBundle(code: string): GeneratedRootComponent {
  const globalObject = globalThis as BobbyGeneratedGlobal;
  const previousExternals = globalObject.__BOBBY_GENERATED_EXTERNALS__;
  const previousRegister = globalObject.__BOBBY_REGISTER_GENERATED_APP__;
  let registeredRoot: GeneratedRootComponent | null = null;

  globalObject.__BOBBY_GENERATED_EXTERNALS__ = {
    react: React,
    'react/jsx-runtime': ReactJsxRuntime,
    'react-native': ReactNative,
    '@bobby/runtime': bobbyRuntime,
  };
  globalObject.__BOBBY_REGISTER_GENERATED_APP__ = (root) => {
    registeredRoot = root;
  };

  try {
    const result = globalThis.eval(code) as unknown;
    const root = registeredRoot ?? result;
    if (typeof root !== 'function') {
      throw new Error('Generated bundle did not return or register a React component.');
    }

    return root as GeneratedRootComponent;
  } finally {
    globalObject.__BOBBY_GENERATED_EXTERNALS__ = previousExternals;
    globalObject.__BOBBY_REGISTER_GENERATED_APP__ = previousRegister;
  }
}

export default function MicroMetroScreen() {
  const nativeAvailable = useMemo(() => isMicroMetroAvailable(), []);
  const { setRenderedApp } = useMicroMetroRenderState();
  const [projects, setProjects] = useState<StoredGeneratedApp[]>([]);
  const [selectedAppId, setSelectedAppId] = useState(
    () => MICRO_METRO_GENERATED_APPS[0]?.id ?? 'todo-list'
  );
  const [selectedFileName, setSelectedFileName] = useState(
    () => MICRO_METRO_GENERATED_APPS[0]?.entryFile ?? 'index.jsx'
  );
  const [sourceText, setSourceText] = useState('');
  const [isDirty, setIsDirty] = useState(false);
  const [isBundling, setIsBundling] = useState(false);
  const [response, setResponse] = useState<MicroMetroBundleResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activityLog, setActivityLog] = useState<string[]>([]);

  const selectedProject =
    projects.find((project) => project.id === selectedAppId) ?? projects[0] ?? null;
  const bundlePreview = response?.code?.slice(0, PREVIEW_CODE_LIMIT).trim();
  const bundleButtonLabel = isBundling
    ? 'Bundling...'
    : nativeAvailable
      ? 'Bundle and render'
      : 'Check native module';

  const appendLog = useCallback((message: string, details?: unknown) => {
    const line = `${new Date().toLocaleTimeString()} ${message}`;
    if (details == null) {
      console.log('[micro-metro]', message);
    } else {
      console.log('[micro-metro]', message, details);
    }

    setActivityLog((entries) => [line, ...entries].slice(0, ACTIVITY_LOG_LIMIT));
  }, []);

  useEffect(() => {
    appendLog(`Native module ${nativeAvailable ? 'available' : 'unavailable'}`);
  }, [appendLog, nativeAvailable]);

  useEffect(() => {
    try {
      const nextProjects = seedGeneratedApps(false);
      const firstProject = nextProjects[0] ?? null;
      setProjects(nextProjects);
      appendLog(`Seeded ${nextProjects.length} generated apps`);

      if (firstProject) {
        setSelectedAppId(firstProject.id);
        setSelectedFileName(firstProject.entryFile);
        setSourceText(readGeneratedAppFile(firstProject.id, firstProject.entryFile));
        appendLog(`Loaded ${firstProject.name} / ${firstProject.entryFile}`);
      }
    } catch (nextError) {
      const message = nextError instanceof Error ? nextError.message : String(nextError);
      setError(message);
      appendLog(`Seed failed: ${message}`);
    }
  }, [appendLog]);

  const refreshProjects = (overwrite = false) => {
    const nextProjects = seedGeneratedApps(overwrite);
    setProjects(nextProjects);
    appendLog(overwrite ? 'Reset generated app seed files' : 'Refreshed generated app files');

    const nextProject =
      nextProjects.find((project) => project.id === selectedAppId) ?? nextProjects[0] ?? null;
    const nextFileName =
      nextProject?.fileNames.includes(selectedFileName) === true
        ? selectedFileName
        : nextProject?.entryFile;

    if (nextProject && nextFileName) {
      setSelectedAppId(nextProject.id);
      setSelectedFileName(nextFileName);
      setSourceText(readGeneratedAppFile(nextProject.id, nextFileName));
      setIsDirty(false);
      appendLog(`Loaded ${nextProject.name} / ${nextFileName}`);
    }
  };

  const selectApp = (project: StoredGeneratedApp) => {
    setSelectedAppId(project.id);
    setSelectedFileName(project.entryFile);
    setSourceText(readGeneratedAppFile(project.id, project.entryFile));
    setIsDirty(false);
    setResponse(null);
    setError(null);
    appendLog(`Selected ${project.name}`);
  };

  const selectFile = (fileName: string) => {
    if (!selectedProject) {
      appendLog('File selection ignored: no generated app is selected');
      return;
    }

    setSelectedFileName(fileName);
    setSourceText(readGeneratedAppFile(selectedProject.id, fileName));
    setIsDirty(false);
    appendLog(`Opened ${selectedProject.name} / ${fileName}`);
  };

  const saveSource = () => {
    if (!selectedProject) {
      appendLog('Save ignored: no generated app is selected');
      return;
    }

    writeGeneratedAppFile(selectedProject.id, selectedFileName, sourceText);
    setIsDirty(false);
    appendLog(`Saved ${selectedProject.name} / ${selectedFileName}`);
  };

  const resetSeeds = () => {
    refreshProjects(true);
    setResponse(null);
    setError(null);
    setRenderedApp(null);
  };

  const runBundle = async () => {
    appendLog('Bundle and render tapped');

    if (!selectedProject) {
      const message = 'No generated app is selected.';
      setError(message);
      appendLog(message);
      return;
    }

    if (!nativeAvailable) {
      const message = 'MicroMetro native module is unavailable in this build.';
      setError(message);
      appendLog(message);
      return;
    }

    setIsBundling(true);
    setError(null);
    setResponse(null);
    appendLog(`Bundling ${selectedProject.name}`, {
      root: selectedProject.nativeRoot,
      entryFile: selectedProject.entryFile,
    });

    try {
      if (isDirty) {
        writeGeneratedAppFile(selectedProject.id, selectedFileName, sourceText);
        setIsDirty(false);
        appendLog(`Autosaved ${selectedProject.name} / ${selectedFileName}`);
      }

      const bundleResponse = await bundleProject(
        selectedProject.nativeRoot,
        selectedProject.entryFile
      );
      setResponse(bundleResponse);
      appendLog(`Bundle finished: ${bundleResponse.ok ? 'ok' : 'failed'}`, {
        modules: bundleResponse.modules.length,
        diagnostics: bundleResponse.diagnostics.length,
        codeLength: bundleResponse.code?.length ?? 0,
      });

      let savedArtifact: GeneratedBundleArtifact | null = null;
      if (bundleResponse.code) {
        savedArtifact = writeGeneratedBundleArtifact(selectedProject.id, bundleResponse.code);
        appendLog(`Saved bundle ${savedArtifact.fileName}`, {
          path: savedArtifact.nativePath,
          latest: savedArtifact.latestNativePath,
        });
      }

      if (bundleResponse.ok && bundleResponse.code) {
        appendLog('Evaluating generated bundle');
        const root = evaluateGeneratedBundle(bundleResponse.code);
        setRenderedApp({
          appId: selectedProject.id,
          appName: selectedProject.name,
          root,
          bundleArtifact: savedArtifact,
          renderedAt: new Date().toLocaleTimeString(),
        });
        appendLog('Rendered generated app');
        router.navigate('/generated-app');
      } else if (bundleResponse.diagnostics.length > 0) {
        appendLog('Bundle returned diagnostics; render skipped');
      } else {
        appendLog('Bundle returned no code; render skipped');
      }
    } catch (nextError) {
      const message = nextError instanceof Error ? nextError.message : String(nextError);
      setError(message);
      appendLog(`Bundle/render failed: ${message}`);
    } finally {
      setIsBundling(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <ThemedView style={styles.header}>
        <ThemedText type="title">Micro Metro</ThemedText>
        <ThemedText>
          Native module: {nativeAvailable ? 'available' : 'not available in this build'}
        </ThemedText>
      </ThemedView>

      <ThemedView style={styles.section}>
        <ThemedText type="defaultSemiBold">Generated apps</ThemedText>
        <View style={styles.choiceRow}>
          {projects.map((project) => (
            <Pressable
              accessibilityRole="button"
              key={project.id}
              onPress={() => selectApp(project)}
              style={({ pressed }) => [
                styles.choice,
                selectedAppId === project.id && styles.choiceSelected,
                pressed && styles.choicePressed,
              ]}>
              <ThemedText
                style={[styles.choiceText, selectedAppId === project.id && styles.choiceTextSelected]}>
                {project.name}
              </ThemedText>
            </Pressable>
          ))}
        </View>
        {selectedProject ? <ThemedText>{selectedProject.description}</ThemedText> : null}
      </ThemedView>

      {selectedProject ? (
        <ThemedView style={styles.section}>
          <ThemedText type="defaultSemiBold">Project files</ThemedText>
          <View style={styles.choiceRow}>
            {selectedProject.fileNames.map((fileName) => (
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
          <ThemedText style={styles.mono}>{selectedProject.nativeRoot}</ThemedText>
        </ThemedView>
      ) : null}

      <ThemedView style={styles.section}>
        <ThemedText type="defaultSemiBold">Actions</ThemedText>
        <View style={styles.actionRow}>
          <Pressable
            accessibilityRole="button"
            disabled={!isDirty}
            onPress={saveSource}
            style={({ pressed }) => [
              styles.secondaryAction,
              pressed && styles.buttonPressed,
              !isDirty && styles.buttonDisabled,
            ]}>
            <IconSymbol name="square.and.arrow.down" size={18} color="#0a7ea4" />
            <ThemedText style={styles.secondaryActionText}>Save</ThemedText>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={resetSeeds}
            style={({ pressed }) => [styles.secondaryAction, pressed && styles.buttonPressed]}>
            <IconSymbol name="arrow.counterclockwise" size={18} color="#0a7ea4" />
            <ThemedText style={styles.secondaryActionText}>Reset seeds</ThemedText>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={isBundling}
            onPress={runBundle}
            style={({ pressed }) => [
              styles.primaryAction,
              (pressed || isBundling) && styles.buttonPressed,
              isBundling && styles.buttonDisabled,
            ]}>
            <IconSymbol name="play.fill" size={20} color="#ffffff" />
            <ThemedText style={styles.primaryActionText}>{bundleButtonLabel}</ThemedText>
          </Pressable>
        </View>
        {!nativeAvailable ? (
          <ThemedText style={styles.warningText}>
            Build and run the iOS app with the MicroMetro native module before bundling.
          </ThemedText>
        ) : null}
      </ThemedView>

      <ThemedView style={styles.section}>
        <ThemedText type="defaultSemiBold">Activity log</ThemedText>
        {activityLog.length > 0 ? (
          activityLog.map((entry, index) => (
            <ThemedText key={`${entry}-${index}`} style={styles.logLine}>
              {entry}
            </ThemedText>
          ))
        ) : (
          <ThemedText style={styles.logLine}>No activity yet</ThemedText>
        )}
      </ThemedView>

      {error ? (
        <ThemedView style={[styles.section, styles.errorSection]}>
          <ThemedText type="defaultSemiBold">Error</ThemedText>
          <ThemedText>{error}</ThemedText>
        </ThemedView>
      ) : null}

      {response ? (
        <View style={styles.resultGrid}>
          <ThemedView style={styles.metric}>
            <ThemedText type="defaultSemiBold">Status</ThemedText>
            <ThemedText>{response.ok ? 'ok' : 'failed'}</ThemedText>
          </ThemedView>
          <ThemedView style={styles.metric}>
            <ThemedText type="defaultSemiBold">Modules</ThemedText>
            <ThemedText>{response.modules.length}</ThemedText>
          </ThemedView>
          <ThemedView style={styles.metric}>
            <ThemedText type="defaultSemiBold">Diagnostics</ThemedText>
            <ThemedText>{response.diagnostics.length}</ThemedText>
          </ThemedView>
        </View>
      ) : null}

      {response?.diagnostics.length ? (
        <ThemedView style={styles.section}>
          <ThemedText type="defaultSemiBold">Diagnostics</ThemedText>
          {response.diagnostics.map((diagnostic, index) => (
            <ThemedText key={`${diagnostic.code}-${index}`}>
              {diagnostic.code}: {diagnostic.message}
            </ThemedText>
          ))}
        </ThemedView>
      ) : null}

      <ThemedView style={styles.section}>
        <View style={styles.editorHeader}>
          <ThemedText type="defaultSemiBold">{selectedFileName}</ThemedText>
          <ThemedText style={styles.dirtyLabel}>{isDirty ? 'Unsaved changes' : 'Saved'}</ThemedText>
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

      {bundlePreview ? (
        <ThemedView style={styles.section}>
          <ThemedText type="defaultSemiBold">Bundle preview</ThemedText>
          <ThemedText style={styles.mono}>{bundlePreview}</ThemedText>
        </ThemedView>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 18,
    padding: 20,
  },
  header: {
    gap: 8,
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
  choice: {
    borderColor: '#b8c3cc',
    borderRadius: 8,
    borderWidth: 1,
    minHeight: 38,
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  choiceSelected: {
    backgroundColor: '#0a7ea4',
    borderColor: '#0a7ea4',
  },
  choicePressed: {
    opacity: 0.82,
  },
  choiceText: {
    fontWeight: '700',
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
  dirtyLabel: {
    color: '#697782',
    fontSize: 13,
    lineHeight: 18,
  },
  warningText: {
    color: '#9a5b00',
    fontSize: 13,
    lineHeight: 18,
  },
  logLine: {
    color: '#53606b',
    fontFamily: 'SpaceMono',
    fontSize: 12,
    lineHeight: 17,
  },
  editor: {
    backgroundColor: '#101820',
    borderRadius: 8,
    color: '#f4f7fb',
    fontFamily: 'SpaceMono',
    fontSize: 12,
    lineHeight: 18,
    minHeight: 280,
    padding: 12,
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  primaryAction: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#0a7ea4',
    borderRadius: 8,
    flexDirection: 'row',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 16,
  },
  primaryActionText: {
    color: '#ffffff',
    fontWeight: '700',
  },
  secondaryAction: {
    alignItems: 'center',
    borderColor: '#0a7ea4',
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 12,
  },
  secondaryActionText: {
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
  resultGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  metric: {
    borderColor: '#d0d7de',
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 4,
    minWidth: 96,
    padding: 12,
  },
  mono: {
    fontFamily: 'SpaceMono',
    fontSize: 12,
    lineHeight: 18,
  },
});
