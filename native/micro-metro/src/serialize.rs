use std::collections::HashMap;
use std::path::PathBuf;

use oxc_allocator::Allocator;
use oxc_ast::ast::{
    BindingPatternKind, Declaration, ExportDefaultDeclarationKind, ImportDeclarationSpecifier,
    ModuleExportName, Statement,
};
use oxc_parser::Parser;
use oxc_span::SourceType as OxcSourceType;

use crate::analyze::collect_static_requires;
use crate::graph::{is_json_path, GraphDependencyTarget, GraphModule, ModuleGraph};
use crate::transform::MicroMetroError;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SerializerConfig {
    pub externals_global: String,
    pub register_global: String,
}

impl Default for SerializerConfig {
    fn default() -> Self {
        Self {
            externals_global: "__BOBBY_GENERATED_EXTERNALS__".to_string(),
            register_global: "__BOBBY_REGISTER_GENERATED_APP__".to_string(),
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct BundleOutput {
    pub code: String,
    pub entry_module_id: usize,
    pub modules: usize,
}

#[derive(Debug, Clone)]
struct Replacement {
    start: usize,
    end: usize,
    text: String,
}

pub fn serialize_graph(
    graph: &ModuleGraph,
    config: SerializerConfig,
) -> Result<BundleOutput, MicroMetroError> {
    let module_ids = graph
        .modules
        .iter()
        .map(|module| (module.path.clone(), module.id))
        .collect::<HashMap<_, _>>();
    let entry_module_id = module_ids.get(&graph.entry).copied().unwrap_or(0);

    let mut module_entries = Vec::new();
    for module in &graph.modules {
        let lowered = lower_module(module, &module_ids)?;
        module_entries.push(format!(
            "{}: function(__mm_require, module, exports, __mm_default) {{\n{}\n}}",
            module.id,
            indent(&lowered, "      ")
        ));
    }

    let code = format!(
        r#"(function(global) {{
  const externals = global.{externals_global} || {{}};
  const modules = {{
      {modules}
  }};
  const cache = {{}};

  function __mm_default(value) {{
    if (value && value.__esModule) return value.default;
    if (value && Object.prototype.hasOwnProperty.call(value, "default")) return value.default;
    return value;
  }}

  function __mm_require(id) {{
    if (typeof id === "string") {{
      if (Object.prototype.hasOwnProperty.call(externals, id)) return externals[id];
      throw new Error("MicroMetro external not provided: " + id);
    }}
    if (cache[id]) return cache[id].exports;
    const factory = modules[id];
    if (!factory) throw new Error("MicroMetro module not found: " + id);
    const module = {{ exports: {{}} }};
    cache[id] = module;
    factory(__mm_require, module, module.exports, __mm_default);
    return module.exports;
  }}

  const entry = __mm_require({entry_module_id});
  const root = entry && entry.__esModule ? entry.default : (entry.default || entry);
  if (typeof global.{register_global} === "function") {{
    global.{register_global}(root);
  }}
  return root;
}})(globalThis);
"#,
        externals_global = config.externals_global,
        modules = module_entries.join(",\n      "),
        entry_module_id = entry_module_id,
        register_global = config.register_global,
    );

    Ok(BundleOutput {
        code,
        entry_module_id,
        modules: graph.modules.len(),
    })
}

fn lower_module(
    module: &GraphModule,
    module_ids: &HashMap<PathBuf, usize>,
) -> Result<String, MicroMetroError> {
    if is_json_path(&module.path) {
        return Ok(module.code.clone());
    }

    let allocator = Allocator::default();
    let filename = module.path.to_string_lossy();
    let source_type = OxcSourceType::from_path(filename.as_ref()).unwrap_or_default();
    let parser_return = Parser::new(&allocator, &module.code, source_type).parse();

    if parser_return.panicked || !parser_return.errors.is_empty() {
        let message = parser_return
            .errors
            .iter()
            .map(|error| error.to_string())
            .collect::<Vec<_>>()
            .join("\n");
        return Err(MicroMetroError::Serialize {
            filename: filename.to_string(),
            message,
        });
    }

    let mut replacements = Vec::new();
    let mut import_index = 0usize;

    for statement in parser_return.program.body.iter() {
        match statement {
            Statement::ImportDeclaration(import_decl) => {
                let specifier = import_decl.source.value.to_string();
                let require_arg = require_arg_for(module, &specifier, module_ids)?;
                let replacement = lower_import(
                    &specifier,
                    &require_arg,
                    import_decl.specifiers.as_ref(),
                    import_index,
                );
                import_index += 1;
                replacements.push(Replacement {
                    start: import_decl.span.start as usize,
                    end: import_decl.span.end as usize,
                    text: replacement,
                });
            }
            Statement::ExportDefaultDeclaration(export_decl) => {
                let source =
                    source_slice(&module.code, export_decl.span.start, export_decl.span.end);
                replacements.push(Replacement {
                    start: export_decl.span.start as usize,
                    end: export_decl.span.end as usize,
                    text: lower_default_export(source, &export_decl.declaration, &filename)?,
                });
            }
            Statement::ExportNamedDeclaration(export_decl) => {
                if export_decl.source.is_some() {
                    return Err(MicroMetroError::Serialize {
                        filename: filename.to_string(),
                        message: "re-export declarations are not supported yet".to_string(),
                    });
                }

                let replacement = if let Some(declaration) = &export_decl.declaration {
                    lower_named_declaration_export(&module.code, declaration, &filename)?
                } else {
                    lower_named_specifier_export(&export_decl.specifiers)
                };

                replacements.push(Replacement {
                    start: export_decl.span.start as usize,
                    end: export_decl.span.end as usize,
                    text: replacement,
                });
            }
            Statement::ExportAllDeclaration(_) => {
                return Err(MicroMetroError::Serialize {
                    filename: filename.to_string(),
                    message: "export * declarations are not supported yet".to_string(),
                });
            }
            _ => {}
        }
    }

    for require in collect_static_requires(&filename, &parser_return.program)? {
        let require_arg = require_arg_for(module, &require.source, module_ids)?;
        replacements.push(Replacement {
            start: require.start,
            end: require.end,
            text: format!("__mm_require({require_arg})"),
        });
    }

    replacements.sort_by_key(|replacement| replacement.start);
    let mut lowered =
        String::from("Object.defineProperty(exports, \"__esModule\", { value: true });\n");
    let mut cursor = 0usize;

    for replacement in replacements {
        lowered.push_str(&module.code[cursor..replacement.start]);
        lowered.push_str(&replacement.text);
        cursor = replacement.end;
    }
    lowered.push_str(&module.code[cursor..]);

    Ok(lowered)
}

fn lower_import(
    specifier: &str,
    require_arg: &str,
    specifiers: Option<&oxc_allocator::Vec<'_, ImportDeclarationSpecifier<'_>>>,
    import_index: usize,
) -> String {
    let Some(specifiers) = specifiers else {
        return format!("__mm_require({require_arg});");
    };

    if specifiers.is_empty() {
        return format!("__mm_require({require_arg});");
    }

    let import_binding = format!("__mm_import_{import_index}");
    let mut lines = vec![format!(
        "const {import_binding} = __mm_require({require_arg});"
    )];

    for specifier in specifiers {
        match specifier {
            ImportDeclarationSpecifier::ImportDefaultSpecifier(default_spec) => {
                lines.push(format!(
                    "const {} = __mm_default({import_binding});",
                    default_spec.local.name
                ));
            }
            ImportDeclarationSpecifier::ImportNamespaceSpecifier(namespace_spec) => {
                lines.push(format!(
                    "const {} = {import_binding};",
                    namespace_spec.local.name
                ));
            }
            ImportDeclarationSpecifier::ImportSpecifier(import_spec) => {
                let imported = module_export_name(&import_spec.imported);
                let local = import_spec.local.name.to_string();
                if imported == local {
                    lines.push(format!("const {{ {imported} }} = {import_binding};"));
                } else {
                    lines.push(format!(
                        "const {{ {imported}: {local} }} = {import_binding};"
                    ));
                }
            }
        }
    }

    if specifier == "react/jsx-runtime" {
        lines.push(String::new());
    }

    lines.join("\n")
}

fn lower_default_export(
    source: &str,
    declaration: &ExportDefaultDeclarationKind,
    filename: &str,
) -> Result<String, MicroMetroError> {
    match declaration {
        ExportDefaultDeclarationKind::FunctionDeclaration(function) => {
            if let Some(id) = &function.id {
                let function_source = strip_export_default_prefix(source);
                Ok(format!("{function_source}\nexports.default = {};", id.name))
            } else {
                let expression_source = strip_export_default_prefix(source);
                Ok(format!("exports.default = {expression_source};"))
            }
        }
        ExportDefaultDeclarationKind::ClassDeclaration(class) => {
            if let Some(id) = &class.id {
                let class_source = strip_export_default_prefix(source);
                Ok(format!("{class_source}\nexports.default = {};", id.name))
            } else {
                let expression_source = strip_export_default_prefix(source);
                Ok(format!("exports.default = {expression_source};"))
            }
        }
        _ => {
            let expression_source = strip_export_default_prefix(source);
            if expression_source.is_empty() {
                return Err(MicroMetroError::Serialize {
                    filename: filename.to_string(),
                    message: "unable to lower default export".to_string(),
                });
            }
            Ok(format!("exports.default = {expression_source};"))
        }
    }
}

fn lower_named_declaration_export(
    module_code: &str,
    declaration: &Declaration,
    filename: &str,
) -> Result<String, MicroMetroError> {
    match declaration {
        Declaration::FunctionDeclaration(function) => {
            let Some(id) = &function.id else {
                return Err(MicroMetroError::Serialize {
                    filename: filename.to_string(),
                    message: "anonymous named function export is not valid".to_string(),
                });
            };
            let declaration_source =
                source_slice(module_code, function.span.start, function.span.end);
            Ok(format!("{declaration_source}\nexports.{0} = {0};", id.name))
        }
        Declaration::ClassDeclaration(class) => {
            let Some(id) = &class.id else {
                return Err(MicroMetroError::Serialize {
                    filename: filename.to_string(),
                    message: "anonymous named class export is not valid".to_string(),
                });
            };
            let declaration_source = source_slice(module_code, class.span.start, class.span.end);
            Ok(format!("{declaration_source}\nexports.{0} = {0};", id.name))
        }
        Declaration::VariableDeclaration(variable) => {
            let declaration_source =
                source_slice(module_code, variable.span.start, variable.span.end);
            let mut lines = vec![declaration_source.to_string()];
            for declarator in variable.declarations.iter() {
                let BindingPatternKind::BindingIdentifier(id) = &declarator.id.kind else {
                    return Err(MicroMetroError::Serialize {
                        filename: filename.to_string(),
                        message: "only identifier variable exports are supported".to_string(),
                    });
                };
                lines.push(format!("exports.{0} = {0};", id.name));
            }
            Ok(lines.join("\n"))
        }
        _ => Err(MicroMetroError::Serialize {
            filename: filename.to_string(),
            message: "unsupported named export declaration".to_string(),
        }),
    }
}

fn lower_named_specifier_export(
    specifiers: &oxc_allocator::Vec<'_, oxc_ast::ast::ExportSpecifier<'_>>,
) -> String {
    specifiers
        .iter()
        .map(|specifier| {
            let local = module_export_name(&specifier.local);
            let exported = module_export_name(&specifier.exported);
            format!("exports.{exported} = {local};")
        })
        .collect::<Vec<_>>()
        .join("\n")
}

fn require_arg_for(
    module: &GraphModule,
    specifier: &str,
    module_ids: &HashMap<PathBuf, usize>,
) -> Result<String, MicroMetroError> {
    let dependency = module
        .dependencies
        .iter()
        .find(|dependency| dependency.specifier == specifier)
        .ok_or_else(|| MicroMetroError::Serialize {
            filename: module.path.to_string_lossy().to_string(),
            message: format!("missing dependency metadata for `{specifier}`"),
        })?;

    match &dependency.target {
        GraphDependencyTarget::External(external) => Ok(js_string(external)),
        GraphDependencyTarget::Local(path) => module_ids
            .get(path)
            .map(|id| id.to_string())
            .ok_or_else(|| MicroMetroError::Serialize {
                filename: module.path.to_string_lossy().to_string(),
                message: format!("resolved module is missing from graph: {}", path.display()),
            }),
    }
}

fn strip_export_default_prefix(source: &str) -> &str {
    source
        .trim()
        .strip_prefix("export default")
        .unwrap_or(source)
        .trim()
}

fn source_slice(source: &str, start: u32, end: u32) -> &str {
    &source[start as usize..end as usize]
}

fn module_export_name(name: &ModuleExportName) -> String {
    name.name().to_string()
}

fn js_string(value: &str) -> String {
    serde_json::to_string(value).expect("string serialization should not fail")
}

fn indent(source: &str, prefix: &str) -> String {
    source
        .lines()
        .map(|line| format!("{prefix}{line}"))
        .collect::<Vec<_>>()
        .join("\n")
}
