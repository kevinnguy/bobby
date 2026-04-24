use oxc_allocator::Allocator;
use oxc_ast::ast::{Argument, CallExpression, Expression, Program, Statement};
use oxc_ast_visit::{walk, Visit};
use oxc_parser::Parser;
use oxc_span::SourceType as OxcSourceType;

use crate::transform::MicroMetroError;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ImportDependency {
    pub source: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct StaticRequire {
    pub source: String,
    pub start: usize,
    pub end: usize,
}

pub fn analyze_imports(
    filename: &str,
    source_text: &str,
) -> Result<Vec<ImportDependency>, MicroMetroError> {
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

    let mut imports = Vec::new();

    for statement in parser_return.program.body.iter() {
        match statement {
            Statement::ImportDeclaration(import_decl) => {
                imports.push(ImportDependency {
                    source: import_decl.source.value.to_string(),
                });
            }
            Statement::ExportNamedDeclaration(export_decl) => {
                if let Some(source) = &export_decl.source {
                    imports.push(ImportDependency {
                        source: source.value.to_string(),
                    });
                }
            }
            Statement::ExportAllDeclaration(export_all) => {
                imports.push(ImportDependency {
                    source: export_all.source.value.to_string(),
                });
            }
            _ => {}
        }
    }

    for require in collect_static_requires(filename, &parser_return.program)? {
        imports.push(ImportDependency {
            source: require.source,
        });
    }

    imports.sort_by(|a, b| a.source.cmp(&b.source));
    imports.dedup_by(|a, b| a.source == b.source);
    Ok(imports)
}

pub fn collect_static_requires<'a>(
    filename: &str,
    program: &Program<'a>,
) -> Result<Vec<StaticRequire>, MicroMetroError> {
    let mut collector = RequireCollector::default();
    collector.visit_program(program);

    if let Some(message) = collector.unsupported {
        return Err(MicroMetroError::UnsupportedRequire {
            filename: filename.to_string(),
            message,
        });
    }

    collector.requires.sort_by(|a, b| a.start.cmp(&b.start));
    Ok(collector.requires)
}

#[derive(Default)]
struct RequireCollector {
    requires: Vec<StaticRequire>,
    unsupported: Option<String>,
}

impl<'a> Visit<'a> for RequireCollector {
    fn visit_call_expression(&mut self, call: &CallExpression<'a>) {
        if is_require_callee(&call.callee) {
            match static_require_source(call) {
                Some(source) => self.requires.push(StaticRequire {
                    source,
                    start: call.span.start as usize,
                    end: call.span.end as usize,
                }),
                None => {
                    self.unsupported.get_or_insert_with(|| {
                        "require(...) must use exactly one string literal argument".to_string()
                    });
                }
            }
        }

        walk::walk_call_expression(self, call);
    }
}

fn is_require_callee(callee: &Expression) -> bool {
    matches!(callee, Expression::Identifier(identifier) if identifier.name == "require")
}

fn static_require_source(call: &CallExpression) -> Option<String> {
    if call.arguments.len() != 1 {
        return None;
    }

    match call.arguments.first()? {
        Argument::StringLiteral(literal) => Some(literal.value.to_string()),
        _ => None,
    }
}
