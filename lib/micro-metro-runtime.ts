import * as ExpoVectorIcons from '@expo/vector-icons';
import * as ReactNavigationBottomTabs from '@react-navigation/bottom-tabs';
import * as ReactNavigationElements from '@react-navigation/elements';
import * as ReactNavigationNative from '@react-navigation/native';
import * as StripeReactNative from '@stripe/stripe-react-native';
import * as Expo from 'expo';
import * as ExpoBrightness from 'expo-brightness';
import * as ExpoCellular from 'expo-cellular';
import * as ExpoConstants from 'expo-constants';
import * as ExpoContacts from 'expo-contacts';
import { Directory, File, Paths } from 'expo-file-system';
import * as ExpoFont from 'expo-font';
import * as ExpoHaptics from 'expo-haptics';
import * as ExpoImage from 'expo-image';
import * as ExpoLinking from 'expo-linking';
import * as ExpoMailComposer from 'expo-mail-composer';
import * as ExpoNavigationBar from 'expo-navigation-bar';
import * as ExpoRouter from 'expo-router';
import * as ExpoScreenOrientation from 'expo-screen-orientation';
import * as ExpoSensors from 'expo-sensors';
import * as ExpoSplashScreen from 'expo-splash-screen';
import * as ExpoStatusBar from 'expo-status-bar';
import * as ExpoSymbols from 'expo-symbols';
import * as ExpoSystemUi from 'expo-system-ui';
import * as ExpoTaskManager from 'expo-task-manager';
import * as ExpoTrackingTransparency from 'expo-tracking-transparency';
import * as ExpoWebBrowser from 'expo-web-browser';
import * as React from 'react';
import * as ReactDom from 'react-dom';
import * as ReactJsxRuntime from 'react/jsx-runtime';
import * as ReactNative from 'react-native';
import * as ReactNativeGestureHandler from 'react-native-gesture-handler';
import * as ReactNativeReanimated from 'react-native-reanimated';
import * as ReactNativeSafeAreaContext from 'react-native-safe-area-context';
import * as ReactNativeScreens from 'react-native-screens';
import * as ReactNativeWeb from 'react-native-web';
import * as ReactNativeWorklets from 'react-native-worklets';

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

const hostExternalModules: Record<string, unknown> = {
  '@expo/vector-icons': ExpoVectorIcons,
  '@react-navigation/bottom-tabs': ReactNavigationBottomTabs,
  '@react-navigation/elements': ReactNavigationElements,
  '@react-navigation/native': ReactNavigationNative,
  '@stripe/stripe-react-native': StripeReactNative,
  expo: Expo,
  'expo-brightness': ExpoBrightness,
  'expo-cellular': ExpoCellular,
  'expo-constants': ExpoConstants,
  'expo-contacts': ExpoContacts,
  'expo-font': ExpoFont,
  'expo-haptics': ExpoHaptics,
  'expo-image': ExpoImage,
  'expo-linking': ExpoLinking,
  'expo-mail-composer': ExpoMailComposer,
  'expo-navigation-bar': ExpoNavigationBar,
  'expo-router': ExpoRouter,
  'expo-screen-orientation': ExpoScreenOrientation,
  'expo-sensors': ExpoSensors,
  'expo-splash-screen': ExpoSplashScreen,
  'expo-status-bar': ExpoStatusBar,
  'expo-symbols': ExpoSymbols,
  'expo-system-ui': ExpoSystemUi,
  'expo-task-manager': ExpoTaskManager,
  'expo-tracking-transparency': ExpoTrackingTransparency,
  'expo-web-browser': ExpoWebBrowser,
  react: React,
  'react-dom': ReactDom,
  'react/jsx-runtime': ReactJsxRuntime,
  'react-native': ReactNative,
  'react-native-gesture-handler': ReactNativeGestureHandler,
  'react-native-reanimated': ReactNativeReanimated,
  'react-native-safe-area-context': ReactNativeSafeAreaContext,
  'react-native-screens': ReactNativeScreens,
  'react-native-web': ReactNativeWeb,
  'react-native-worklets': ReactNativeWorklets,
  '@bobby/runtime': bobbyRuntime,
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

  globalObject.__BOBBY_GENERATED_EXTERNALS__ = hostExternalModules;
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
