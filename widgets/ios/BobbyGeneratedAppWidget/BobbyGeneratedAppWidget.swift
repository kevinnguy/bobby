import AppIntents
import SwiftUI
import WidgetKit

enum BobbyGeneratedApp: String, AppEnum {
  case todoList = "todo-list"
  case timerApp = "timer-app"

  static var typeDisplayRepresentation = TypeDisplayRepresentation(name: "Generated App")

  static var caseDisplayRepresentations: [BobbyGeneratedApp: DisplayRepresentation] = [
    .todoList: DisplayRepresentation(title: "Todo List", subtitle: "Open the Todo List app"),
    .timerApp: DisplayRepresentation(title: "Timer App", subtitle: "Open the Timer app")
  ]

  var displayName: String {
    switch self {
    case .todoList:
      return "Todo List"
    case .timerApp:
      return "Timer App"
    }
  }

  var subtitle: String {
    switch self {
    case .todoList:
      return "Tasks"
    case .timerApp:
      return "Timer"
    }
  }

  var url: URL {
    URL(string: "bobby://generated-app-fullscreen?appId=\(rawValue)")!
  }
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
