# CS2 Skin Forge（CS2 本地战术饰品工坊）

一款免费开源的 **Counter-Strike 2** 本地全饰品定制桌面工坊与 CounterStrikeSharp 插件（专用于 `-insecure` 本地练习与离线服务器）。

**[English Documentation](README.md)** · **[Описание на русском](README_RU.md)**

## 实机演示

以下截图来自搭配 [CS2-Bot-Improver](https://github.com/ed0ard/CS2-Bot-Improver) 插件的本地机器人对局：

![Demo 1](imgs/demo1.png)
![Demo 2](imgs/demo2.png)
![Demo 3](imgs/demo3.png)

[点击查看更多演示截图](./screenshots.md)

## VAC 风险与防骗声明

**重要提示：本工具会在 CS2 本地目录部署插件文件，必须配合 `-insecure` 启动参数使用。**

- 仅用于本地离线机器人练习及带 `-insecure` 参数的私人服务器
- 不修改真实 Steam 库存，不影响任何服务器其他玩家
- **请务必在 Steam 启动项中添加 `-insecure`**，并建议使用 Steam 小号体验以获得最高安全性。使用风险自负。
- **永久免费开源 (GPL-3.0)**：切勿在任何平台付费购买本软件，谨防受骗！

## v2.0 核心特性

- **1,456 款全武器涂装**：覆盖全部 35 把 CS2 武器，支持 CT/T 阵营独立配置、CSFloat 风格可视化磨损光谱条（自动识别每款皮肤真实 `minFloat–maxFloat` 区间）及 `0–1000` 图案模板（Seed）。
- **20 种刀型 & 696 款刀具涂装**：涵盖廓尔喀刀、爪子刀、蝴蝶刀、M9 刺刀等全部刀型，精准标注多普勒 / 伽马多普勒 **红宝石、蓝宝石、黑珍珠、绿宝石、P1–P4** 阶段及最新 CS2 刀皮。
- **8 大手套系列 & 94 款涂装**：支持 CT/T 独立手套搭配与视角模型实时刷新。
- **625 款收藏胸章与纪念币**：支持佩戴收藏胸章、服役勋章、大行动挑战币、Major 决赛奖杯、竞猜硬币、优先赛季奖章与老兵硬币。
- **11,907 款印花贴纸 & 78 款武器挂件**：每把武器支持 5 槽自由贴纸（自定义偏移、刮擦磨损、缩放、旋转与全息/金色等工艺筛选）及 3D 挂件位置与模板调节。
- **StatTrak™ 暗金与自定义改名卡**：支持任意武器（含原厂无涂装武器）开启暗金击杀计数器与自定义名称标签。
- **63 名阵营探员 & 110 款 MVP 音乐盒**：完整官方中英文名称支持。
- **预设方案管理与 JSON 分享**：无限保存整套主题预设、一键 `CT ↔ T` 镜像同步、一键生成全套随机搭配，支持独立 `.json` 导入与导出。
- **局内实时热更新生效**：在工坊按 `Ctrl+S`（或开启「自动同步」），局内武器、匕首、手套、音乐盒与胸章**立即热更新生效**（保留当前弹药），无需等待下回合重生！
- **6 国语言界面 + 中英双语混合搜索**：支持直接输入中文（如“印花集”、“潘多拉”）、英文（如 `Printstream`）或涂装编号秒级搜索。

## 快速上手

1. **下载安装面板**：前往 [Releases](https://github.com/kaecho/CS2-Skin-Forge/releases) 下载对应系统的安装包（Windows `.exe`/`.msi`、Linux `.AppImage`/`.deb`、macOS `.dmg`）。
2. **一键部署插件**：打开右上角 **设置**，点击 **自动检测**（或 **浏览**）选择 `Counter-Strike Global Offensive/game/csgo` 目录，点击 **一键部署 / 更新 CS2 插件**（若未安装 CounterStrikeSharp 将自动下载部署）。
3. **配置 `-insecure` 启动项**：在 Steam 库右键 Counter-Strike 2 → **属性** → **启动选项**，填入 `-insecure`。
4. **定制并畅玩**：自由搭配饰品后按 `Ctrl+S` 或点击 **同步至 CS2**，进入本地练习赛即可立即体验！

### 游戏内控制台命令

| 命令 | 说明 |
|------|------|
| `skin_reload` / `skin_menu` | 从磁盘重新加载配置并立即热刷新局内装备 |
| `skin_random` | 切换至随机皮肤模式并立即刷新 |
| `skin_reset` | 清空重置当前内存中的自定义皮肤 |

## 从源码构建

### 环境要求
- Node.js 20+
- Rust stable 工具链
- .NET 8.0 SDK

```bash
git clone https://github.com/kaecho/CS2-Skin-Forge.git
cd CS2-Skin-Forge

# 编译 C# CounterStrikeSharp 插件
dotnet build addons/counterstrikesharp/plugins/PlayerSkinMod/PlayerSkinMod.csproj -c Release
cp addons/counterstrikesharp/plugins/PlayerSkinMod/bin/Release/net8.0/PlayerSkinMod.dll addons/counterstrikesharp/plugins/PlayerSkinMod/

# 安装前端依赖、运行测试并打包 Tauri 桌面端
cd Panel
npm install
npm test
npm run tauri build
```

同步最新上游 CS2 皮肤、刀具、手套、贴纸、挂件、音乐盒与胸章数据：
```bash
python3 scripts/sync_data.py
```

## 开源致谢

- 目录检测与机器人生态参考 [CS2-Bot-Improver](https://github.com/ed0ard/CS2-Bot-Improver)
- 内存属性与签名参考 [Nereziel/cs2-WeaponPaints](https://github.com/Nereziel/cs2-WeaponPaints)
- 饰品数据源自 [ByMykel/CSGO-API](https://github.com/ByMykel/CSGO-API)
- 基于 [CounterStrikeSharp](https://github.com/roflmuffin/CounterStrikeSharp)、[Tauri v2](https://v2.tauri.app/) 与 [React](https://react.dev/) 构建

## 许可证

GPL-3.0 — 永久免费开源。
