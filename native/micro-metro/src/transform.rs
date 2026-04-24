use std::fs;
use std::path::{Path, PathBuf};

use oxc_allocator::Allocator;
use oxc_codegen::Codegen;
use oxc_parser::Parser;
use oxc_semantic::SemanticBuilder;
use oxc_span::SourceType as OxcSourceType;
use oxc_transformer::{
    EnvOptions, JsxOptions, JsxRuntime as OxcJsxRuntime, TransformOptions as OxcTransformOptions,
    Transformer, TypeScriptOptions,
};
use thiserror::Error;

use crate::diagnostics::{DiagnosticCode, MicroMetroDiagnostic};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum JsxRuntime {
    Automatic,
    Classic,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TransformConfig {
    pub jsx_runtime: JsxRuntime,
    pub jsx_import_source: String,
    pub jsx_pragma: String,
    pub jsx_pragma_frag: String,
    pub sourcemap: bool,
    pub target: String,
}

impl Default for TransformConfig {
    fn default() -> Self {
        Self {
            jsx_runtime: JsxRuntime::Automatic,
            jsx_import_source: "react".to_string(),
            jsx_pragma: "React.createElement".to_string(),
            jsx_pragma_frag: "React.Fragment".to_string(),
            sourcemap: false,
            target: "es2020".to_string(),
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TransformOutput {
    pub filename: String,
    pub code: String,
    pub map: Option<String>,
    pub diagnostics: Vec<MicroMetroDiagnostic>,
}

#[derive(Debug, Error)]
pub enum MicroMetroError {
    #[error("failed to read {path}: {source}")]
    ReadFile {
        path: PathBuf,
        source: std::io::Error,
    },
    #[error("parse error in {filename}: {message}")]
    Parse { filename: String, message: String },
    #[error("transform error in {filename}: {message}")]
    Transform { filename: String, message: String },
    #[error("unresolved import {specifier} from {importer}: {message}")]
    UnresolvedImport {
        importer: PathBuf,
        specifier: String,
        message: String,
    },
    #[error("unsupported external import {specifier} from {importer}")]
    UnsupportedExternal {
        importer: PathBuf,
        specifier: String,
    },
    #[error("unsupported require in {filename}: {message}")]
    UnsupportedRequire { filename: String, message: String },
    #[error("serialize error in {filename}: {message}")]
    Serialize { filename: String, message: String },
}

impl MicroMetroError {
    pub fn diagnostics(&self) -> Vec<MicroMetroDiagnostic> {
        match self {
            Self::ReadFile { path, source } => {
                vec![
                    MicroMetroDiagnostic::error(DiagnosticCode::IoError, source.to_string())
                        .with_file(path.to_string_lossy()),
                ]
            }
            Self::Parse { filename, message } => {
                vec![
                    MicroMetroDiagnostic::error(DiagnosticCode::ParseError, message.clone())
                        .with_file(filename.clone()),
                ]
            }
            Self::Transform { filename, message } => {
                vec![
                    MicroMetroDiagnostic::error(DiagnosticCode::TransformError, message.clone())
                        .with_file(filename.clone()),
                ]
            }
            Self::UnresolvedImport {
                importer,
                specifier,
                message,
            } => {
                vec![MicroMetroDiagnostic::error(
                    DiagnosticCode::UnresolvedImport,
                    format!("{specifier}: {message}"),
                )
                .with_file(importer.to_string_lossy())]
            }
            Self::UnsupportedExternal {
                importer,
                specifier,
            } => {
                vec![MicroMetroDiagnostic::error(
                    DiagnosticCode::UnsupportedExternal,
                    format!("unsupported external module `{specifier}`"),
                )
                .with_file(importer.to_string_lossy())]
            }
            Self::UnsupportedRequire { filename, message } => {
                vec![MicroMetroDiagnostic::error(
                    DiagnosticCode::UnsupportedRequire,
                    message.clone(),
                )
                .with_file(filename.clone())]
            }
            Self::Serialize { filename, message } => {
                vec![
                    MicroMetroDiagnostic::error(DiagnosticCode::SerializeError, message.clone())
                        .with_file(filename.clone()),
                ]
            }
        }
    }
}

pub fn transform_file(path: impl AsRef<Path>) -> Result<TransformOutput, MicroMetroError> {
    let path = path.as_ref();
    let source = fs::read_to_string(path).map_err(|source| MicroMetroError::ReadFile {
        path: path.to_path_buf(),
        source,
    })?;
    transform_source(
        path.to_string_lossy().as_ref(),
        &source,
        TransformConfig::default(),
    )
}

pub fn transform_source(
    filename: &str,
    source_text: &str,
    config: TransformConfig,
) -> Result<TransformOutput, MicroMetroError> {
    let allocator = Allocator::default();
    let source_type = OxcSourceType::from_path(filename).unwrap_or_default();
    let parser_return = Parser::new(&allocator, source_text, source_type).parse();

    if parser_return.panicked || !parser_return.errors.is_empty() {
        let message = parser_return
            .errors
            .iter()
            .map(|error| error.to_string())
            .collect::<Vec<_>>()
            .join("\n");
        return Err(MicroMetroError::Parse {
            filename: filename.to_string(),
            message,
        });
    }

    let mut program = parser_return.program;
    let semantic_return = SemanticBuilder::new().build(&program);

    if !semantic_return.errors.is_empty() {
        let message = semantic_return
            .errors
            .iter()
            .map(|error| error.to_string())
            .collect::<Vec<_>>()
            .join("\n");
        return Err(MicroMetroError::Transform {
            filename: filename.to_string(),
            message,
        });
    }

    let scoping = semantic_return.semantic.into_scoping();
    let transform_options = build_transform_options(&config);
    let path = Path::new(filename);
    let transformer = Transformer::new(&allocator, path, &transform_options);
    let transformer_return = transformer.build_with_scoping(scoping, &mut program);

    if !transformer_return.errors.is_empty() {
        let message = transformer_return
            .errors
            .iter()
            .map(|error| error.to_string())
            .collect::<Vec<_>>()
            .join("\n");
        return Err(MicroMetroError::Transform {
            filename: filename.to_string(),
            message,
        });
    }

    let codegen_return = Codegen::new().build(&program);

    Ok(TransformOutput {
        filename: filename.to_string(),
        code: codegen_return.code,
        map: codegen_return.map.map(|map| map.to_json_string()),
        diagnostics: vec![],
    })
}

fn build_transform_options(config: &TransformConfig) -> OxcTransformOptions {
    let mut transform_options = OxcTransformOptions::default();

    if let Ok(env) = EnvOptions::from_target(&config.target) {
        transform_options.env = env;
    }

    transform_options.jsx = match config.jsx_runtime {
        JsxRuntime::Automatic => JsxOptions {
            runtime: OxcJsxRuntime::Automatic,
            import_source: Some(config.jsx_import_source.clone()),
            ..Default::default()
        },
        JsxRuntime::Classic => JsxOptions {
            runtime: OxcJsxRuntime::Classic,
            pragma: Some(config.jsx_pragma.clone()),
            pragma_frag: Some(config.jsx_pragma_frag.clone()),
            ..Default::default()
        },
    };

    transform_options.typescript = TypeScriptOptions::default();
    transform_options
}
