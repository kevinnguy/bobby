use std::process::ExitCode;
use std::{env, fs};

use micro_metro::{
    transform_file, GraphConfig, MicroMetroError, Project, ResolveConfig, SerializerConfig,
};

fn main() -> ExitCode {
    match run() {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("{error}");
            for diagnostic in error.diagnostics() {
                eprintln!(
                    "{} {}",
                    diagnostic.code,
                    diagnostic.file.as_deref().unwrap_or("<unknown>")
                );
                eprintln!("{}", diagnostic.message);
            }
            ExitCode::FAILURE
        }
    }
}

fn run() -> Result<(), MicroMetroError> {
    let args = env::args().collect::<Vec<_>>();
    if args.len() < 3 {
        eprintln!("usage: micro-metro transform <file>");
        eprintln!("       micro-metro bundle <project-root> [entry-file] [externals-json-file]");
        return Ok(());
    }

    match args[1].as_str() {
        "transform" if args.len() == 3 => {
            let output = transform_file(&args[2])?;
            println!("{}", output.code);
        }
        "bundle" if (3..=5).contains(&args.len()) => {
            let entry_file = args.get(3).map(String::as_str).unwrap_or("index.tsx");
            let graph_config = match args.get(4) {
                Some(externals_file) => GraphConfig {
                    resolve: ResolveConfig {
                        externals: read_externals_file(externals_file)?,
                        ..ResolveConfig::default()
                    },
                    ..GraphConfig::default()
                },
                None => GraphConfig::default(),
            };
            let project = Project::new(&args[2]);
            let output = project.bundle(entry_file, graph_config, SerializerConfig::default())?;
            println!("{}", output.code);
        }
        _ => {
            eprintln!("usage: micro-metro transform <file>");
            eprintln!(
                "       micro-metro bundle <project-root> [entry-file] [externals-json-file]"
            );
        }
    }

    Ok(())
}

fn read_externals_file(path: &str) -> Result<Vec<String>, MicroMetroError> {
    let source = fs::read_to_string(path).map_err(|error| MicroMetroError::ReadFile {
        path: path.into(),
        source: error,
    })?;

    serde_json::from_str::<Vec<String>>(&source).map_err(|error| MicroMetroError::Serialize {
        filename: path.to_string(),
        message: format!("externals JSON must be a string array: {error}"),
    })
}
