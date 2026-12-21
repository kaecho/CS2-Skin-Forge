# CLAUDE.md

This file provides architectural guidance when working with code in **CS2-Skin-Forge**.

## Project Overview

**CS2-Skin-Forge** (v2.0+) is an open-source Counter-Strike 2 local tactical cosmetic studio with two main components:
- **Panel** (`Panel/`): A Tauri v2 + React 18 + TypeScript 5.9 desktop studio for configuring CT/T weapon skins, knives, gloves, agents, music kits, collectible pins/medals, 5-slot stickers, charms, StatTrak™, nametags, and loadout presets.
- **Addon** (`addons/counterstrikesharp/plugins/PlayerSkinMod/`): A C# (`.NET 8.0`) CounterStrikeSharp plugin that watches `player_loadout.json` and hot-applies cosmetics live in-game and on spawn.

### Architecture

```
CS2-Skin-Forge/
├── Panel/                                    # Tauri v2 + React desktop studio
│   ├── src/
│   │   ├── components/
│   │   │   ├── layout/                       # Sidebar, TopBar, LoadoutDock, UpdateBanner
│   │   │   ├── views/                        # WeaponView, KnifeView, GloveView, AgentView, MusicKitView, PinView
│   │   │   ├── editors/                      # WeaponEditorModal, KnifeEditorModal, GloveEditorModal
│   │   │   ├── dialogs/                      # SettingsModal, PresetsModal, AboutModal, TutorialModal, DisclaimerModal
│   │   │   └── ui/                           # Modal, PickerGrid, TeamSwitch, WearFloatBar, ToastContainer
│   │   ├── data/                             # Auto-synced bilingual catalogs (skins, knifeSkins, stickers, keychains, collectibles)
│   │   ├── hooks/                            # useAppVersion, useAsyncCatalog (lazy-loaded stickers/charms/collectibles)
│   │   ├── i18n/                             # Compile-time checked 6-language store (keys.ts, dictionary.ts, index.ts)
│   │   ├── services/                         # tauriApi.ts (typed Tauri IPC wrapper)
│   │   ├── store/                            # loadoutStore.ts, toastStore.ts (useSyncExternalStore)
│   │   ├── types/                            # loadout.ts, api.ts
│   │   ├── utils/                            # loadoutHelpers.ts, localization.ts
│   │   └── __tests__/                        # Vitest unit tests
│   ├── src-tauri/src/                        # Modular Rust backend
│   │   ├── lib.rs                            # Tauri builder & command registration
│   │   ├── config.rs                         # AppConfig & presets.json persistence
│   │   ├── steam.rs                          # VDF parsing & multi-drive CS2 path detection
│   │   ├── loadout.rs                        # Untyped JSON loadout read/write/reset/export/import
│   │   ├── plugin_deploy.rs                  # Async CounterStrikeSharp download & embedded addon deployment
│   │   └── updater.rs                        # Async GitHub Releases semver check
│   └── package.json
├── addons/counterstrikesharp/plugins/PlayerSkinMod/
│   ├── PlayerSkinModPlugin.cs                # Event hooks, FileSystemWatcher live hot-reload, console commands
│   ├── Services/
│   │   ├── WeaponService.cs                  # Single-pass attribute writer, live weapon/knife/glove/pin/music refresh
│   │   └── LoadoutService.cs                 # Atomic JSON parser & slot store
│   ├── Models/PlayerLoadout.cs               # Loadout C# data model
│   ├── Data/StaticData.cs                    # Synced DefIndex & PaintKit pools
│   └── PlayerSkinMod.csproj                  # Targets net8.0 + CounterStrikeSharp.API 1.0.365
├── scripts/
│   ├── sync_data.py                          # Unified ByMykel CSGO-API sync pipeline (EN + zh-CN)
│   └── sync_csgo_api.py                      # Backwards-compatible wrapper invoking sync_data.py
└── .github/workflows/build.yml               # Multi-OS build, test & release pipeline
```

## Common Development Commands

### Frontend & Tauri Desktop App
```bash
cd Panel
npm install
npm test              # Run Vitest unit tests
npm run build         # Run strict tsc + Vite production bundle (code-split catalogs)
npm run dev           # Start Vite dev server
npm run tauri dev     # Launch full Tauri desktop app in dev mode
npm run tauri build   # Build production installer bundle
```

### Rust Backend Tests
```bash
cd Panel/src-tauri
cargo test
cargo check
```

### C# CounterStrikeSharp Plugin
```bash
dotnet build addons/counterstrikesharp/plugins/PlayerSkinMod/PlayerSkinMod.csproj -c Release
cp addons/counterstrikesharp/plugins/PlayerSkinMod/bin/Release/net8.0/PlayerSkinMod.dll addons/counterstrikesharp/plugins/PlayerSkinMod/
```
> Keep `PlayerSkinMod.csproj` targeting `net8.0` and `CounterStrikeSharp.API` `1.0.365`: `.NET 8` assemblies load cleanly on both older `.NET 8` CSS servers and newer `.NET 10` CSS 1.0.370+ hosts, whereas `net10.0` assemblies break older hosts.

### Upstream CS2 Cosmetic Data Sync
```bash
python3 scripts/sync_data.py
```
Fetches `ByMykel/CSGO-API` (`en` + `zh-CN`) and regenerates:
- `Panel/src/data/skins.ts` (weapons, gloves, agents, music kits)
- `Panel/src/data/knifeSkins.ts` (including Doppler/Gamma Doppler phases)
- `Panel/src/data/stickers.ts`
- `Panel/src/data/keychains.ts`
- `Panel/src/data/collectibles.ts` (pins, medals, coins, trophies)
- `addons/counterstrikesharp/plugins/PlayerSkinMod/skins_en.json` & `Data/StaticData.cs`

## Critical Architecture Invariants

1. **Untyped Rust Loadout Persistence**: `loadout.rs` (`save_loadout` / `load_loadout` / `export_loadout_file` / `import_loadout_file`) intentionally persists loadouts as `serde_json::Value`. Schema evolution happens solely in `Panel/src/types/loadout.ts` + `migrateLoadout()` (writer) and `Models/PlayerLoadout.cs` (reader).
2. **Single-Pass Dual-Attribute-List Writes in C#**: `WeaponService.ApplySkinToWeapon` writes paint, seed, wear, nametag, StatTrak (`kill eater`), stickers, and keychain into **both** `NetworkedDynamicAttributes` and `AttributeList` before calling `SetStateChanged` and `SetBodygroup`. Integer-valued attributes (`kill eater`, `sticker slot N id`, `keychain slot 0 id`, `keychain slot 0 seed`) must use `BitConverter.Int32BitsToSingle`.
3. **Compile-Time Checked 6-Language i18n**: `Panel/src/i18n/keys.ts` (`EN`) is the source of truth, and `Panel/src/i18n/dictionary.ts` types every locale (`english`, `schinese`, `tchinese`, `japanese`, `koreana`, `russian`) as `Record<I18nKey, string>`. Never hardcode UI strings in React components.
4. **Music Kit IDs Are Real DefIndexes**: `loadout.musicKit` stores actual Valve MusicKit IDs (e.g. `3`), never array indexes into `StaticData.KitIds`.
5. **Glove Refresh Requires the Bodygroup Toggle**: Since CS2 1.41.9.7 the agent's built-in hands cover the econ glove until the player viewmodel is rebuilt. `WeaponService.ApplyGloves` must always `lastinv` and then transition the pawn's `first_or_third_person` bodygroup `0 → 1`; the raw `CEconItemView::UpdateItemView` call used in v2.0.0 does not publish the glove and was removed upstream (Nereziel/cs2-WeaponPaints #551).
6. **Paint Kits Are Validated Before Writing**: Every write is checked against the synced pools – `StaticData.GunPaints` (per weapon DefIndex), `StaticData.KnifePaints` and `StaticData.Gloves`. A paint kit that does not belong to the item is never applied (CS2 renders it as a scrambled texture); stale loadouts fall back to the stock finish. Wear is always clamped to `≥ 0.001` because a fallback wear of exactly `0` makes some weapons ignore the paint material.
7. **Mesh Groups Are Re-Applied After Client Refreshes**: Applying gloves, `lastinv`, live reload re-gives and knife subclass changes make the client rebuild viewmodels and reset carried weapons' `body` bodygroup. `WeaponService.ReapplyHeldWeaponBodygroups` must run after those refreshes, otherwise legacy-model skins are drawn on the CS2 mesh.

## In-Game Console Commands
- `skin_reload` / `skin_menu`: Reload `player_loadout.json` from disk and immediately refresh live players.
- `skin_random`: Switch to randomized loadout mode and refresh live players.
- `skin_reset`: Clear active custom loadouts in memory.

## Release Process
Keep all 5 version locations identical before creating a `vX.Y.Z` tag:
1. `Panel/package.json` → `version`
2. `Panel/src-tauri/Cargo.toml` → `version` (run `cargo check` to update `Cargo.lock`)
3. `Panel/src-tauri/tauri.conf.json` → `version`
4. `addons/counterstrikesharp/plugins/PlayerSkinMod/PlayerSkinMod.json` → `Version`
5. `addons/counterstrikesharp/plugins/PlayerSkinMod/PlayerSkinModPlugin.cs` → `ModuleVersion`

Update `RELEASE_NOTES.md`, commit, tag `vX.Y.Z`, and push both `main` and the tag.
