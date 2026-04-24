import {
  Stack,
  router,
  useFocusEffect,
  useLocalSearchParams,
} from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useMicroMetroRenderState } from "@/lib/micro-metro-render-state";
import { bundleMiniAppProject } from "@/lib/mini-app-bundler";
import {
  getMiniAppProject,
  type MiniAppProject,
} from "@/lib/mini-app-projects";
import { isMicroMetroAvailable } from "@/modules/micro-metro-ios/src";

type ChatMessage = {
  id: string;
  role: "assistant" | "user";
  text: string;
};

const CHAT_INPUT_SAFE_AREA_EDGES = ["bottom"] as const;

function searchParamToString(
  value: string | string[] | undefined,
): string | null {
  if (Array.isArray(value)) {
    return value[0] ?? null;
  }

  return value ?? null;
}

function miniAppViewerPath(appId: string): `/mini-app-viewer?appId=${string}` {
  return `/mini-app-viewer?appId=${encodeURIComponent(appId)}`;
}

function appSettingsPath(appId: string): `/app-settings?appId=${string}` {
  return `/app-settings?appId=${encodeURIComponent(appId)}`;
}

export default function MiniAppChatScreen() {
  const params = useLocalSearchParams<{ appId?: string | string[] }>();
  const appId = searchParamToString(params.appId);
  const nativeAvailable = useMemo(() => isMicroMetroAvailable(), []);
  const { setRenderedApp } = useMicroMetroRenderState();
  const [project, setProject] = useState<MiniAppProject | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isBundling, setIsBundling] = useState(false);

  const loadProject = useCallback(() => {
    if (!appId) {
      setProject(null);
      setError("No mini-app was selected.");
      return;
    }

    const nextProject = getMiniAppProject(appId);
    setProject(nextProject);
    if (nextProject) {
      setMessages([
        {
          id: `${nextProject.id}-ready`,
          role: "assistant",
          text: "What would you like to change?",
        },
      ]);
      setError(null);
    } else {
      setError(`Could not find ${appId}.`);
    }
  }, [appId]);

  useFocusEffect(loadProject);

  const returnToMiniAppList = useCallback(() => {
    router.dismissTo("/");
  }, []);

  const openSettings = useCallback(() => {
    if (!project) {
      return;
    }

    router.push(appSettingsPath(project.id));
  }, [project]);

  const renderMiniApp = useCallback(async () => {
    if (!project || isBundling) {
      return;
    }

    if (!nativeAvailable) {
      setError("MicroMetro native module is unavailable in this build.");
      return;
    }

    setIsBundling(true);
    setError(null);

    try {
      const { response, root, savedArtifact } =
        await bundleMiniAppProject(project);
      if (!response.ok || !root) {
        const diagnostic = response.diagnostics[0];
        throw new Error(
          diagnostic
            ? `${diagnostic.code}: ${diagnostic.message}`
            : "Generated app did not render.",
        );
      }

      setRenderedApp({
        appId: project.id,
        appName: project.name,
        root,
        bundleArtifact: savedArtifact,
        renderedAt: new Date().toLocaleTimeString(),
      });
      router.push(miniAppViewerPath(project.id));
    } catch (nextError) {
      setError(
        nextError instanceof Error ? nextError.message : String(nextError),
      );
    } finally {
      setIsBundling(false);
    }
  }, [isBundling, nativeAvailable, project, setRenderedApp]);

  const sendDraft = useCallback(() => {
    const text = draft.trim();
    if (!text) {
      return;
    }

    setMessages((currentMessages) => [
      ...currentMessages,
      {
        id: `${Date.now()}`,
        role: "user",
        text,
      },
    ]);
    setDraft("");
  }, [draft]);

  return (
    <ThemedView style={styles.screen}>
      <Stack.Screen
        options={{
          title: project?.name ?? "Mini App",
          headerLeft: () => (
            <Pressable
              accessibilityLabel="Back to mini-app list"
              accessibilityRole="button"
              hitSlop={10}
              onPress={returnToMiniAppList}
              style={({ pressed }) => [
                styles.headerButton,
                pressed && styles.buttonPressed,
              ]}
            >
              <IconSymbol name="chevron.left" size={24} color="#0a7ea4" />
            </Pressable>
          ),
          headerRight: () => (
            <View style={styles.headerActions}>
              <Pressable
                accessibilityLabel="Mini-app settings"
                accessibilityRole="button"
                disabled={!project}
                hitSlop={10}
                onPress={openSettings}
                style={({ pressed }) => [
                  styles.headerButton,
                  pressed && styles.buttonPressed,
                  !project && styles.buttonDisabled,
                ]}
              >
                <IconSymbol name="gearshape.fill" size={22} color="#53606b" />
              </Pressable>
              <Pressable
                accessibilityLabel="Render mini-app"
                accessibilityRole="button"
                disabled={!project || isBundling}
                hitSlop={10}
                onPress={renderMiniApp}
                style={({ pressed }) => [
                  styles.headerButton,
                  (pressed || isBundling) && styles.buttonPressed,
                  (!project || isBundling) && styles.buttonDisabled,
                ]}
              >
                <IconSymbol name="play.fill" size={24} color="#0a7ea4" />
              </Pressable>
            </View>
          ),
        }}
      />

      <ScrollView contentContainerStyle={styles.messageList}>
        {messages.map((message) => (
          <View
            key={message.id}
            style={[
              styles.bubble,
              message.role === "user"
                ? styles.userBubble
                : styles.assistantBubble,
            ]}
          >
            <ThemedText
              style={[
                styles.bubbleText,
                message.role === "user"
                  ? styles.userBubbleText
                  : styles.assistantBubbleText,
              ]}
            >
              {message.text}
            </ThemedText>
          </View>
        ))}
        {isBundling ? (
          <View style={[styles.bubble, styles.assistantBubble]}>
            <ThemedText style={[styles.bubbleText, styles.assistantBubbleText]}>
              Rendering {project?.name ?? "mini-app"}...
            </ThemedText>
          </View>
        ) : null}
        {error ? (
          <View style={[styles.bubble, styles.errorBubble]}>
            <ThemedText style={styles.errorText}>{error}</ThemedText>
          </View>
        ) : null}
      </ScrollView>

      <SafeAreaView edges={CHAT_INPUT_SAFE_AREA_EDGES} style={styles.composer}>
        <TextInput
          autoCapitalize="sentences"
          multiline
          onChangeText={setDraft}
          placeholder="Describe a change"
          placeholderTextColor="#7b8792"
          style={styles.input}
          value={draft}
        />
        <Pressable
          accessibilityRole="button"
          disabled={!draft.trim()}
          onPress={sendDraft}
          style={({ pressed }) => [
            styles.sendButton,
            pressed && styles.buttonPressed,
            !draft.trim() && styles.buttonDisabled,
          ]}
        >
          <ThemedText style={styles.sendButtonText}>Send</ThemedText>
        </Pressable>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  headerActions: {
    alignItems: "center",
    flexDirection: "row",
    gap: 6,
  },
  headerButton: {
    alignItems: "center",
    height: 36,
    justifyContent: "center",
    width: 36,
  },
  messageList: {
    gap: 10,
    padding: 16,
    paddingBottom: 24,
  },
  bubble: {
    borderRadius: 8,
    maxWidth: "84%",
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  assistantBubble: {
    alignSelf: "flex-start",
    backgroundColor: "#eef3f6",
  },
  userBubble: {
    alignSelf: "flex-end",
    backgroundColor: "#0a7ea4",
  },
  errorBubble: {
    alignSelf: "flex-start",
    backgroundColor: "#fdecec",
  },
  bubbleText: {
    fontSize: 15,
    lineHeight: 21,
  },
  assistantBubbleText: {
    color: "#172026",
  },
  userBubbleText: {
    color: "#ffffff",
  },
  errorText: {
    color: "#9d2424",
    fontSize: 15,
    lineHeight: 21,
  },
  composer: {
    alignItems: "flex-end",
    backgroundColor: "#ffffff",
    borderTopColor: "#d0d7de",
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: 10,
    padding: 12,
  },
  input: {
    backgroundColor: "#f6f8fa",
    borderColor: "#d0d7de",
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    color: "#172026",
    flex: 1,
    fontSize: 16,
    lineHeight: 22,
    maxHeight: 112,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  sendButton: {
    alignItems: "center",
    backgroundColor: "#0a7ea4",
    borderRadius: 8,
    height: 44,
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  sendButtonText: {
    color: "#ffffff",
    fontWeight: "700",
  },
  buttonPressed: {
    opacity: 0.72,
  },
  buttonDisabled: {
    opacity: 0.42,
  },
});
