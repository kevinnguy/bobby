import { requireOptionalNativeModule } from 'expo-modules-core';

export type MicroMetroDiagnosticSeverity = 'error' | 'warning';

export type MicroMetroDiagnostic = {
  severity: MicroMetroDiagnosticSeverity;
  code: string;
  message: string;
  file?: string | null;
  line?: number | null;
  column?: number | null;
};

export type MicroMetroDependencyTarget =
  | {
      kind: 'local';
      path: string;
    }
  | {
      kind: 'external';
      specifier: string;
    };

export type MicroMetroDependencyInfo = {
  specifier: string;
  target: MicroMetroDependencyTarget;
};

export type MicroMetroModuleInfo = {
  id: number;
  path: string;
  dependencies: MicroMetroDependencyInfo[];
};

export type MicroMetroBundleResponse = {
  ok: boolean;
  code?: string;
  diagnostics: MicroMetroDiagnostic[];
  modules: MicroMetroModuleInfo[];
};

type MicroMetroNativeModule = {
  bundleProject(
    projectRoot: string,
    entryFile?: string | null,
    externalModules?: string[] | null
  ): Promise<MicroMetroBundleResponse>;
  reloadGeneratedAppWidgets?: () => Promise<void>;
};

const nativeModule = requireOptionalNativeModule<MicroMetroNativeModule>('MicroMetro');

export function isMicroMetroAvailable(): boolean {
  return nativeModule != null;
}

function requireMicroMetro(): MicroMetroNativeModule {
  if (nativeModule == null) {
    throw new Error('MicroMetro native module is unavailable. Build and run a custom iOS dev client.');
  }

  return nativeModule;
}

export function bundleProject(
  projectRoot: string,
  entryFile: string | null = 'index.tsx',
  externalModules: string[] | null = null
): Promise<MicroMetroBundleResponse> {
  return requireMicroMetro().bundleProject(projectRoot, entryFile, externalModules);
}

export function reloadGeneratedAppWidgets(): Promise<void> {
  return nativeModule?.reloadGeneratedAppWidgets?.() ?? Promise.resolve();
}

export default nativeModule;
