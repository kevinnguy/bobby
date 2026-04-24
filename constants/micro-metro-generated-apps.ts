export type MicroMetroGeneratedAppTemplate = {
  id: string;
  name: string;
  description: string;
  entryFile: string;
  files: Record<string, string>;
};

export const MICRO_METRO_GENERATED_APPS: MicroMetroGeneratedAppTemplate[] = [
  {
    id: 'todo-list',
    name: 'Todo List',
    description: 'A small editable task list with local component and JSON seed data.',
    entryFile: 'index.jsx',
    files: {
      'index.jsx': `import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { TodoItem } from "./TodoItem";
import initialTodos from "./seed.json";

export default function TodoListApp() {
  const [draft, setDraft] = useState("");
  const [todos, setTodos] = useState(function createInitialTodos() {
    return initialTodos.map(function withStableShape(todo) {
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

    setTodos(function appendTodo(items) {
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

  function toggleTodo(id) {
    setTodos(function toggle(items) {
      return items.map(function update(todo) {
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
    setTodos(function keepOpen(items) {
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
      'TodoItem.jsx': `import { Pressable, StyleSheet, Text, View } from "react-native";

export function TodoItem({ item, onToggle }) {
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
    entryFile: 'index.jsx',
    files: {
      'index.jsx': `import { useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { TimerButton } from "./TimerButton";

function formatTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0");
}

export default function TimerApp() {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [splits, setSplits] = useState([]);

  useEffect(
    function tickWhileRunning() {
      if (!isRunning) {
        return undefined;
      }

      const timerId = setInterval(function tick() {
        setElapsedSeconds(function addSecond(value) {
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
    setSplits(function addSplit(items) {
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
      'TimerButton.jsx': `import { Pressable, StyleSheet, Text } from "react-native";

export function TimerButton({ title, tone, onPress }) {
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
];

export function generatedAppManifest(template: MicroMetroGeneratedAppTemplate): string {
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
