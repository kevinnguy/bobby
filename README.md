# Bobby

Bobby is an Expo React Native app for creating, editing, bundling, and rendering small document-backed mini-apps on device. Mini-apps are ordinary source files stored in the app's Documents directory, bundled by a native Rust Micro Metro runtime, then evaluated back into React Native components.

The full experience currently targets iOS because the bundler bridge and WidgetKit extension are iOS-native. Expo Go is not enough for rendering generated mini-apps; use a custom development build or `expo run:ios`.

## What It Does

- Seeds starter mini-apps from `constants/template-apps.ts`.
- Creates new editable mini-app projects from built-in templates.
- Stores every mini-app under `Documents/generated-apps/<app-id>/`.
- Lets users edit source files and `bobby.app.json` in App Settings.
- Bundles the selected mini-app on device through native `micro_metro`.
- Saves generated JavaScript bundles under `Documents/generated-bundles/<app-id>/`.
- Renders the generated app in Bobby, or opens it fullscreen from a widget deep link.
- Publishes a mini-app catalog to an iOS app group so the WidgetKit extension can offer app choices.

## How It Works

Mini-app project storage is handled by `lib/mini-app-projects.ts`.

Each project has:

- Source files such as `index.jsx`, `index.tsx`, components, and JSON data.
- A `bobby.app.json` manifest with `id`, `name`, `description`, `entryFile`, and `files`.
- A native filesystem root passed to the bundler.

Bundling starts in `lib/mini-app-bundler.ts`:

1. `bundleMiniAppProject(project)` calls `bundleProject(project.nativeRoot, project.entryFile, HOST_EXTERNAL_MODULE_SPECIFIERS)`.
2. `modules/micro-metro-ios` bridges that call into the Rust crate at `native/micro-metro`.
3. Rust builds a module graph, transforms TypeScript/JSX with Oxc, lowers supported ESM syntax, serializes a local module registry, and returns `{ ok, code, diagnostics, modules }`.
4. Bobby saves successful bundles and evaluates them through `lib/micro-metro-runtime.ts`.
5. `components/generated-app-host.tsx` mounts the generated root component from shared render state or from the latest saved bundle.

The generated bundle receives package-level externals from Bobby. Exact dependency names listed in `package.json` are generated into `lib/host-external-modules.generated.ts`, along with `react/jsx-runtime`; `@bobby/runtime` is added by `lib/micro-metro-runtime.ts`.

Unsupported package imports and dynamic `require(...)` calls fail with structured diagnostics.

## TypeScript Templates

Templates in `constants/template-apps.ts` can use TypeScript source files. Use:

- `.tsx` for React component files that contain JSX.
- `.ts` for utility modules without JSX.
- `entryFile: 'index.tsx'` when the entry component is TypeScript.

Native `micro_metro` resolves `.ios.tsx`, `.ios.ts`, `.native.tsx`, `.native.ts`, `.tsx`, `.ts`, `.jsx`, `.js`, and `.json`. It transpiles TypeScript syntax but does not type-check it.

Built-in apps are seeded with `overwrite = false`, so changing a built-in template from `.jsx` to `.tsx` does not update already-created files. Reset, overwrite, delete the generated app directory, or bump template IDs when existing seeded apps need new filenames.

## App Routes

- `app/(tabs)/index.tsx`: mini-app library and create flow.
- `app/(tabs)/mini-app/[appId].tsx`: mini-app detail screen with render and settings actions.
- `app/(tabs)/app-settings.tsx`: source editor and metadata editor.
- `app/(tabs)/mini-app-viewer.tsx`: in-app rendered mini-app surface.
- `app/(tabs)/generated-app.tsx`: rendered host in the tab stack.
- `app/generated-app-fullscreen.tsx`: fullscreen host for widget deep links.

Deep links:

- `bobby://generated-app?appId=<id>`
- `bobby://generated-app-fullscreen?appId=<id>`

## Widget Integration

The iOS widget lives in `widgets/ios/BobbyGeneratedAppWidget`. Bobby writes `mini-apps.json` to the app group `group.com.anonymous.bobby`. The widget reads that catalog, lets the user choose a mini-app through an App Intent, and opens Bobby through the fullscreen generated-app deep link.

The Expo config plugin `plugins/with-bobby-generated-app-widget.js` runs `scripts/ensure-ios-widget-target.js` during iOS config generation to keep the WidgetKit target and app group entitlements in the native project.

## Development

Install dependencies:

```bash
npm install
```

Run the iOS app:

```bash
npm run ios
```

Start Metro for an existing custom development build:

```bash
npm start
```

Run lint:

```bash
npm run lint
```

Regenerate the host external map after dependency changes:

```bash
npm run generate:host-externals
```

This also runs automatically before `npm start`, `npm run ios`, `npm run android`, `npm run web`, and `npm run lint`.

Run Rust Micro Metro tests:

```bash
cd native/micro-metro
cargo test
```

If the iOS project needs the widget target repaired after native project changes:

```bash
npm run ios:ensure-widget
```

## Native Prerequisites

For the full iOS runtime, install Xcode, CocoaPods support through Expo, and a Rust toolchain with the needed Apple targets. Useful targets for simulator/device builds:

```bash
rustup target add aarch64-apple-ios-sim
rustup target add aarch64-apple-ios
rustup target add x86_64-apple-ios
```

The CocoaPods script phase in `modules/micro-metro-ios/ios/BobbyMicroMetro.podspec` builds and links the Rust static library during iOS builds.

## More Context

- `CONTEXT.md`: compact architecture notes for future work.
- `docs/MICRO_METRO_PLAN.md`: detailed Micro Metro plan and implementation history.
