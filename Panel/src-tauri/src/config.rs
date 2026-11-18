use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppConfig {
    pub language: Option<String>,
    #[serde(rename = "cs2Path")]
    pub cs2_path: Option<String>,
    #[serde(rename = "autoApply", default)]
    pub auto_apply: bool,
}

impl Default for AppConfig {
    fn default() -> Self {
        Self {
            language: Some("english".to_string()),
            cs2_path: None,
            auto_apply: false,
        }
    }
}

pub fn app_config_dir() -> PathBuf {
    let mut path = dirs::config_dir().unwrap_or_else(|| PathBuf::from("."));
    path.push("CS2-Skin-Mod");
    fs::create_dir_all(&path).ok();
    path
}

pub fn get_config_path() -> PathBuf {
    app_config_dir().join("config.json")
}

pub fn get_presets_path() -> PathBuf {
    app_config_dir().join("presets.json")
}

pub fn configured_cs2_path() -> Option<PathBuf> {
    let data = fs::read_to_string(get_config_path()).ok()?;
    let config: AppConfig = serde_json::from_str(&data).ok()?;
    config.cs2_path.filter(|s| !s.trim().is_empty()).map(PathBuf::from)
}

pub fn get_plugin_dir_from_config() -> Result<PathBuf, String> {
    let cs2_path = configured_cs2_path()
        .ok_or_else(|| "CS2 path not configured. Please set it in Settings.".to_string())?;
    Ok(cs2_path
        .join("addons")
        .join("counterstrikesharp")
        .join("plugins")
        .join("PlayerSkinMod"))
}

pub fn get_loadout_path_from_config() -> Option<PathBuf> {
    get_plugin_dir_from_config()
        .ok()
        .map(|dir| dir.join("player_loadout.json"))
}

#[tauri::command]
pub fn get_config() -> Result<AppConfig, String> {
    let path = get_config_path();
    if !path.exists() {
        return Ok(AppConfig::default());
    }
    let data = fs::read_to_string(&path).map_err(|e| e.to_string())?;
    let config: AppConfig = serde_json::from_str(&data).unwrap_or_default();
    Ok(config)
}

#[tauri::command]
pub fn save_config(config: AppConfig) -> Result<(), String> {
    let path = get_config_path();
    let data = serde_json::to_string_pretty(&config).map_err(|e| e.to_string())?;
    fs::write(&path, data).map_err(|e| e.to_string())
}

/// Presets are persisted as untyped JSON array (`serde_json::Value`) so schema
/// evolution on the frontend never breaks Rust deserialization.
#[tauri::command]
pub fn get_presets() -> Result<serde_json::Value, String> {
    let path = get_presets_path();
    if !path.exists() {
        return Ok(serde_json::Value::Array(Vec::new()));
    }
    let data = fs::read_to_string(&path).map_err(|e| e.to_string())?;
    let parsed: serde_json::Value =
        serde_json::from_str(&data).unwrap_or_else(|_| serde_json::Value::Array(Vec::new()));
    Ok(parsed)
}

#[tauri::command]
pub fn save_presets(presets: serde_json::Value) -> Result<(), String> {
    let path = get_presets_path();
    let data = serde_json::to_string_pretty(&presets).map_err(|e| e.to_string())?;
    fs::write(&path, data).map_err(|e| e.to_string())
}
