require 'json'

package = JSON.parse(File.read(File.join(__dir__, '..', 'package.json')))
rust_crate = File.expand_path('../../../native/micro-metro', __dir__)
rust_profiles = ['debug', 'release']
rust_sim_lib_search_paths = rust_profiles.map do |profile|
  File.join(rust_crate, 'target', 'universal-apple-ios-sim', profile)
end
rust_device_lib_search_paths = rust_profiles.map do |profile|
  File.join(rust_crate, 'target', 'aarch64-apple-ios', profile)
end
rust_sim_lib_search_flags = rust_sim_lib_search_paths.map { |path| "\"#{path}\"" }.join(' ')
rust_device_lib_search_flags = rust_device_lib_search_paths.map { |path| "\"#{path}\"" }.join(' ')

Pod::Spec.new do |s|
  s.name           = 'BobbyMicroMetro'
  s.version        = package['version']
  s.summary        = package['description']
  s.description    = package['description']
  s.license        = package['license']
  s.author         = 'Bobby'
  s.homepage       = 'https://github.com'
  s.platforms      = { :ios => '15.1' }
  s.swift_version  = '5.9'
  s.source         = { :path => '.' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = '**/*.{h,m,mm,swift}'
  s.public_header_files = 'MicroMetroBridge.h'

  s.pod_target_xcconfig = {
    'CLANG_CXX_LANGUAGE_STANDARD' => 'c++17',
    'DEFINES_MODULE' => 'YES',
    'HEADER_SEARCH_PATHS' => "\"#{File.join(rust_crate, 'include')}\"",
    'LIBRARY_SEARCH_PATHS[sdk=iphonesimulator*]' => rust_sim_lib_search_flags,
    'LIBRARY_SEARCH_PATHS[sdk=iphoneos*]' => rust_device_lib_search_flags,
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }

  s.user_target_xcconfig = {
    'LIBRARY_SEARCH_PATHS[sdk=iphonesimulator*]' => "$(inherited) #{rust_sim_lib_search_flags}",
    'LIBRARY_SEARCH_PATHS[sdk=iphoneos*]' => "$(inherited) #{rust_device_lib_search_flags}",
    'OTHER_LDFLAGS' => '$(inherited) -lmicro_metro'
  }

  s.script_phase = {
    :name => 'Build micro_metro Rust static library',
    :execution_position => :before_compile,
    :shell_path => '/bin/bash',
    :script => <<-SCRIPT
set -euo pipefail

CRATE_DIR="${PODS_TARGET_SRCROOT}/../../../native/micro-metro"
PROFILE_ARG=""
PROFILE_DIR="debug"
if [ "${CONFIGURATION:-Debug}" = "Release" ]; then
  PROFILE_ARG="--release"
  PROFILE_DIR="release"
fi

if command -v rustup >/dev/null 2>&1; then
  CARGO_PATH="$(rustup which cargo 2>/dev/null || true)"
  RUSTC_PATH="$(rustup which rustc 2>/dev/null || true)"
fi

if [ -z "${CARGO_PATH:-}" ]; then
  CARGO_PATH="$(command -v cargo)"
fi

if [ -n "${RUSTC_PATH:-}" ]; then
  export RUSTC="${RUSTC_PATH}"
fi

build_target() {
  local rust_target="$1"
  if [ -n "${PROFILE_ARG}" ]; then
    "${CARGO_PATH}" build --lib --manifest-path "${CRATE_DIR}/Cargo.toml" --target "${rust_target}" "${PROFILE_ARG}"
  else
    "${CARGO_PATH}" build --lib --manifest-path "${CRATE_DIR}/Cargo.toml" --target "${rust_target}"
  fi
}

build_simulator_arch() {
  local arch="$1"
  case "${arch}" in
    arm64)
      build_target "aarch64-apple-ios-sim"
      SIM_INPUTS+=("${CRATE_DIR}/target/aarch64-apple-ios-sim/${PROFILE_DIR}/libmicro_metro.a")
      ;;
    x86_64)
      build_target "x86_64-apple-ios"
      SIM_INPUTS+=("${CRATE_DIR}/target/x86_64-apple-ios/${PROFILE_DIR}/libmicro_metro.a")
      ;;
  esac
}

if [ "${PLATFORM_NAME:-}" = "iphonesimulator" ]; then
  SIM_INPUTS=()
  SIM_OUTPUT_DIR="${CRATE_DIR}/target/universal-apple-ios-sim/${PROFILE_DIR}"
  SIM_OUTPUT="${SIM_OUTPUT_DIR}/libmicro_metro.a"

  if [ -n "${ARCHS:-}" ]; then
    for arch in ${ARCHS}; do
      build_simulator_arch "${arch}"
    done
  else
    build_simulator_arch "${CURRENT_ARCH:-arm64}"
  fi

  mkdir -p "${SIM_OUTPUT_DIR}"
  if [ "${#SIM_INPUTS[@]}" -eq 1 ]; then
    cp "${SIM_INPUTS[0]}" "${SIM_OUTPUT}"
  else
    lipo -create "${SIM_INPUTS[@]}" -output "${SIM_OUTPUT}"
  fi
else
  build_target "aarch64-apple-ios"
fi
    SCRIPT
  }
end
