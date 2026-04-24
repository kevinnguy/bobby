# Mini-App UX Plan

## Goal

Replace the developer-oriented settings screen with a mini-app workflow centered on created apps, chat-driven edits, direct rendering, and an escape hatch into the file editor.

## Requirements

- Show a section list of mini-apps stored under `Documents/generated-apps`.
- Add a plus button in the top-right navigation bar to create a new mini-app.
- Selecting a mini-app opens a chat UI for that app.
- Keep the mini-app codebase stored in `Documents/` so files remain editable and bundleable.
- Add a play button in the chat screen navigation bar to bundle and render the selected mini-app.
- Add a settings button next to play that opens the App Settings screen with the selected mini-app loaded.
- Rendered mini-apps should appear in a container with a short status bar above the app.
- The rendered status bar should read `Viewing - App name`.
- Tapping the rendered status bar should navigate back to the selected mini-app chat screen.

## Implementation Plan

1. Extract shared mini-app project helpers for seeding, listing, creating, reading, and writing `Documents/generated-apps`.
2. Extract shared bundle/render logic that saves generated bundles and returns the evaluated React component.
3. Replace the bottom-tab navigator with a Stack flow.
4. Make the root screen a Mini Apps section list with a nav-bar create action.
5. Add a mini-app chat route with placeholder chat state and composer UI.
6. Add chat nav actions for render and settings.
7. Add a rendered mini-app viewer route with a tappable `Viewing - App name` status bar.
8. Update the App Settings screen to accept `appId` and load that app for direct file inspection and editing.

## Future Work

- Connect the chat composer to prompting.
- Decide how prompting writes code updates back into the selected mini-app directory.
- Refresh widgets from dynamically created mini-apps instead of the current fixed native enum.
- Add rename/delete flows for custom mini-apps.
