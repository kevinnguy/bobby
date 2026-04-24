# Bobby Context

## Project Shape

Bobby is an Expo React Native app using Expo Router. The main shell lives in `app/_layout.tsx`, wraps the app in `MicroMetroRenderProvider`, and registers the tabs stack plus the generated-app fullscreen route. The primary app flow is under `app/(tabs)`.

Important screens:

- `app/(tabs)/index.tsx`: mini-app library and create modal.
- `app/(tabs)/mini-app/[appId].tsx`: chat-style mini-app detail screen with settings and render actions.
- `app/(tabs)/app-settings.tsx`: source/manifest editor for a selected mini-app.
- `app/(tabs)/mini-app-viewer.tsx`: in-app rendered mini-app surface.
- `app/(tabs)/generated-app.tsx`: rendered-app host in the tab stack.
- `app/generated-app-fullscreen.tsx`: fullscreen generated-app host used by widget deep links.

## Mini-App Projects

Built-in and create-modal templates are defined in `constants/template-apps.ts`. `TEMPLATE_APPS` are seeded starter apps, and `MINI_APP_CREATE_TEMPLATES` are templates for user-created projects.

`lib/mini-app-projects.ts` owns document-backed project storage:

- Projects live under `Documents/generated-apps/<app-id>/`.
- Each project has a `bobby.app.json` manifest containing `id`, `name`, `description`, `entryFile`, and `files`.
- `seedMiniAppProjects(false)` writes built-in templates only when files do not already exist.
- Custom projects are created from `MINI_APP_CREATE_TEMPLATES`.
- The widget catalog is written to the app group `group.com.anonymous.bobby` as `mini-apps.json`.

## Micro Metro

Generated mini-apps are bundled on device by the native Rust `micro_metro` crate in `native/micro-metro`. The Expo module wrapper is in `modules/micro-metro-ios`, and JS calls it through `modules/micro-metro-ios/src/index.ts`.

Bundling path:

1. `bundleMiniAppProject(project)` in `lib/mini-app-bundler.ts`.
2. `bundleProject(project.nativeRoot, project.entryFile, HOST_EXTERNAL_MODULE_SPECIFIERS)` in the iOS module wrapper.
3. Native Micro Metro receives the entry and external-module specifiers, builds the graph, serializes the bundle, and returns `{ ok, code, diagnostics, modules }`.
4. Successful code is saved under `Documents/generated-bundles/<app-id>/`, including `latest.bundle.js`.

The Rust bundler handles local graph traversal, JSON modules, static `require("...")`, ESM import/export lowering, deterministic module IDs, structured diagnostics, and a small JS runtime wrapper. Dynamic requires and unsupported external packages are rejected.

Whitelisted runtime externals are provided from `lib/micro-metro-runtime.ts`. Exact dependency names listed in `package.json` are generated into `lib/host-external-modules.generated.ts`, plus `react/jsx-runtime`; `@bobby/runtime` is added manually. `HOST_EXTERNAL_MODULE_SPECIFIERS` is passed to native Micro Metro at bundle time so the Rust resolver does not need manual dependency-list edits.

## Template Source Files

Templates in `constants/template-apps.ts` can be authored as TypeScript. Use `entryFile: 'index.tsx'` for React component entries, `.tsx` for files containing JSX, and `.ts` for utility modules without JSX.

Native `micro_metro` resolves `.ios.tsx`, `.ios.ts`, `.native.tsx`, `.native.ts`, `.tsx`, `.ts`, `.jsx`, `.js`, and `.json`. It parses and transpiles TypeScript/TSX through Oxc, strips type syntax, and lowers JSX. This is transpilation only; it does not run TypeScript type-checking.

Changing built-in template files from `.jsx` to `.tsx` does not migrate already-seeded apps because built-in projects are seeded with `overwrite = false`. Reset, overwrite, delete the generated app directory, or bump template IDs when an existing seeded app needs new filenames.

## Rendering

`lib/micro-metro-runtime.ts` evaluates generated bundles with `globalThis.eval`, temporarily installs `__BOBBY_GENERATED_EXTERNALS__`, and expects the bundle to return or register a React component through `__BOBBY_REGISTER_GENERATED_APP__`.

`lib/micro-metro-render-state.tsx` holds the currently rendered generated app in React context. `components/generated-app-host.tsx` renders that component, loads `latest.bundle.js` for deep-linked app IDs, and catches render errors with an error boundary.

Deep links:

- `bobby://generated-app?appId=<id>` opens the tab-stack rendered host.
- `bobby://generated-app-fullscreen?appId=<id>` opens the fullscreen host used by widgets.

## Widget Flow

The WidgetKit extension lives in `widgets/ios/BobbyGeneratedAppWidget`. It reads `mini-apps.json` from the app group, exposes those apps through an `AppIntent`, and opens `bobby://generated-app-fullscreen?appId=<id>` when tapped. Bobby refreshes the widget catalog when mini-app projects are listed, seeded, created, or updated.

## Rebuild Notes

Tell the user to rerun `npm run ios` when changes need a new native app build. This includes edits to `native/micro-metro`, `modules/micro-metro-ios`, `ios`, `widgets/ios`, Expo config plugins, `app.json` native settings, or newly added dependencies that include native code.

When dependencies are added to `package.json`, run `npm run generate:host-externals` or any npm script that triggers it automatically (`start`, `ios`, `android`, `web`, or `lint`). This updates `lib/host-external-modules.generated.ts`, which is the static-import map Metro needs before generated mini-apps can import the new dependency by exact package name.

Template-only changes in `constants/template-apps.ts` usually work with the running development build after Metro refreshes. New template IDs will seed on next app launch/focus. Existing seeded template files are not overwritten because `seedMiniAppProjects(false)` is used, so tell the user to reset/delete/overwrite the generated app directory when they need an existing template's files to update.
