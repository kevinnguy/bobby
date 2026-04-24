import Foundation
import ExpoModulesCore
#if canImport(WidgetKit)
import WidgetKit
#endif

public final class MicroMetroModule: Module {
  public func definition() -> ModuleDefinition {
    Name("MicroMetro")

    AsyncFunction("bundleProject") { (projectRoot: String, entryFile: String?, externalModules: [String]?) -> [String: Any] in
      let response = try MicroMetroBridge.bundleProject(
        projectRoot,
        entryFile: entryFile,
        externalModules: externalModules
      )
      guard let result = response as? [String: Any] else {
        throw Exception(name: "MicroMetroInvalidResponse", description: "micro_metro returned an invalid response")
      }

      return result
    }

    AsyncFunction("reloadGeneratedAppWidgets") {
      #if canImport(WidgetKit)
      if #available(iOS 14.0, *) {
        WidgetCenter.shared.reloadTimelines(ofKind: "BobbyGeneratedAppWidget")
      }
      #endif
    }
  }
}
