use std::ffi::{CStr, CString};
use std::os::raw::c_char;
use std::panic::{catch_unwind, AssertUnwindSafe};
use std::path::PathBuf;

use serde::Serialize;

use crate::diagnostics::{DiagnosticCode, MicroMetroDiagnostic};
use crate::graph::{GraphConfig, GraphDependencyTarget, ModuleGraph};
use crate::project::Project;
use crate::resolver::ResolveConfig;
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
    micro_metro_bundle_project_with_externals(project_root, entry_file, std::ptr::null())
}

/// Bundle a generated project into JavaScript with an explicit external module
/// allowlist encoded as a JSON string array.
#[no_mangle]
pub extern "C" fn micro_metro_bundle_project_with_externals(
    project_root: *const c_char,
    entry_file: *const c_char,
    externals_json: *const c_char,
) -> *mut c_char {
    response_to_c_string(
        match read_c_string(project_root, "projectRoot").and_then(|project_root| {
            read_c_string(entry_file, "entryFile")
                .and_then(|entry| {
                    read_externals(externals_json).map(|externals| (entry, externals))
                })
                .map(|(entry, externals)| (project_root, entry, externals))
        }) {
            Ok((project_root, entry_file, externals)) => catch_unwind(AssertUnwindSafe(|| {
                bundle_project(project_root, entry_file, externals)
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

fn bundle_project(
    project_root: String,
    entry_file: String,
    externals: Option<Vec<String>>,
) -> BundleResponse {
    let project = Project::new(project_root);
    let graph_config = graph_config(externals);

    match project.build_graph(&entry_file, graph_config) {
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

fn graph_config(externals: Option<Vec<String>>) -> GraphConfig {
    let Some(externals) = externals else {
        return GraphConfig::default();
    };

    GraphConfig {
        resolve: ResolveConfig {
            externals,
            ..ResolveConfig::default()
        },
        ..GraphConfig::default()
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

fn read_externals(ptr: *const c_char) -> Result<Option<Vec<String>>, BundleResponse> {
    if ptr.is_null() {
        return Ok(None);
    }

    let raw = read_c_string(ptr, "externalModules")?;
    serde_json::from_str::<Vec<String>>(&raw)
        .map(Some)
        .map_err(|error| error_response(format!("externalModules is not a string array: {error}")))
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
