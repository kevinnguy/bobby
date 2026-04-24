use std::fs;
use std::path::{Path, PathBuf};

use crate::graph::{build_graph, GraphConfig, ModuleGraph};
use crate::serialize::{serialize_graph, BundleOutput, SerializerConfig};
use crate::transform::{transform_source, MicroMetroError, TransformConfig, TransformOutput};

#[derive(Debug, Clone)]
pub struct Project {
    root: PathBuf,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ProjectFile {
    pub path: PathBuf,
    pub source: String,
}

impl Project {
    pub fn new(root: impl Into<PathBuf>) -> Self {
        Self { root: root.into() }
    }

    pub fn root(&self) -> &Path {
        &self.root
    }

    pub fn entry_path(&self, entry_file: impl AsRef<Path>) -> PathBuf {
        self.root.join(entry_file)
    }

    pub fn read_file(&self, file: impl AsRef<Path>) -> Result<ProjectFile, MicroMetroError> {
        let file = file.as_ref();
        let path = if file.is_absolute() || file.starts_with(&self.root) {
            file.to_path_buf()
        } else {
            self.root.join(file)
        };
        let source = fs::read_to_string(&path).map_err(|source| MicroMetroError::ReadFile {
            path: path.clone(),
            source,
        })?;

        Ok(ProjectFile { path, source })
    }

    pub fn transform_entry(
        &self,
        entry_file: impl AsRef<Path>,
        config: TransformConfig,
    ) -> Result<TransformOutput, MicroMetroError> {
        let file = self.read_file(entry_file)?;
        transform_source(file.path.to_string_lossy().as_ref(), &file.source, config)
    }

    pub fn build_graph(
        &self,
        entry_file: impl AsRef<Path>,
        config: GraphConfig,
    ) -> Result<ModuleGraph, MicroMetroError> {
        build_graph(self, entry_file, config)
    }

    pub fn bundle(
        &self,
        entry_file: impl AsRef<Path>,
        graph_config: GraphConfig,
        serializer_config: SerializerConfig,
    ) -> Result<BundleOutput, MicroMetroError> {
        let graph = self.build_graph(entry_file, graph_config)?;
        serialize_graph(&graph, serializer_config)
    }
}
