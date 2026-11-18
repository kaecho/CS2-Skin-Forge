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

    /// <summary>
    /// Optional CEconItemView::UpdateItemView signature used to force immediate
    /// glove material republishing without toggling weapon slots.
    /// </summary>
    private static readonly string[] UpdateItemViewSignaturesWindows =
    {
        "48 89 54 24 ? 48 89 4C 24 ? 53 57 48 81 EC ? ? ? ?",
    };

    private static readonly string[] UpdateItemViewSignaturesLinux =
    {
        "55 49 89 F0 48 89 E5 41 57 41 56 49 89 FE",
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

    public static MemoryFunctionVoid<nint, nint>? CreateUpdateItemViewFunction(ILogger? logger)
    {
        var candidates = RuntimeInformation.IsOSPlatform(OSPlatform.Linux)
            ? UpdateItemViewSignaturesLinux
            : UpdateItemViewSignaturesWindows;

        foreach (var signature in candidates)
        {
            try
            {
                var function = new MemoryFunctionVoid<nint, nint>(signature);
                if (function.Handle == IntPtr.Zero) continue;
                logger?.LogInformation($"[PlayerSkinMod] UpdateItemView resolved ({signature})");
                return function;
            }
            catch
            {
                // Optional helper; fallback path handles un-matched builds.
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

            item.AttributeList.Attributes.RemoveAll();
            item.NetworkedDynamicAttributes.Attributes.RemoveAll();
            AssignItemId(item);
            if (accountId > 0) item.AccountID = accountId;

            weapon.FallbackPaintKit = paintKit;
            weapon.FallbackSeed = seed;
            weapon.FallbackWear = wear;

            foreach (var handle in AttributeListHandles(item))
            {
                setAttrByName.Invoke(handle, "set item texture prefab", paintKit);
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

            bool isLegacy = legacyPaints.Contains((defIndex, paintKit));
            weapon.AcceptInput("SetBodygroup", value: $"body,{(isLegacy ? 1 : 0)}");
            Utilities.SetStateChanged(weapon, "CBaseModelEntity", "m_CBodyComponent");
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

                int appliedPaint = Math.Max(0, paintKit);
                w.FallbackPaintKit = appliedPaint;
                w.FallbackSeed = knifeSeed;
                w.FallbackWear = knifeWear;
                Utilities.SetStateChanged(w, "CEconEntity", "m_nFallbackPaintKit");
                Utilities.SetStateChanged(w, "CEconEntity", "m_nFallbackSeed");
                Utilities.SetStateChanged(w, "CEconEntity", "m_flFallbackWear");

                if (appliedPaint > 0)
                {
                    foreach (var attrHandle in AttributeListHandles(item))
                    {
                        setAttrByName.Invoke(attrHandle, "set item texture prefab", appliedPaint);
                        setAttrByName.Invoke(attrHandle, "set item texture seed", (float)knifeSeed);
                        setAttrByName.Invoke(attrHandle, "set item texture wear", knifeWear);
                    }
                }

                Utilities.SetStateChanged(w, "CEconEntity", "m_AttributeManager");

                bool isLegacy = appliedPaint > 0 && legacyPaints.Contains((defIndex, appliedPaint));
                w.AcceptInput("SetBodygroup", value: $"body,{(isLegacy ? 1 : 0)}");
                Utilities.SetStateChanged(w, "CBaseModelEntity", "m_CBodyComponent");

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

    public static void ApplyGloves(
        CCSPlayerController player,
        CCSPlayerPawn pawn,
        ushort defIndex,
        int paintKit,
        MemoryFunctionVoid<nint, string, float> setAttrByName,
        MemoryFunctionVoid<nint, nint>? updateItemView = null,
        int seed = 0,
        float wear = 0.01f,
        Action<float, Action>? addTimer = null)
    {
        try
        {
            var item = pawn.EconGloves;
            if (item == null) return;

            item.NetworkedDynamicAttributes.Attributes.RemoveAll();
            item.AttributeList.Attributes.RemoveAll();

            item.ItemDefinitionIndex = defIndex;
            AssignItemId(item);

            foreach (var handle in AttributeListHandles(item))
            {
                setAttrByName.Invoke(handle, "set item texture prefab", paintKit);
                setAttrByName.Invoke(handle, "set item texture seed", (float)seed);
                setAttrByName.Invoke(handle, "set item texture wear", wear);
            }

            item.Initialized = true;
            Utilities.SetStateChanged(pawn, "CBaseModelEntity", "m_CBodyComponent");

            bool updatedViaItemView = false;
            if (updateItemView != null)
            {
                try
                {
                    updateItemView.Invoke(item.Handle, IntPtr.Zero);
                    Utilities.SetStateChanged(player, "CCSPlayerController", "m_pInventoryServices");
                    updatedViaItemView = true;
                }
                catch
                {
                    updatedViaItemView = false;
                }
            }

            if (!updatedViaItemView)
            {
                pawn.AcceptInput("SetBodygroup", value: "first_or_third_person,0");
                if (addTimer != null)
                {
                    addTimer(0.2f, () =>
                    {
                        if (pawn.IsValid)
                            pawn.AcceptInput("SetBodygroup", value: "first_or_third_person,1");
                    });
                }
                else
                {
                    Server.NextFrame(() =>
                    {
                        if (pawn.IsValid)
                            pawn.AcceptInput("SetBodygroup", value: "first_or_third_person,1");
                    });
                }
            }
        }
        catch (Exception ex)
        {
            player.PrintToConsole($"[PlayerSkinMod] ApplyGloves error: {ex.Message}");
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
                if (!player.IsValid || !player.PawnIsAlive || pawn.IsValid == false) return;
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
