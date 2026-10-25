// JS bridge for the BobbyPlaylist native module.
// Mirrors the pattern in modules/micro-metro-ios/src/index.ts:
// use requireOptionalNativeModule so the app degrades gracefully
// when the native module is not in a dev-client build.

import { EventEmitter, requireOptionalNativeModule } from "expo-modules-core";

export type PlaylistCacheState = "cached" | "inProgress" | "invalid";

export type PlaylistItem = {
  id: string;
  name: string;
  pageSrc: string;
  mediaSrc: string;
  mimeType: string;
  duration: number;
  cacheState: PlaylistCacheState;
  localAssetURL: string | null;
};

export type PlaylistProgressEvent = {
  id: string;
  percentComplete: number;
};

export type PlaylistStateEvent = {
  id: string;
  state: PlaylistCacheState;
  error?: string;
};

type BobbyPlaylistNativeModule = {
  listItems(): Promise<PlaylistItem[]>;
  restoreSession(): Promise<void>;
  downloadItem(
    name: string,
    pageSrc: string,
    mediaSrc: string,
    mimeType: string
  ): Promise<PlaylistItem>;
  localAssetURL(id: string): Promise<string | null>;
  playLocalAsset(id: string): Promise<void>;
  deleteItem(id: string): Promise<void>;
};

const nativeModule =
  requireOptionalNativeModule<BobbyPlaylistNativeModule>("BobbyPlaylist");

export function isBobbyPlaylistAvailable(): boolean {
  return nativeModule != null;
}

function requireBobbyPlaylist(): BobbyPlaylistNativeModule {
  if (nativeModule == null) {
    throw new Error(
      "BobbyPlaylist native module is unavailable. Build and run a custom iOS dev client with npm run ios."
    );
  }
  return nativeModule;
}

export function listPlaylistItems(): Promise<PlaylistItem[]> {
  return requireBobbyPlaylist().listItems();
}

export function restorePlaylistSession(): Promise<void> {
  return requireBobbyPlaylist().restoreSession();
}

const playlistEmitter =
  nativeModule == null ? null : new EventEmitter(nativeModule);

export function onPlaylistProgress(
  listener: (event: PlaylistProgressEvent) => void
) {
  if (playlistEmitter == null) {
    throw new Error(
      "BobbyPlaylist native module is unavailable. Build and run a custom iOS dev client with npm run ios."
    );
  }
  return playlistEmitter.addListener("onDownloadProgress", listener);
}

export function onPlaylistStateChange(
  listener: (event: PlaylistStateEvent) => void
) {
  if (playlistEmitter == null) {
    throw new Error(
      "BobbyPlaylist native module is unavailable. Build and run a custom iOS dev client with npm run ios."
    );
  }
  return playlistEmitter.addListener("onDownloadStateChanged", listener);
}

export function downloadPlaylistItem(
  name: string,
  pageSrc: string,
  mediaSrc: string,
  mimeType: string
): Promise<PlaylistItem> {
  return requireBobbyPlaylist().downloadItem(name, pageSrc, mediaSrc, mimeType);
}

export function getLocalAssetURL(id: string): Promise<string | null> {
  return requireBobbyPlaylist().localAssetURL(id);
}

export function playPlaylistItem(id: string): Promise<void> {
  return requireBobbyPlaylist().playLocalAsset(id);
}

export function deletePlaylistItem(id: string): Promise<void> {
  return requireBobbyPlaylist().deleteItem(id);
}

export default nativeModule;
