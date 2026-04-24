#ifndef MICRO_METRO_H
#define MICRO_METRO_H

#ifdef __cplusplus
extern "C" {
#endif

// Bundles a generated React Native project.
//
// Returns a heap-allocated UTF-8 JSON string:
// {
//   "ok": true,
//   "code": "...",
//   "diagnostics": [],
//   "modules": [...]
// }
//
// On failure, "ok" is false, "code" is null, and "diagnostics" contains at
// least one diagnostic. The caller must free the returned pointer with
// micro_metro_string_free.
char *micro_metro_bundle_project(const char *project_root, const char *entry_file);

// Bundles a generated React Native project with an explicit JSON array of
// external module specifiers. Pass null to use the default external list.
char *micro_metro_bundle_project_with_externals(const char *project_root,
                                                const char *entry_file,
                                                const char *externals_json);

// Frees a string returned by micro_metro_bundle_project.
void micro_metro_string_free(char *ptr);

#ifdef __cplusplus
}
#endif

#endif
