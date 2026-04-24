use std::path::PathBuf;

use micro_metro::{
    GraphConfig, GraphDependencyTarget, MicroMetroError, Project, ResolveConfig, ResolvedImport,
    SourceResolver,
};

fn fixture_path(parts: &[&str]) -> PathBuf {
    let mut path = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    for part in parts {
        path.push(part);
    }
    path
}

#[test]
fn builds_graph_for_local_component_app() {
    let root = fixture_path(&["tests", "fixtures", "local_component_app"]);
    let project = Project::new(root);
    let graph = project
        .build_graph("index.tsx", GraphConfig::default())
        .expect("graph should build");

    assert_eq!(graph.modules.len(), 2);
    assert!(graph
        .modules
        .iter()
        .any(|module| module.path.ends_with("Greeting.tsx")));
    assert!(graph
        .externals
        .iter()
        .any(|external| external == "react-native"));
    assert!(graph
        .externals
        .iter()
        .any(|external| external == "react/jsx-runtime"));
}

#[test]
fn builds_graph_with_relative_project_root() {
    let project = Project::new("tests/fixtures/local_component_app");
    let graph = project
        .build_graph("index.tsx", GraphConfig::default())
        .expect("graph should build");

    assert_eq!(graph.modules.len(), 2);
}

#[test]
fn prefers_ios_platform_extension() {
    let root = fixture_path(&["tests", "fixtures", "platform_app"]);
    let project = Project::new(root);
    let graph = project
        .build_graph("index.tsx", GraphConfig::default())
        .expect("graph should build");

    assert!(graph
        .modules
        .iter()
        .any(|module| module.path.ends_with("Thing.ios.tsx")));
    assert!(!graph
        .modules
        .iter()
        .any(|module| module.path.ends_with("Thing.tsx")));
}

#[test]
fn resolves_directory_index_modules() {
    let root = fixture_path(&["tests", "fixtures", "directory_index_app"]);
    let project = Project::new(root);
    let graph = project
        .build_graph("index.tsx", GraphConfig::default())
        .expect("graph should build");

    assert!(graph
        .modules
        .iter()
        .any(|module| module.path.ends_with("components/Card/index.tsx")));
}

#[test]
fn builds_graph_with_json_module() {
    let root = fixture_path(&["tests", "fixtures", "json_app"]);
    let project = Project::new(root);
    let graph = project
        .build_graph("index.tsx", GraphConfig::default())
        .expect("graph should build");

    assert_eq!(graph.modules.len(), 2);
    assert!(graph
        .modules
        .iter()
        .any(|module| module.path.ends_with("profile.json")
            && module.code.contains("module.exports")));
}

#[test]
fn builds_graph_with_static_require() {
    let root = fixture_path(&["tests", "fixtures", "static_require_app"]);
    let project = Project::new(root);
    let graph = project
        .build_graph("index.tsx", GraphConfig::default())
        .expect("graph should build");

    assert_eq!(graph.modules.len(), 2);
    assert!(graph
        .modules
        .iter()
        .any(|module| module.path.ends_with("Greeting.tsx")));
}

#[test]
fn rejects_dynamic_require() {
    let root = fixture_path(&["tests", "fixtures", "dynamic_require_app"]);
    let project = Project::new(root);
    let error = project
        .build_graph("index.tsx", GraphConfig::default())
        .expect_err("dynamic require should be rejected");

    match error {
        MicroMetroError::UnsupportedRequire { .. } => {}
        other => panic!("expected unsupported require, got {other:?}"),
    }

    let diagnostics = error.diagnostics();
    assert_eq!(diagnostics[0].code, "UNSUPPORTED_REQUIRE");
}

#[test]
fn rejects_unsupported_external_imports() {
    let root = fixture_path(&["tests", "fixtures", "bad_import_app"]);
    let project = Project::new(root);
    let error = project
        .build_graph("index.tsx", GraphConfig::default())
        .expect_err("lodash should be rejected");

    match error {
        MicroMetroError::UnsupportedExternal { ref specifier, .. } => {
            assert_eq!(specifier, "lodash/chunk");
        }
        other => panic!("expected unsupported external, got {other:?}"),
    }

    let diagnostics = error.diagnostics();
    assert_eq!(diagnostics[0].code, "UNSUPPORTED_EXTERNAL");
}

#[test]
fn records_local_dependency_targets() {
    let root = fixture_path(&["tests", "fixtures", "local_component_app"]);
    let project = Project::new(root);
    let graph = project
        .build_graph("index.tsx", GraphConfig::default())
        .expect("graph should build");
    let entry = graph
        .modules
        .iter()
        .find(|module| module.path.ends_with("index.tsx"))
        .expect("entry module should exist");

    assert!(entry.dependencies.iter().any(|dependency| {
        dependency.specifier == "./Greeting"
            && matches!(
                &dependency.target,
                GraphDependencyTarget::Local(path) if path.ends_with("Greeting.tsx")
            )
    }));
}

#[test]
fn allows_configured_host_dependency_externals() {
    let expected_externals = [
        "@expo/vector-icons",
        "@react-navigation/bottom-tabs",
        "@react-navigation/elements",
        "@react-navigation/native",
        "@stripe/stripe-react-native",
        "expo",
        "expo-brightness",
        "expo-cellular",
        "expo-constants",
        "expo-contacts",
        "expo-font",
        "expo-haptics",
        "expo-image",
        "expo-linking",
        "expo-mail-composer",
        "expo-navigation-bar",
        "expo-router",
        "expo-screen-orientation",
        "expo-sensors",
        "expo-splash-screen",
        "expo-status-bar",
        "expo-symbols",
        "expo-system-ui",
        "expo-task-manager",
        "expo-tracking-transparency",
        "expo-web-browser",
        "react",
        "react-dom",
        "react/jsx-runtime",
        "react-native",
        "react-native-gesture-handler",
        "react-native-reanimated",
        "react-native-safe-area-context",
        "react-native-screens",
        "react-native-web",
        "react-native-worklets",
        "@bobby/runtime",
    ];
    let resolver = SourceResolver::new(ResolveConfig {
        externals: expected_externals
            .iter()
            .map(|specifier| specifier.to_string())
            .collect(),
        ..ResolveConfig::default()
    });
    let importer = fixture_path(&["tests", "fixtures", "hello_app", "index.tsx"]);

    assert_eq!(
        resolver.config().externals,
        expected_externals
            .iter()
            .map(|specifier| specifier.to_string())
            .collect::<Vec<_>>()
    );

    for specifier in expected_externals {
        let resolved = resolver
            .resolve(&importer, specifier)
            .expect("Bobby-provided dependency should be a runtime external");

        assert_eq!(
            resolved,
            ResolvedImport::External {
                specifier: specifier.to_string()
            }
        );
    }
}
