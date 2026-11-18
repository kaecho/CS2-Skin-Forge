use crate::config::configured_cs2_path;
use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DirectoryInfo {
    pub candidates: Vec<String>,
    pub selected: Option<String>,
    pub valid: bool,
    pub needs_choice: bool,
    pub steam_found: bool,
    pub searched: Vec<String>,
}

fn windows_drives() -> Vec<String> {
    if !cfg!(target_os = "windows") {
        return Vec::new();
    }
    ('C'..='Z').map(|c| format!("{c}:\\")).collect()
}

fn steam_roots() -> Vec<PathBuf> {
    let mut roots = Vec::new();
    if cfg!(target_os = "windows") {
        for drive in windows_drives() {
            for hint in [
                "Steam",
                "SteamLibrary",
                "Games\\Steam",
                "Games\\SteamLibrary",
                "Program Files (x86)\\Steam",
                "Program Files\\Steam",
            ] {
                roots.push(PathBuf::from(format!("{drive}{hint}")));
            }
        }
    } else if cfg!(target_os = "macos") {
        if let Some(home) = dirs::home_dir() {
            roots.push(home.join("Library/Application Support/Steam"));
        }
    } else if let Some(home) = dirs::home_dir() {
        roots.push(home.join(".steam/steam"));
        roots.push(home.join(".local/share/Steam"));
        roots.push(home.join(".var/app/com.valvesoftware.Steam/.local/share/Steam"));
    }
    roots
}

fn push_library(libraries: &mut Vec<PathBuf>, candidate: PathBuf) {
    if candidate.join("steamapps").is_dir() && !libraries.iter().any(|l| *l == candidate) {
        libraries.push(candidate);
    }
}

pub fn parse_library_folders(vdf_path: &Path) -> Vec<PathBuf> {
    let Ok(content) = fs::read_to_string(vdf_path) else {
        return Vec::new();
    };
    let mut libs = Vec::new();
    for line in content.lines() {
        let line = line.trim();
        if let Some(rest) = line.strip_prefix("\"path\"") {
            let value = rest.trim().trim_matches('"');
            if !value.is_empty() {
                libs.push(PathBuf::from(value.replace("\\\\", "\\")));
            }
        }
    }
    libs
}

fn steam_libraries() -> Vec<PathBuf> {
    let mut roots = steam_roots();
    for drive in windows_drives() {
        if let Ok(entries) = fs::read_dir(&drive) {
            for entry in entries.flatten() {
                let path = entry.path();
                if path.is_dir() {
                    roots.push(path);
                }
            }
        }
    }

    let mut libraries: Vec<PathBuf> = Vec::new();
    for root in roots {
        push_library(&mut libraries, root.clone());
        for lib in parse_library_folders(&root.join("config").join("libraryfolders.vdf")) {
            push_library(&mut libraries, lib);
        }
    }
    libraries
}

pub fn cs2_dir_in(library: &Path) -> PathBuf {
    library
        .join("steamapps")
        .join("common")
        .join("Counter-Strike Global Offensive")
        .join("game")
        .join("csgo")
}

pub fn validate_cs2_path(cs2_path: &Path) -> Result<(), String> {
    if !cs2_path.is_dir() {
        return Err(format!(
            "CS2 path does not exist: {}. Pick the game/csgo folder of your CS2 install.",
            cs2_path.display()
        ));
    }

    let markers = [
        "gameinfo.gi",
        "addons",
        "csgo.exe",
        "csgo_linux64",
        "pak01_dir.vpk",
    ];
    if !markers.iter().any(|marker| cs2_path.join(marker).exists()) {
        return Err(format!(
            "{} does not look like a CS2 install (none of {} found).",
            cs2_path.display(),
            markers.join(", ")
        ));
    }

    Ok(())
}

pub fn find_cs2(libraries: &[PathBuf]) -> (Vec<PathBuf>, Vec<String>) {
    let mut candidates: Vec<PathBuf> = Vec::new();
    let mut searched: Vec<String> = Vec::new();

    for library in libraries {
        let cs2 = cs2_dir_in(library);
        searched.push(cs2.to_string_lossy().to_string());
        if validate_cs2_path(&cs2).is_ok() && !candidates.iter().any(|c| *c == cs2) {
            candidates.push(cs2);
        }
    }

    (candidates, searched)
}

pub fn directory_info(
    configured: Option<PathBuf>,
    candidates: Vec<PathBuf>,
    steam_found: bool,
    searched: Vec<String>,
) -> DirectoryInfo {
    let configured_valid = configured.filter(|path| validate_cs2_path(path).is_ok());

    let selected = match (&configured_valid, candidates.len()) {
        (Some(path), _) => Some(path.clone()),
        (None, 1) => Some(candidates[0].clone()),
        _ => None,
    };

    let selected = selected.map(|path| path.to_string_lossy().to_string());
    let valid = selected
        .as_deref()
        .is_some_and(|path| validate_cs2_path(Path::new(path)).is_ok());

    DirectoryInfo {
        candidates: candidates
            .iter()
            .map(|path| path.to_string_lossy().to_string())
            .collect(),
        selected,
        valid,
        needs_choice: configured_valid.is_none() && candidates.len() > 1,
        steam_found,
        searched,
    }
}

#[tauri::command]
pub fn detect_cs2_path() -> Result<DirectoryInfo, String> {
    let libraries = steam_libraries();
    let (mut candidates, mut searched) = find_cs2(&libraries);
    let configured = configured_cs2_path();

    if let Some(path) = &configured {
        if path.is_dir() && !candidates.iter().any(|c| c == path) {
            candidates.push(path.clone());
        }
    }

    searched.truncate(20);
    Ok(directory_info(
        configured,
        candidates,
        !libraries.is_empty(),
        searched,
    ))
}

#[tauri::command]
pub fn select_cs2_path(path: String) -> Result<DirectoryInfo, String> {
    let candidate = PathBuf::from(&path);
    validate_cs2_path(&candidate)?;

    let mut info = detect_cs2_path()?;
    let display = candidate.to_string_lossy().to_string();
    if !info.candidates.contains(&display) {
        info.candidates.push(display.clone());
    }
    info.selected = Some(display);
    info.valid = true;
    info.needs_choice = false;
    Ok(info)
}

#[cfg(test)]
mod tests {
    use super::*;

    struct Scratch(PathBuf);

    impl Scratch {
        fn new(name: &str) -> Self {
            let dir = std::env::temp_dir().join(format!("cs2skinmod-test-{name}"));
            fs::remove_dir_all(&dir).ok();
            fs::create_dir_all(&dir).unwrap();
            Scratch(dir)
        }

        fn path(&self) -> &Path {
            &self.0
        }
    }

    impl Drop for Scratch {
        fn drop(&mut self) {
            fs::remove_dir_all(&self.0).ok();
        }
    }

    fn write_file(path: &Path) {
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, b"x").unwrap();
    }

    fn make_cs2_install(library: &Path) {
        write_file(&cs2_dir_in(library).join("gameinfo.gi"));
    }

    #[test]
    fn parses_library_folders_entries() {
        let scratch = Scratch::new("vdf");
        let vdf = scratch.path().join("libraryfolders.vdf");
        fs::write(
            &vdf,
            "\"libraryfolders\"\n{\n\t\"0\"\n\t{\n\t\t\"path\"\t\t\"C:\\\\Program Files (x86)\\\\Steam\"\n\t}\n\t\"1\"\n\t{\n\t\t\"path\"\t\t\"D:\\\\Games\\\\SteamLibrary\"\n\t}\n}\n",
        )
        .unwrap();

        let libraries = parse_library_folders(&vdf);
        assert_eq!(
            libraries,
            vec![
                PathBuf::from("C:\\Program Files (x86)\\Steam"),
                PathBuf::from("D:\\Games\\SteamLibrary"),
            ]
        );
    }

    #[test]
    fn missing_vdf_yields_no_libraries() {
        let scratch = Scratch::new("vdf-missing");
        assert!(parse_library_folders(&scratch.path().join("nope.vdf")).is_empty());
    }

    #[test]
    fn finds_the_library_that_holds_cs2() {
        let scratch = Scratch::new("find");
        let empty = scratch.path().join("empty-library");
        let game = scratch.path().join("games");
        fs::create_dir_all(&empty).unwrap();
        make_cs2_install(&game);

        let (candidates, searched) = find_cs2(&[empty.clone(), game.clone()]);
        assert_eq!(candidates, vec![cs2_dir_in(&game)]);
        assert_eq!(searched.len(), 2);
    }

    #[test]
    fn single_install_is_selected_automatically() {
        let scratch = Scratch::new("auto-select");
        let only = scratch.path().join("only");
        make_cs2_install(&only);

        let info = directory_info(None, vec![cs2_dir_in(&only)], true, Vec::new());
        assert!(info.valid);
        assert!(!info.needs_choice);
        assert_eq!(
            info.selected,
            Some(cs2_dir_in(&only).to_string_lossy().to_string())
        );
    }

    #[test]
    fn several_installs_without_a_configured_path_need_a_choice() {
        let scratch = Scratch::new("choose");
        let first = scratch.path().join("first");
        let second = scratch.path().join("second");
        make_cs2_install(&first);
        make_cs2_install(&second);

        let info = directory_info(
            None,
            vec![cs2_dir_in(&first), cs2_dir_in(&second)],
            true,
            Vec::new(),
        );
        assert!(!info.valid);
        assert!(info.needs_choice);
        assert_eq!(info.selected, None);
    }

    #[test]
    fn a_valid_configured_path_wins_over_detection() {
        let scratch = Scratch::new("configured");
        let detected = scratch.path().join("detected");
        let chosen = scratch.path().join("chosen");
        make_cs2_install(&detected);
        make_cs2_install(&chosen);

        let info = directory_info(
            Some(cs2_dir_in(&chosen)),
            vec![cs2_dir_in(&detected), cs2_dir_in(&chosen)],
            true,
            Vec::new(),
        );
        assert!(info.valid);
        assert!(!info.needs_choice);
        assert_eq!(
            info.selected,
            Some(cs2_dir_in(&chosen).to_string_lossy().to_string())
        );
    }

    #[test]
    fn rejects_invalid_or_missing_cs2_paths() {
        let scratch = Scratch::new("reject");
        assert!(validate_cs2_path(scratch.path()).is_err());
        assert!(validate_cs2_path(&scratch.path().join("missing")).is_err());
        write_file(&scratch.path().join("gameinfo.gi"));
        assert!(validate_cs2_path(scratch.path()).is_ok());
    }
}
