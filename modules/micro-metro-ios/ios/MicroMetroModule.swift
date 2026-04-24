import Foundation
import ExpoModulesCore

public final class MicroMetroModule: Module {
  public func definition() -> ModuleDefinition {
    Name("MicroMetro")

    AsyncFunction("bundleProject") { (projectRoot: String, entryFile: String?) -> [String: Any] in
      let response = try MicroMetroBridge.bundleProject(projectRoot, entryFile: entryFile)
      guard let result = response as? [String: Any] else {
        throw Exception(name: "MicroMetroInvalidResponse", description: "micro_metro returned an invalid response")
      }

      return result
    }
  }
}
