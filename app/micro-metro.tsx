import { Directory, File, Paths } from 'expo-file-system';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import {
  bundleProject,
  isMicroMetroAvailable,
  type MicroMetroBundleResponse,
} from '@/modules/micro-metro-ios/src';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { IconSymbol } from '@/components/ui/icon-symbol';

const INDEX_SOURCE = `import React from "react";
import { View, Text } from "react-native";
import { Greeting } from "./Greeting";

export default function App() {
  return (
    <View>
      <Text>Bobby generated app</Text>
      <Greeting name="Micro Metro" />
    </View>
  );
}
`;

const GREETING_SOURCE = `import React from "react";
import { Text } from "react-native";

type GreetingProps = {
  name: string;
};

export function Greeting({ name }: GreetingProps) {
  return <Text>Hello from {name}</Text>;
}
`;

function toNativePath(uri: string): string {
  return decodeURIComponent(uri.replace(/^file:\/\//, ''));
}

function writeTextFile(directory: Directory, name: string, contents: string): void {
  const file = new File(directory, name);
  file.create({ overwrite: true });
  file.write(contents);
}

function writeFixtureProject(): Directory {
  const fixtureRoot = new Directory(Paths.document, 'generated-apps', 'micro-metro-fixture');
  fixtureRoot.create({ idempotent: true, intermediates: true });

  writeTextFile(fixtureRoot, 'index.tsx', INDEX_SOURCE);
  writeTextFile(fixtureRoot, 'Greeting.tsx', GREETING_SOURCE);

  return fixtureRoot;
}

export default function MicroMetroScreen() {
  const nativeAvailable = useMemo(() => isMicroMetroAvailable(), []);
  const [isBundling, setIsBundling] = useState(false);
  const [projectRoot, setProjectRoot] = useState<string | null>(null);
  const [response, setResponse] = useState<MicroMetroBundleResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runBundle = async () => {
    setIsBundling(true);
    setError(null);
    setResponse(null);

    try {
      const fixtureRoot = writeFixtureProject();
      const nativeProjectRoot = toNativePath(fixtureRoot.uri);
      setProjectRoot(nativeProjectRoot);

      const bundleResponse = await bundleProject(nativeProjectRoot, 'index.tsx');
      setResponse(bundleResponse);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : String(nextError));
    } finally {
      setIsBundling(false);
    }
  };

  const bundlePreview = response?.code?.slice(0, 600).trim();

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <ThemedView style={styles.header}>
        <ThemedText type="title">Micro Metro</ThemedText>
        <ThemedText>
          Native module: {nativeAvailable ? 'available' : 'not available in this build'}
        </ThemedText>
      </ThemedView>

      <Pressable
        accessibilityRole="button"
        disabled={isBundling}
        onPress={runBundle}
        style={({ pressed }) => [
          styles.button,
          (pressed || isBundling) && styles.buttonPressed,
          isBundling && styles.buttonDisabled,
        ]}>
        <IconSymbol name="play.fill" size={20} color="#ffffff" />
        <ThemedText style={styles.buttonText}>
          {isBundling ? 'Bundling...' : 'Bundle fixture'}
        </ThemedText>
      </Pressable>

      {projectRoot ? (
        <ThemedView style={styles.section}>
          <ThemedText type="defaultSemiBold">Project root</ThemedText>
          <ThemedText style={styles.mono}>{projectRoot}</ThemedText>
        </ThemedView>
      ) : null}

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
  button: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#0a7ea4',
    borderRadius: 8,
    flexDirection: 'row',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 16,
  },
  buttonPressed: {
    opacity: 0.82,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#ffffff',
    fontWeight: '700',
  },
  section: {
    borderColor: '#d0d7de',
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 8,
    padding: 12,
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
