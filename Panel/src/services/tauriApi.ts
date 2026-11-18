import { invoke } from '@tauri-apps/api/core';
import type {
  AppConfig,
  DetectResult,
  PluginCheckResult,
  UpdateCheckResult,
} from '../types/api';
import type { Loadout, LoadoutPreset } from '../types/loadout';

export const tauriApi = {
  getConfig: () => invoke<AppConfig>('get_config'),
  saveConfig: (config: AppConfig) => invoke<void>('save_config', { config }),

  getPresets: () => invoke<LoadoutPreset[]>('get_presets'),
  savePresets: (presets: LoadoutPreset[]) => invoke<void>('save_presets', { presets }),

  saveLoadout: (slot: number, loadout: Loadout) =>
    invoke<void>('save_loadout', { slot, loadout }),
  loadLoadout: (slot: number) =>
    invoke<Partial<Loadout> | null>('load_loadout', { slot }),
  resetLoadouts: () => invoke<number>('reset_loadouts'),

  exportLoadoutFile: (path: string, loadout: Loadout) =>
    invoke<void>('export_loadout_file', { path, loadout }),
  importLoadoutFile: (path: string) =>
    invoke<Partial<Loadout>>('import_loadout_file', { path }),

  detectCs2Path: () => invoke<DetectResult>('detect_cs2_path'),
  selectCs2Path: (path: string) => invoke<DetectResult>('select_cs2_path', { path }),

  checkPluginFiles: () => invoke<PluginCheckResult>('check_plugin_files'),
  deployAddons: () => invoke<string>('deploy_addons'),

  checkUpdate: () => invoke<UpdateCheckResult>('check_update'),
};
