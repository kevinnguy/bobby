# BobbyPlaylist — first native slice (committed on bobby-playlist-slice)

Purpose: Brave-core Playlist architecture, adapted to Bobby's Expo app.
This slice is committed on branch bobby-playlist-slice, second commit 9e68087719e9b4ae88617e7ed6afb16e481389a2. It has not been pushed to main.

## Brave -> Bobby mapping

- Brave `PlaylistItem` (Core Data, `cachedData` bookmark) ->
  `PlaylistItem` Codable struct in `BobbyPlaylistModule.swift`, stored as
  JSON in Application Support/Playlist/catalog.json, plus a file bookmark
  for the downloaded asset.
- Brave `PlaylistDownloadManager` (AVAssetDownloadURLSession for HLS,
  URLSession for files, CacheState cached/inProgress/invalid) ->
  `BobbyPlaylistModule` download functions below, same three states,
  same Application Support/Playlist directory.
- Brave `PlaylistManager.download(item)` / `localAsset(for:)` ->
  `downloadItem` / `localAssetURL` / `playLocalAsset` in the module.
- Brave page-JS media detection ->
  NOT included in this slice. Bobby has no WebView/browser screen.
  This slice takes an explicit direct media URL (HLS .m3u8 or direct
  file/mp4) from the user.

## YouTube fallback (explicit, by design)

A YouTube watch / youtu.be / Shorts link does NOT go through
`downloadItem`. The UI in `app/(tabs)/playlist.tsx` detects it and
saves it to a watchlist, opening it in YouTube via Linking.
No YouTube stream resolver is included, and no YouTube media is
downloaded by this slice.

## To integrate into Bobby (after review)

1. Copy `modules/bobby-playlist-ios/` into the repo.
2. Add the module to the app's dependencies / Expo autolinking
   (mirroring `@bobby/micro-metro-ios` in `modules/micro-metro-ios/package.json`).
3. Add a playlist tab/screen from `app/(tabs)/playlist.tsx`.
4. Run `npm run ios` — this is a native change, a Metro refresh is not enough.
5. Test first with a direct HLS sample and a direct mp4 you own or
   have rights to download, not with a YouTube link.

## Finished after the first commit

The first commit (branch `bobby-playlist-slice`, commit
`001652538c6c1401cd879ee8b9dc18a2b2ed2fc6`) was the draft slice.
HLS completion and progress wiring, finished locally after that
commit and not yet pushed, are:

- HLS: `AVAssetDownloadDelegate` progress from loaded time ranges,
  completion in `didFinishDownloadingTo` (bookmarking the downloaded
  asset location), errors in `didCompleteWithError`.
- Files: a `URLSessionDownloadDelegate` with byte progress, temp-file
  move into Playlist on completion, and error handling.
- Session restoration: `restoreSession` re-associates background HLS
  tasks via `getAllTasks`, as Brave does in
  `PlaylistDownloadManager.restoreSession`.
- Events: native `onDownloadProgress` / `onDownloadStateChanged`,
  exposed in the JS bridge via `EventEmitter` and consumed by the
  playlist screen (per-item percent, cached/invalid updates).
- Guard: an error callback after a successful finish does not
  downgrade a `cached` item to `invalid`.

## Open items for review

- Playback is via a native AVPlayerViewController presented by the
  module (`playLocalAsset`), because Bobby's host externals have no
  video player package. If you prefer expo-video, that is a separate
  dependency + host-externals regeneration step.
- No Core Data in this slice; JSON + bookmarks are simpler to review
  and to migrate. Say if you want Core Data exactly like Brave.
- This finished wiring has not been Xcode-compiled here; it needs
  `npm run ios` in a dev build to verify, especially the
  AVAssetDownloadDelegate callbacks and Expo Events wiring.
