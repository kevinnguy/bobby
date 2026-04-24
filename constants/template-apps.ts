export type TemplateApp = {
  id: string;
  name: string;
  description: string;
  entryFile: string;
  files: Record<string, string>;
  devOnly?: boolean;
};

export type MiniAppCreateTemplate = {
  id: string;
  name: string;
  description: string;
  preview: string;
  entryFile: string;
  defaultName: (index: number) => string;
  createFiles: (appName: string) => Record<string, string>;
};

const ALL_TEMPLATE_APPS: TemplateApp[] = [
  {
    id: 'todo-list',
    name: 'Todo List',
    description: 'A small editable task list with local component and JSON seed data.',
    entryFile: 'index.tsx',
    files: {
      'index.tsx': `import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { TodoItem } from "./TodoItem";
import initialTodos from "./seed.json";

type Todo = {
  id: string;
  title: string;
  completed: boolean;
};

export default function TodoListApp() {
  const [draft, setDraft] = useState("");
  const [todos, setTodos] = useState<Todo[]>(function createInitialTodos() {
    return initialTodos.map(function withStableShape(todo): Todo {
      return {
        id: todo.id,
        title: todo.title,
        completed: todo.completed
      };
    });
  });

  const remainingCount = useMemo(
    function countRemaining() {
      return todos.filter(function isOpen(todo) {
        return !todo.completed;
      }).length;
    },
    [todos]
  );

  function addTodo() {
    const title = draft.trim();
    if (!title) {
      return;
    }

    setTodos(function appendTodo(items): Todo[] {
      return [
        {
          id: String(Date.now()),
          title,
          completed: false
        },
        ...items
      ];
    });
    setDraft("");
  }

  function toggleTodo(id: string) {
    setTodos(function toggle(items): Todo[] {
      return items.map(function update(todo): Todo {
        if (todo.id !== id) {
          return todo;
        }
        return {
          ...todo,
          completed: !todo.completed
        };
      });
    });
  }

  function clearCompleted() {
    setTodos(function keepOpen(items): Todo[] {
      return items.filter(function isOpen(todo) {
        return !todo.completed;
      });
    });
  }

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.title}>Todo List</Text>
        <Text style={styles.subtitle}>{remainingCount} open tasks</Text>
      </View>

      <View style={styles.composer}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Add a task"
          style={styles.input}
          returnKeyType="done"
          onSubmitEditing={addTodo}
        />
        <Pressable onPress={addTodo} style={styles.primaryButton}>
          <Text style={styles.primaryButtonText}>Add</Text>
        </Pressable>
      </View>

      <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
        {todos.map(function renderTodo(todo) {
          return <TodoItem key={todo.id} item={todo} onToggle={toggleTodo} />;
        })}
      </ScrollView>

      <Pressable onPress={clearCompleted} style={styles.secondaryButton}>
        <Text style={styles.secondaryButtonText}>Clear completed</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    gap: 14,
    padding: 16
  },
  header: {
    gap: 4
  },
  title: {
    color: "#172026",
    fontSize: 28,
    fontWeight: "800"
  },
  subtitle: {
    color: "#5b6770",
    fontSize: 15
  },
  composer: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8
  },
  input: {
    backgroundColor: "#ffffff",
    borderColor: "#cfd7df",
    borderRadius: 8,
    borderWidth: 1,
    color: "#172026",
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 12
  },
  primaryButton: {
    alignItems: "center",
    backgroundColor: "#0a7ea4",
    borderRadius: 8,
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 16
  },
  primaryButtonText: {
    color: "#ffffff",
    fontWeight: "800"
  },
  list: {
    maxHeight: 260
  },
  listContent: {
    gap: 8
  },
  secondaryButton: {
    alignItems: "center",
    borderColor: "#0a7ea4",
    borderRadius: 8,
    borderWidth: 1,
    minHeight: 40,
    justifyContent: "center"
  },
  secondaryButtonText: {
    color: "#0a7ea4",
    fontWeight: "700"
  }
});
`,
      'TodoItem.tsx': `import { Pressable, StyleSheet, Text, View } from "react-native";

type TodoItemData = {
  id: string;
  title: string;
  completed: boolean;
};

type TodoItemProps = {
  item: TodoItemData;
  onToggle: (id: string) => void;
};

export function TodoItem({ item, onToggle }: TodoItemProps) {
  return (
    <Pressable onPress={function handlePress() { onToggle(item.id); }} style={styles.row}>
      <View style={[styles.checkbox, item.completed && styles.checkboxDone]}>
        <Text style={styles.checkmark}>{item.completed ? "x" : ""}</Text>
      </View>
      <Text style={[styles.title, item.completed && styles.titleDone]}>{item.title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: "center",
    backgroundColor: "#f7f9fb",
    borderColor: "#dbe3ea",
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: "row",
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 12
  },
  checkbox: {
    alignItems: "center",
    borderColor: "#8a98a6",
    borderRadius: 6,
    borderWidth: 1,
    height: 24,
    justifyContent: "center",
    width: 24
  },
  checkboxDone: {
    backgroundColor: "#2f7d32",
    borderColor: "#2f7d32"
  },
  checkmark: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "800"
  },
  title: {
    color: "#172026",
    flex: 1,
    fontSize: 16
  },
  titleDone: {
    color: "#7d8790",
    textDecorationLine: "line-through"
  }
});
`,
      'seed.json': `[
  {
    "id": "write-plan",
    "title": "Review the generated app plan",
    "completed": true
  },
  {
    "id": "compile",
    "title": "Compile with Micro Metro",
    "completed": false
  },
  {
    "id": "render",
    "title": "Render inside Bobby",
    "completed": false
  }
]
`,
    },
  },
  {
    id: 'timer-app',
    name: 'Timer App',
    description: 'A compact stopwatch with split capture and a shared button component.',
    entryFile: 'index.tsx',
    files: {
      'index.tsx': `import { useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { TimerButton } from "./TimerButton";

function formatTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0");
}

export default function TimerApp() {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [splits, setSplits] = useState<string[]>([]);

  useEffect(
    function tickWhileRunning() {
      if (!isRunning) {
        return undefined;
      }

      const timerId = setInterval(function tick() {
        setElapsedSeconds(function addSecond(value): number {
          return value + 1;
        });
      }, 1000);

      return function cleanup() {
        clearInterval(timerId);
      };
    },
    [isRunning]
  );

  const displayTime = useMemo(
    function memoizeDisplayTime() {
      return formatTime(elapsedSeconds);
    },
    [elapsedSeconds]
  );

  function captureSplit() {
    setSplits(function addSplit(items): string[] {
      return [displayTime, ...items].slice(0, 5);
    });
  }

  function reset() {
    setIsRunning(false);
    setElapsedSeconds(0);
    setSplits([]);
  }

  return (
    <View style={styles.screen}>
      <View style={styles.panel}>
        <Text style={styles.label}>{isRunning ? "Running" : "Ready"}</Text>
        <Text style={styles.time}>{displayTime}</Text>
      </View>

      <View style={styles.controls}>
        <TimerButton title={isRunning ? "Pause" : "Start"} tone="primary" onPress={function toggle() { setIsRunning(!isRunning); }} />
        <TimerButton title="Split" tone="neutral" onPress={captureSplit} />
        <TimerButton title="Reset" tone="danger" onPress={reset} />
      </View>

      <ScrollView style={styles.splits} contentContainerStyle={styles.splitContent}>
        {splits.length === 0 ? <Text style={styles.empty}>No splits captured</Text> : null}
        {splits.map(function renderSplit(split, index) {
          return (
            <View key={String(index) + split} style={styles.splitRow}>
              <Text style={styles.splitLabel}>Split {splits.length - index}</Text>
              <Text style={styles.splitTime}>{split}</Text>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    gap: 16,
    padding: 16
  },
  panel: {
    alignItems: "center",
    backgroundColor: "#172026",
    borderRadius: 8,
    gap: 8,
    paddingVertical: 22
  },
  label: {
    color: "#a9d8e8",
    fontSize: 14,
    fontWeight: "700",
    textTransform: "uppercase"
  },
  time: {
    color: "#ffffff",
    fontSize: 52,
    fontWeight: "800"
  },
  controls: {
    flexDirection: "row",
    gap: 8
  },
  splits: {
    maxHeight: 220
  },
  splitContent: {
    gap: 8
  },
  splitRow: {
    alignItems: "center",
    backgroundColor: "#f7f9fb",
    borderColor: "#dbe3ea",
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 44,
    paddingHorizontal: 12
  },
  splitLabel: {
    color: "#53606b",
    fontWeight: "700"
  },
  splitTime: {
    color: "#172026",
    fontSize: 18,
    fontWeight: "800"
  },
  empty: {
    color: "#697782",
    textAlign: "center"
  }
});
`,
      'TimerButton.tsx': `import { Pressable, StyleSheet, Text } from "react-native";

type TimerButtonTone = "primary" | "neutral" | "danger";

type TimerButtonProps = {
  title: string;
  tone: TimerButtonTone;
  onPress: () => void;
};

export function TimerButton({ title, tone, onPress }: TimerButtonProps) {
  const toneStyle = tone === "primary" ? styles.primary : tone === "danger" ? styles.danger : styles.neutral;

  return (
    <Pressable onPress={onPress} style={[styles.button, toneStyle]}>
      <Text style={styles.text}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: "center",
    borderRadius: 8,
    flex: 1,
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: 10
  },
  primary: {
    backgroundColor: "#0a7ea4"
  },
  neutral: {
    backgroundColor: "#53606b"
  },
  danger: {
    backgroundColor: "#a43d2f"
  },
  text: {
    color: "#ffffff",
    fontWeight: "800"
  }
});
`,
    },
  },
  {
    id: 'native-module-lab',
    name: 'Native Module Lab',
    description: 'A simple native-module smoke test that calls expo-haptics from a mini-app.',
    devOnly: true,
    entryFile: 'index.tsx',
    files: {
      'index.tsx': `import { useState } from "react";
import * as Haptics from "expo-haptics";
import { Pressable, StyleSheet, Text, View } from "react-native";

type FeedbackTone = "selection" | "medium" | "success";

function labelForTone(tone: FeedbackTone): string {
  if (tone === "selection") {
    return "Selection";
  }
  if (tone === "success") {
    return "Success";
  }
  return "Medium impact";
}

export default function NativeModuleLab() {
  const [isCalling, setIsCalling] = useState(false);
  const [lastFeedback, setLastFeedback] = useState("No native module call yet.");

  async function triggerFeedback(tone: FeedbackTone) {
    setIsCalling(true);
    setLastFeedback("Calling " + labelForTone(tone) + "...");

    try {
      if (tone === "selection") {
        await Haptics.selectionAsync();
      } else if (tone === "success") {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }

      setLastFeedback(labelForTone(tone) + " completed through expo-haptics.");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setLastFeedback("Haptics failed: " + message);
    } finally {
      setIsCalling(false);
    }
  }

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>Native module test</Text>
        <Text style={styles.title}>Expo Haptics</Text>
        <Text style={styles.subtitle}>
          These buttons call a native module exported by the Bobby host app.
        </Text>
      </View>

      <View style={styles.controls}>
        <Pressable
          disabled={isCalling}
          onPress={function handleSelection() { void triggerFeedback("selection"); }}
          style={[styles.button, isCalling && styles.buttonDisabled]}>
          <Text style={styles.buttonText}>Selection</Text>
        </Pressable>
        <Pressable
          disabled={isCalling}
          onPress={function handleImpact() { void triggerFeedback("medium"); }}
          style={[styles.button, styles.buttonSecondary, isCalling && styles.buttonDisabled]}>
          <Text style={styles.buttonText}>Impact</Text>
        </Pressable>
        <Pressable
          disabled={isCalling}
          onPress={function handleSuccess() { void triggerFeedback("success"); }}
          style={[styles.button, styles.buttonSuccess, isCalling && styles.buttonDisabled]}>
          <Text style={styles.buttonText}>Success</Text>
        </Pressable>
      </View>

      <View style={styles.statusPanel}>
        <Text style={styles.statusLabel}>Last call</Text>
        <Text style={styles.statusText}>{lastFeedback}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    gap: 16,
    padding: 16
  },
  header: {
    backgroundColor: "#172026",
    borderRadius: 8,
    gap: 8,
    padding: 18
  },
  eyebrow: {
    color: "#9bd8ea",
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase"
  },
  title: {
    color: "#ffffff",
    fontSize: 30,
    fontWeight: "800"
  },
  subtitle: {
    color: "#d9e8ee",
    fontSize: 15,
    lineHeight: 21
  },
  controls: {
    gap: 10
  },
  button: {
    alignItems: "center",
    backgroundColor: "#0a7ea4",
    borderRadius: 8,
    minHeight: 48,
    justifyContent: "center",
    paddingHorizontal: 16
  },
  buttonSecondary: {
    backgroundColor: "#53606b"
  },
  buttonSuccess: {
    backgroundColor: "#2f7d32"
  },
  buttonDisabled: {
    opacity: 0.55
  },
  buttonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "800"
  },
  statusPanel: {
    backgroundColor: "#f7f9fb",
    borderColor: "#dbe3ea",
    borderRadius: 8,
    borderWidth: 1,
    gap: 6,
    padding: 14
  },
  statusLabel: {
    color: "#53606b",
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase"
  },
  statusText: {
    color: "#172026",
    fontSize: 16,
    lineHeight: 22
  }
});
`,
    },
  },
];

const INCLUDE_DEV_TEMPLATE_APPS = typeof __DEV__ !== 'undefined' && __DEV__;

export const TEMPLATE_APPS: TemplateApp[] = ALL_TEMPLATE_APPS.filter(
  (template) => !template.devOnly || INCLUDE_DEV_TEMPLATE_APPS
);

const DEV_ONLY_TEMPLATE_APP_IDS = new Set(
  ALL_TEMPLATE_APPS.filter((template) => template.devOnly).map((template) => template.id)
);

export function isDevOnlyTemplateAppId(appId: string): boolean {
  return DEV_ONLY_TEMPLATE_APP_IDS.has(appId);
}

function createStarterFiles(appName: string): Record<string, string> {
  return {
    'index.tsx': `import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function MiniApp() {
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.screen}>
        <Text style={styles.title}>${appName}</Text>
        <Text style={styles.subtitle}>Ready to edit.</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: "#f6f8fa",
    flex: 1
  },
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
    fontWeight: "800",
    textAlign: "center"
  },
  subtitle: {
    color: "#53606b",
    fontSize: 16,
    textAlign: "center"
  }
});
`,
  };
}

function createBoilerplateFiles(appName: string): Record<string, string> {
  return {
    'index.tsx': `import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ActionRow } from "./ActionRow";
import { MetricCard } from "./MetricCard";
import projectData from "./project-data.json";
import { palette, spacing } from "./theme";

type Action = {
  id: string;
  title: string;
  owner: string;
  due: string;
  priority: string;
};

type CompletedActions = Record<string, boolean>;

export default function BoilerplateApp() {
  const [query, setQuery] = useState("");
  const [completedActions, setCompletedActions] = useState<CompletedActions>({});

  const visibleActions = useMemo(
    function filterActions(): Action[] {
      const normalizedQuery = query.trim().toLowerCase();
      if (!normalizedQuery) {
        return projectData.actions;
      }

      return projectData.actions.filter(function matchesAction(action: Action) {
        return (
          action.title.toLowerCase().includes(normalizedQuery) ||
          action.owner.toLowerCase().includes(normalizedQuery)
        );
      });
    },
    [query]
  );

  const completedCount = Object.values(completedActions).filter(Boolean).length;

  function toggleAction(id: string) {
    setCompletedActions(function update(current): CompletedActions {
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
    <SafeAreaView style={styles.safeArea}>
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: palette.background,
    flex: 1
  },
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
    'MetricCard.tsx': `import { StyleSheet, Text, View } from "react-native";
import { palette } from "./theme";

type Metric = {
  label: string;
  value: string;
};

type MetricCardProps = {
  metric: Metric;
};

export function MetricCard({ metric }: MetricCardProps) {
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
    'ActionRow.tsx': `import { Pressable, StyleSheet, Text, View } from "react-native";
import { palette } from "./theme";

type Action = {
  id: string;
  title: string;
  owner: string;
  due: string;
  priority: string;
};

type ActionRowProps = {
  action: Action;
  completed: boolean;
  onToggle: (id: string) => void;
};

export function ActionRow({ action, completed, onToggle }: ActionRowProps) {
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
    'theme.ts': `export const palette = {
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
    description: 'A minimal editable app with a safe-area root and centered content.',
    preview: 'Single screen with safe-area layout, stable flex sizing, and centered title.',
    entryFile: 'index.tsx',
    defaultName: (index) => `Mini App ${index}`,
    createFiles: createStarterFiles,
  },
  {
    id: 'boilerplate',
    name: 'Boilerplate App',
    description: 'A complete dashboard example with components, data, state, and theme files.',
    preview: 'Dashboard shell with metrics, search, action rows, JSON imports, and shared styling.',
    entryFile: 'index.tsx',
    defaultName: (index) => `Boilerplate App ${index}`,
    createFiles: createBoilerplateFiles,
  },
];

export function templateAppManifest(template: TemplateApp): string {
  return `${JSON.stringify(
    {
      id: template.id,
      name: template.name,
      description: template.description,
      entryFile: template.entryFile,
      files: Object.keys(template.files),
    },
    null,
    2
  )}\n`;
}
