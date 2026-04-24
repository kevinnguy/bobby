use std::path::PathBuf;

use micro_metro::{
    transform_file, transform_source, DiagnosticSeverity, MicroMetroError, Project, TransformConfig,
};

fn fixture_path(parts: &[&str]) -> PathBuf {
    let mut path = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    for part in parts {
        path.push(part);
    }
    path
}

#[test]
fn transforms_hello_app_entry() {
    let path = fixture_path(&["tests", "fixtures", "hello_app", "index.tsx"]);
    let output = transform_file(path).expect("hello app should transform");

    assert!(output.code.contains("react-native"));
    assert!(!output.code.contains("type Props"));
    assert!(!output.code.contains(": Props"));
    assert!(!output.code.contains("<View>"));
    assert!(output.code.contains("jsx"));
}

#[test]
fn transforms_local_component_project_entry() {
    let root = fixture_path(&["tests", "fixtures", "local_component_app"]);
    let project = Project::new(root);
    let output = project
        .transform_entry("index.tsx", TransformConfig::default())
        .expect("project entry should transform");

    assert!(output.code.contains("./Greeting"));
    assert!(!output.code.contains("<Greeting"));
    assert!(output.code.contains("Bobby"));
}

#[test]
fn transforms_local_component_file() {
    let path = fixture_path(&["tests", "fixtures", "local_component_app", "Greeting.tsx"]);
    let output = transform_file(path).expect("component should transform");

    assert!(output.code.contains("react-native"));
    assert!(!output.code.contains("GreetingProps"));
    assert!(!output.code.contains("<Text>"));
}

#[test]
fn returns_structured_parse_diagnostics() {
    let error = transform_source(
        "bad.tsx",
        "export default function App() { return <View>; }",
        TransformConfig::default(),
    )
    .expect_err("invalid jsx should fail");

    match error {
        MicroMetroError::Parse { .. } => {}
        other => panic!("expected parse error, got {other:?}"),
    }

    let diagnostics = error.diagnostics();
    assert_eq!(diagnostics.len(), 1);
    assert_eq!(diagnostics[0].severity, DiagnosticSeverity::Error);
    assert_eq!(diagnostics[0].code, "PARSE_ERROR");
    assert_eq!(diagnostics[0].file.as_deref(), Some("bad.tsx"));
}
