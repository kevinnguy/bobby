use std::collections::{HashMap, HashSet, VecDeque};
use std::path::{Path, PathBuf};

use crate::analyze::analyze_imports;
use crate::project::Project;
use crate::resolver::{ResolveConfig, ResolvedImport, SourceResolver};
use crate::transform::{transform_source, MicroMetroError, TransformConfig};

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct GraphConfig {
    pub transform: TransformConfig,
    pub resolve: ResolveConfig,
}

impl Default for GraphConfig {
    fn default() -> Self {
        Self {
            transform: TransformConfig::default(),
            resolve: ResolveConfig::default(),
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ModuleGraph {
    pub entry: PathBuf,
    pub modules: Vec<GraphModule>,
    pub externals: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct GraphModule {
    pub id: usize,
    pub path: PathBuf,
    pub code: String,
    pub dependencies: Vec<GraphDependency>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct GraphDependency {
    pub specifier: String,
    pub target: GraphDependencyTarget,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum GraphDependencyTarget {
    Local(PathBuf),
    External(String),
}

pub fn build_graph(
    project: &Project,
    entry_file: impl AsRef<Path>,
    config: GraphConfig,
) -> Result<ModuleGraph, MicroMetroError> {
    let entry = project.entry_path(entry_file);
    let resolver = SourceResolver::new(config.resolve);
    let mut queue = VecDeque::from([entry.clone()]);
    let mut seen = HashMap::<PathBuf, usize>::new();
    let mut modules = Vec::<GraphModule>::new();
    let mut externals = HashSet::<String>::new();

    while let Some(path) = queue.pop_front() {
        if seen.contains_key(&path) {
            continue;
        }

        let id = seen.len();
        seen.insert(path.clone(), id);

        let file = project.read_file(&path)?;
        let filename = file.path.to_string_lossy();
        let (code, imports) = if is_json_path(&file.path) {
            (json_module_code(&filename, &file.source)?, Vec::new())
        } else {
            let transformed = transform_source(&filename, &file.source, config.transform.clone())?;
            let imports = analyze_imports(&filename, &transformed.code)?;
            (transformed.code, imports)
        };
        let mut dependencies = Vec::new();

        for import in imports {
            match resolver.resolve(&file.path, &import.source)? {
                ResolvedImport::Local { specifier, path } => {
                    if !seen.contains_key(&path) {
                        queue.push_back(path.clone());
                    }
                    dependencies.push(GraphDependency {
                        specifier,
                        target: GraphDependencyTarget::Local(path),
                    });
                }
                ResolvedImport::External { specifier } => {
                    externals.insert(specifier.clone());
                    dependencies.push(GraphDependency {
                        specifier: specifier.clone(),
                        target: GraphDependencyTarget::External(specifier),
                    });
                }
            }
        }

        dependencies.sort_by(|a, b| a.specifier.cmp(&b.specifier));
        modules.push(GraphModule {
            id,
            path: file.path,
            code,
            dependencies,
        });
    }

    modules.sort_by_key(|module| module.id);
    let mut externals = externals.into_iter().collect::<Vec<_>>();
    externals.sort();

    Ok(ModuleGraph {
        entry,
        modules,
        externals,
    })
}

pub(crate) fn is_json_path(path: &Path) -> bool {
    path.extension()
        .is_some_and(|extension| extension == "json")
}

fn json_module_code(filename: &str, source: &str) -> Result<String, MicroMetroError> {
    let value = serde_json::from_str::<serde_json::Value>(source).map_err(|error| {
        MicroMetroError::Parse {
            filename: filename.to_string(),
            message: error.to_string(),
        }
    })?;
    let json = serde_json::to_string(&value).map_err(|error| MicroMetroError::Serialize {
        filename: filename.to_string(),
        message: error.to_string(),
    })?;
    Ok(format!("module.exports = {json};"))
}
