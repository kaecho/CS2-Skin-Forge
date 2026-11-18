use crate::config::get_loadout_path_from_config;
use std::fs;
use std::path::Path;

/// Loadouts are persisted untyped (`serde_json::Value`): the data model lives in
/// TypeScript (`types/loadout.ts`) and C# (`Models/PlayerLoadout.cs`) so schema
/// additions never require a Rust model change.
pub fn write_loadout_slot(
    loadout_path: &Path,
    slot: u32,
    loadout: serde_json::Value,
) -> Result<(), String> {
    let mut loadouts: serde_json::Map<String, serde_json::Value> = if loadout_path.exists() {
        fs::read_to_string(loadout_path)
            .ok()
            .and_then(|data| serde_json::from_str(&data).ok())
            .unwrap_or_default()
    } else {
        Default::default()
    };

    loadouts.insert(slot.to_string(), loadout);

    if let Some(parent) = loadout_path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }

    let data = serde_json::to_string_pretty(&loadouts).map_err(|e| e.to_string())?;
    fs::write(loadout_path, data).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn save_loadout(slot: u32, loadout: serde_json::Value) -> Result<(), String> {
    let loadout_path = get_loadout_path_from_config()
        .ok_or_else(|| "CS2 path not configured. Please set it in Settings.".to_string())?;
    write_loadout_slot(&loadout_path, slot, loadout)
}

#[tauri::command]
pub fn load_loadout(slot: u32) -> Result<Option<serde_json::Value>, String> {
    let Some(loadout_path) = get_loadout_path_from_config() else {
        return Ok(None);
    };

    if !loadout_path.exists() {
        return Ok(None);
    }

    let data = fs::read_to_string(&loadout_path).map_err(|e| e.to_string())?;
    let loadouts: serde_json::Map<String, serde_json::Value> =
        serde_json::from_str(&data).map_err(|e| e.to_string())?;
    Ok(loadouts.get(&slot.to_string()).cloned())
}

#[tauri::command]
pub fn reset_loadouts() -> Result<u32, String> {
    let loadout_path = get_loadout_path_from_config()
        .ok_or_else(|| "CS2 path not configured. Please set it in Settings.".to_string())?;

    let cleared = fs::read_to_string(&loadout_path)
        .ok()
        .and_then(|data| {
            serde_json::from_str::<serde_json::Map<String, serde_json::Value>>(&data).ok()
        })
        .map(|loadouts| loadouts.len() as u32)
        .unwrap_or(0);

    if let Some(parent) = loadout_path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    fs::write(&loadout_path, "{}").map_err(|e| e.to_string())?;

    Ok(cleared)
}

#[tauri::command]
pub fn export_loadout_file(path: String, loadout: serde_json::Value) -> Result<(), String> {
    let target = Path::new(&path);
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let data = serde_json::to_string_pretty(&loadout).map_err(|e| e.to_string())?;
    fs::write(target, data).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn import_loadout_file(path: String) -> Result<serde_json::Value, String> {
    let data = fs::read_to_string(&path).map_err(|e| e.to_string())?;
    let parsed: serde_json::Value =
        serde_json::from_str(&data).map_err(|e| format!("Invalid JSON file: {e}"))?;

    // Accept either a direct loadout object or a slot-indexed player_loadout.json map
    if let Some(slot_zero) = parsed.get("0").filter(|v| v.is_object()) {
        return Ok(slot_zero.clone());
    }
    if parsed.is_object() {
        return Ok(parsed);
    }
    Err("File does not contain a valid CS2 Skin Forge loadout object.".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn preserves_other_slots_when_saving() {
        let dir = std::env::temp_dir().join("cs2skinmod-test-loadout-slots");
        fs::remove_dir_all(&dir).ok();
        let file = dir.join("player_loadout.json");

        write_loadout_slot(&file, 0, json!({ "musicKit": 3 })).unwrap();
        write_loadout_slot(&file, 1, json!({ "musicKit": 15 })).unwrap();

        let saved: serde_json::Value =
            serde_json::from_str(&fs::read_to_string(&file).unwrap()).unwrap();
        assert_eq!(saved["0"]["musicKit"], 3);
        assert_eq!(saved["1"]["musicKit"], 15);

        fs::remove_dir_all(&dir).ok();
    }
}
