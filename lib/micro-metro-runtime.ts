import { Directory, File, Paths } from 'expo-file-system';
import * as ExpoHaptics from 'expo-haptics';
import * as React from 'react';
import * as ReactJsxRuntime from 'react/jsx-runtime';
import * as ReactNative from 'react-native';
import * as ReactNativeSafeAreaContext from 'react-native-safe-area-context';

import {
  type GeneratedBundleArtifact,
  type GeneratedRootComponent,
} from '@/lib/micro-metro-render-state';

export type { GeneratedBundleArtifact, GeneratedRootComponent };

const GENERATED_BUNDLES_DIRECTORY = 'generated-bundles';
const LATEST_BUNDLE_FILE = 'latest.bundle.js';

type BobbyGeneratedGlobal = typeof globalThis & {
  __BOBBY_GENERATED_EXTERNALS__?: Record<string, unknown>;
  __BOBBY_REGISTER_GENERATED_APP__?: (root: GeneratedRootComponent) => void;
};

const bobbyRuntime = {
  log(...messages: unknown[]) {
    console.log('[generated-app]', ...messages);
  },
};

export function toNativePath(uri: string): string {
  return decodeURIComponent(uri.replace(/^file:\/\//, ''));
}

export function createGeneratedAppUrl(appId: string): string {
  return `bobby://generated-app?appId=${encodeURIComponent(appId)}`;
}

export function createGeneratedAppFullscreenUrl(appId: string): string {
  return `bobby://generated-app-fullscreen?appId=${encodeURIComponent(appId)}`;
}

function generatedBundleDirectory(appId: string): Directory {
  return new Directory(Paths.document, GENERATED_BUNDLES_DIRECTORY, appId);
}

function bundleArtifactFileName(): string {
  const timestamp = new Date().toISOString().replace(/[^0-9A-Za-z]+/g, '-');
  return `${timestamp}.bundle.js`;
}

export function writeGeneratedBundleArtifact(
  appId: string,
  code: string
): GeneratedBundleArtifact {
  const directory = generatedBundleDirectory(appId);
  directory.create({ idempotent: true, intermediates: true });

  const fileName = bundleArtifactFileName();
  const bundleFile = new File(directory, fileName);
  bundleFile.create({ overwrite: true });
  bundleFile.write(code);

  const latestFile = new File(directory, LATEST_BUNDLE_FILE);
  latestFile.create({ overwrite: true });
  latestFile.write(code);

  return {
    fileName,
    uri: bundleFile.uri,
    nativePath: toNativePath(bundleFile.uri),
    latestNativePath: toNativePath(latestFile.uri),
  };
}

export function latestGeneratedBundleArtifact(appId: string): GeneratedBundleArtifact {
  const latestFile = new File(generatedBundleDirectory(appId), LATEST_BUNDLE_FILE);

  return {
    fileName: LATEST_BUNDLE_FILE,
    uri: latestFile.uri,
    nativePath: toNativePath(latestFile.uri),
    latestNativePath: toNativePath(latestFile.uri),
  };
}

export function readLatestGeneratedBundle(appId: string): string {
  const latestFile = new File(generatedBundleDirectory(appId), LATEST_BUNDLE_FILE);
  if (!latestFile.exists) {
    throw new Error(`No latest bundle exists for ${appId}.`);
  }

  return latestFile.textSync();
}

export function evaluateGeneratedBundle(code: string): GeneratedRootComponent {
  const globalObject = globalThis as BobbyGeneratedGlobal;
  const previousExternals = globalObject.__BOBBY_GENERATED_EXTERNALS__;
  const previousRegister = globalObject.__BOBBY_REGISTER_GENERATED_APP__;
  let registeredRoot: GeneratedRootComponent | null = null;

  globalObject.__BOBBY_GENERATED_EXTERNALS__ = {
    react: React,
    'react/jsx-runtime': ReactJsxRuntime,
    'react-native': ReactNative,
    'react-native-safe-area-context': ReactNativeSafeAreaContext,
    'expo-haptics': ExpoHaptics,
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
