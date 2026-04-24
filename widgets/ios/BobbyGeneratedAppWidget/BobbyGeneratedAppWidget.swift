import AppIntents
import SwiftUI
import WidgetKit

struct BobbyGeneratedApp: AppEntity {
  static var typeDisplayRepresentation = TypeDisplayRepresentation(name: "Generated App")
  static var defaultQuery = BobbyGeneratedAppQuery()

  let id: String
  let displayName: String
  let subtitle: String

  var displayRepresentation: DisplayRepresentation {
    DisplayRepresentation(title: "\(displayName)", subtitle: "\(subtitle)")
  }

  var url: URL {
    let encodedId = id.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? id
    return URL(string: "bobby://generated-app-fullscreen?appId=\(encodedId)")!
  }
}

struct BobbyGeneratedAppQuery: EntityQuery {
  func entities(for identifiers: [BobbyGeneratedApp.ID]) async throws -> [BobbyGeneratedApp] {
    let appById = Dictionary(
      uniqueKeysWithValues: BobbyGeneratedAppCatalogStore.loadApps().map { ($0.id, $0) }
    )
    return identifiers.compactMap { appById[$0] }
  }

  func suggestedEntities() async throws -> [BobbyGeneratedApp] {
    BobbyGeneratedAppCatalogStore.loadApps()
  }

  func defaultResult() async -> BobbyGeneratedApp? {
    BobbyGeneratedAppCatalogStore.loadApps().first
  }
}

private enum BobbyGeneratedAppCatalogStore {
  private static let appGroupIdentifier = "group.com.anonymous.bobby"
  private static let catalogFileName = "mini-apps.json"

  private struct Catalog: Decodable {
    let apps: [CatalogApp]
  }

  private struct CatalogApp: Decodable {
    let id: String
    let name: String
    let description: String?
    let source: String?
  }

  static func loadApps() -> [BobbyGeneratedApp] {
    guard
      let containerUrl = FileManager.default.containerURL(
        forSecurityApplicationGroupIdentifier: appGroupIdentifier
      )
    else {
      return fallbackApps
    }

    let catalogUrl = containerUrl.appendingPathComponent(catalogFileName)
    guard
      let data = try? Data(contentsOf: catalogUrl),
      let catalog = try? JSONDecoder().decode(Catalog.self, from: data)
    else {
      return fallbackApps
    }

    let apps = catalog.apps.map { app in
      BobbyGeneratedApp(
        id: app.id,
        displayName: app.name,
        subtitle: app.description ?? app.source ?? "Mini app"
      )
    }

    return apps.isEmpty ? fallbackApps : apps
  }

  private static let fallbackApps = [
    BobbyGeneratedApp(
      id: "todo-list",
      displayName: "Todo List",
      subtitle: "A small editable task list"
    ),
    BobbyGeneratedApp(
      id: "timer-app",
      displayName: "Timer App",
      subtitle: "A small editable timer"
    )
  ]
}

struct BobbyGeneratedAppIntent: WidgetConfigurationIntent {
  static var title: LocalizedStringResource = "Generated App"
  static var description = IntentDescription("Choose which Bobby generated app this widget opens.")

  @Parameter(title: "App")
  var app: BobbyGeneratedApp?

  init() {
    app = nil
  }

  init(app: BobbyGeneratedApp?) {
    self.app = app
  }
}

private struct BobbyGeneratedAppEntry: TimelineEntry {
  let date: Date
  let app: BobbyGeneratedApp?
}

private struct BobbyGeneratedAppProvider: AppIntentTimelineProvider {
  func placeholder(in context: Context) -> BobbyGeneratedAppEntry {
    BobbyGeneratedAppEntry(date: Date(), app: nil)
  }

  func snapshot(
    for configuration: BobbyGeneratedAppIntent,
    in context: Context
  ) async -> BobbyGeneratedAppEntry {
    BobbyGeneratedAppEntry(date: Date(), app: configuration.app)
  }

  func timeline(
    for configuration: BobbyGeneratedAppIntent,
    in context: Context
  ) async -> Timeline<BobbyGeneratedAppEntry> {
    Timeline(
      entries: [BobbyGeneratedAppEntry(date: Date(), app: configuration.app)],
      policy: .never
    )
  }
}

private struct BobbyGeneratedAppWidgetView: View {
  var entry: BobbyGeneratedAppEntry

  var body: some View {
    ZStack(alignment: .topLeading) {
      LinearGradient(
        colors: [Color(red: 0.02, green: 0.28, blue: 0.35), Color(red: 0.04, green: 0.49, blue: 0.64)],
        startPoint: .topLeading,
        endPoint: .bottomTrailing
      )

      if let app = entry.app {
        selectedAppView(app)
      } else {
        emptyStateView
      }
    }
    .containerBackground(.fill.tertiary, for: .widget)
    .widgetURL(entry.app?.url)
  }

  private func selectedAppView(_ app: BobbyGeneratedApp) -> some View {
    VStack(alignment: .leading, spacing: 8) {
      Text("Bobby")
        .font(.caption.weight(.semibold))
        .foregroundStyle(.white.opacity(0.82))

      Spacer(minLength: 4)

      Text(app.displayName)
        .font(.title3.weight(.bold))
        .foregroundStyle(.white)
        .lineLimit(2)
        .minimumScaleFactor(0.78)

      Text("Tap to open")
        .font(.caption.weight(.semibold))
        .foregroundStyle(.white.opacity(0.82))
    }
    .padding()
  }

  private var emptyStateView: some View {
    VStack(alignment: .leading, spacing: 8) {
      Text("Bobby")
        .font(.caption.weight(.semibold))
        .foregroundStyle(.white.opacity(0.82))

      Spacer(minLength: 4)

      Text("Select an app")
        .font(.title3.weight(.bold))
        .foregroundStyle(.white)
        .lineLimit(2)
        .minimumScaleFactor(0.78)

      Text("Edit widget to choose one")
        .font(.caption.weight(.semibold))
        .foregroundStyle(.white.opacity(0.82))
        .lineLimit(2)
        .minimumScaleFactor(0.82)
    }
    .padding()
  }
}

struct BobbyGeneratedAppWidget: Widget {
  let kind = "BobbyGeneratedAppWidget"

  var body: some WidgetConfiguration {
    AppIntentConfiguration(
      kind: kind,
      intent: BobbyGeneratedAppIntent.self,
      provider: BobbyGeneratedAppProvider()
    ) { entry in
      BobbyGeneratedAppWidgetView(entry: entry)
    }
    .configurationDisplayName("Bobby App")
    .description("Open a generated Bobby app.")
    .supportedFamilies([.systemSmall, .systemMedium])
  }
}

@main
struct BobbyGeneratedAppWidgetBundle: WidgetBundle {
  var body: some Widget {
    BobbyGeneratedAppWidget()
  }
}
