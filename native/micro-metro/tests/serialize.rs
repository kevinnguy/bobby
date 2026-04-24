use std::path::PathBuf;
use std::process::Command;

use micro_metro::{GraphConfig, Project, SerializerConfig};

fn fixture_path(parts: &[&str]) -> PathBuf {
    let mut path = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    for part in parts {
        path.push(part);
    }
    path
}

#[test]
fn serializes_local_component_bundle() {
    let root = fixture_path(&["tests", "fixtures", "local_component_app"]);
    let project = Project::new(root);
    let bundle = project
        .bundle(
            "index.tsx",
            GraphConfig::default(),
            SerializerConfig::default(),
        )
        .expect("bundle should serialize");

    assert_eq!(bundle.entry_module_id, 0);
    assert_eq!(bundle.modules, 2);
    assert!(bundle.code.contains("__mm_require(1)"));
    assert!(bundle.code.contains("__BOBBY_REGISTER_GENERATED_APP__"));
    assert!(!bundle.code.contains("import {"));
    assert!(!bundle.code.contains("export default"));
}

#[test]
fn serialized_bundle_runs_in_node_harness() {
    let root = fixture_path(&["tests", "fixtures", "local_component_app"]);
    let project = Project::new(root);
    let bundle = project
        .bundle(
            "index.tsx",
            GraphConfig::default(),
            SerializerConfig::default(),
        )
        .expect("bundle should serialize");
    let bundle_json = serde_json::to_string(&bundle.code).expect("bundle should encode");

    let script = format!(
        r#"
const vm = require("vm");
const bundle = {bundle_json};
let registered = null;
const globalThis = {{
  __BOBBY_GENERATED_EXTERNALS__: {{
    react: {{}},
    "react/jsx-runtime": {{
      jsx(type, props) {{
        return typeof type === "function" ? type(props || {{}}) : {{ type, props: props || {{}} }};
      }},
      jsxs(type, props) {{
        return typeof type === "function" ? type(props || {{}}) : {{ type, props: props || {{}} }};
      }}
    }},
    "react-native": {{
      View: "View",
      Text: "Text"
    }},
    "@bobby/runtime": {{}}
  }},
  __BOBBY_REGISTER_GENERATED_APP__(root) {{
    registered = root;
  }}
}};
globalThis.globalThis = globalThis;
const result = vm.runInNewContext(bundle, {{ globalThis }});
if (typeof result !== "function") throw new Error("bundle did not return a root function");
if (registered !== result) throw new Error("bundle did not register the root function");
const tree = registered();
if (!tree || tree.type !== "View") throw new Error("root did not render a View");
const child = tree.props.children;
if (!child || child.type !== "Text") throw new Error("Greeting did not render Text");
if (child.props.children.join("") !== "Hello, Bobby") throw new Error("unexpected greeting text");
"#
    );

    let output = Command::new("node")
        .arg("-e")
        .arg(script)
        .output()
        .expect("node should run the harness");

    assert!(
        output.status.success(),
        "node harness failed\nstdout:\n{}\nstderr:\n{}",
        String::from_utf8_lossy(&output.stdout),
        String::from_utf8_lossy(&output.stderr)
    );
}

#[test]
fn serialized_json_bundle_runs_in_node_harness() {
    let root = fixture_path(&["tests", "fixtures", "json_app"]);
    let project = Project::new(root);
    let bundle = project
        .bundle(
            "index.tsx",
            GraphConfig::default(),
            SerializerConfig::default(),
        )
        .expect("bundle should serialize");
    let bundle_json = serde_json::to_string(&bundle.code).expect("bundle should encode");

    let script = format!(
        r#"
const vm = require("vm");
const bundle = {bundle_json};
let registered = null;
const globalThis = {{
  __BOBBY_GENERATED_EXTERNALS__: {{
    "react/jsx-runtime": {{
      jsx(type, props) {{
        return typeof type === "function" ? type(props || {{}}) : {{ type, props: props || {{}} }};
      }}
    }},
    "react-native": {{
      Text: "Text"
    }}
  }},
  __BOBBY_REGISTER_GENERATED_APP__(root) {{
    registered = root;
  }}
}};
globalThis.globalThis = globalThis;
const result = vm.runInNewContext(bundle, {{ globalThis }});
if (registered !== result) throw new Error("bundle did not register the root function");
const tree = registered();
if (!tree || tree.type !== "Text") throw new Error("root did not render Text");
if (tree.props.children !== "Bobby") throw new Error("JSON import did not render Bobby");
"#
    );

    let output = Command::new("node")
        .arg("-e")
        .arg(script)
        .output()
        .expect("node should run the harness");

    assert!(
        output.status.success(),
        "node harness failed\nstdout:\n{}\nstderr:\n{}",
        String::from_utf8_lossy(&output.stdout),
        String::from_utf8_lossy(&output.stderr)
    );
}

#[test]
fn serialized_static_require_bundle_runs_in_node_harness() {
    let root = fixture_path(&["tests", "fixtures", "static_require_app"]);
    let project = Project::new(root);
    let bundle = project
        .bundle(
            "index.tsx",
            GraphConfig::default(),
            SerializerConfig::default(),
        )
        .expect("bundle should serialize");

    assert!(bundle
        .code
        .contains("const { Greeting } = __mm_require(1);"));

    let bundle_json = serde_json::to_string(&bundle.code).expect("bundle should encode");
    let script = format!(
        r#"
const vm = require("vm");
const bundle = {bundle_json};
let registered = null;
const globalThis = {{
  __BOBBY_GENERATED_EXTERNALS__: {{
    "react/jsx-runtime": {{
      jsx(type, props) {{
        return typeof type === "function" ? type(props || {{}}) : {{ type, props: props || {{}} }};
      }},
      jsxs(type, props) {{
        return typeof type === "function" ? type(props || {{}}) : {{ type, props: props || {{}} }};
      }}
    }},
    "react-native": {{
      View: "View",
      Text: "Text"
    }}
  }},
  __BOBBY_REGISTER_GENERATED_APP__(root) {{
    registered = root;
  }}
}};
globalThis.globalThis = globalThis;
const result = vm.runInNewContext(bundle, {{ globalThis }});
if (registered !== result) throw new Error("bundle did not register the root function");
const tree = registered();
if (!tree || tree.type !== "View") throw new Error("root did not render View");
const child = tree.props.children;
if (!child || child.type !== "Text") throw new Error("Greeting did not render Text");
if (child.props.children.join("") !== "Hello, Require") throw new Error("unexpected greeting text");
"#
    );

    let output = Command::new("node")
        .arg("-e")
        .arg(script)
        .output()
        .expect("node should run the harness");

    assert!(
        output.status.success(),
        "node harness failed\nstdout:\n{}\nstderr:\n{}",
        String::from_utf8_lossy(&output.stdout),
        String::from_utf8_lossy(&output.stderr)
    );
}
