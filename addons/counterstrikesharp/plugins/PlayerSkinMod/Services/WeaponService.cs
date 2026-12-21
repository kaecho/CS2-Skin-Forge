using CounterStrikeSharp.API;
using CounterStrikeSharp.API.Core;
using CounterStrikeSharp.API.Modules.Memory.DynamicFunctions;
using CounterStrikeSharp.API.Modules.Utils;
using Microsoft.Extensions.Logging;
using PlayerSkinMod.Data;
using PlayerSkinMod.Models;
using System.Runtime.InteropServices;

namespace PlayerSkinMod.Services;

public static class WeaponService
{
    private static ulong _nextItemId = 0xF00DCAFE;
    private static bool _skinErrorLogged;
    private static bool _knifeErrorLogged;
    private static bool _gloveErrorLogged;
    private static bool _paintErrorLogged;

    /// <summary>
    /// Lowest wear value the CS2 renderer composites reliably. A fallback wear of
    /// exactly 0 makes some weapons ignore the paint kit material and fall back to
    /// the stock texture, which players see as a "broken skin".
    /// </summary>
    public const float MinWear = 0.001f;

    /// <summary>
    /// Byte signatures for CAttributeList::SetOrAddAttributeValueByName.
    /// Newest CS2 server binary signatures come first, keeping older patterns
    /// as fallbacks for un-updated local/community hosts.
    /// </summary>
    private static readonly string[] SetAttrSignaturesWindows =
    {
        "48 89 4C 24 ? 53 41 55 41 56",
        "40 53 55 41 56 48 81 EC 90 00 00 00",
    };

    private static readonly string[] SetAttrSignaturesLinux =
    {
        "55 48 89 E5 41 57 41 56 41 55 49 89 FD 41 54 53 48 89 F3 48 83 EC ? F3 0F 11 85",
        "55 48 89 E5 41 57 41 56 49 89 FE 41 55 41 54 53 48 89 F3 48 83 EC ? F3 0F 11 85",
    };

    public static MemoryFunctionVoid<nint, string, float>? CreateSetAttributeFunction(ILogger? logger)
    {
        var candidates = RuntimeInformation.IsOSPlatform(OSPlatform.Linux)
            ? SetAttrSignaturesLinux
            : SetAttrSignaturesWindows;

        foreach (var signature in candidates)
        {
            try
            {
                var function = new MemoryFunctionVoid<nint, string, float>(signature);
                if (function.Handle == IntPtr.Zero)
                {
                    logger?.LogWarning($"[PlayerSkinMod] Signature not present in server binary: {signature}");
                    continue;
                }

                logger?.LogInformation($"[PlayerSkinMod] SetOrAddAttributeValueByName resolved ({signature})");
                return function;
            }
            catch (Exception ex)
            {
                logger?.LogWarning($"[PlayerSkinMod] Signature rejected ({signature}): {ex.Message}");
            }
        }

        return null;
    }

    public static bool IsKnifeDesignerName(string? name) =>
        !string.IsNullOrEmpty(name) && (name.Contains("knife") || name == "weapon_bayonet");

    public static CCSPlayerController? GetPlayerFromItemServices(CCSPlayer_ItemServices itemServices)
    {
        var pawn = itemServices.Pawn.Value;
        if (pawn == null || !pawn.IsValid || pawn.Controller.Value == null || !pawn.Controller.IsValid)
            return null;

        var player = new CCSPlayerController(pawn.Controller.Value.Handle);
        return player.IsValid ? player : null;
    }

    public static float UIntToFloat(uint value) => BitConverter.Int32BitsToSingle((int)value);

    /// <summary>
    /// Chip the wear back into the range the renderer accepts. Loadouts saved by an
    /// older panel (or hand-edited JSON) can carry 0, NaN or out-of-range values.
    /// </summary>
    public static float ClampWear(float wear)
    {
        if (float.IsNaN(wear) || float.IsInfinity(wear)) return 0.01f;
        if (wear < MinWear) return MinWear;
        if (wear > 1f) return 1f;
        return wear;
    }

    /// <summary>
    /// A paint kit is only valid for the weapons that actually ship it. Applying a
    /// kit to a different weapon (e.g. a stale loadout saved by a panel build that
    /// had XM1014/Negev/Nova defindexes mixed up) makes CS2 draw the kit texture on
    /// the wrong mesh, which looks exactly like a corrupted texture in game.
    /// </summary>
    public static bool IsValidWeaponPaint(ushort defIndex, int paintKit)
    {
        if (paintKit <= 0) return false;
        if (!StaticData.GunPaints.TryGetValue(defIndex, out var paints)) return false;
        return Array.IndexOf(paints, paintKit) >= 0;
    }

    public static bool IsValidKnifePaint(int paintKit)
    {
        if (paintKit <= 0) return false;
        return Array.IndexOf(StaticData.KnifePaints, paintKit) >= 0;
    }

    private static int FirstGlovePaint(ushort defIndex)
    {
        foreach (var glove in StaticData.Gloves)
        {
            if (glove.DefIndex == defIndex) return glove.PaintKit;
        }
        return 0;
    }

    private static bool IsValidGlovePaint(ushort defIndex, int paintKit)
    {
        if (paintKit <= 0) return false;
        foreach (var glove in StaticData.Gloves)
        {
            if (glove.DefIndex == defIndex && glove.PaintKit == paintKit) return true;
        }
        return false;
    }

    private static nint[] AttributeListHandles(CEconItemView item) =>
        new[] { item.NetworkedDynamicAttributes.Handle, item.AttributeList.Handle };

    private static void ApplyStickers(
        CEconItemView item,
        List<StickerInfo> stickers,
        MemoryFunctionVoid<nint, string, float> setAttrByName)
    {
        if (stickers.Count == 0) return;

        for (int i = 0; i < Math.Min(stickers.Count, 5); i++)
        {
            var sticker = stickers[i];
            if (sticker.Id == 0) continue;

            foreach (var handle in AttributeListHandles(item))
            {
                setAttrByName.Invoke(handle, $"sticker slot {i} id", UIntToFloat(sticker.Id));
                if (sticker.OffsetX != 0 || sticker.OffsetY != 0)
                    setAttrByName.Invoke(handle, $"sticker slot {i} schema", 0f);
                setAttrByName.Invoke(handle, $"sticker slot {i} offset x", sticker.OffsetX);
                setAttrByName.Invoke(handle, $"sticker slot {i} offset y", sticker.OffsetY);
                setAttrByName.Invoke(handle, $"sticker slot {i} wear", sticker.Wear);
                setAttrByName.Invoke(handle, $"sticker slot {i} scale", sticker.Scale);
                setAttrByName.Invoke(handle, $"sticker slot {i} rotation", sticker.Rotation);
            }
        }
    }

    private static void ApplyKeychain(
        CEconItemView item,
        KeychainInfo keychain,
        MemoryFunctionVoid<nint, string, float> setAttrByName)
    {
        if (keychain.Id == 0) return;

        foreach (var handle in AttributeListHandles(item))
        {
            setAttrByName.Invoke(handle, "keychain slot 0 id", UIntToFloat(keychain.Id));
            setAttrByName.Invoke(handle, "keychain slot 0 offset x", keychain.OffsetX);
            setAttrByName.Invoke(handle, "keychain slot 0 offset y", keychain.OffsetY);
            setAttrByName.Invoke(handle, "keychain slot 0 offset z", keychain.OffsetZ);
            if (keychain.Seed > 0)
                setAttrByName.Invoke(handle, "keychain slot 0 seed", UIntToFloat((uint)keychain.Seed));
        }
    }

    public static void ApplySkinToWeapon(
        CEconEntity weapon,
        ushort defIndex,
        int paintKit,
        HashSet<(ushort DefIndex, int Paint)> legacyPaints,
        MemoryFunctionVoid<nint, string, float> setAttrByName,
        int seed = 0,
        float wear = 0.01f,
        uint accountId = 0,
        string? nametag = null,
        StatTrakInfo? statTrak = null,
        List<StickerInfo>? stickers = null,
        KeychainInfo? keychain = null,
        ILogger? logger = null)
    {
        try
        {
            var item = weapon.AttributeManager?.Item;
            if (item == null) return;

            // Never paint a kit the weapon does not own: the client would composite
            // that kit over this model's UVs and show a scrambled texture. A stale
            // loadout is treated as "no paint", so attachments still apply.
            int appliedPaint = paintKit;
            if (appliedPaint > 0 && !IsValidWeaponPaint(defIndex, appliedPaint))
            {
                if (!_paintErrorLogged)
                {
                    _paintErrorLogged = true;
                    logger?.LogWarning(
                        $"[PlayerSkinMod] Ignoring paint kit {appliedPaint} for {weapon.DesignerName} " +
                        $"(defindex {defIndex}): not part of this weapon's paint pool. " +
                        "The loadout was probably saved by an older panel; re-save it in CS2 Skin Forge.");
                }
                appliedPaint = 0;
            }

            seed = ClampSeed(seed);
            wear = ClampWear(wear);

            item.AttributeList.Attributes.RemoveAll();
            item.NetworkedDynamicAttributes.Attributes.RemoveAll();
            AssignItemId(item);
            if (accountId > 0) item.AccountID = accountId;

            weapon.FallbackPaintKit = appliedPaint;
            weapon.FallbackSeed = seed;
            weapon.FallbackWear = wear;

            foreach (var handle in AttributeListHandles(item))
            {
                setAttrByName.Invoke(handle, "set item texture prefab", appliedPaint);
                setAttrByName.Invoke(handle, "set item texture seed", (float)seed);
                setAttrByName.Invoke(handle, "set item texture wear", wear);
            }

            item.CustomName = !string.IsNullOrEmpty(nametag) ? nametag : "";

            if (statTrak != null && statTrak.Enabled)
            {
                uint count = (uint)Math.Max(0, statTrak.Count);
                item.EntityQuality = 9;
                weapon.FallbackStatTrak = (int)count;
                Utilities.SetStateChanged(weapon, "CEconEntity", "m_nFallbackStatTrak");
                foreach (var handle in AttributeListHandles(item))
                {
                    setAttrByName.Invoke(handle, "kill eater", UIntToFloat(count));
                    setAttrByName.Invoke(handle, "kill eater score type", UIntToFloat(0));
                }
            }
            else
            {
                item.EntityQuality = 0;
            }

            if (stickers != null) ApplyStickers(item, stickers, setAttrByName);
            if (keychain != null) ApplyKeychain(item, keychain, setAttrByName);

            Utilities.SetStateChanged(weapon, "CEconEntity", "m_nFallbackPaintKit");
            Utilities.SetStateChanged(weapon, "CEconEntity", "m_nFallbackSeed");
            Utilities.SetStateChanged(weapon, "CEconEntity", "m_flFallbackWear");
            Utilities.SetStateChanged(weapon, "CEconEntity", "m_AttributeManager");

            ApplyWeaponBodygroup(weapon, defIndex, appliedPaint, legacyPaints);
        }
        catch (Exception ex)
        {
            if (!_skinErrorLogged)
            {
                _skinErrorLogged = true;
                logger?.LogError($"[PlayerSkinMod] ApplySkinToWeapon failed: {ex.Message}");
            }
        }
    }

    private static int ClampSeed(int seed) => Math.Min(1000, Math.Max(0, seed));

    /// <summary>
    /// CS2 weapons carry two mesh groups: the current model (0) and the legacy
    /// model (1) the CS:GO-era paint kits were authored for. The bodygroup must be
    /// re-applied after any client-side viewmodel refresh, otherwise the skin is
    /// drawn on the other model's UV layout and looks texture-broken.
    /// </summary>
    public static void ApplyWeaponBodygroup(
        CEconEntity weapon,
        ushort defIndex,
        int paintKit,
        HashSet<(ushort DefIndex, int Paint)> legacyPaints)
    {
        bool isLegacy = paintKit > 0 && legacyPaints.Contains((defIndex, paintKit));
        weapon.AcceptInput("SetBodygroup", value: $"body,{(isLegacy ? 1 : 0)}");
        Utilities.SetStateChanged(weapon, "CBaseModelEntity", "m_CBodyComponent");
    }

    /// <summary>
    /// Re-applies the bodygroup of every carried weapon (and knife) after a glove
    /// refresh / live reload. CS2 resets mesh groups when the client rebuilds the
    /// player viewmodel, which is what made legacy-model skins render on the wrong
    /// mesh after a glove change.
    /// </summary>
    public static void ReapplyHeldWeaponBodygroups(
        CCSPlayerPawn pawn,
        HashSet<(ushort DefIndex, int Paint)> legacyPaints,
        ILogger? logger = null)
    {
        try
        {
            if (pawn == null || !pawn.IsValid) return;
            var weapons = pawn.WeaponServices?.MyWeapons;
            if (weapons == null) return;

            foreach (var handle in weapons)
            {
                var w = handle.Value;
                if (w == null || !w.IsValid) continue;
                var name = w.DesignerName;
                if (string.IsNullOrEmpty(name) || !name.StartsWith("weapon_")) continue;

                var item = w.AttributeManager?.Item;
                if (item == null) continue;

                ApplyWeaponBodygroup(w, item.ItemDefinitionIndex, w.FallbackPaintKit, legacyPaints);
            }
        }
        catch (Exception ex)
        {
            logger?.LogWarning($"[PlayerSkinMod] ReapplyHeldWeaponBodygroups failed: {ex.Message}");
        }
    }

    public static void ReplaceKnife(
        CCSPlayerController player,
        CCSPlayerPawn pawn,
        ushort defIndex,
        int paintKit,
        HashSet<(ushort DefIndex, int Paint)> legacyPaints,
        MemoryFunctionVoid<nint, string, float> setAttrByName,
        int knifeSeed = 0,
        float knifeWear = 0.01f,
        ILogger? logger = null)
    {
        try
        {
            var weapons = pawn.WeaponServices?.MyWeapons;
            if (weapons == null) return;

            foreach (var handle in weapons)
            {
                var w = handle.Value;
                if (w == null || !w.IsValid) continue;
                var name = w.DesignerName;
                if (!IsKnifeDesignerName(name)) continue;

                bool typeChanged = w.AttributeManager?.Item?.ItemDefinitionIndex != defIndex;

                w.AcceptInput("ChangeSubclass", value: defIndex.ToString());

                var item = w.AttributeManager?.Item;
                if (item == null) break;

                item.ItemDefinitionIndex = defIndex;
                item.EntityQuality = 3;

                item.AttributeList.Attributes.RemoveAll();
                item.NetworkedDynamicAttributes.Attributes.RemoveAll();

                AssignItemId(item);

                int appliedPaint = paintKit > 0 && IsValidKnifePaint(paintKit) ? paintKit : 0;
                knifeSeed = ClampSeed(knifeSeed);
                float wear = ClampWear(knifeWear);

                w.FallbackPaintKit = appliedPaint;
                w.FallbackSeed = knifeSeed;
                w.FallbackWear = wear;
                Utilities.SetStateChanged(w, "CEconEntity", "m_nFallbackPaintKit");
                Utilities.SetStateChanged(w, "CEconEntity", "m_nFallbackSeed");
                Utilities.SetStateChanged(w, "CEconEntity", "m_flFallbackWear");

                if (appliedPaint > 0)
                {
                    foreach (var attrHandle in AttributeListHandles(item))
                    {
                        setAttrByName.Invoke(attrHandle, "set item texture prefab", appliedPaint);
                        setAttrByName.Invoke(attrHandle, "set item texture seed", (float)knifeSeed);
                        setAttrByName.Invoke(attrHandle, "set item texture wear", wear);
                    }
                }

                Utilities.SetStateChanged(w, "CEconEntity", "m_AttributeManager");

                ApplyWeaponBodygroup(w, defIndex, appliedPaint, legacyPaints);

                // Changing the subclass swaps the model and animation graph, so let the
                // client re-select the knife slot once the swap is done.
                if (typeChanged && player.IsValid)
                    player.ExecuteClientCommand("slot3");

                break;
            }
        }
        catch (Exception ex)
        {
            if (!_knifeErrorLogged)
            {
                _knifeErrorLogged = true;
                logger?.LogError($"[PlayerSkinMod] ReplaceKnife failed: {ex.Message}");
            }
        }
    }

    /// <summary>
    /// Bodygroup on agent models that switches the built-in hands on and off.
    /// Choices: 0 thirdperson_default, 1 thirdperson_hide_default_gloves,
    /// 2 firstperson_default, 3 firstperson_hide_default_gloves.
    /// </summary>
    private const string GloveBodygroup = "first_or_third_person";

    private static void SetPawnBodygroup(CCSPlayerPawn pawn, int value)
    {
        pawn.AcceptInput("SetBodygroup", value: $"{GloveBodygroup},{value}");
        Utilities.SetStateChanged(pawn, "CBaseEntity", "m_CBodyComponent");
    }

    /// <summary>
    /// Inventory gloves carry the owner's AccountID; gloves the plugin writes never
    /// set it. A glove item with a defindex but no account is therefore one we set.
    /// </summary>
    private static bool IsPluginGlove(CEconItemView item) =>
        item.ItemDefinitionIndex != 0 && item.AccountID == 0;

    private static void ShowDefaultHands(CCSPlayerPawn pawn, Action<float, Action>? addTimer)
    {
        // The built-in hands stay hidden after a plugin glove is removed, so the
        // bodygroup has to be reset explicitly (and once more after the model refresh).
        try
        {
            if (pawn.IsValid) SetPawnBodygroup(pawn, 0);
        }
        catch { /* bodygroup may not exist on this model yet */ }

        Action finish = () =>
        {
            try
            {
                if (pawn.IsValid) SetPawnBodygroup(pawn, 0);
            }
            catch { /* ignore */ }
        };

        if (addTimer != null) addTimer(0.30f, finish);
        else Server.NextFrame(finish);
    }

    public static void ApplyGloves(
        CCSPlayerController player,
        CCSPlayerPawn pawn,
        ushort defIndex,
        int paintKit,
        MemoryFunctionVoid<nint, string, float> setAttrByName,
        int seed = 0,
        float wear = 0.01f,
        Action<float, Action>? addTimer = null,
        ILogger? logger = null)
    {
        try
        {
            var item = pawn.EconGloves;
            if (item == null) return;

            // A defindex the schema does not know (stale loadout) or an explicitly
            // cleared glove means "wear the agent's default hands".
            if (defIndex > 0 && !StaticData.Gloves.Any(g => g.DefIndex == defIndex))
            {
                if (!_gloveErrorLogged)
                {
                    _gloveErrorLogged = true;
                    logger?.LogWarning($"[PlayerSkinMod] Ignoring unknown glove defindex {defIndex}; using default hands.");
                }
                defIndex = 0;
            }

            if (defIndex == 0)
            {
                RestoreDefaultGloves(pawn, addTimer);
                return;
            }

            int appliedPaint = IsValidGlovePaint(defIndex, paintKit) ? paintKit : FirstGlovePaint(defIndex);
            seed = ClampSeed(seed);
            wear = ClampWear(wear);

            item.NetworkedDynamicAttributes.Attributes.RemoveAll();
            item.AttributeList.Attributes.RemoveAll();

            // Current CS2 builds keep the agent's built-in hands in front of the econ
            // glove. Drop the current viewmodel first, then write the item once the
            // client has released it, and finish by hiding the default-glove bodygroup
            // (same sequence the game uses when equipping inventory gloves).
            player.ExecuteClientCommand("lastinv");

            void ApplyGloveItem()
            {
                try
                {
                    if (!player.IsValid || !pawn.IsValid) return;

                    var gloveItem = pawn.EconGloves;
                    if (gloveItem == null) return;

                    gloveItem.ItemDefinitionIndex = defIndex;
                    AssignItemId(gloveItem);

                    foreach (var handle in AttributeListHandles(gloveItem))
                    {
                        setAttrByName.Invoke(handle, "set item texture prefab", appliedPaint);
                        setAttrByName.Invoke(handle, "set item texture seed", (float)seed);
                        setAttrByName.Invoke(handle, "set item texture wear", wear);
                    }

                    gloveItem.Initialized = true;
                    Utilities.SetStateChanged(pawn, "CBaseModelEntity", "m_CBodyComponent");

                    player.ExecuteClientCommand("lastinv");
                    SetPawnBodygroup(pawn, 0);

                    Action showCustomGloves = () =>
                    {
                        try
                        {
                            if (pawn.IsValid) SetPawnBodygroup(pawn, 1);
                        }
                        catch { /* ignore */ }
                    };

                    if (addTimer != null) addTimer(0.20f, showCustomGloves);
                    else Server.NextFrame(showCustomGloves);
                }
                catch { /* a respawn may have invalidated the pawn mid-refresh */ }
            }

            if (addTimer != null) addTimer(0.08f, ApplyGloveItem);
            else ApplyGloveItem();
        }
        catch (Exception ex)
        {
            if (!_gloveErrorLogged)
            {
                _gloveErrorLogged = true;
                logger?.LogWarning($"[PlayerSkinMod] ApplyGloves failed: {ex.Message}");
            }
            player.PrintToConsole($"[PlayerSkinMod] ApplyGloves error: {ex.Message}");
        }
    }

    /// <summary>
    /// Drops a glove the plugin applied earlier and shows the agent's own hands.
    /// The pawn keeps a plugin glove across respawns, so this has to clear the item
    /// instead of simply skipping the apply.
    /// </summary>
    private static void RestoreDefaultGloves(CCSPlayerPawn pawn, Action<float, Action>? addTimer)
    {
        try
        {
            var item = pawn.EconGloves;
            if (item == null) return;

            if (IsPluginGlove(item))
            {
                item.NetworkedDynamicAttributes.Attributes.RemoveAll();
                item.AttributeList.Attributes.RemoveAll();
                item.ItemDefinitionIndex = 0;
                item.ItemID = 0;
                item.ItemIDLow = 0;
                item.ItemIDHigh = 0;
                item.Initialized = false;
                Utilities.SetStateChanged(pawn, "CBaseModelEntity", "m_CBodyComponent");

                try
                {
                    // Tells the engine the pawn's glove item changed so the client
                    // re-publishes the model with the inventory/default gloves.
                    Utilities.SetStateChanged(pawn, "CCSPlayerPawn", "m_nEconGlovesChanged");
                }
                catch { /* older schema builds may not expose this field */ }
            }

            if (item.ItemDefinitionIndex == 0)
                ShowDefaultHands(pawn, addTimer);
        }
        catch
        {
            // Losing the default-hands pass is cosmetic; never break the spawn path.
        }
    }

    public static void ApplyMusicKit(CCSPlayerController player, int kitId)
    {
        if (!player.IsValid || kitId <= 0) return;

        player.MusicKitID = kitId;
        Utilities.SetStateChanged(player, "CCSPlayerController", "m_iMusicKitID");

        if (player.InventoryServices != null)
        {
            player.InventoryServices.MusicID = (ushort)kitId;
            Utilities.SetStateChanged(player, "CCSPlayerController", "m_pInventoryServices");
        }
    }

    public static void ApplyPin(CCSPlayerController player, int pinId)
    {
        if (!player.IsValid || player.InventoryServices == null) return;

        player.InventoryServices.Rank[5] = pinId > 0 ? (MedalRank_t)pinId : MedalRank_t.MEDAL_RANK_NONE;
        Utilities.SetStateChanged(player, "CCSPlayerController", "m_pInventoryServices");
    }

    /// <summary>
    /// Re-gives carried firearms on a live player while preserving clip/reserve
    /// ammo so skin/sticker/charm changes made in the desktop panel appear
    /// immediately in-game without waiting for the next round respawn.
    /// </summary>
    public static void RefreshLiveFirearms(
        CCSPlayerController player,
        CCSPlayerPawn pawn,
        Action<float, Action> addTimer,
        ILogger? logger = null)
    {
        try
        {
            if (!player.IsValid || !player.PawnIsAlive || !pawn.IsValid) return;
            var weapons = pawn.WeaponServices?.MyWeapons;
            if (weapons == null || weapons.Count == 0) return;

            var toRestore = new List<(string DesignerName, int Clip1, int Reserve)>();

            foreach (var handle in weapons)
            {
                var w = handle.Value;
                if (w == null || !w.IsValid) continue;
                var dname = w.DesignerName;
                if (string.IsNullOrEmpty(dname) || !dname.StartsWith("weapon_")) continue;
                if (IsKnifeDesignerName(dname)) continue;
                // The Zeus lives in the knife gear slot; killing it here would never
                // give it back (CS2 does not re-add the taser like a normal gun).
                if (dname == "weapon_taser") continue;

                ushort defIndex = w.AttributeManager?.Item?.ItemDefinitionIndex ?? 0;
                if (!StaticData.WeaponDesignerByDefIndex.TryGetValue(defIndex, out var canonicalName))
                    continue;

                int clip1 = w.Clip1;
                int reserve = w.ReserveAmmo.Length > 0 ? w.ReserveAmmo[0] : 0;
                toRestore.Add((canonicalName, clip1, reserve));
                w.AddEntityIOEvent("Kill", w, null, "", 0.05f);
            }

            if (toRestore.Count == 0) return;

            addTimer(0.15f, () =>
            {
                if (!player.IsValid || !player.PawnIsAlive || !pawn.IsValid) return;
                foreach (var (designerName, clip1, reserve) in toRestore)
                {
                    try
                    {
                        var ptr = player.GiveNamedItem(designerName);
                        if (ptr == IntPtr.Zero) continue;
                        var newGun = new CBasePlayerWeapon(ptr);
                        Server.NextFrame(() =>
                        {
                            if (!newGun.IsValid) return;
                            newGun.Clip1 = clip1;
                            if (newGun.ReserveAmmo.Length > 0)
                                newGun.ReserveAmmo[0] = reserve;
                        });
                    }
                    catch (Exception ex)
                    {
                        logger?.LogWarning($"[PlayerSkinMod] Restore weapon {designerName} failed: {ex.Message}");
                    }
                }
            });
        }
        catch (Exception ex)
        {
            logger?.LogWarning($"[PlayerSkinMod] RefreshLiveFirearms failed: {ex.Message}");
        }
    }

    public static void AssignItemId(CEconItemView item)
    {
        var id = unchecked(_nextItemId++);
        item.ItemID = id;
        item.ItemIDLow = (uint)(id & 0xFFFFFFFF);
        item.ItemIDHigh = (uint)(id >> 32);
    }
}
