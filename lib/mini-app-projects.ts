import { Directory, File, Paths } from 'expo-file-system';

import {
  generatedAppManifest,
  MICRO_METRO_GENERATED_APPS,
  type MicroMetroGeneratedAppTemplate,
} from '@/constants/micro-metro-generated-apps';
import { toNativePath } from '@/lib/micro-metro-runtime';
import { reloadGeneratedAppWidgets } from '@/modules/micro-metro-ios/src';

export type MiniAppProjectSource = 'template' | 'custom';

export type MiniAppProject = {
  id: string;
  name: string;
  description: string;
  entryFile: string;
  fileNames: string[];
  directoryUri: string;
  nativeRoot: string;
  source: MiniAppProjectSource;
};

type MiniAppManifest = {
  id?: string;
  name?: string;
  description?: string;
  entryFile?: string;
  files?: unknown;
};

type MiniAppSeed = {
  id: string;
  name: string;
  description: string;
  entryFile: string;
  files: Record<string, string>;
};

export type MiniAppCreateTemplate = {
  id: string;
  name: string;
  description: string;
  preview: string;
  defaultName: (index: number) => string;
  createFiles: (appName: string) => Record<string, string>;
};

export const GENERATED_APPS_DIRECTORY = 'generated-apps';
export const MANIFEST_FILE = 'bobby.app.json';
export const MINI_APP_WIDGET_APP_GROUP_IDENTIFIER = 'group.com.anonymous.bobby';
export const MINI_APP_WIDGET_CATALOG_FILE = 'mini-apps.json';

const TEMPLATE_BY_ID = new Map(MICRO_METRO_GENERATED_APPS.map((template) => [template.id, template]));

export function generatedAppsRootDirectory(): Directory {
  return new Directory(Paths.document, GENERATED_APPS_DIRECTORY);
}

export function generatedAppDirectory(appId: string): Directory {
  return new Directory(Paths.document, GENERATED_APPS_DIRECTORY, appId);
}

function miniAppManifest(project: MiniAppSeed): string {
  return `${JSON.stringify(
    {
      id: project.id,
      name: project.name,
      description: project.description,
      entryFile: project.entryFile,
      files: Object.keys(project.files),
    },
    null,
    2
  )}\n`;
}

function templateFiles(template: MicroMetroGeneratedAppTemplate): Record<string, string> {
  return {
    ...template.files,
    [MANIFEST_FILE]: generatedAppManifest(template),
  };
}

function customProjectFiles(project: MiniAppSeed): Record<string, string> {
  return {
    ...project.files,
    [MANIFEST_FILE]: miniAppManifest(project),
  };
}

function boilerplateFiles(appName: string): Record<string, string> {
  return {
    'index.jsx': `import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { ActionRow } from "./ActionRow";
import { MetricCard } from "./MetricCard";
import projectData from "./project-data.json";
import { palette, spacing } from "./theme";

export default function BoilerplateApp() {
  const [query, setQuery] = useState("");
  const [completedActions, setCompletedActions] = useState({});

  const visibleActions = useMemo(
    function filterActions() {
      const normalizedQuery = query.trim().toLowerCase();
      if (!normalizedQuery) {
        return projectData.actions;
      }

      return projectData.actions.filter(function matchesAction(action) {
        return (
          action.title.toLowerCase().includes(normalizedQuery) ||
          action.owner.toLowerCase().includes(normalizedQuery)
        );
      });
    },
    [query]
  );

  const completedCount = Object.values(completedActions).filter(Boolean).length;

  function toggleAction(id) {
    setCompletedActions(function update(current) {
      return {
        ...current,
        [id]: !current[id]
      };
    });
  }

  function clearCompleted() {
    setCompletedActions({});
  }

  return (
    <View style={styles.screen}>
      <View style={styles.hero}>
        <Text style={styles.eyebrow}>Boilerplate</Text>
        <Text style={styles.title}>${appName}</Text>
        <Text style={styles.subtitle}>{projectData.summary}</Text>
      </View>

      <View style={styles.metrics}>
        {projectData.metrics.map(function renderMetric(metric) {
          return <MetricCard key={metric.label} metric={metric} />;
        })}
      </View>

      <View style={styles.searchPanel}>
        <Text style={styles.sectionTitle}>Actions</Text>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search by title or owner"
          placeholderTextColor={palette.muted}
          style={styles.searchInput}
        />
      </View>

      <ScrollView style={styles.actionList} contentContainerStyle={styles.actionListContent}>
        {visibleActions.map(function renderAction(action) {
          return (
            <ActionRow
              key={action.id}
              action={action}
              completed={Boolean(completedActions[action.id])}
              onToggle={toggleAction}
            />
          );
        })}
      </ScrollView>

      <Pressable onPress={clearCompleted} style={styles.footerAction}>
        <Text style={styles.footerActionText}>
          {completedCount === 0 ? "No actions completed" : "Reset completed actions"}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: palette.background,
    flex: 1,
    gap: spacing.medium,
    padding: spacing.medium
  },
  hero: {
    backgroundColor: palette.ink,
    borderRadius: 8,
    gap: 8,
    padding: 18
  },
  eyebrow: {
    color: palette.accentSoft,
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase"
  },
  title: {
    color: "#ffffff",
    fontSize: 28,
    fontWeight: "800"
  },
  subtitle: {
    color: "#d9e8ee",
    fontSize: 15,
    lineHeight: 21
  },
  metrics: {
    flexDirection: "row",
    gap: spacing.small
  },
  searchPanel: {
    gap: spacing.small
  },
  sectionTitle: {
    color: palette.ink,
    fontSize: 18,
    fontWeight: "800"
  },
  searchInput: {
    backgroundColor: "#ffffff",
    borderColor: palette.border,
    borderRadius: 8,
    borderWidth: 1,
    color: palette.ink,
    minHeight: 44,
    paddingHorizontal: 12
  },
  actionList: {
    flex: 1
  },
  actionListContent: {
    gap: spacing.small,
    paddingBottom: spacing.small
  },
  footerAction: {
    alignItems: "center",
    backgroundColor: palette.accent,
    borderRadius: 8,
    minHeight: 44,
    justifyContent: "center"
  },
  footerActionText: {
    color: "#ffffff",
    fontWeight: "800"
  }
});
`,
    'MetricCard.jsx': `import { StyleSheet, Text, View } from "react-native";
import { palette } from "./theme";

export function MetricCard({ metric }) {
  return (
    <View style={styles.card}>
      <Text style={styles.value}>{metric.value}</Text>
      <Text style={styles.label}>{metric.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#ffffff",
    borderColor: palette.border,
    borderRadius: 8,
    borderWidth: 1,
    flex: 1,
    gap: 4,
    padding: 12
  },
  value: {
    color: palette.ink,
    fontSize: 24,
    fontWeight: "800"
  },
  label: {
    color: palette.muted,
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase"
  }
});
`,
    'ActionRow.jsx': `import { Pressable, StyleSheet, Text, View } from "react-native";
import { palette } from "./theme";

export function ActionRow({ action, completed, onToggle }) {
  return (
    <Pressable
      onPress={function handlePress() {
        onToggle(action.id);
      }}
      style={[styles.row, completed && styles.rowCompleted]}>
      <View style={styles.content}>
        <Text style={[styles.title, completed && styles.completedText]}>{action.title}</Text>
        <Text style={styles.meta}>{action.owner} - {action.due}</Text>
      </View>
      <View style={[styles.statusPill, completed && styles.statusPillDone]}>
        <Text style={[styles.statusText, completed && styles.statusTextDone]}>
          {completed ? "Done" : action.priority}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderColor: palette.border,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: "row",
    gap: 12,
    minHeight: 72,
    paddingHorizontal: 12,
    paddingVertical: 10
  },
  rowCompleted: {
    backgroundColor: "#edf7f0",
    borderColor: "#b8d8c1"
  },
  content: {
    flex: 1,
    gap: 4
  },
  title: {
    color: palette.ink,
    fontSize: 15,
    fontWeight: "800"
  },
  completedText: {
    color: "#3a7a4a",
    textDecorationLine: "line-through"
  },
  meta: {
    color: palette.muted,
    fontSize: 13
  },
  statusPill: {
    backgroundColor: "#f1f4f7",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6
  },
  statusPillDone: {
    backgroundColor: "#d5eddc"
  },
  statusText: {
    color: palette.ink,
    fontSize: 12,
    fontWeight: "800"
  },
  statusTextDone: {
    color: "#2f6f3d"
  }
});
`,
    'theme.js': `export const palette = {
  accent: "#0a7ea4",
  accentSoft: "#9bd8ea",
  background: "#eef3f6",
  border: "#d0d7de",
  ink: "#172026",
  muted: "#647380"
};

export const spacing = {
  small: 8,
  medium: 16,
  large: 24
};
`,
    'project-data.json': `{
  "summary": "A realistic mini-app shell with filtering, reusable components, local state, shared theme values, and JSON data imports.",
  "metrics": [
    {
      "label": "Open",
      "value": "12"
    },
    {
      "label": "Done",
      "value": "7"
    },
    {
      "label": "Risk",
      "value": "Low"
    }
  ],
  "actions": [
    {
      "id": "ship-preview",
      "title": "Ship a preview build",
      "owner": "Maya",
      "due": "Today",
      "priority": "High"
    },
    {
      "id": "review-copy",
      "title": "Review empty states",
      "owner": "Jon",
      "due": "Tomorrow",
      "priority": "Med"
    },
    {
      "id": "test-widget",
      "title": "Test widget launch",
      "owner": "Ari",
      "due": "Friday",
      "priority": "Med"
    }
  ]
}
`,
  };
}

export const MINI_APP_CREATE_TEMPLATES: MiniAppCreateTemplate[] = [
  {
    id: 'blank',
    name: 'Blank App',
    description: 'A minimal editable app with one React Native file.',
    preview: 'Single screen with centered title and subtitle.',
    defaultName: (index) => `Mini App ${index}`,
    createFiles: (appName) => ({
      'index.jsx': createStarterCode(appName),
    }),
  },
  {
    id: 'boilerplate',
    name: 'Boilerplate App',
    description: 'A complete dashboard example with components, data, state, and theme files.',
    preview: 'Dashboard shell with metrics, search, action rows, JSON imports, and shared styling.',
    defaultName: (index) => `Boilerplate App ${index}`,
    createFiles: boilerplateFiles,
  },
];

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

function readManifest(directory: Directory): MiniAppManifest | null {
  const manifestFile = new File(directory, MANIFEST_FILE);
  if (!manifestFile.exists) {
    return null;
  }

  try {
    return JSON.parse(manifestFile.textSync()) as MiniAppManifest;
  } catch {
    return null;
  }
}

function fileNamesFromDirectory(directory: Directory): string[] {
  if (!directory.exists) {
    return [];
  }

  return directory
    .list()
    .filter((entry): entry is File => entry instanceof File)
    .map((file) => file.name)
    .sort((left, right) => left.localeCompare(right));
}

function fileNamesFromManifest(manifest: MiniAppManifest | null, directory: Directory): string[] {
  const manifestFileNames = Array.isArray(manifest?.files)
    ? manifest.files.filter((fileName): fileName is string => typeof fileName === 'string')
    : [];
  const fileNames = manifestFileNames.length > 0 ? manifestFileNames : fileNamesFromDirectory(directory);

  if (!fileNames.includes(MANIFEST_FILE) && new File(directory, MANIFEST_FILE).exists) {
    return [...fileNames, MANIFEST_FILE];
  }

  return fileNames;
}

function projectFromDirectory(directory: Directory): MiniAppProject {
  const manifest = readManifest(directory);
  const id = manifest?.id ?? directory.name;
  const template = TEMPLATE_BY_ID.get(id);
  const fileNames = fileNamesFromManifest(manifest, directory);

  return {
    id,
    name: manifest?.name ?? template?.name ?? id,
    description:
      manifest?.description ?? template?.description ?? 'An editable mini-app stored in Documents.',
    entryFile: manifest?.entryFile ?? template?.entryFile ?? 'index.jsx',
    fileNames,
    directoryUri: directory.uri,
    nativeRoot: toNativePath(directory.uri),
    source: template ? 'template' : 'custom',
  };
}

function sortProjects(projects: MiniAppProject[]): MiniAppProject[] {
  const templateOrder = new Map(
    MICRO_METRO_GENERATED_APPS.map((template, index) => [template.id, index])
  );

  return [...projects].sort((left, right) => {
    const leftTemplateIndex = templateOrder.get(left.id);
    const rightTemplateIndex = templateOrder.get(right.id);
    if (leftTemplateIndex != null && rightTemplateIndex != null) {
      return leftTemplateIndex - rightTemplateIndex;
    }
    if (leftTemplateIndex != null) {
      return -1;
    }
    if (rightTemplateIndex != null) {
      return 1;
    }

    return left.name.localeCompare(right.name);
  });
}

function listMiniAppProjectsFromDisk(): MiniAppProject[] {
  const appsRoot = generatedAppsRootDirectory();
  appsRoot.create({ idempotent: true, intermediates: true });

  const projects = appsRoot
    .list()
    .filter((entry): entry is Directory => entry instanceof Directory)
    .map(projectFromDirectory);

  return sortProjects(projects);
}

function widgetCatalogDirectory(): Directory | null {
  return Paths.appleSharedContainers?.[MINI_APP_WIDGET_APP_GROUP_IDENTIFIER] ?? null;
}

export function writeMiniAppWidgetCatalog(projects: MiniAppProject[]): void {
  const directory = widgetCatalogDirectory();
  if (!directory) {
    return;
  }

  directory.create({ idempotent: true, intermediates: true });

  const file = new File(directory, MINI_APP_WIDGET_CATALOG_FILE);
  file.create({ overwrite: true });
  file.write(
    `${JSON.stringify(
      {
        version: 1,
        generatedAt: new Date().toISOString(),
        apps: projects.map((project) => ({
          id: project.id,
          name: project.name,
          description: project.description,
          source: project.source,
        })),
      },
      null,
      2
    )}\n`
  );

  void reloadGeneratedAppWidgets().catch((error: unknown) => {
    console.log('[mini-apps]', 'Widget reload failed', {
      error: error instanceof Error ? error.message : String(error),
    });
  });
}

export function refreshMiniAppWidgetCatalog(): MiniAppProject[] {
  const projects = listMiniAppProjectsFromDisk();
  writeMiniAppWidgetCatalog(projects);
  return projects;
}

export function listMiniAppProjects(): MiniAppProject[] {
  return refreshMiniAppWidgetCatalog();
}

export function seedMiniAppProjects(overwrite = false): MiniAppProject[] {
  const appsRoot = generatedAppsRootDirectory();
  appsRoot.create({ idempotent: true, intermediates: true });

  for (const template of MICRO_METRO_GENERATED_APPS) {
    const directory = generatedAppDirectory(template.id);
    directory.create({ idempotent: true, intermediates: true });

    for (const [fileName, contents] of Object.entries(templateFiles(template))) {
      writeTextFile(directory, fileName, contents, overwrite);
    }
  }

  return refreshMiniAppWidgetCatalog();
}

function createStarterCode(appName: string): string {
  return `import { StyleSheet, Text, View } from "react-native";

export default function MiniApp() {
  return (
    <View style={styles.screen}>
      <Text style={styles.title}>${appName}</Text>
      <Text style={styles.subtitle}>Ready to edit.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    alignItems: "center",
    flex: 1,
    gap: 8,
    justifyContent: "center",
    padding: 20
  },
  title: {
    color: "#172026",
    fontSize: 28,
    fontWeight: "800"
  },
  subtitle: {
    color: "#53606b",
    fontSize: 16
  }
});
`;
}

export function createMiniAppProject(templateId = 'blank'): MiniAppProject {
  const existingProjects = listMiniAppProjectsFromDisk();
  const existingIds = new Set(existingProjects.map((project) => project.id));
  const createTemplate =
    MINI_APP_CREATE_TEMPLATES.find((template) => template.id === templateId) ??
    MINI_APP_CREATE_TEMPLATES[0];
  let nextIndex = existingProjects.length + 1;
  let id = `mini-app-${nextIndex}`;

  while (existingIds.has(id)) {
    nextIndex += 1;
    id = `mini-app-${nextIndex}`;
  }

  const name = createTemplate.defaultName(nextIndex);
  const seed: MiniAppSeed = {
    id,
    name,
    description: createTemplate.description,
    entryFile: 'index.jsx',
    files: createTemplate.createFiles(name),
  };
  const directory = generatedAppDirectory(id);
  directory.create({ idempotent: true, intermediates: true });

  for (const [fileName, contents] of Object.entries(customProjectFiles(seed))) {
    writeTextFile(directory, fileName, contents, true);
  }

  const project = projectFromDirectory(directory);
  writeMiniAppWidgetCatalog(listMiniAppProjectsFromDisk());
  return project;
}

export function updateMiniAppProjectMetadata(
  appId: string,
  metadata: { name: string; description?: string }
): MiniAppProject {
  const directory = generatedAppDirectory(appId);
  if (!directory.exists) {
    throw new Error(`Could not find ${appId}.`);
  }

  const currentProject = projectFromDirectory(directory);
  const currentManifest = readManifest(directory);
  const name = metadata.name.trim();
  const description =
    metadata.description === undefined ? currentProject.description : metadata.description.trim();

  if (!name) {
    throw new Error('App name is required.');
  }

  const files = fileNamesFromManifest(currentManifest, directory).filter(
    (fileName) => fileName !== MANIFEST_FILE
  );

  const manifest = `${JSON.stringify(
    {
      id: currentProject.id,
      name,
      description,
      entryFile: currentProject.entryFile,
      files,
    },
    null,
    2
  )}\n`;

  writeTextFile(directory, MANIFEST_FILE, manifest, true);

  const project = projectFromDirectory(directory);
  writeMiniAppWidgetCatalog(listMiniAppProjectsFromDisk());
  return project;
}

export function getMiniAppProject(appId: string): MiniAppProject | null {
  seedMiniAppProjects(false);

  const directory = generatedAppDirectory(appId);
  if (!directory.exists) {
    return null;
  }

  return projectFromDirectory(directory);
}

export function readMiniAppFile(appId: string, fileName: string): string {
  const file = new File(generatedAppDirectory(appId), fileName);
  return file.exists ? file.textSync() : '';
}

export function writeMiniAppFile(appId: string, fileName: string, contents: string): void {
  writeTextFile(generatedAppDirectory(appId), fileName, contents, true);
  writeMiniAppWidgetCatalog(listMiniAppProjectsFromDisk());
}
