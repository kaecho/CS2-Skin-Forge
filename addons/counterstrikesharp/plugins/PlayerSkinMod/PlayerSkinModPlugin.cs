using System.Drawing;
using CounterStrikeSharp.API;
using CounterStrikeSharp.API.Core;
using CounterStrikeSharp.API.Core.Attributes.Registration;
using CounterStrikeSharp.API.Modules.Commands;
using CounterStrikeSharp.API.Modules.Memory;
using CounterStrikeSharp.API.Modules.Memory.DynamicFunctions;
using CounterStrikeSharp.API.Modules.Utils;
using Microsoft.Extensions.Logging;
using PlayerSkinMod.Data;
using PlayerSkinMod.Models;
using PlayerSkinMod.Services;

namespace PlayerSkinMod;

public class PlayerSkinModPlugin : BasePlugin
{
    public override string ModuleName        => "PlayerSkinMod";
    public override string ModuleVersion     => "2.0.1";
    public override string ModuleAuthor      => "CS2-Skin-Forge";
    public override string ModuleDescription => "Customize weapon skins, knives, gloves, agents, music kits, stickers, charms, and collectible pins locally";

    private readonly Random _rng = new();
    private readonly Dictionary<int, PlayerLoadout> _playerLoadouts = new();
    private readonly Dictionary<int, string> _playerModels = new();
    private readonly HashSet<(ushort DefIndex, int Paint)> _legacyPaints = new();
    private readonly Dictionary<(int Slot, ushort DefIndex), int> _playerGunPaints = new();

    private bool _handlingMvp;
    private MemoryFunctionVoid<nint, string, float>? _setAttrByName;
    private FileSystemWatcher? _loadoutWatcher;
    private long _lastReloadTicks;
    private string _loadoutFilePath = "";

    public override void Load(bool hotReload)
    {
        _legacyPaints.Clear();
        foreach (var p in LoadoutService.LoadLegacyPaints(ModuleDirectory, Logger))
            _legacyPaints.Add(p);

        _loadoutFilePath = Path.Combine(ModuleDirectory, "player_loadout.json");
        Logger.LogInformation($"[PlayerSkinMod] Loadout path: {_loadoutFilePath} (exists={File.Exists(_loadoutFilePath)})");

        LoadoutService.LoadFromFile(_loadoutFilePath, _playerLoadouts, Logger);

        try
        {
            _loadoutWatcher = new FileSystemWatcher(ModuleDirectory, "player_loadout.json")
            {
                NotifyFilter = NotifyFilters.LastWrite | NotifyFilters.CreationTime | NotifyFilters.Size,
                EnableRaisingEvents = true,
            };
            _loadoutWatcher.Changed += (_, _) => OnLoadoutFileChanged();
            _loadoutWatcher.Created += (_, _) => OnLoadoutFileChanged();
        }
        catch (Exception ex)
        {
            Logger.LogWarning($"[PlayerSkinMod] Could not start file watcher: {ex.Message}");
        }

        _setAttrByName = WeaponService.CreateSetAttributeFunction(Logger);

        if (_setAttrByName == null)
        {
            Logger.LogError(
                "[PlayerSkinMod] Could not resolve CAttributeList::SetOrAddAttributeValueByName. " +
                "Weapon skins, gloves, stickers, keychains and knife paints are DISABLED until updated.");
        }

        RegisterListener<Listeners.OnMapStart>(_ =>
        {
            _playerModels.Clear();
            foreach (var m in StaticData.CtModels) Server.PrecacheModel(m);
            foreach (var m in StaticData.TModels) Server.PrecacheModel(m);
        });

        RegisterEventHandler<EventPlayerSpawn>(OnPlayerSpawn);
        RegisterEventHandler<EventPlayerDeath>(OnPlayerDeath);
        RegisterEventHandler<EventRoundMvp>(OnRoundMvp, HookMode.Pre);
        RegisterEventHandler<EventPlayerTeam>(OnPlayerTeam);
        RegisterEventHandler<EventItemPickup>(OnItemPickup);

        VirtualFunctions.GiveNamedItemFunc.Hook(OnGiveNamedItemPost, HookMode.Post);

        AddCommand("skin_menu", "Reload loadout from CS2 Skin Forge and apply immediately", OnSkinReloadCommand);
        AddCommand("skin_reload", "Reload loadout from CS2 Skin Forge and apply immediately", OnSkinReloadCommand);
        AddCommand("skin_random", "Enable random skin mode", OnSkinRandomCommand);
        AddCommand("skin_reset", "Reset all skins to default", OnSkinResetCommand);

        Logger.LogInformation($"[PlayerSkinMod] v{ModuleVersion} loaded ({_playerLoadouts.Count} slot(s))");
    }

    public override void Unload(bool hotReload)
    {
        _loadoutWatcher?.Dispose();
        _loadoutWatcher = null;
        VirtualFunctions.GiveNamedItemFunc.Unhook(OnGiveNamedItemPost, HookMode.Post);
    }

    private void OnLoadoutFileChanged()
    {
        var nowTicks = DateTime.UtcNow.Ticks;
        var last = Interlocked.Read(ref _lastReloadTicks);
        if (nowTicks - last < TimeSpan.FromMilliseconds(200).Ticks) return;
        Interlocked.Exchange(ref _lastReloadTicks, nowTicks);

        Thread.Sleep(100);

        Server.NextFrame(() =>
        {
            LoadoutService.LoadFromFile(_loadoutFilePath, _playerLoadouts, Logger);
            _playerModels.Clear();
            _playerGunPaints.Clear();
            Logger.LogInformation("[PlayerSkinMod] Loadout reloaded from disk; hot-applying to live players");

            foreach (var player in Utilities.GetPlayers())
            {
                if (!IsValidHumanPlayer(player)) continue;
                player.PrintToChat(" \x04[CS2 Skin Forge]\x01 Loadout synced and applied!");
                if (player.PawnIsAlive && player.PlayerPawn?.Value is { IsValid: true } pawn)
                {
                    ApplyPlayerCosmetics(player, pawn, liveHotReload: true);
                }
            }
        });
    }

    private static bool IsValidHumanPlayer(CCSPlayerController? player) =>
        player != null && player.IsValid && !player.IsBot && !player.IsHLTV;

    private void OnSkinReloadCommand(CCSPlayerController? player, CommandInfo command)
    {
        if (!IsValidHumanPlayer(player)) return;

        LoadoutService.LoadFromFile(_loadoutFilePath, _playerLoadouts, Logger);
        _playerModels.Remove(player!.Slot);
        ClearPlayerRandomGunCache(player.Slot);

        var loadout = GetOrCreateLoadout(player.Slot);
        player.PrintToChat($" \x04[CS2 Skin Forge]\x01 Slot {player.Slot} | Weapons CT:{loadout.WeaponPaintsCt.Count} T:{loadout.WeaponPaintsT.Count} | RandomFill:{loadout.UseRandom} | Setter:{(_setAttrByName != null ? "OK" : "MISSING")}");

        if (player.PawnIsAlive && player.PlayerPawn?.Value is { IsValid: true } pawn)
        {
            ApplyPlayerCosmetics(player, pawn, liveHotReload: true);
            player.PrintToChat(" \x04[CS2 Skin Forge]\x10 Loadout reloaded & applied live!");
        }
        else
        {
            player.PrintToChat(" \x04[CS2 Skin Forge]\x10 Loadout reloaded — will apply on next spawn.");
        }
    }

    private void OnSkinRandomCommand(CCSPlayerController? player, CommandInfo command)
    {
        if (!IsValidHumanPlayer(player)) return;
        var loadout = GetOrCreateLoadout(player!.Slot);
        loadout.UseRandom = true;
        ClearPlayerRandomGunCache(player.Slot);
        if (player.PawnIsAlive && player.PlayerPawn?.Value is { IsValid: true } pawn)
            ApplyPlayerCosmetics(player, pawn, liveHotReload: true);
        player.PrintToChat(" \x04[CS2 Skin Forge]\x01 Random skin mode enabled!");
    }

    private void OnSkinResetCommand(CCSPlayerController? player, CommandInfo command)
    {
        if (!IsValidHumanPlayer(player)) return;
        _playerLoadouts.Remove(player!.Slot);
        _playerModels.Remove(player.Slot);
        ClearPlayerRandomGunCache(player.Slot);
        player.PrintToChat(" \x04[CS2 Skin Forge]\x01 Skins reset for this session.");
    }

    private void ClearPlayerRandomGunCache(int slot)
    {
        foreach (var key in _playerGunPaints.Keys.Where(k => k.Slot == slot).ToList())
            _playerGunPaints.Remove(key);
    }

    private PlayerLoadout GetOrCreateLoadout(int slot)
    {
        if (!_playerLoadouts.TryGetValue(slot, out var loadout))
        {
            loadout = new PlayerLoadout();
            _playerLoadouts[slot] = loadout;
        }
        return loadout;
    }

    private int ResolveMusicKitId(PlayerLoadout loadout) =>
        loadout.MusicKit > 0
            ? loadout.MusicKit
            : StaticData.KitIds[_rng.Next(StaticData.KitIds.Length)];

    private string ResolveAgentModel(int slot, PlayerLoadout loadout, bool isCT)
    {
        if (_playerModels.TryGetValue(slot, out var cached) && !string.IsNullOrEmpty(cached))
            return cached;

        var pool = isCT ? StaticData.CtModels : StaticData.TModels;
        int agentIdx = isCT ? loadout.AgentModelCt : loadout.AgentModelT;
        string agentPath = isCT ? loadout.AgentModelPathCt : loadout.AgentModelPathT;

        string? resolved = null;
        if (!string.IsNullOrEmpty(agentPath))
        {
            var normalized = agentPath.Replace('/', '\\');
            int found = Array.FindIndex(pool, m => m.Equals(normalized, StringComparison.OrdinalIgnoreCase));
            if (found >= 0) resolved = pool[found];
        }

        if (resolved == null && string.IsNullOrEmpty(agentPath) && agentIdx >= 0)
            resolved = pool[Math.Min(agentIdx, pool.Length - 1)];

        resolved ??= pool[_rng.Next(pool.Length)];
        _playerModels[slot] = resolved;
        return resolved;
    }

    private void ApplyPlayerCosmetics(CCSPlayerController player, CCSPlayerPawn pawn, bool liveHotReload)
    {
        var team = (CsTeam)player.TeamNum;
        if (team != CsTeam.CounterTerrorist && team != CsTeam.Terrorist) return;

        bool isCT = team == CsTeam.CounterTerrorist;
        var loadout = GetOrCreateLoadout(player.Slot);

        string assignedModel = ResolveAgentModel(player.Slot, loadout, isCT);
        int kitId = ResolveMusicKitId(loadout);
        int pinId = loadout.PinId;

        int knifeIndexSel = isCT ? loadout.KnifeIndexCt : loadout.KnifeIndexT;
        int knifePaintSel = isCT ? loadout.KnifePaintCt : loadout.KnifePaintT;
        int knifeSeedSel = isCT ? loadout.KnifeSeedCt : loadout.KnifeSeedT;
        float knifeWearSel = isCT ? loadout.KnifeWearCt : loadout.KnifeWearT;
        int knifeIdx = knifeIndexSel >= 0 && knifeIndexSel < StaticData.Knives.Length
            ? knifeIndexSel
            : _rng.Next(StaticData.Knives.Length);
        int knifePaint = knifePaintSel >= 0
            ? knifePaintSel
            : StaticData.KnifePaints[_rng.Next(StaticData.KnifePaints.Length)];
        var knife = StaticData.Knives[knifeIdx];

        ResolveGloveSelection(loadout, isCT, out ushort gloveDefIndex, out int glovePaint, out int gloveSeed, out float gloveWear);

        Server.NextFrame(() =>
        {
            if (pawn == null || !pawn.IsValid || !player.IsValid) return;

            pawn.SetModel(assignedModel);
            Utilities.SetStateChanged(pawn, "CBaseEntity", "m_CBodyComponent");

            var c = pawn.Render;
            pawn.Render = Color.FromArgb(255, c.R, c.G, c.B);
            Utilities.SetStateChanged(pawn, "CBaseModelEntity", "m_clrRender");

            WeaponService.ApplyMusicKit(player, kitId);
            WeaponService.ApplyPin(player, pinId);

            ApplyWearables(player, pawn, knife.DefIndex, knifePaint, knifeSeedSel, knifeWearSel, gloveDefIndex, glovePaint, gloveSeed, gloveWear);
            AddTimer(0.10f, () =>
            {
                if (pawn != null && pawn.IsValid && player.IsValid)
                    ApplyWearables(player, pawn, knife.DefIndex, knifePaint, knifeSeedSel, knifeWearSel, gloveDefIndex, glovePaint, gloveSeed, gloveWear);
            });

            if (liveHotReload)
            {
                WeaponService.RefreshLiveFirearms(player, pawn, (d, cb) => AddTimer(d, cb), Logger);
                AddTimer(0.55f, () =>
                {
                    if (player.IsValid && pawn.IsValid)
                        WeaponService.ReapplyHeldWeaponBodygroups(pawn, _legacyPaints, Logger);
                });
            }
            else
            {
                AddTimer(0.20f, () =>
                {
                    if (player != null && player.IsValid && pawn != null && pawn.IsValid)
                        ReapplyHeldWeaponSkins(player, pawn);
                });
            }
        });
    }

    private int PickRandomGlovePaint(ushort gloveDefIndex)
    {
        var matching = StaticData.Gloves.Where(g => g.DefIndex == gloveDefIndex).Select(g => g.PaintKit).ToArray();
        return matching.Length > 0 ? matching[_rng.Next(matching.Length)] : StaticData.Gloves[0].PaintKit;
    }

    /// <summary>
    /// Resolves the team's glove selection. A cleared glove (no defindex and no panel
    /// index) resolves to defindex 0 so the plugin restores the agent's default hands
    /// instead of rolling a random glove the user never chose.
    /// </summary>
    private void ResolveGloveSelection(
        PlayerLoadout loadout,
        bool isCT,
        out ushort defIndex,
        out int paint,
        out int seed,
        out float wear)
    {
        int indexSel = isCT ? loadout.GloveIndexCt : loadout.GloveIndexT;
        ushort defSel = isCT ? loadout.GloveDefIndexCt : loadout.GloveDefIndexT;
        int paintSel = isCT ? loadout.GlovePaintCt : loadout.GlovePaintT;
        seed = isCT ? loadout.GloveSeedCt : loadout.GloveSeedT;
        wear = isCT ? loadout.GloveWearCt : loadout.GloveWearT;

        if (defSel == 0 && indexSel >= 0 && indexSel < StaticData.GloveTypes.Length)
        {
            // Pre-v1.4.4 loadouts only stored the panel array index; the plugin's
            // GloveTypes pool uses the same ordering, so map it to the defindex.
            defSel = StaticData.GloveTypes[indexSel];
        }

        defIndex = defSel;
        paint = defIndex > 0 ? paintSel : -1;
        if (defIndex > 0 && paint < 0)
            paint = PickRandomGlovePaint(defIndex);
    }

    [GameEventHandler]
    public HookResult OnPlayerSpawn(EventPlayerSpawn @event, GameEventInfo info)
    {
        var player = @event.Userid;
        if (!IsValidHumanPlayer(player)
            || player!.PlayerPawn?.Value is not { IsValid: true } pawn)
            return HookResult.Continue;

        ApplyPlayerCosmetics(player, pawn, liveHotReload: false);
        return HookResult.Continue;
    }

    [GameEventHandler]
    public HookResult OnPlayerDeath(EventPlayerDeath @event, GameEventInfo info)
    {
        var attacker = @event.Attacker;
        if (!IsValidHumanPlayer(attacker))
            return HookResult.Continue;

        var pawn = attacker!.PlayerPawn?.Value;
        if (pawn == null || !pawn.IsValid) return HookResult.Continue;

        var weapon = pawn.WeaponServices?.ActiveWeapon?.Value;
        if (weapon == null || !weapon.IsValid) return HookResult.Continue;

        if (WeaponService.IsKnifeDesignerName(weapon.DesignerName))
            return HookResult.Continue;

        ushort defIndex = weapon.AttributeManager?.Item?.ItemDefinitionIndex ?? 0;
        if (defIndex == 0) return HookResult.Continue;

        var loadout = GetOrCreateLoadout(attacker.Slot);
        if (!loadout.WeaponStatTrak.TryGetValue(defIndex, out var statTrak) || !statTrak.Enabled)
            return HookResult.Continue;

        statTrak.Count++;

        if (_setAttrByName != null && weapon.AttributeManager?.Item is { } item)
        {
            uint count = (uint)Math.Max(0, statTrak.Count);
            weapon.FallbackStatTrak = (int)count;
            Utilities.SetStateChanged(weapon, "CEconEntity", "m_nFallbackStatTrak");
            _setAttrByName.Invoke(item.NetworkedDynamicAttributes.Handle, "kill eater", WeaponService.UIntToFloat(count));
            _setAttrByName.Invoke(item.AttributeList.Handle, "kill eater", WeaponService.UIntToFloat(count));
            Utilities.SetStateChanged(weapon, "CEconEntity", "m_AttributeManager");
        }

        return HookResult.Continue;
    }

    private void ReapplyHeldWeaponSkins(CCSPlayerController player, CCSPlayerPawn pawn)
    {
        try
        {
            var weapons = pawn.WeaponServices?.MyWeapons;
            if (weapons == null) return;

            int slot = player.Slot;
            ulong steamId = player.SteamID;
            var team = (CsTeam)player.TeamNum;

            foreach (var handle in weapons)
            {
                var w = handle.Value;
                if (w == null || !w.IsValid) continue;
                ApplySkinForPlayer(slot, w, steamId, team);
            }
        }
        catch (Exception ex)
        {
            Logger.LogError($"[PlayerSkinMod] ReapplyHeldWeaponSkins failed: {ex.Message}");
        }
    }

    private void ApplyWearables(
        CCSPlayerController player,
        CCSPlayerPawn pawn,
        ushort knifeDefIndex,
        int knifePaintKit,
        int knifeSeed,
        float knifeWear,
        ushort gloveDefIndex,
        int glovePaintKit,
        int gloveSeed,
        float gloveWear)
    {
        if (!player.IsValid || !pawn.IsValid || _setAttrByName == null)
            return;

        WeaponService.ReplaceKnife(player, pawn, knifeDefIndex, knifePaintKit, _legacyPaints, _setAttrByName, knifeSeed, knifeWear, Logger);
        WeaponService.ApplyGloves(player, pawn, gloveDefIndex, glovePaintKit, _setAttrByName, gloveSeed, gloveWear, (delay, cb) => AddTimer(delay, cb), Logger);

        // The glove refresh rebuilds the player viewmodel, and CS2 resets carried
        // weapon mesh groups while doing that. Re-apply the legacy/new bodygroup
        // afterwards, otherwise a legacy-model skin is drawn on the CS2 mesh and
        // looks like a corrupted texture.
        AddTimer(0.45f, () =>
        {
            if (player.IsValid && pawn.IsValid)
                WeaponService.ReapplyHeldWeaponBodygroups(pawn, _legacyPaints, Logger);
        });
    }

    private HookResult OnGiveNamedItemPost(DynamicHook hook)
    {
        if (_setAttrByName == null)
            return HookResult.Continue;

        try
        {
            var itemServices = hook.GetParam<CCSPlayer_ItemServices>(0);
            var weapon = hook.GetReturn<CBasePlayerWeapon>();

            if (weapon == null || !weapon.IsValid)
                return HookResult.Continue;

            var name = weapon.DesignerName;
            if (string.IsNullOrEmpty(name) || !name.Contains("weapon"))
                return HookResult.Continue;

            var player = WeaponService.GetPlayerFromItemServices(itemServices);
            if (!IsValidHumanPlayer(player))
                return HookResult.Continue;

            int slot = player!.Slot;
            ulong steamId = player.SteamID;
            var team = (CsTeam)player.TeamNum;
            ApplySkinForPlayer(slot, weapon, steamId, team);

            Server.NextFrame(() =>
            {
                if (weapon != null && weapon.IsValid)
                    ApplySkinForPlayer(slot, weapon, steamId, team);
            });
            AddTimer(0.25f, () =>
            {
                if (weapon != null && weapon.IsValid)
                    ApplySkinForPlayer(slot, weapon, steamId, team);
            });
        }
        catch (Exception ex)
        {
            Logger.LogError($"[PlayerSkinMod] OnGiveNamedItemPost failed: {ex.Message}");
        }

        return HookResult.Continue;
    }

    private void ApplySkinForPlayer(int slot, CBasePlayerWeapon? weapon, ulong steamId = 0, CsTeam team = CsTeam.None)
    {
        if (_setAttrByName == null || weapon == null || !weapon.IsValid) return;

        var name = weapon.DesignerName;
        if (string.IsNullOrEmpty(name) || WeaponService.IsKnifeDesignerName(name)) return;

        ushort defIndex = weapon.AttributeManager?.Item?.ItemDefinitionIndex ?? 0;
        if (defIndex == 0) return;

        var loadout = GetOrCreateLoadout(slot);
        bool isCT = team == CsTeam.CounterTerrorist;
        var paints = isCT ? loadout.WeaponPaintsCt : loadout.WeaponPaintsT;
        var seeds = isCT ? loadout.WeaponSeedsCt : loadout.WeaponSeedsT;
        var wears = isCT ? loadout.WeaponWearsCt : loadout.WeaponWearsT;

        string? nametag = loadout.WeaponNametags.TryGetValue(defIndex, out string? nt) ? nt : null;
        StatTrakInfo? statTrak = loadout.WeaponStatTrak.TryGetValue(defIndex, out StatTrakInfo? st) ? st : null;
        List<StickerInfo>? stickers = loadout.WeaponStickers.TryGetValue(defIndex, out var stickerList) ? stickerList : null;
        KeychainInfo? keychain = loadout.WeaponKeychains.TryGetValue(defIndex, out var charm) ? charm : null;
        bool hasAttachments = (stickers != null && stickers.Count > 0 && stickers.Any(s => s.Id > 0))
            || (keychain != null && keychain.Id > 0)
            || !string.IsNullOrEmpty(nametag)
            || (statTrak != null && statTrak.Enabled);

        int paint;
        if (!TryGetConfiguredPaint(paints, defIndex, out paint))
        {
            if (!TryGetRandomPaint(slot, defIndex, loadout.UseRandom, out paint))
            {
                if (!hasAttachments) return;
                paint = 0;
            }
        }

        int seed = seeds.TryGetValue(defIndex, out int s) ? s : 0;
        float wear = wears.TryGetValue(defIndex, out float w) ? w : 0.01f;

        WeaponService.ApplySkinToWeapon(
            weapon, defIndex, paint, _legacyPaints, _setAttrByName,
            seed, wear, (uint)steamId, nametag, statTrak, stickers, keychain, Logger);
    }

    /// <summary>
    /// Reads the finish configured for this weapon. Entries saved by a v1.8.x panel
    /// used another DefIndex for Negev/Nova/XM1014, so a value that is not a finish
    /// of this weapon is looked up in the slot the old panel used instead of being
    /// painted onto the mesh (which CS2 renders as a scrambled texture).
    /// </summary>
    private static bool TryGetConfiguredPaint(Dictionary<ushort, int> paints, ushort defIndex, out int paint)
    {
        paint = 0;
        if (paints.TryGetValue(defIndex, out int selectedPaint)
            && (selectedPaint == 0 || WeaponService.IsValidWeaponPaint(defIndex, selectedPaint)))
        {
            paint = selectedPaint;
            return true;
        }

        // v1.8.x panel mapping: Negev was 25, Nova was 28, XM1014 was 35.
        ushort legacyKey = defIndex switch
        {
            25 => 35, // XM1014 entry saved under 35
            28 => 25, // Negev entry saved under 25
            35 => 28, // Nova entry saved under 28
            _ => 0,
        };

        return legacyKey != 0
            && paints.TryGetValue(legacyKey, out paint)
            && WeaponService.IsValidWeaponPaint(defIndex, paint);
    }

    private bool TryGetRandomPaint(int slot, ushort defIndex, bool useRandom, out int paint)
    {
        paint = 0;
        if (!useRandom || !StaticData.GunPaints.TryGetValue(defIndex, out int[]? gunPaints) || gunPaints.Length == 0)
            return false;

        var key = (slot, defIndex);
        if (_playerGunPaints.TryGetValue(key, out paint)) return true;

        paint = gunPaints[_rng.Next(gunPaints.Length)];
        _playerGunPaints[key] = paint;
        return true;
    }

    [GameEventHandler]
    public HookResult OnItemPickup(EventItemPickup @event, GameEventInfo info)
    {
        var player = @event.Userid;
        if (!IsValidHumanPlayer(player))
            return HookResult.Continue;

        var item = @event.Item;
        if (string.IsNullOrEmpty(item) || !(item.Contains("knife") || item.Contains("bayonet")))
            return HookResult.Continue;

        var pawn = player!.PlayerPawn?.Value;
        if (pawn == null || !pawn.IsValid)
            return HookResult.Continue;

        Server.NextFrame(() => SyncPickedUpKnife(pawn));
        AddTimer(0.10f, () => { if (pawn != null && pawn.IsValid) SyncPickedUpKnife(pawn); });
        AddTimer(0.25f, () => { if (pawn != null && pawn.IsValid) SyncPickedUpKnife(pawn); });
        return HookResult.Continue;
    }

    private void SyncPickedUpKnife(CCSPlayerPawn pawn)
    {
        try
        {
            if (!pawn.IsValid) return;
            var weapons = pawn.WeaponServices?.MyWeapons;
            if (weapons == null) return;

            foreach (var handle in weapons)
            {
                var w = handle.Value;
                if (w == null || !w.IsValid) continue;

                var name = w.DesignerName;
                if (string.IsNullOrEmpty(name)) continue;
                if (!StaticData.KnifeDefIndexByName.TryGetValue(name, out ushort defIndex)) continue;

                var item = w.AttributeManager?.Item;
                if (item == null) continue;

                w.AcceptInput("ChangeSubclass", value: defIndex.ToString());
                item.ItemDefinitionIndex = defIndex;
                Utilities.SetStateChanged(w, "CEconEntity", "m_AttributeManager");
            }
        }
        catch (Exception ex)
        {
            Logger.LogError($"[PlayerSkinMod] SyncPickedUpKnife failed: {ex.Message}");
        }
    }

    [GameEventHandler]
    public HookResult OnPlayerTeam(EventPlayerTeam @event, GameEventInfo info)
    {
        var player = @event.Userid;
        if (!IsValidHumanPlayer(player))
            return HookResult.Continue;

        int slot = player!.Slot;
        _playerModels.Remove(slot);
        ClearPlayerRandomGunCache(slot);
        return HookResult.Continue;
    }

    [GameEventHandler(HookMode.Pre)]
    public HookResult OnRoundMvp(EventRoundMvp @event, GameEventInfo info)
    {
        if (_handlingMvp)
            return HookResult.Continue;

        var player = @event.Userid;
        if (!IsValidHumanPlayer(player))
            return HookResult.Continue;

        var loadout = GetOrCreateLoadout(player!.Slot);
        int kitId = ResolveMusicKitId(loadout);

        info.DontBroadcast = true;
        _handlingMvp = true;

        WeaponService.ApplyMusicKit(player, kitId);

        EventRoundMvp? newEvent = null;
        try
        {
            newEvent = new EventRoundMvp(true)
            {
                Userid     = player,
                Musickitid = kitId,
                Nomusic    = 0,
                Reason     = @event.Reason,
                Value      = @event.Value,
            };

            foreach (var human in Utilities.GetPlayers().Where(IsValidHumanPlayer))
            {
                try { newEvent.FireEventToClient(human); }
                catch { /* ignore disconnected client */ }
            }
        }
        finally
        {
            try { newEvent?.Free(); } catch { /* ignore */ }
            _handlingMvp = false;
        }

        return HookResult.Continue;
    }
}
