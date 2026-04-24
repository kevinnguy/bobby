use std::env;
use std::process::ExitCode;

use micro_metro::{transform_file, GraphConfig, MicroMetroError, Project, SerializerConfig};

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
        eprintln!("       micro-metro bundle <project-root> [entry-file]");
        return Ok(());
    }

    match args[1].as_str() {
        "transform" if args.len() == 3 => {
            let output = transform_file(&args[2])?;
            println!("{}", output.code);
        }
        "bundle" if args.len() == 3 || args.len() == 4 => {
            let entry_file = args.get(3).map(String::as_str).unwrap_or("index.tsx");
            let project = Project::new(&args[2]);
            let output = project.bundle(
                entry_file,
                GraphConfig::default(),
                SerializerConfig::default(),
            )?;
            println!("{}", output.code);
        }
        _ => {
            eprintln!("usage: micro-metro transform <file>");
            eprintln!("       micro-metro bundle <project-root> [entry-file]");
        }
    }

    Ok(())
}
