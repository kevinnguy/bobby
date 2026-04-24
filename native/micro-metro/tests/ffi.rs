use std::ffi::{CStr, CString};
use std::path::PathBuf;

use serde_json::Value;

fn fixture_path(parts: &[&str]) -> PathBuf {
    let mut path = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    for part in parts {
        path.push(part);
    }
    path
}

#[test]
fn ffi_bundles_project_as_json_response() {
    let root = CString::new(
        fixture_path(&["tests", "fixtures", "local_component_app"])
            .to_string_lossy()
            .to_string(),
    )
    .expect("fixture path should not contain NUL");
    let entry = CString::new("index.tsx").expect("entry should not contain NUL");

    let ptr = micro_metro::ffi::micro_metro_bundle_project(root.as_ptr(), entry.as_ptr());
    assert!(!ptr.is_null());

    let json = unsafe { CStr::from_ptr(ptr) }
        .to_str()
        .expect("response should be utf8")
        .to_string();
    micro_metro::ffi::micro_metro_string_free(ptr);

    let response = serde_json::from_str::<Value>(&json).expect("response should be JSON");
    assert_eq!(response["ok"], true);
    assert!(response["code"]
        .as_str()
        .expect("code should be present")
        .contains("__BOBBY_REGISTER_GENERATED_APP__"));
    assert_eq!(response["diagnostics"].as_array().unwrap().len(), 0);
    assert_eq!(response["modules"].as_array().unwrap().len(), 2);
}

#[test]
fn ffi_returns_diagnostics_for_bad_project() {
    let root = CString::new(
        fixture_path(&["tests", "fixtures", "dynamic_require_app"])
            .to_string_lossy()
            .to_string(),
    )
    .expect("fixture path should not contain NUL");
    let entry = CString::new("index.tsx").expect("entry should not contain NUL");

    let ptr = micro_metro::ffi::micro_metro_bundle_project(root.as_ptr(), entry.as_ptr());
    assert!(!ptr.is_null());

    let json = unsafe { CStr::from_ptr(ptr) }
        .to_str()
        .expect("response should be utf8")
        .to_string();
    micro_metro::ffi::micro_metro_string_free(ptr);

    let response = serde_json::from_str::<Value>(&json).expect("response should be JSON");
    assert_eq!(response["ok"], false);
    assert!(response["code"].is_null());
    assert_eq!(response["diagnostics"][0]["code"], "UNSUPPORTED_REQUIRE");
    assert_eq!(response["diagnostics"][0]["severity"], "error");
}

#[test]
fn ffi_accepts_explicit_externals() {
    let root = CString::new(
        fixture_path(&["tests", "fixtures", "bad_import_app"])
            .to_string_lossy()
            .to_string(),
    )
    .expect("fixture path should not contain NUL");
    let entry = CString::new("index.tsx").expect("entry should not contain NUL");
    let externals = CString::new(
        serde_json::to_string(&["react", "react/jsx-runtime", "react-native", "lodash/chunk"])
            .expect("externals should serialize"),
    )
    .expect("externals should not contain NUL");

    let ptr = micro_metro::ffi::micro_metro_bundle_project_with_externals(
        root.as_ptr(),
        entry.as_ptr(),
        externals.as_ptr(),
    );
    assert!(!ptr.is_null());

    let json = unsafe { CStr::from_ptr(ptr) }
        .to_str()
        .expect("response should be utf8")
        .to_string();
    micro_metro::ffi::micro_metro_string_free(ptr);

    let response = serde_json::from_str::<Value>(&json).expect("response should be JSON");
    assert_eq!(response["ok"], true);
    assert!(response["code"]
        .as_str()
        .expect("code should be present")
        .contains("lodash/chunk"));
}

#[test]
fn ffi_handles_null_inputs() {
    let ptr = micro_metro::ffi::micro_metro_bundle_project(std::ptr::null(), std::ptr::null());
    assert!(!ptr.is_null());

    let json = unsafe { CStr::from_ptr(ptr) }
        .to_str()
        .expect("response should be utf8")
        .to_string();
    micro_metro::ffi::micro_metro_string_free(ptr);

    let response = serde_json::from_str::<Value>(&json).expect("response should be JSON");
    assert_eq!(response["ok"], false);
    assert_eq!(response["diagnostics"][0]["code"], "SERIALIZE_ERROR");
}
