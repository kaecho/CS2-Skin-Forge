# CS2 Skin Forge

An open-source, local-only tactical cosmetic studio and CounterStrikeSharp plugin for **Counter-Strike 2** (`-insecure` offline / local bot matches).

**[中文说明](README_CN.md)** · **[Описание на русском](README_RU.md)**

## Demo

Screenshots from local bot matches alongside [CS2-Bot-Improver](https://github.com/ed0ard/CS2-Bot-Improver):

![Demo 1](imgs/demo1.png)
![Demo 2](imgs/demo2.png)
![Demo 3](imgs/demo3.png)

[View more demo screenshots](./screenshots.md)

## VAC Safety Warning

**IMPORTANT: This project modifies local CS2 plugin files and requires the `-insecure` launch option.**

- Designed strictly for local offline matches and private `-insecure` servers
- Never modifies real Steam inventory or official matchmaking servers
- **Always add `-insecure` to CS2 Launch Options**, and consider using a secondary Steam account for maximum peace of mind. Use at your own risk.

## Features (v2.0)

- **1,456 Weapon Skins**: Full CT/T independent skins across all 35 CS2 weapons with CSFloat-style wear spectrum bars (`0.00–1.00`), skin float bounds (`minFloat`–`maxFloat`), and pattern seeds (`0–1000`).
- **20 Knives & 696 Finishes**: Every CS2 knife model including Kukri, Karambit, Butterfly, M9 Bayonet, and explicit Doppler / Gamma Doppler phases (`Ruby`, `Sapphire`, `Black Pearl`, `Emerald`, `Phase 1–4`).
- **8 Glove Families & 94 Finishes**: Per-team CT/T gloves with instant live viewmodel refresh.
- **625 Collectible Pins, Medals & Trophies**: Equip Collectible Pins, Service Medals, Operation Coins, Major Finalist Trophies, Pick'Em Coins, Premier Medals, and Veteran Coins.
- **11,907 Stickers & 78 Charms**: Up to 5 stickers per weapon (custom X/Y offset, wear/scrape, scale, rotation, finish filter) + custom 3D charm placement & seed.
- **StatTrak™ & Custom Nametags**: Per-weapon StatTrak™ kill counters and custom nametags (even on stock unpainted weapons).
- **63 Agents & 110 Music Kits**: Full CT/T operative roster and MVP music kits.
- **Loadout Presets & JSON Sharing**: Save unlimited named presets, copy CT ↔ T in one click, roll full random loadouts, or export/import `.json` files.
- **Live In-Game Hot-Reload**: Saving (`Ctrl+S` or **Auto-Sync**) updates your live player weapons, knife, gloves, music kit, and pin immediately in-game without waiting to respawn!
- **6 Languages + Bilingual Search**: Full UI localization in English, Simplified Chinese, Traditional Chinese, Japanese, Korean, and Russian, plus simultaneous English/Chinese/ID search.

## Quick Start

1. **Install CS2 Skin Forge**: Download the latest installer for Windows (`.exe`/`.msi`), Linux (`.AppImage`/`.deb`), or macOS (`.dmg`) from [Releases](https://github.com/kaecho/CS2-Skin-Forge/releases).
2. **Configure & Deploy**: Open **Settings**, click **Auto Detect** (or **Browse**) to select your `Counter-Strike Global Offensive/game/csgo` directory, then click **Deploy / Update CS2 Plugin** (CounterStrikeSharp is installed automatically if missing).
3. **Add `-insecure`**: In Steam → right-click Counter-Strike 2 → **Properties** → **Launch Options**, add `-insecure`.
4. **Forge & Play**: Customize your loadout, press `Ctrl+S` (or click **Apply to CS2**), and jump into a local practice match!

### In-Game Console Commands

| Command | Description |
|---------|-------------|
| `skin_reload` / `skin_menu` | Reload `player_loadout.json` and hot-refresh live players immediately |
| `skin_random` | Enable randomized skin mode and refresh live players |
| `skin_reset` | Reset active custom loadouts |

## Building from Source

### Prerequisites
- Node.js 20+
- Rust stable toolchain
- .NET 8.0 SDK

```bash
git clone https://github.com/kaecho/CS2-Skin-Forge.git
cd CS2-Skin-Forge

# Build C# CounterStrikeSharp plugin
dotnet build addons/counterstrikesharp/plugins/PlayerSkinMod/PlayerSkinMod.csproj -c Release
cp addons/counterstrikesharp/plugins/PlayerSkinMod/bin/Release/net8.0/PlayerSkinMod.dll addons/counterstrikesharp/plugins/PlayerSkinMod/

# Install, test, and build Tauri desktop studio
cd Panel
npm install
npm test
npm run tauri build
```

To sync the latest upstream CS2 skins, stickers, charms, agents, music kits, and collectibles from `ByMykel/CSGO-API`:
```bash
python3 scripts/sync_data.py
```

## Credits

- Inspired by [CS2-Bot-Improver](https://github.com/ed0ard/CS2-Bot-Improver) by ed0ard
- Attribute & gamedata references from [Nereziel/cs2-WeaponPaints](https://github.com/Nereziel/cs2-WeaponPaints)
- Cosmetic catalog powered by [ByMykel/CSGO-API](https://github.com/ByMykel/CSGO-API)
- Built with [CounterStrikeSharp](https://github.com/roflmuffin/CounterStrikeSharp), [Tauri v2](https://v2.tauri.app/), and [React](https://react.dev/)

## License

GPL-3.0 — Free & open-source forever.
