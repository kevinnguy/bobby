// BobbyPlaylistModule.swift
// Brave-core Playlist architecture, adapted to Bobby.
// Brave: PlaylistItem (Core Data, cachedData bookmark) +
// PlaylistDownloadManager (AVAssetDownloadURLSession for HLS,
// URLSession for files, CacheState cached/inProgress/invalid).
//
// This slice uses a JSON catalog + file bookmarks instead of Core Data,
// to keep the first review slice small. See README.md open items.
//
// Scope: direct media URLs only (HLS .m3u8, direct file/mp4).
// No YouTube stream resolution is implemented here. The JS/UI layer
// must route YouTube links to a watchlist, not to downloadItem.

import AVFoundation
import AVKit
import ExpoModulesCore
import Foundation

public struct PlaylistItem: Codable {
  public var id: String
  public var name: String
  public var pageSrc: String
  public var mediaSrc: String
  public var mimeType: String
  public var duration: Double
  public var cacheState: String // "cached" | "inProgress" | "invalid"
  public var bookmarkDataBase64: String?
  public var localFileName: String?
}

public class BobbyPlaylistModule: Module {
  private var hlsSession: AVAssetDownloadURLSession?
  private var fileSession: URLSession?
  private var items: [PlaylistItem] = []
  private var hlsDelegate: BobbyPlaylistHLSDelegate?
  private var fileDelegate: BobbyPlaylistFileDelegate?

  public func definition() -> ModuleDefinition {
    Name("BobbyPlaylist")

    // Brave-style progress/state events, wired in this finished slice.
    Events("onDownloadProgress", "onDownloadStateChanged")

    AsyncFunction("restoreSession") { () in
      await self.restorePendingDownloads()
    }

    AsyncFunction("listItems") { () -> [[String: Any]] in
      await self.loadCatalog()
      return self.items.map { self.dictionary(for: $0) }
    }

    AsyncFunction("downloadItem") {
      (name: String, pageSrc: String, mediaSrc: String, mimeType: String) -> [String: Any] in
      guard let mediaURL = URL(string: mediaSrc) else {
        throw NSError(domain: "BobbyPlaylist", code: 1, userInfo: [NSLocalizedDescriptionKey: "Invalid media URL"])
      }
      // Reject YouTube watch links at the native boundary as well as in UI.
      // YouTube does not expose a direct mediaSrc here; a resolver would be
      // a separate, out-of-scope piece of work.
      let host = mediaURL.host?.lowercased() ?? ""
      if host.contains("youtube.com") || host.contains("youtu.be") {
        throw NSError(domain: "BobbyPlaylist", code: 2, userInfo: [NSLocalizedDescriptionKey: "YouTube links are watchlist-only in this slice; they are not downloaded."])
      }

      await self.loadCatalog()
      var item = PlaylistItem(
        id: UUID().uuidString,
        name: name,
        pageSrc: pageSrc,
        mediaSrc: mediaSrc,
        mimeType: mimeType,
        duration: 0,
        cacheState: "inProgress",
        bookmarkDataBase64: nil,
        localFileName: nil
      )
      self.items.append(item)
      await self.saveCatalog()

      if mediaURL.pathExtension.lowercased() == "m3u8" {
        try await self.downloadHLSAsset(mediaURL, itemId: item.id)
      } else {
        try await self.downloadFileAsset(mediaURL, itemId: item.id)
      }

      await self.loadCatalog()
      if let updated = self.items.first(where: { $0.id == item.id }) {
        item = updated
      }
      return self.dictionary(for: item)
    }

    AsyncFunction("localAssetURL") { (id: String) -> String? in
      await self.loadCatalog()
      guard let item = self.items.first(where: { $0.id == id }),
            let base64 = item.bookmarkDataBase64,
            let bookmark = Data(base64Encoded: base64) else {
        return nil
      }
      var isStale = false
      do {
        let url = try URL(resolvingBookmarkData: bookmark, bookmarkDataIsStale: &isStale)
        return isStale ? nil : url.absoluteString
      } catch {
        return nil
      }
    }

    AsyncFunction("playLocalAsset") { (id: String) in
      guard let urlString = try await self.localAssetURLValue(id: id),
            let url = URL(string: urlString) else {
        throw NSError(domain: "BobbyPlaylist", code: 3, userInfo: [NSLocalizedDescriptionKey: "No cached asset for this item."])
      }
      await MainActor.run {
        let player = AVPlayer(url: url)
        let controller = AVPlayerViewController()
        controller.player = player
        if let root = UIApplication.shared.connectedScenes
          .compactMap({ $0 as? UIWindowScene })
          .flatMap({ $0.windows })
          .first(where: { $0.isKeyWindow })?.rootViewController {
          root.present(controller, animated: true) {
            player.play()
          }
        }
      }
    }

    AsyncFunction("deleteItem") { (id: String) in
      await self.loadCatalog()
      if let item = self.items.first(where: { $0.id == id }),
         let fileName = item.localFileName,
         let dir = await Self.playlistDirectory() {
        try? FileManager.default.removeItem(at: dir.appendingPathComponent(fileName))
      }
      self.items.removeAll { $0.id == id }
      await self.saveCatalog()
    }
  }

  // MARK: - Catalog

  private static func playlistDirectory() async -> URL? {
    guard let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first else {
      return nil
    }
    let dir = base.appendingPathComponent("Playlist", isDirectory: true)
    try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
    return dir
  }

  private func catalogURL() async -> URL? {
    guard let dir = await Self.playlistDirectory() else { return nil }
    return dir.appendingPathComponent("catalog.json")
  }

  private func loadCatalog() async {
    guard let url = await catalogURL(),
          let data = try? Data(contentsOf: url),
          let decoded = try? JSONDecoder().decode([PlaylistItem].self, from: data) else {
      return
    }
    items = decoded
  }

  private func saveCatalog() async {
    guard let url = await catalogURL(),
          let data = try? JSONEncoder().encode(items) else { return }
    try? data.write(to: url)
  }

  private func dictionary(for item: PlaylistItem) -> [String: Any] {
    return [
      "id": item.id,
      "name": item.name,
      "pageSrc": item.pageSrc,
      "mediaSrc": item.mediaSrc,
      "mimeType": item.mimeType,
      "duration": item.duration,
      "cacheState": item.cacheState,
      // Resolved separately via localAssetURL(); listItems does not
      // synchronously resolve bookmarks.
      "localAssetURL": NSNull(),
    ]
  }

  private func localAssetURLValue(id: String) async throws -> String? {
    await loadCatalog()
    guard let item = items.first(where: { $0.id == id }),
          let base64 = item.bookmarkDataBase64,
          let bookmark = Data(base64Encoded: base64) else {
      return nil
    }
    var isStale = false
    let url = try URL(resolvingBookmarkData: bookmark, bookmarkDataIsStale: &isStale)
    return isStale ? nil : url.absoluteString
  }

  fileprivate func sendProgress(itemId: String, percentComplete: Double) {
    sendEvent("onDownloadProgress", ["id": itemId, "percentComplete": percentComplete])
  }

  fileprivate func sendState(itemId: String, state: String, error: String? = nil) {
    var payload: [String: Any] = ["id": itemId, "state": state]
    if let error { payload["error"] = error }
    sendEvent("onDownloadStateChanged", payload)
  }

  fileprivate func markCached(itemId: String, fileURL: URL) async {
    await loadCatalog()
    guard let index = items.firstIndex(where: { $0.id == itemId }) else { return }
    items[index].cacheState = "cached"
    items[index].localFileName = fileURL.lastPathComponent
    if let bookmark = try? fileURL.bookmarkData(options: [.minimalBookmark], includingResourceValuesForKeys: nil, relativeTo: nil) {
      items[index].bookmarkDataBase64 = bookmark.base64EncodedString()
    }
    await saveCatalog()
    sendState(itemId: itemId, state: "cached")
  }

  fileprivate func markInvalid(itemId: String, error: String? = nil) async {
    await loadCatalog()
    if let index = items.firstIndex(where: { $0.id == itemId }) {
      // Do not downgrade an item that already finished downloading;
      // didCompleteWithError can fire after a successful finish.
      guard items[index].cacheState != "cached" else { return }
      items[index].cacheState = "invalid"
      await saveCatalog()
    }
    sendState(itemId: itemId, state: "invalid", error: error)
  }

  fileprivate func markInProgress(itemId: String) async {
    await loadCatalog()
    if let index = items.firstIndex(where: { $0.id == itemId }) {
      items[index].cacheState = "inProgress"
      await saveCatalog()
    }
    sendState(itemId: itemId, state: "inProgress")
  }

  // MARK: - Downloads

  private func hlsSessionValue() -> AVAssetDownloadURLSession {
    if let session = hlsSession { return session }
    let config = URLSessionConfiguration.background(withIdentifier: "com.bobby.playlist.hls.background.session")
    let delegate = BobbyPlaylistHLSDelegate(module: self)
    hlsDelegate = delegate
    let session = AVAssetDownloadURLSession(configuration: config, assetDownloadDelegate: delegate, delegateQueue: .main)
    hlsSession = session
    return session
  }

  private func fileSessionValue() -> URLSession {
    if let session = fileSession { return session }
    let delegate = BobbyPlaylistFileDelegate(module: self)
    fileDelegate = delegate
    let session = URLSession(configuration: .default, delegate: delegate, delegateQueue: .main)
    fileSession = session
    return session
  }

  private func restorePendingDownloads() async {
    // Brave PlaylistDownloadManager.restoreSession equivalent:
    // re-associate background HLS tasks that survived app restarts.
    let session = hlsSessionValue()
    let tasks = await withCheckedContinuation { (continuation: CheckedContinuation<[URLSessionTask], Never>) in
      session.getAllTasks { tasks in continuation.resume(returning: tasks) }
    }
    await loadCatalog()
    for task in tasks {
      guard let itemId = task.taskDescription,
            task.state != .completed else { continue }
      await markInProgress(itemId: itemId)
    }
  }

  private func downloadHLSAsset(_ url: URL, itemId: String) async throws {
    let session = hlsSessionValue()
    let asset = AVURLAsset(url: url)
    guard let task = session.makeAssetDownloadTask(asset: asset, assetTitle: itemId, assetArtworkData: nil, options: nil) else {
      await markInvalid(itemId: itemId)
      throw NSError(domain: "BobbyPlaylist", code: 4, userInfo: [NSLocalizedDescriptionKey: "Could not create HLS download task."])
    }
    task.taskDescription = itemId
    task.resume()
    sendState(itemId: itemId, state: "inProgress")
    // Completion, progress, and errors are now handled by
    // BobbyPlaylistHLSDelegate below; the UI listens for
    // onDownloadProgress / onDownloadStateChanged instead of polling.
  }

  private func downloadFileAsset(_ url: URL, itemId: String) async throws {
    guard let _ = await Self.playlistDirectory() else {
      await markInvalid(itemId: itemId)
      throw NSError(domain: "BobbyPlaylist", code: 5, userInfo: [NSLocalizedDescriptionKey: "Playlist directory unavailable."])
    }
    let session = fileSessionValue()
    let task = session.downloadTask(with: url)
    task.taskDescription = itemId
    task.resume()
    sendState(itemId: itemId, state: "inProgress")
    // Completion, progress, and errors are handled by
    // BobbyPlaylistFileDelegate below.
  }
}

// HLS delegate: progress from loaded time ranges, completion from
// didFinishDownloadingTo, errors from didCompleteWithError.
// The downloaded location for an HLS asset is a directory/package;
// its bookmark is what localAssetURL resolves for AVPlayer.
private class BobbyPlaylistHLSDelegate: NSObject, AVAssetDownloadDelegate {
  weak var module: BobbyPlaylistModule?
  init(module: BobbyPlaylistModule) { self.module = module }

  func urlSession(
    _ session: URLSession,
    assetDownloadTask: AVAssetDownloadTask,
    didLoad timeRange: CMTimeRange,
    totalTimeRangesLoaded loadedTimeRanges: [NSValue],
    timeRangeExpectedToLoad: CMTimeRange
  ) {
    guard let itemId = assetDownloadTask.taskDescription else { return }
    let loaded = loadedTimeRanges.reduce(0.0) { partial, value in
      partial + CMTimeGetSeconds(value.timeRangeValue.duration)
    }
    let expected = CMTimeGetSeconds(timeRangeExpectedToLoad.duration)
    guard expected > 0 else { return }
    module?.sendProgress(itemId: itemId, percentComplete: min(1.0, loaded / expected))
  }

  func urlSession(
    _ session: URLSession,
    assetDownloadTask: AVAssetDownloadTask,
    didFinishDownloadingTo location: URL
  ) {
    guard let itemId = assetDownloadTask.taskDescription else { return }
    Task {
      await module?.markCached(itemId: itemId, fileURL: location)
    }
  }

  func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
    guard let itemId = task.taskDescription, let error else { return }
    // didFinishDownloadingTo handles success; an error here means failure.
    // Ignore cancellation-style errors that follow a successful finish.
    Task {
      await module?.markInvalid(itemId: itemId, error: error.localizedDescription)
    }
  }
}

// File delegate: progress from bytes written, completion by moving the
// temp file into Playlist with a unique name, errors via didComplete.
private class BobbyPlaylistFileDelegate: NSObject, URLSessionDownloadDelegate {
  weak var module: BobbyPlaylistModule?
  init(module: BobbyPlaylistModule) { self.module = module }

  func urlSession(
    _ session: URLSession,
    downloadTask: URLSessionDownloadTask,
    didWriteData bytesWritten: Int64,
    totalBytesWritten: Int64,
    totalBytesExpectedToWrite: Int64
  ) {
    guard let itemId = downloadTask.taskDescription, totalBytesExpectedToWrite > 0 else { return }
    module?.sendProgress(itemId: itemId, percentComplete: Double(totalBytesWritten) / Double(totalBytesExpectedToWrite))
  }

  func urlSession(_ session: URLSession, downloadTask: URLSessionDownloadTask, didFinishDownloadingTo location: URL) {
    guard let itemId = downloadTask.taskDescription,
          let originalURL = downloadTask.originalRequest?.url else { return }
    Task {
      guard let dir = await BobbyPlaylistModule.playlistDirectoryForDelegate() else {
        await module?.markInvalid(itemId: itemId, error: "Playlist directory unavailable.")
        return
      }
      let dest = dir.appendingPathComponent(UUID().uuidString + "-" + originalURL.lastPathComponent)
      do {
        try FileManager.default.moveItem(at: location, to: dest)
        await module?.markCached(itemId: itemId, fileURL: dest)
      } catch {
        await module?.markInvalid(itemId: itemId, error: error.localizedDescription)
      }
    }
  }

  func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
    guard let itemId = task.taskDescription, let error else { return }
    Task {
      await module?.markInvalid(itemId: itemId, error: error.localizedDescription)
    }
  }
}

// Delegate helper: playlistDirectory is private to the module, so expose
// a file-scoped accessor for the file delegate.
extension BobbyPlaylistModule {
  fileprivate static func playlistDirectoryForDelegate() async -> URL? {
    return await playlistDirectory()
  }
}
