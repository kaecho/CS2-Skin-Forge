use crate::config::get_plugin_dir_from_config;
use crate::steam::validate_cs2_path;
use serde::Serialize;
use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};
use tauri::Manager;

const PLUGIN_FILES: &[&str] = &["PlayerSkinMod.dll", "PlayerSkinMod.json", "skins_en.json"];
const VERSION_FILE: &str = "plugin_version.txt";

const EMBEDDED_DLL: &[u8] =
    include_bytes!("../../../addons/counterstrikesharp/plugins/PlayerSkinMod/PlayerSkinMod.dll");
const EMBEDDED_MANIFEST: &[u8] =
    include_bytes!("../../../addons/counterstrikesharp/plugins/PlayerSkinMod/PlayerSkinMod.json");
const EMBEDDED_SKINS: &[u8] =
    include_bytes!("../../../addons/counterstrikesharp/plugins/PlayerSkinMod/skins_en.json");

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PluginCheckResult {
    pub all_present: bool,
    pub missing_files: Vec<String>,
    pub version_mismatch: bool,
    pub deployed_version: Option<String>,
    pub panel_version: String,
    pub counterstrikesharp_installed: bool,
    pub path_configured: bool,
}

fn get_embedded_bytes(filename: &str) -> Option<&'static [u8]> {
    match filename {
        "PlayerSkinMod.dll" => Some(EMBEDDED_DLL),
        "PlayerSkinMod.json" => Some(EMBEDDED_MANIFEST),
        "skins_en.json" => Some(EMBEDDED_SKINS),
        _ => None,
    }
}

fn find_source_in_resources(resource_dir: &Path, filename: &str) -> Option<PathBuf> {
    let candidates: &[&[&str]] = &[
        &["addons", "counterstrikesharp", "plugins", "PlayerSkinMod"],
        &[],
        &["PlayerSkinMod"],
        &[
            "data",
            "resources",
            "addons",
            "counterstrikesharp",
            "plugins",
            "PlayerSkinMod",
        ],
        &["addons"],
    ];

    for parts in candidates {
        let mut p = resource_dir.to_path_buf();
        for part in *parts {
            p.push(part);
        }
        p.push(filename);
        if p.exists() && fs::metadata(&p).map(|m| m.len()).unwrap_or(0) > 0 {
            return Some(p);
        }
    }
    None
}

fn check_counterstrikesharp(cs2_path: &Path) -> bool {
    let api_dir = cs2_path
        .join("addons")
        .join("counterstrikesharp")
        .join("api");
    if !api_dir.exists() {
        return false;
    }
    if cfg!(target_os = "windows") {
        api_dir.join("CounterStrikeSharp.API.dll").exists()
    } else {
        api_dir.join("CounterStrikeSharp.API.so").exists()
    }
}

fn deploy_counterstrikesharp(cs2_path: &Path) -> Result<String, String> {
    let platform_zip = if cfg!(target_os = "windows") {
        "counterstrikesharp-windows"
    } else {
        "counterstrikesharp-linux"
    };

    let api_url = "https://api.github.com/repos/roflmuffin/CounterStrikeSharp/releases/latest";
    let resp = ureq::get(api_url)
        .set("User-Agent", "CS2-Skin-Forge/auto-deploy")
        .timeout(std::time::Duration::from_secs(20))
        .call()
        .map_err(|e| format!("Failed to query GitHub API (check internet connection): {e}"))?;
    let json: serde_json::Value = resp
        .into_json()
        .map_err(|e| format!("Failed to parse API response: {e}"))?;
    let tag = json["tag_name"]
        .as_str()
        .ok_or_else(|| "Missing tag_name in CounterStrikeSharp release".to_string())?;
    let version = tag.strip_prefix('v').unwrap_or(tag);

    let dl_url = format!(
        "https://github.com/roflmuffin/CounterStrikeSharp/releases/download/{tag}/{platform_zip}-{version}.zip"
    );

    let resp = ureq::get(&dl_url)
        .set("User-Agent", "CS2-Skin-Forge/auto-deploy")
        .timeout(std::time::Duration::from_secs(600))
        .call()
        .map_err(|e| format!("Failed to download CounterStrikeSharp from {dl_url}: {e}"))?;
    let mut zip_bytes: Vec<u8> = Vec::new();
    resp.into_reader()
        .read_to_end(&mut zip_bytes)
        .map_err(|e| format!("Failed to read download: {e}"))?;
    if zip_bytes.is_empty() {
        return Err("Downloaded zip is empty.".to_string());
    }

    let cursor = std::io::Cursor::new(zip_bytes);
    let mut archive =
        zip::ZipArchive::new(cursor).map_err(|e| format!("Failed to open zip: {e}"))?;

    for i in 0..archive.len() {
        let mut file = archive
            .by_index(i)
            .map_err(|e| format!("Failed to read zip entry {i}: {e}"))?;
        let Some(out_path) = file.enclosed_name() else {
            continue;
        };
        let dest = cs2_path.join(&out_path);
        if file.is_dir() {
            fs::create_dir_all(&dest).ok();
        } else {
            if let Some(parent) = dest.parent() {
                fs::create_dir_all(parent).ok();
            }
            let mut outfile = fs::File::create(&dest)
                .map_err(|e| format!("Failed to create {}: {e}", dest.display()))?;
            std::io::copy(&mut file, &mut outfile)
                .map_err(|e| format!("Failed to extract {}: {e}", dest.display()))?;
        }
    }

    Ok(format!("CounterStrikeSharp {tag} installed successfully."))
}

fn deploy_addons_sync(resource_dir: PathBuf) -> Result<String, String> {
    let target_dir = get_plugin_dir_from_config()?;

    let cs2_path = target_dir
        .parent()
        .and_then(|p| p.parent())
        .and_then(|p| p.parent())
        .and_then(|p| p.parent())
        .ok_or_else(|| "Cannot determine CS2 game directory".to_string())?;

    validate_cs2_path(cs2_path)?;
    fs::create_dir_all(&target_dir).map_err(|e| e.to_string())?;

    let mut css_result = String::new();
    if !check_counterstrikesharp(cs2_path) {
        match deploy_counterstrikesharp(cs2_path) {
            Ok(msg) => css_result = format!(" | CounterStrikeSharp: {msg}"),
            Err(e) => css_result = format!(" | CounterStrikeSharp: download failed ({e})"),
        }
    }

    let mut deployed = Vec::new();
    let mut skipped = Vec::new();
    let mut verify_failed = Vec::new();
    let mut used_embedded = false;

    for file in PLUGIN_FILES {
        let src = find_source_in_resources(&resource_dir, file);
        let src_size = src
            .as_ref()
            .and_then(|p| fs::metadata(p).ok())
            .map(|m| m.len())
            .unwrap_or(0);

        if let Some(src_path) = src.filter(|_| src_size > 0) {
            let dst = target_dir.join(file);
            let dst_size = fs::metadata(&dst).map(|m| m.len()).unwrap_or(0);
            fs::copy(&src_path, &dst).map_err(|e| format!("Failed to copy {file}: {e}"))?;

            match fs::metadata(&dst) {
                Ok(meta) if meta.len() > 0 => {
                    let msg = if dst_size > 0 {
                        format!("{file} ({dst_size}B -> {src_size}B, bundled)")
                    } else {
                        format!("{file} ({src_size}B, bundled)")
                    };
                    deployed.push(msg);
                }
                _ => verify_failed.push(format!("{file} (copy succeeded but destination empty)")),
            }
        } else if let Some(embedded) = get_embedded_bytes(file) {
            if embedded.is_empty() {
                skipped.push(format!("{file} (embedded placeholder empty)"));
                continue;
            }
            let dst = target_dir.join(file);
            let dst_size = fs::metadata(&dst).map(|m| m.len()).unwrap_or(0);
            fs::write(&dst, embedded)
                .map_err(|e| format!("Failed to write {file} from embedded: {e}"))?;

            match fs::metadata(&dst) {
                Ok(meta) if meta.len() > 0 => {
                    let msg = if dst_size > 0 {
                        format!("{file} ({dst_size}B -> {}B, embedded)", embedded.len())
                    } else {
                        format!("{file} ({}B, embedded)", embedded.len())
                    };
                    deployed.push(msg);
                    used_embedded = true;
                }
                _ => verify_failed.push(format!("{file} (embedded write empty)")),
            }
        } else {
            skipped.push(file.to_string());
        }
    }

    if deployed.is_empty() && verify_failed.is_empty() {
        return Err(format!(
            "No plugin files found to deploy (resource dir: {}).",
            resource_dir.display()
        ));
    }

    let mut result = format!(
        "Deployed [{}] to {}",
        deployed.join(", "),
        target_dir.display()
    );
    if used_embedded {
        result.push_str(" | (from embedded)");
    }
    if !verify_failed.is_empty() {
        result.push_str(&format!(" | Verify-failed: [{}]", verify_failed.join(", ")));
    }
    if !skipped.is_empty() {
        result.push_str(&format!(" | Skipped: [{}]", skipped.join(", ")));
    }
    if !css_result.is_empty() {
        result.push_str(&css_result);
    }

    let version = env!("CARGO_PKG_VERSION");
    let version_path = target_dir.join(VERSION_FILE);
    fs::write(&version_path, version)
        .map_err(|e| format!("Failed to write version file: {e}"))?;
    result.push_str(&format!(" | Version: {version}"));

    Ok(result)
}

#[tauri::command]
pub fn check_plugin_files() -> Result<PluginCheckResult, String> {
    let panel_version = env!("CARGO_PKG_VERSION").to_string();
    let Ok(plugin_dir) = get_plugin_dir_from_config() else {
        return Ok(PluginCheckResult {
            all_present: false,
            missing_files: PLUGIN_FILES.iter().map(|s| s.to_string()).collect(),
            version_mismatch: false,
            deployed_version: None,
            panel_version,
            counterstrikesharp_installed: false,
            path_configured: false,
        });
    };

    let cs2_path = plugin_dir
        .parent()
        .and_then(|p| p.parent())
        .and_then(|p| p.parent())
        .and_then(|p| p.parent())
        .unwrap_or_else(|| Path::new(""));
    let css_installed = check_counterstrikesharp(cs2_path);

    let mut missing_files: Vec<String> = Vec::new();
    for file in PLUGIN_FILES {
        let path = plugin_dir.join(file);
        if !path.exists() || fs::metadata(&path).map(|m| m.len()).unwrap_or(0) == 0 {
            missing_files.push(file.to_string());
        }
    }

    let version_path = plugin_dir.join(VERSION_FILE);
    let deployed_version = if version_path.exists() {
        fs::read_to_string(&version_path)
            .ok()
            .map(|s| s.trim().to_string())
    } else {
        None
    };

    let version_mismatch = deployed_version
        .as_ref()
        .is_some_and(|v| v != &panel_version);

    Ok(PluginCheckResult {
        all_present: missing_files.is_empty() && !version_mismatch,
        missing_files,
        version_mismatch,
        deployed_version,
        panel_version,
        counterstrikesharp_installed: css_installed,
        path_configured: true,
    })
}

#[tauri::command]
pub async fn deploy_addons(app: tauri::AppHandle) -> Result<String, String> {
    let resource_dir = app
        .path()
        .resource_dir()
        .map_err(|e| format!("Cannot resolve resource directory: {e}"))?;

    tauri::async_runtime::spawn_blocking(move || deploy_addons_sync(resource_dir))
        .await
        .map_err(|e| format!("Deploy task panicked: {e}"))?
}
