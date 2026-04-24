import { Directory, File, Paths } from 'expo-file-system';

import {
  MINI_APP_CREATE_TEMPLATES,
  TEMPLATE_APPS,
  isDevOnlyTemplateAppId,
  templateAppManifest,
  type TemplateApp,
} from '@/constants/template-apps';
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

export const GENERATED_APPS_DIRECTORY = 'generated-apps';
export const MANIFEST_FILE = 'bobby.app.json';
export const MINI_APP_WIDGET_APP_GROUP_IDENTIFIER = 'group.com.anonymous.bobby';
export const MINI_APP_WIDGET_CATALOG_FILE = 'mini-apps.json';

const TEMPLATE_BY_ID = new Map(TEMPLATE_APPS.map((template) => [template.id, template]));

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

function templateFiles(template: TemplateApp): Record<string, string> {
  return {
    ...template.files,
    [MANIFEST_FILE]: templateAppManifest(template),
  };
}

function customProjectFiles(project: MiniAppSeed): Record<string, string> {
  return {
    ...project.files,
    [MANIFEST_FILE]: miniAppManifest(project),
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
  const templateOrder = new Map(TEMPLATE_APPS.map((template, index) => [template.id, index]));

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
    .filter((directory) => __DEV__ || !isDevOnlyTemplateAppId(directory.name))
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

  for (const template of TEMPLATE_APPS) {
    const directory = generatedAppDirectory(template.id);
    directory.create({ idempotent: true, intermediates: true });

    for (const [fileName, contents] of Object.entries(templateFiles(template))) {
      writeTextFile(directory, fileName, contents, overwrite);
    }
  }

  return refreshMiniAppWidgetCatalog();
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
    entryFile: createTemplate.entryFile,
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
  if (!__DEV__ && isDevOnlyTemplateAppId(appId)) {
    return null;
  }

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
