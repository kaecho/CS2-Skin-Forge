pub mod config;
pub mod loadout;
pub mod plugin_deploy;
pub mod steam;
pub mod updater;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            config::get_config,
            config::save_config,
            config::get_presets,
            config::save_presets,
            loadout::save_loadout,
            loadout::load_loadout,
            loadout::reset_loadouts,
            loadout::export_loadout_file,
            loadout::import_loadout_file,
            steam::detect_cs2_path,
            steam::select_cs2_path,
            plugin_deploy::check_plugin_files,
            plugin_deploy::deploy_addons,
            updater::check_update,
        ])
        .run(tauri::generate_context!())
        .expect("error while running CS2 Skin Forge application");
}
