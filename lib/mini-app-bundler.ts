import { bundleProject, type MicroMetroBundleResponse } from '@/modules/micro-metro-ios/src';
import {
  evaluateGeneratedBundle,
  HOST_EXTERNAL_MODULE_SPECIFIERS,
  writeGeneratedBundleArtifact,
  type GeneratedBundleArtifact,
  type GeneratedRootComponent,
} from '@/lib/micro-metro-runtime';
import type { MiniAppProject } from '@/lib/mini-app-projects';

export type MiniAppBundleResult = {
  response: MicroMetroBundleResponse;
  savedArtifact: GeneratedBundleArtifact | null;
  root: GeneratedRootComponent | null;
};

export async function bundleMiniAppProject(project: MiniAppProject): Promise<MiniAppBundleResult> {
  const response = await bundleProject(
    project.nativeRoot,
    project.entryFile,
    HOST_EXTERNAL_MODULE_SPECIFIERS
  );
  const savedArtifact = response.code
    ? writeGeneratedBundleArtifact(project.id, response.code)
    : null;
  const root = response.ok && response.code ? evaluateGeneratedBundle(response.code) : null;

  return {
    response,
    savedArtifact,
    root,
  };
}
