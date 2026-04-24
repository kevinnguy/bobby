use std::ffi::{CStr, CString};
use std::os::raw::c_char;
use std::panic::{catch_unwind, AssertUnwindSafe};
use std::path::PathBuf;

use serde::Serialize;

use crate::diagnostics::{DiagnosticCode, MicroMetroDiagnostic};
use crate::graph::{GraphConfig, GraphDependencyTarget, ModuleGraph};
use crate::project::Project;
use crate::serialize::SerializerConfig;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct BundleResponse {
    ok: bool,
    code: Option<String>,
    diagnostics: Vec<MicroMetroDiagnostic>,
    modules: Vec<BundleModuleInfo>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct BundleModuleInfo {
    id: usize,
    path: String,
    dependencies: Vec<BundleDependencyInfo>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct BundleDependencyInfo {
    specifier: String,
    target: BundleDependencyTargetInfo,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase", tag = "kind")]
enum BundleDependencyTargetInfo {
    Local { path: String },
    External { specifier: String },
}

/// Bundle a generated project into JavaScript.
///
/// Returns a heap-allocated UTF-8 JSON string. The caller owns the returned
/// pointer and must release it with `micro_metro_string_free`.
#[no_mangle]
pub extern "C" fn micro_metro_bundle_project(
    project_root: *const c_char,
    entry_file: *const c_char,
) -> *mut c_char {
    response_to_c_string(
        match read_c_string(project_root, "projectRoot").and_then(|project_root| {
            read_c_string(entry_file, "entryFile").map(|entry| (project_root, entry))
        }) {
            Ok((project_root, entry_file)) => catch_unwind(AssertUnwindSafe(|| {
                bundle_project(project_root, entry_file)
            }))
            .unwrap_or_else(|_| error_response("Rust bundler panicked")),
            Err(response) => response,
        },
    )
}

/// Free a string returned by `micro_metro_bundle_project`.
#[no_mangle]
pub extern "C" fn micro_metro_string_free(ptr: *mut c_char) {
    if ptr.is_null() {
        return;
    }

    unsafe {
        drop(CString::from_raw(ptr));
    }
}

fn bundle_project(project_root: String, entry_file: String) -> BundleResponse {
    let project = Project::new(project_root);

    match project.build_graph(&entry_file, GraphConfig::default()) {
        Ok(graph) => match crate::serialize::serialize_graph(&graph, SerializerConfig::default()) {
            Ok(bundle) => BundleResponse {
                ok: true,
                code: Some(bundle.code),
                diagnostics: vec![],
                modules: module_infos(&graph),
            },
            Err(error) => BundleResponse {
                ok: false,
                code: None,
                diagnostics: error.diagnostics(),
                modules: module_infos(&graph),
            },
        },
        Err(error) => BundleResponse {
            ok: false,
            code: None,
            diagnostics: error.diagnostics(),
            modules: vec![],
        },
    }
}

fn module_infos(graph: &ModuleGraph) -> Vec<BundleModuleInfo> {
    graph
        .modules
        .iter()
        .map(|module| BundleModuleInfo {
            id: module.id,
            path: display_path(&module.path),
            dependencies: module
                .dependencies
                .iter()
                .map(|dependency| BundleDependencyInfo {
                    specifier: dependency.specifier.clone(),
                    target: match &dependency.target {
                        GraphDependencyTarget::Local(path) => BundleDependencyTargetInfo::Local {
                            path: display_path(path),
                        },
                        GraphDependencyTarget::External(specifier) => {
                            BundleDependencyTargetInfo::External {
                                specifier: specifier.clone(),
                            }
                        }
                    },
                })
                .collect(),
        })
        .collect()
}

fn read_c_string(ptr: *const c_char, label: &str) -> Result<String, BundleResponse> {
    if ptr.is_null() {
        return Err(error_response(format!("{label} is null")));
    }

    let value = unsafe { CStr::from_ptr(ptr) };
    value
        .to_str()
        .map(|value| value.to_string())
        .map_err(|_| error_response(format!("{label} is not valid UTF-8")))
}

fn response_to_c_string(response: BundleResponse) -> *mut c_char {
    let json = serde_json::to_string(&response).unwrap_or_else(|_| {
        "{\"ok\":false,\"code\":null,\"diagnostics\":[{\"severity\":\"error\",\"code\":\"SERIALIZE_ERROR\",\"message\":\"failed to serialize response\",\"file\":null,\"line\":null,\"column\":null}],\"modules\":[]}".to_string()
    });
    CString::new(json)
        .expect("serialized JSON response should not contain interior NUL bytes")
        .into_raw()
}

fn error_response(message: impl Into<String>) -> BundleResponse {
    BundleResponse {
        ok: false,
        code: None,
        diagnostics: vec![MicroMetroDiagnostic::error(
            DiagnosticCode::SerializeError,
            message,
        )],
        modules: vec![],
    }
}

fn display_path(path: &PathBuf) -> String {
    path.to_string_lossy().to_string()
}
