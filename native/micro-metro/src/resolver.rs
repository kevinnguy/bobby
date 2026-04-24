use std::path::{Path, PathBuf};

use oxc_resolver::{ResolveOptions, Resolver};

use crate::transform::MicroMetroError;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ResolveConfig {
    pub extensions: Vec<String>,
    pub main_fields: Vec<String>,
    pub condition_names: Vec<String>,
    pub externals: Vec<String>,
}

impl Default for ResolveConfig {
    fn default() -> Self {
        Self {
            extensions: vec![
                ".ios.tsx".to_string(),
                ".ios.ts".to_string(),
                ".native.tsx".to_string(),
                ".native.ts".to_string(),
                ".tsx".to_string(),
                ".ts".to_string(),
                ".jsx".to_string(),
                ".js".to_string(),
                ".json".to_string(),
            ],
            main_fields: vec![
                "react-native".to_string(),
                "browser".to_string(),
                "module".to_string(),
                "main".to_string(),
            ],
            condition_names: vec![
                "react-native".to_string(),
                "import".to_string(),
                "require".to_string(),
            ],
            externals: vec![
                "react".to_string(),
                "react/jsx-runtime".to_string(),
                "react-native".to_string(),
                "react-native-safe-area-context".to_string(),
                "expo-haptics".to_string(),
                "@bobby/runtime".to_string(),
            ],
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ResolvedImport {
    Local { specifier: String, path: PathBuf },
    External { specifier: String },
}

#[derive(Debug, Clone)]
pub struct SourceResolver {
    config: ResolveConfig,
}

impl SourceResolver {
    pub fn new(config: ResolveConfig) -> Self {
        Self { config }
    }

    pub fn config(&self) -> &ResolveConfig {
        &self.config
    }

    pub fn resolve(
        &self,
        importer: impl AsRef<Path>,
        specifier: &str,
    ) -> Result<ResolvedImport, MicroMetroError> {
        let importer = importer.as_ref();

        if !is_relative_specifier(specifier) {
            if self
                .config
                .externals
                .iter()
                .any(|external| external == specifier)
            {
                return Ok(ResolvedImport::External {
                    specifier: specifier.to_string(),
                });
            }

            return Err(MicroMetroError::UnsupportedExternal {
                importer: importer.to_path_buf(),
                specifier: specifier.to_string(),
            });
        }

        let directory = importer.parent().unwrap_or_else(|| Path::new("."));
        let resolver = Resolver::new(self.resolve_options());

        match resolver.resolve(directory, specifier) {
            Ok(resolution) => Ok(ResolvedImport::Local {
                specifier: specifier.to_string(),
                path: resolution.full_path().to_path_buf(),
            }),
            Err(error) => Err(MicroMetroError::UnresolvedImport {
                importer: importer.to_path_buf(),
                specifier: specifier.to_string(),
                message: error.to_string(),
            }),
        }
    }

    fn resolve_options(&self) -> ResolveOptions {
        let mut options = ResolveOptions::default();
        options.extensions = self.config.extensions.clone();
        options.main_fields = self.config.main_fields.clone();
        options.condition_names = self.config.condition_names.clone();
        options
    }
}

fn is_relative_specifier(specifier: &str) -> bool {
    specifier.starts_with("./") || specifier.starts_with("../") || specifier.starts_with('/')
}
