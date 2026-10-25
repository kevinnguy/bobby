import { useEffect, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import {
  deletePlaylistItem,
  downloadPlaylistItem,
  isBobbyPlaylistAvailable,
  listPlaylistItems,
  onPlaylistProgress,
  onPlaylistStateChange,
  playPlaylistItem,
  restorePlaylistSession,
  type PlaylistItem,
} from "../../modules/bobby-playlist-ios/src/index";

type WatchlistItem = { id: string; videoId: string };

function extractYouTubeId(input: string): string | null {
  const match = input.trim().match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([A-Za-z0-9_-]{11})/);
  if (match) return match[1];
  if (/^[A-Za-z0-9_-]{11}$/.test(input.trim())) return input.trim();
  return null;
}

function isYouTubeLink(input: string): boolean {
  return extractYouTubeId(input) != null;
}

export default function PlaylistScreen() {
  const [draft, setDraft] = useState("");
  const [items, setItems] = useState<PlaylistItem[]>([]);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  const [notice, setNotice] = useState("");

  async function refresh() {
    if (!isBobbyPlaylistAvailable()) {
      setNotice("BobbyPlaylist native module is not available in this build. Run npm run ios.");
      return;
    }
    setItems(await listPlaylistItems());
  }

  useEffect(function load() {
    if (!isBobbyPlaylistAvailable()) {
      setNotice("BobbyPlaylist native module is not available in this build. Run npm run ios.");
      return undefined;
    }
    void restorePlaylistSession().then(refresh);
    const progressSub = onPlaylistProgress(function handleProgress(event) {
      setProgress(function update(current) {
        return { ...current, [event.id]: event.percentComplete };
      });
    });
    const stateSub = onPlaylistStateChange(function handleState(event) {
      if (event.state === "cached") {
        setProgress(function update(current) {
          return { ...current, [event.id]: 1 };
        });
      }
      if (event.state === "invalid") {
        setNotice("Download failed" + (event.error ? ": " + event.error : "."));
      }
      void refresh();
    });
    return function cleanup() {
      progressSub.remove();
      stateSub.remove();
    };
  }, []);

  async function add() {
    const input = draft.trim();
    if (!input) return;

    // YouTube fallback, by design: no download, save + open in YouTube.
    if (isYouTubeLink(input)) {
      const videoId = extractYouTubeId(input)!;
      setWatchlist(function append(list) {
        if (list.some(function exists(item) { return item.videoId === videoId; })) return list;
        return [{ id: String(Date.now()), videoId }, ...list];
      });
      setDraft("");
      setNotice("YouTube links are watchlist-only in this slice. Tap to watch in YouTube.");
      return;
    }

    // Direct media only: HLS (.m3u8) or a direct file/mp4 URL.
    if (!isBobbyPlaylistAvailable()) {
      setNotice("BobbyPlaylist native module is not available in this build. Run npm run ios.");
      return;
    }
    try {
      setNotice("Downloading…");
      const item = await downloadPlaylistItem(input, input, input, "video/mp4");
      setItems(function append(list) { return [item, ...list]; });
      setDraft("");
      setNotice("Download started. Progress will update from native events.");
      await refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setNotice("Download failed: " + message);
    }
  }

  return (
    <View style={styles.screen}>
      <Text style={styles.title}>Playlist</Text>
      <Text style={styles.subtitle}>
        Direct HLS/file media can be cached for offline playback in Bobby.
        YouTube links are saved to the watchlist below instead.
      </Text>

      <View style={styles.composer}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Direct media URL, or a YouTube link"
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.input}
          returnKeyType="done"
          onSubmitEditing={function submit() { void add(); }}
        />
        <Pressable onPress={function press() { void add(); }} style={styles.primaryButton}>
          <Text style={styles.primaryButtonText}>Add</Text>
        </Pressable>
      </View>

      <Text style={styles.notice}>{notice}</Text>

      <ScrollView contentContainerStyle={styles.listContent}>
        {items.map(function renderItem(item) {
          return (
            <View key={item.id} style={styles.row}>
              <View style={styles.rowMain}>
                <Text style={styles.rowTitle}>{item.name}</Text>
                <Text style={styles.rowMeta}>
                  {item.cacheState}
                  {progress[item.id] != null ? " — " + Math.round(progress[item.id] * 100) + "%" : ""}
                  {" — "}{item.mediaSrc}
                </Text>
              </View>
              <Pressable onPress={function play() { void playPlaylistItem(item.id); }}>
                <Text style={styles.actionText}>Play</Text>
              </Pressable>
              <Pressable onPress={function remove() { void deletePlaylistItem(item.id).then(refresh); }}>
                <Text style={styles.actionText}>Delete</Text>
              </Pressable>
            </View>
          );
        })}

        {watchlist.map(function renderWatch(item) {
          return (
            <View key={item.id} style={styles.row}>
              <View style={styles.rowMain}>
                <Text style={styles.rowTitle}>YouTube (watchlist only)</Text>
                <Text style={styles.rowMeta}>youtube.com/watch?v={item.videoId}</Text>
              </View>
              <Pressable
                onPress={function open() { void Linking.openURL("https://www.youtube.com/watch?v=" + item.videoId); }}
              >
                <Text style={styles.actionText}>Watch</Text>
              </Pressable>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { gap: 12, padding: 16 },
  title: { color: "#172026", fontSize: 28, fontWeight: "800" },
  subtitle: { color: "#5b6770", fontSize: 15, lineHeight: 21 },
  composer: { alignItems: "center", flexDirection: "row", gap: 8 },
  input: {
    backgroundColor: "#ffffff",
    borderColor: "#cfd7df",
    borderRadius: 8,
    borderWidth: 1,
    color: "#172026",
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 12,
  },
  primaryButton: {
    alignItems: "center",
    backgroundColor: "#0a7ea4",
    borderRadius: 8,
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  primaryButtonText: { color: "#ffffff", fontWeight: "800" },
  notice: { color: "#53606b", fontSize: 14, lineHeight: 20 },
  listContent: { gap: 8, paddingBottom: 16 },
  row: {
    alignItems: "center",
    backgroundColor: "#f7f9fb",
    borderColor: "#dbe3ea",
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: "row",
    gap: 10,
    minHeight: 56,
    paddingHorizontal: 12,
  },
  rowMain: { flex: 1, gap: 2 },
  rowTitle: { color: "#172026", fontSize: 15, fontWeight: "800" },
  rowMeta: { color: "#697782", fontSize: 12 },
  actionText: { color: "#0a7ea4", fontWeight: "700" },
});
