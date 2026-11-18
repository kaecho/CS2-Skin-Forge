# CS2 Skin Forge v2.0.0

A complete architectural overhaul, studio UI redesign, and full CS2 cosmetic sync for Counter-Strike 2 (`-insecure` local play).

## What's New in v2.0.0

### Studio UI Redesign & Workflow Upgrades
- **Three-Pane Tactical Studio Layout**: Persistent navigation sidebar with live equipped badges, top action bar with unsaved indicator (`Ctrl+S`), and toggleable **Active Loadout Inspector** dock showing real-time CT/T weapon progress, knives, gloves, agents, music kit, pin, and attachment counts.
- **Collectible Pins, Medals & Trophies (625 Items)**: Equip Collectible Pins, Service Medals, Operation Coins, Major Finalist Trophies, Pick'Em Coins, Premier Season Medals, Map Contributor Coins, and Veteran Coins directly onto your in-game scoreboard & profile (`InventoryServices.Rank`).
- **Loadout Presets & JSON Sharing**: Save unlimited named loadout presets, switch themes in one click, or export/import standalone `.json` loadout files.
- **Live In-Game Hot-Reload**: Saving in the panel (`Apply to CS2` or **Auto-Sync** mode) now hot-reloads weapons, knives, gloves, music kits, and pins for live players in-game immediately—no need to wait for the next round respawn, while preserving magazine & reserve ammo! Added `skin_reload` console command.
- **CSFloat-Style Wear Spectrum Bar**: Interactive `0.00–1.00` wear spectrum bar with skin-specific `minFloat`–`maxFloat` bounds, disabled out-of-range wear tier buttons (`FN` / `MW` / `FT` / `WW` / `BS`), and 1-click random pattern seed roller.
- **Bilingual Search & Rarity/Finish Filters**: Search any weapon, knife, glove, sticker, charm, agent, music kit, or pin by English name, Chinese name, or Paint ID simultaneously, plus filter by CS2 rarity tier or sticker finish (`Gold`, `Holo`, `Foil`, `Glitter`, `Lenticular`).
- **One-Click Team Sync & Full Randomizer**: Copy CT ↔ T loadouts atomically (`Sync CT → T` / `Sync T → CT`) or roll a complete previewable random loadout (`Roll Random`).

### Full Upstream CS2 Catalog Sync
- **1,456 Weapon Skins** across 35 weapons with rarity colors, float ranges, and bilingual names
- **696 Knife Finishes** across 20 knives — added **120 new CS2 finishes** (`1478–1483`) plus explicit Doppler / Gamma Doppler phase badges (`Ruby`, `Sapphire`, `Black Pearl`, `Emerald`, `Phase 1–4`)
- **94 Glove Finishes** across all 8 glove families with official Valve EN/ZH names
- **11,907 Stickers** (+767 new, including Singapore 2026 & latest capsules) — lazy-loaded chunk
- **78 Charms / Keychains**, **63 Agents** (29 CT + 34 T), **110 Music Kits** (+8 new `105–112`), and **625 Collectibles**

### Engineering & Bug Fixes
- **Fixed Weapon DefIndex Mixup**: Corrected `XM1014` (`25`), `Negev` (`28`), and `Nova` (`35`) DefIndexes in the panel, and moved `SSG 08` (`40`) to `Snipers`.
- **Fixed Scrambled Glove Names**: Replaced broken manual glove name lookup tables with verified Valve EN + ZH data.
- **Fixed Non-Destructive CT/T Editor Switching**: Toggling CT/T inside Knife or Glove editors no longer overwrites the opposite team's item, and equipping items no longer silently disables `Randomize Unset` for guns.
- **Fixed Surviving-Round Knife Swap & Empty Loadout Wipe**: `WeaponService` now recognizes all custom `weapon_knife_*` / `weapon_bayonet` designer names across rounds, and `LoadoutService` properly clears in-memory loadouts when wiped.
- **Modularized Codebase & Dependencies**: Split monolithic Rust backend (`config`, `steam`, `loadout`, `plugin_deploy`, `updater` with non-blocking async deployment), introduced reactive frontend stores & Vitest/Cargo unit tests, and upgraded Tauri `2.12`, Vite `6.4`, TypeScript `5.9`, and unified `scripts/sync_data.py`.

## Upgrading from v1.x
1. Install CS2 Skin Forge v2.0.0 for your platform.
2. Open **Settings** (or accept the startup prompt) and click **Deploy / Update CS2 Plugin** so `PlayerSkinMod.dll` v2.0.0 is updated in your CS2 folder.
3. Launch CS2 with `-insecure`. Your existing saved loadout is automatically migrated.

---

# 中文更新说明 (v2.0.0)

**CS2 Skin Forge v2.0.0** 完成了从底层架构、UI/UX 交互到饰品数据库的全方位企业级重构升级。

## v2.0.0 核心亮点

### 全新战术工坊 UI 与交互体验
- **三栏式专业工坊布局**：左侧持久导航栏（带实时已配角标与插件健康状态）、顶部快捷工具栏（支持未保存状态提示与 `Ctrl+S` 快捷键）、右侧可折叠**当前装备总览面板**（实时可视化展示 CT/T 武器配置进度、刀具、手套、探员、音乐盒、胸章与配件统计）。
- **新增收藏胸章与纪念币系统（625 款）**：支持自由佩戴收藏胸章、历年服役勋章、大行动挑战币、Major 决赛战队奖杯、竞猜纪念币、优先赛季奖章、地图纪念币与老兵硬币，局内计分板实时展示。
- **装备预设方案与 JSON 导入/导出**：支持无限保存命名预设方案（一键切换整套红/蓝主题搭配），并支持导出或导入独立 `.json` 配置文件与好友分享。
- **局内实时热更新生效**：在面板点击「同步至 CS2」或开启「自动同步」后，局内计分板、手中与背包内的枪械、匕首、手套、音乐盒与胸章**立即热更新生效**（自动保留当前弹匣与备弹），无需等待下一回合重生！同时新增 `skin_reload` 控制台指令。
- **CSFloat 风格磨损光谱条**：直观展示 `0.00–1.00` 磨损区间与每款皮肤真实的 `minFloat–maxFloat` 锁定范围，自动禁用该皮肤不支持的磨损档位，支持一键随机生成图案模板（Seed）。
- **中英双语混合搜索 + 品质/工艺筛选**：支持同时用中文（如“印花集”、“蓝宝石”）、英文（如 `Printstream`、`Sapphire`）或涂装 ID 秒级检索，并支持按品质色阶与贴纸工艺（金色/全息/闪亮/闪耀/光栅）过滤。
- **阵营一键互拷 & 全套随机预览**：支持 `同步 CT → T` / `同步 T → CT` 一键镜像，以及 `全套随机` 生成可微调的整套随机搭配。

### 全量同步最新 CS2 饰品库
- **1,456 款枪械皮肤**（覆盖全部 35 把武器，含真实磨损上下限与品质色阶）
- **696 款刀具涂装**（覆盖全部 20 种刀型，新增 **120 款最新 CS2 刀具涂装**，并完整标注多普勒 / 伽马多普勒 `红宝石`、`蓝宝石`、`黑珍珠`、`绿宝石`、`P1–P4` 阶段）
- **94 款手套涂装**（覆盖 8 大手套系列，修复旧版英文与中文名称错乱问题）
- **11,907 款印花贴纸**（新增 767 款含 2026 新加坡等最新印花胶囊，按需异步分包加载）
- **78 款武器挂件**、**63 名阵营探员**、**110 款音乐盒**（新增 8 款最新音乐盒）及 **625 款胸章纪念币**

### 架构重构与关键缺陷修复
- **修复武器 DefIndex 错位 Bug**：修正旧版 `XM1014 (25)`、`内格夫 (28)` 与 `新星 (35)` 互串导致游戏内改错枪械的严重问题，并将 `SSG 08` 归入狙击步枪分类。
- **修复编辑器切换阵营覆盖 Bug**：在刀具/手套编辑器内切换 CT/T 时不再覆盖另一阵营配置；单独选择饰品不再静默关闭未配枪械的随机填充开关。
- **修复跨回合存活换刀与清空缓存 Bug**：C# 插件现可识别所有自定义刀型实体名，清空配置时同步清理内存缓存；Linux / macOS 安装包现内置真实编译的 `.NET 8.0` 插件 DLL。
- **全栈模块化与依赖升级**：Rust 后端拆分为五大职责模块并改为异步无阻塞部署，前端引入响应式状态仓库、路由级懒加载分包与完整单元测试，全面升级至 Tauri `2.12`、Vite `6.4` 与 TypeScript `5.9`。

## 从旧版本升级
1. 下载并安装对应平台的 v2.0.0 安装包。
2. 启动面板后点击弹窗中的**立即部署**（或在「设置」中点击「一键部署 / 更新 CS2 插件」）更新 v2.0.0 插件。
3. 在 Steam 启动项保持 `-insecure` 启动游戏即可，旧版已存配置会自动平滑迁移。
