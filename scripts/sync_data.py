#!/usr/bin/env python3
"""Unified CS2 item catalog synchronization pipeline for CS2-Skin-Forge.

Fetches official item definitions (EN + zh-CN) from ByMykel/CSGO-API and
generates deterministic, strongly-typed data modules for both the React/Tauri
Panel and the CounterStrikeSharp C# plugin:

  * Panel/src/data/skins.ts          (weaponPaints, gloves, agentModels, musicKits)
  * Panel/src/data/knifeSkins.ts     (knifeSkinsByType with Doppler phases & CS2 finishes)
  * Panel/src/data/stickers.ts       (allStickers with EN + ZH + rarity + effect)
  * Panel/src/data/keychains.ts      (allKeychains with EN + ZH + rarity)
  * Panel/src/data/collectibles.ts   (allCollectibles wearable pins/medals/trophies)
  * addons/.../Data/StaticData.cs    (KnifePaints, Gloves, GunPaints, KitIds pools)
  * addons/.../skins_en.json         (legacy_model lookup table for CS2 mesh groups)

Usage (from repository root):
    python3 scripts/sync_data.py
"""

from __future__ import annotations

import json
import re
import sys
import urllib.request
from pathlib import Path
from typing import Any

BASE_URL = "https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/api"
ROOT = Path(__file__).resolve().parent.parent

SKINS_TS = ROOT / "Panel/src/data/skins.ts"
KNIFE_SKINS_TS = ROOT / "Panel/src/data/knifeSkins.ts"
STICKERS_TS = ROOT / "Panel/src/data/stickers.ts"
KEYCHAINS_TS = ROOT / "Panel/src/data/keychains.ts"
COLLECTIBLES_TS = ROOT / "Panel/src/data/collectibles.ts"
STATIC_DATA_CS = ROOT / "addons/counterstrikesharp/plugins/PlayerSkinMod/Data/StaticData.cs"
SKINS_EN_JSON = ROOT / "addons/counterstrikesharp/plugins/PlayerSkinMod/skins_en.json"

# Fixed ordering of glove families and knife defindexes to preserve backward
# compatibility with index-based fields in existing player_loadout.json files.
GLOVE_ORDER: list[tuple[int, str]] = [
    (5027, "gloves_bloodhound"),
    (5030, "gloves_sport"),
    (5031, "gloves_driver"),
    (5032, "gloves_hand_wraps"),
    (5033, "gloves_motorcycle"),
    (5034, "gloves_specialist"),
    (5035, "gloves_hydra"),
    (4725, "gloves_brokenfang"),
]

KNIFE_VANILLA: list[tuple[int, str, str, str]] = [
    (500, "★ Bayonet", "★ 刺刀", "https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJKz2lu_XuWbwcuyMESA4Fdl-4nnpU7iQA3-kKni_DtU4fe6Jv07IfTDDT_JkL4htLI7HCvmwE9z42_Vzov4ci2Wa1IgWMN3R7IMuxCm0oqwYUAZNBA"),
    (503, "★ Classic Knife", "★ 经典匕首", "https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJKz2lu_XuWbwcuyMESA4Fdl-4nnpU7iQA3-kKnr8ytd6s2te7cjd6HHXmHBxep157VtTi_rzUR-5WiHnt39c3_EZg4pW5UjQOZbsBCxw8qnab32FBG7RA"),
    (505, "★ Flip Knife", "★ 折叠刀", "https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJKz2lu_XuWbwcuyMESA4Fdl-4nnpU7iQA3-kKnr8ytd6s2oZK19bqjKVjbDkbtwtbU4S3jhwElw4DvVzomhd3_CblV1CZd2TO5f4RG4lID5d7S15Y9TpQQ"),
    (506, "★ Gut Knife", "★ 穿肠刀", "https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJKz2lu_XuWbwcuyMESA4Fdl-4nnpU7iQA3-kKnr8ytd6s2pfbAjd6TAXDSSkeh3trdtTCy1zUV2t2vTyoyrIHzDalAgCsN1ROcO40O6wMqnab0rKy1qHw"),
    (507, "★ Karambit", "★ 爪子刀", "https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJKz2lu_XuWbwcuyMESA4Fdl-4nnpU7iQA3-kKnr8ytd6s2labZsLfKaGinEx-0u5LhqGHrjlElz52jRmN2sd3yfb1NzWZVwRbNeu0S5k9WxMuvh-UWA3ObnwJvj"),
    (508, "★ M9 Bayonet", "★ M9刺刀", "https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJKz2lu_XuWbwcuyMESA4Fdl-4nnpU7iQA3-kKnr8ytd6s2jMZtvIemcAGKEj7ojtOIwSnrrkEt25WiEw438cXuUaQB0WcBxFrUItxa6lNezMOKzsVPAy9USYWigJ8Q"),
    (509, "★ Huntsman Knife", "★ 猎杀者匕首", "https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJKz2lu_XuWbwcuyMESA4Fdl-4nnpU7iQA3-kKnr8ytd6s26aad5KfOSAimVlugu47U5HSrmzEp14zncz4ygICiealIiAsF2EOdYtkTpwNXuYbjk-UWA3JpY_ZDP"),
    (512, "★ Falchion Knife", "★ 弯刀", "https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJKz2lu_XuWbwcuyMESA4Fdl-4nnpU7iQA3-kKnr8ytd6s2oaahuKPmcACmSlL4u5uVqG37klhh24DnUytaqJXKQbgcmX5RyF-4Puha8xofmZejg-UWA3FLkEz9H"),
    (514, "★ Bowie Knife", "★ 鲍伊猎刀", "https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJKz2lu_XuWbwcuyMESA4Fdl-4nnpU7iQA3-kKnr8ytd6s29fbZ7KeaSAliSzvl_ta88TX61xExyt2nTz9eveHjEPQRzXMcjFuYIuhHtkIKyNLnmtACLg4sX02yg2XbF4Kcv"),
    (515, "★ Butterfly Knife", "★ 蝴蝶刀", "https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJKz2lu_XuWbwcuyMESA4Fdl-4nnpU7iQA3-kKnr8ytd6s2sfbB5JeKVAn7elO8l6LRoF3_hzBsmtWSDzt-rcy3BP1AnXsR4FOJZskG6xtDkM7627xue1dy94mNpNQ"),
    (516, "★ Shadow Daggers", "★ 暗影双匕", "https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJKz2lu_XuWbwcuyMESA4Fdl-4nnpU7iQA3-kKnr8ytd6s2-fbdlbvXKWWXIlbh15bdrTnvmwkt34z_Qz46hdnjFbAIkCJdzR-Zctxi5kNb5d7S1mgn3amY"),
    (517, "★ Paracord Knife", "★ 系绳刀", "https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJKz2lu_XuWbwcuyMESA4Fdl-4nnpU7iQA3-kKnr8ytd6s2tZ7ZpbqWRXmWTmbsm5bU5TXu3lkR_5j_Swor8JC_BPFVxWJd1FuID4RW7w9b5d7S1z-U4Rao"),
    (518, "★ Survival Knife", "★ 求生刀", "https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJKz2lu_XuWbwcuyMESA4Fdl-4nnpU7iQA3-kKnr8ytd6s2taapkM77CDzbIlrsms-NsHHGxzUwj5G6En4yuIy_BbQAjC5VxQLRc5hm8x4HvKaq8sEukLuHu"),
    (519, "★ Ursus Knife", "★ 熊刀", "https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJKz2lu_XuWbwcuyMESA4Fdl-4nnpU7iQA3-kKnr8ytd6s27erd4M77AXWWWx7h3tOA5SyvilEkj5WuGw42qc3zEOg4iDJEjQu9b4xa6w4DgKaq8sDVgNcPY"),
    (520, "★ Navaja Knife", "★ 折刀", "https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJKz2lu_XuWbwcuyMESA4Fdl-4nnpU7iQA3-kKnr8ytd6s2pcbR-Oc-ZD2SbyuB_tuQnGXu1kBxw62_dwtird3qXZwQgXJV0E-4PtESxl4ezYr6x4FaMjI4UyzK-0H1iy36efQ"),
    (521, "★ Nomad Knife", "★ 流浪者匕首", "https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJKz2lu_XuWbwcuyMESA4Fdl-4nnpU7iQA3-kKnr8ytd6s2hfbBpL_-BQDPEw-hz57cxTnCxkEh_5jnVzor8dymXbgAiAsFyEOEMsBW8l9O1Ne38p1uJmh0Kkm0"),
    (522, "★ Stiletto Knife", "★ 短剑", "https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJKz2lu_XuWbwcuyMESA4Fdl-4nnpU7iQA3-kKnr8ytd6s29fK1hJeSHASnCmO8v4bc_HCjilkkismTWyNutciqealMhDsR5F7MM4UWwlYC1Zr7n-UWA3E6ZCYCt"),
    (523, "★ Talon Knife", "★ 海豹短刀", "https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJKz2lu_XuWbwcuyMESA4Fdl-4nnpU7iQA3-kKnr8ytd6s25YaBiN_2SBWKCj7ghsrRrTHDnzB8h4mTRw9iudC_DPFVyCsF3R-Zc4xK_ldXgNb7qsgDAy9USS1NPX9M"),
    (525, "★ Skeleton Knife", "★ 骷髅匕首", "https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJKz2lu_XuWbwcuyMESA4Fdl-4nnpU7iQA3-kKnr8ytd6s29Y6FhJeScACnDkL8j6LU8GS3mwUh24G-Bno2tIymeblMgC5R3F-ECsBK6k4XuN-Lh-UWA3P3GyEv9"),
    (526, "★ Kukri Knife", "★ 廓尔喀弯刀", "https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGJKz2lu_XuWbwcuyMESA4Fdl-4nnpU7iQA3-kKnr8ytd6s2lfa9_Kb6VXmPGwuogsbNvSyi3zR4jsTnQztyqdS6QP1IoXpoiEeAC5Be5l9CxKaq8sIvgdE5J"),
]

# Existing CT/T agent ordering to preserve index compatibility for saved loadouts
CT_AGENT_ORDER = [
    "4619", "4680", "4711", "4712", "4713", "4714", "4715", "4716",
    "4749", "4750", "4751", "4752", "4753", "4756", "4757", "4771",
    "4772", "5305", "5306", "5307", "5308", "5400", "5401", "5402",
    "5403", "5404", "5405", "5601", "5602",
]
T_AGENT_ORDER = [
    "4613", "4718", "4726", "4727", "4728", "4730", "4732", "4733",
    "4734", "4735", "4736", "4773", "4774", "4775", "4776", "4777",
    "4778", "4780", "4781", "5105", "5106", "5107", "5108", "5109",
    "5205", "5206", "5207", "5208", "5500", "5501", "5502", "5503",
    "5504", "5505",
]

PHASE_ZH: dict[str, str] = {
    "Ruby": "红宝石",
    "Sapphire": "蓝宝石",
    "Black Pearl": "黑珍珠",
    "Emerald": "绿宝石",
    "Phase 1": "P1",
    "Phase 2": "P2",
    "Phase 3": "P3",
    "Phase 4": "P4",
}

CS2_NEW_KNIFE_PAINTS = {1478, 1479, 1480, 1481, 1482, 1483}

EXCLUDED_COLLECTIBLE_TYPES = {
    "Tournament Pass",
    "Operation Pass",
    "Souvenir Token",
    "Stars for Operation",
}


def fetch_json(path: str) -> Any:
    req = urllib.request.Request(
        f"{BASE_URL}/{path}",
        headers={"User-Agent": "CS2-Skin-Forge-Sync/2.0"},
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        return json.loads(resp.read())


def q(value: str) -> str:
    """Escape a string for a double-quoted TypeScript string literal."""
    return (
        value.replace("\\", "\\\\")
        .replace('"', '\\"')
        .replace("\n", " ")
        .replace("\r", "")
    )


def replace_between(text: str, start_marker: str, end_marker: str, body: str) -> str:
    start = text.index(start_marker) + len(start_marker)
    end = text.index(end_marker, start)
    return text[:start] + body + text[end:]


def extract_skin_short_name(full_name: str) -> str:
    if "|" in full_name:
        return full_name.split("|", 1)[1].strip()
    return full_name.lstrip("★ ").strip()


def strip_prefix(name: str, prefixes: tuple[str, ...]) -> str:
    for p in prefixes:
        if name.startswith(p):
            return name[len(p):].strip()
    return name.strip()


def strip_stattrak(name: str) -> str:
    return re.sub(r"^StatTrak(?:™)?\s*", "", name).strip()


def sync_all() -> None:
    print("Fetching CSGO-API datasets (en + zh-CN)...")
    en_skins = fetch_json("en/skins.json")
    zh_skins = fetch_json("zh-CN/skins.json")
    en_stickers = fetch_json("en/stickers.json")
    zh_stickers = fetch_json("zh-CN/stickers.json")
    en_keychains = fetch_json("en/keychains.json")
    zh_keychains = fetch_json("zh-CN/keychains.json")
    en_agents = fetch_json("en/agents.json")
    zh_agents = fetch_json("zh-CN/agents.json")
    en_kits = fetch_json("en/music_kits.json")
    zh_kits = fetch_json("zh-CN/music_kits.json")
    en_collectibles = fetch_json("en/collectibles.json")
    zh_collectibles = fetch_json("zh-CN/collectibles.json")

    zh_skin_by_id = {s["id"]: s for s in zh_skins}

    # ── 1. Process Skins (Weapons, Knives, Gloves) + skins_en.json ──────────
    gun_paints: dict[int, dict[int, dict[str, Any]]] = {}
    knife_paints: dict[int, dict[int, dict[str, Any]]] = {}
    glove_paints: dict[int, dict[int, dict[str, Any]]] = {}
    glove_meta: dict[int, dict[str, str]] = {}
    skins_en_out: list[dict[str, Any]] = []

    for s in en_skins:
        wid_raw = s.get("weapon", {}).get("weapon_id")
        pidx_raw = s.get("paint_index")
        if wid_raw is None or pidx_raw is None:
            continue
        wid = int(wid_raw)
        pidx = int(pidx_raw)
        zs = zh_skin_by_id.get(s["id"], {})

        cat_id = s.get("category", {}).get("id", "")
        phase = s.get("phase")
        rarity_color = (s.get("rarity") or {}).get("color") or "#b0c3d9"
        min_float = s.get("min_float")
        max_float = s.get("max_float")
        legacy_model = bool(s.get("legacy_model", False))

        name_en = (s.get("pattern") or {}).get("name") or extract_skin_short_name(s.get("name", ""))
        name_zh = (zs.get("pattern") or {}).get("name") or extract_skin_short_name(zs.get("name", name_en))

        if phase:
            name_en = f"{name_en} ({phase})"
            phase_zh = PHASE_ZH.get(phase, phase)
            name_zh = f"{name_zh} ({phase_zh})"
        elif pidx in CS2_NEW_KNIFE_PAINTS and cat_id == "sfui_invpanel_filter_melee":
            name_en = f"{name_en} (CS2)"
            name_zh = f"{name_zh} (CS2)"

        item = {
            "id": pidx,
            "name": name_en,
            "nameZh": name_zh,
            "image": s.get("image") or "",
            "rarityColor": rarity_color,
            "minFloat": round(float(min_float), 4) if min_float is not None else 0.0,
            "maxFloat": round(float(max_float), 4) if max_float is not None else 1.0,
            "phase": phase,
        }

        skins_en_out.append({
            "weapon_defindex": wid,
            "weapon_name": s.get("weapon", {}).get("name", ""),
            "paint": pidx,
            "paint_name": s.get("name", ""),
            "legacy_model": legacy_model,
        })

        if cat_id == "sfui_invpanel_filter_melee":
            knife_paints.setdefault(wid, {})[pidx] = item
        elif cat_id == "sfui_invpanel_filter_gloves":
            glove_paints.setdefault(wid, {})[pidx] = item
            if wid not in glove_meta:
                glove_meta[wid] = {
                    "name": s.get("weapon", {}).get("name", ""),
                    "nameZh": (zs.get("weapon") or {}).get("name", s.get("weapon", {}).get("name", "")),
                }
        else:
            gun_paints.setdefault(wid, {})[pidx] = item

    # Write skins_en.json for the C# plugin's legacy_model bodygroup lookup
    SKINS_EN_JSON.write_text(
        json.dumps(skins_en_out, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    # ── 2. Process Agents ───────────────────────────────────────────────────
    zh_agent_by_def = {str(a.get("def_index", "")): a for a in zh_agents}
    ct_agents_by_def: dict[str, dict[str, Any]] = {}
    t_agents_by_def: dict[str, dict[str, Any]] = {}

    for a in en_agents:
        def_idx = str(a.get("def_index", ""))
        if not def_idx:
            continue
        za = zh_agent_by_def.get(def_idx, {})
        team_id = (a.get("team") or {}).get("id", "")
        entry = {
            "id": def_idx,
            "name": a.get("name", ""),
            "nameZh": za.get("name", a.get("name", "")),
            "image": a.get("image") or "",
            "model": a.get("model_player") or "",
            "rarityColor": (a.get("rarity") or {}).get("color") or "#4b69ff",
        }
        if team_id == "counter-terrorists":
            ct_agents_by_def[def_idx] = entry
        elif team_id == "terrorists":
            t_agents_by_def[def_idx] = entry

    def ordered_agents(pool: dict[str, dict[str, Any]], fixed_order: list[str]) -> list[dict[str, Any]]:
        out = [pool[k] for k in fixed_order if k in pool]
        seen = set(fixed_order)
        for k in sorted(pool, key=lambda x: int(x)):
            if k not in seen:
                out.append(pool[k])
        return out

    ct_agents_list = ordered_agents(ct_agents_by_def, CT_AGENT_ORDER)
    t_agents_list = ordered_agents(t_agents_by_def, T_AGENT_ORDER)

    # ── 3. Process Music Kits ───────────────────────────────────────────────
    kits_by_id: dict[int, dict[str, Any]] = {}
    for lang, dataset in (("en", en_kits), ("zh", zh_kits)):
        for k in dataset:
            kid = int(k["def_index"])
            is_stat = k.get("name", "").startswith("StatTrak")
            variant = "stat" if is_stat else "plain"
            rec = kits_by_id.setdefault(kid, {})
            slot = rec.setdefault(variant, {})
            clean_name = strip_prefix(
                strip_stattrak(k.get("name", "")),
                ("Music Kit | ", "音乐盒 | "),
            )
            slot[f"name_{lang}"] = clean_name
            if lang == "en":
                slot["image"] = k.get("image") or ""
                slot["rarityColor"] = (k.get("rarity") or {}).get("color") or "#4b69ff"

    music_kits_list: list[dict[str, Any]] = []
    for kid in sorted(kits_by_id):
        rec = kits_by_id[kid]
        src = rec.get("plain") or rec.get("stat") or {}
        fallback = rec.get("stat") or rec.get("plain") or {}
        music_kits_list.append({
            "id": kid,
            "name": src.get("name_en") or fallback.get("name_en") or f"Music Kit #{kid}",
            "nameZh": src.get("name_zh") or fallback.get("name_zh") or src.get("name_en") or "",
            "image": src.get("image") or fallback.get("image") or "",
            "rarityColor": src.get("rarityColor") or fallback.get("rarityColor") or "#4b69ff",
        })

    # ── 4. Write Panel/src/data/skins.ts ────────────────────────────────────
    def format_paint(p: dict[str, Any]) -> str:
        parts = [
            f'id: {p["id"]}',
            f'name: "{q(p["name"])}"',
            f'nameZh: "{q(p["nameZh"])}"',
            f'image: "{q(p["image"])}"',
            f'rarityColor: "{q(p["rarityColor"])}"',
            f'minFloat: {p["minFloat"]}',
            f'maxFloat: {p["maxFloat"]}',
        ]
        if p.get("phase"):
            parts.append(f'phase: "{q(p["phase"])}"')
        return "{ " + ", ".join(parts) + " }"

    skins_lines: list[str] = [
        "// Auto-generated by scripts/sync_data.py from ByMykel/CSGO-API — DO NOT EDIT MANUALLY",
        "",
        "export interface PaintKit {",
        "  id: number;",
        "  name: string;",
        "  nameZh: string;",
        "  image?: string;",
        "  rarityColor?: string;",
        "  minFloat?: number;",
        "  maxFloat?: number;",
        "  phase?: string;",
        "}",
        "",
        "export interface MusicKit {",
        "  id: number;",
        "  name: string;",
        "  nameZh: string;",
        "  image: string;",
        "  rarityColor?: string;",
        "}",
        "",
        "export interface AgentData {",
        "  id: string;",
        "  name: string;",
        "  nameZh: string;",
        "  image: string;",
        "  model: string;",
        "  rarityColor?: string;",
        "}",
        "",
        "export interface GloveData {",
        "  defindex: number;",
        "  name: string;",
        "  nameZh: string;",
        "  codename: string;",
        "  paints: PaintKit[];",
        "}",
        "",
        "export const weaponPaints: Record<number, PaintKit[]> = {",
    ]

    for wid in sorted(gun_paints):
        skins_lines.append(f"  {wid}: [")
        for pid in sorted(gun_paints[wid]):
            skins_lines.append(f"    {format_paint(gun_paints[wid][pid])},")
        skins_lines.append("  ],")
    skins_lines.append("};")
    skins_lines.append("")

    skins_lines.append("export const gloves: GloveData[] = [")
    for gdef, codename in GLOVE_ORDER:
        meta = glove_meta.get(gdef, {"name": codename, "nameZh": codename})
        skins_lines.append("  {")
        skins_lines.append(f"    defindex: {gdef},")
        skins_lines.append(f'    name: "{q(meta["name"])}",')
        skins_lines.append(f'    nameZh: "{q(meta["nameZh"])}",')
        skins_lines.append(f'    codename: "{codename}",')
        skins_lines.append("    paints: [")
        for pid in sorted(glove_paints.get(gdef, {})):
            skins_lines.append(f"      {format_paint(glove_paints[gdef][pid])},")
        skins_lines.append("    ],")
        skins_lines.append("  },")
    skins_lines.append("];")
    skins_lines.append("")

    skins_lines.append("export const musicKits: MusicKit[] = [")
    for mk in music_kits_list:
        skins_lines.append(
            f'  {{ id: {mk["id"]}, name: "{q(mk["name"])}", nameZh: "{q(mk["nameZh"])}", image: "{q(mk["image"])}", rarityColor: "{q(mk["rarityColor"])}" }},'
        )
    skins_lines.append("];")
    skins_lines.append("")

    skins_lines.append("export const agentModels: { ct: AgentData[]; t: AgentData[] } = {")
    for side, arr in (("ct", ct_agents_list), ("t", t_agents_list)):
        skins_lines.append(f"  {side}: [")
        for ag in arr:
            skins_lines.append(
                f'    {{ id: "{q(ag["id"])}", name: "{q(ag["name"])}", nameZh: "{q(ag["nameZh"])}", image: "{q(ag["image"])}", model: "{q(ag["model"])}", rarityColor: "{q(ag["rarityColor"])}" }},'
            )
        skins_lines.append("  ],")
    skins_lines.append("};")
    skins_lines.append("")
    skins_lines.append("export function getGloveTypeImage(defindex: number, codename: string): string {")
    skins_lines.append("  const glove = gloves.find((g) => g.defindex === defindex);")
    skins_lines.append("  if (glove && glove.paints.length > 0 && glove.paints[0].image) {")
    skins_lines.append("    return glove.paints[0].image;")
    skins_lines.append("  }")
    skins_lines.append("  return `https://cdn.steamstatic.com/apps/730/icons/econ/default_generated/${codename}_light_large.png`;")
    skins_lines.append("}")
    skins_lines.append("")

    SKINS_TS.write_text("\n".join(skins_lines), encoding="utf-8")

    # ── 5. Write Panel/src/data/knifeSkins.ts ───────────────────────────────
    knife_lines: list[str] = [
        "// Auto-generated by scripts/sync_data.py from ByMykel/CSGO-API — DO NOT EDIT MANUALLY",
        "import type { PaintKit } from './skins';",
        "",
        "export const knifeSkinsByType: Record<number, PaintKit[]> = {",
    ]
    for kdef, van_en, van_zh, van_img in KNIFE_VANILLA:
        knife_lines.append(f"  {kdef}: [")
        knife_lines.append(
            f'    {{ id: 0, name: "{q(van_en)} (Vanilla)", nameZh: "{q(van_zh)} (原版)", image: "{q(van_img)}", rarityColor: "#eb4b4b", minFloat: 0, maxFloat: 1 }},'
        )
        for pid in sorted(knife_paints.get(kdef, {})):
            knife_lines.append(f"    {format_paint(knife_paints[kdef][pid])},")
        knife_lines.append("  ],")
    knife_lines.append("};")
    knife_lines.append("")
    KNIFE_SKINS_TS.write_text("\n".join(knife_lines), encoding="utf-8")

    # ── 6. Write Panel/src/data/stickers.ts ─────────────────────────────────
    zh_sticker_by_def = {int(s["def_index"]): s for s in zh_stickers if s.get("def_index")}
    sticker_entries: dict[int, dict[str, Any]] = {}
    for s in en_stickers:
        if not s.get("def_index"):
            continue
        sid = int(s["def_index"])
        zs = zh_sticker_by_def.get(sid, {})
        sticker_entries[sid] = {
            "id": sid,
            "name": strip_prefix(s.get("name", ""), ("Sticker | ",)),
            "nameZh": strip_prefix(zs.get("name", s.get("name", "")), ("印花 | ", "Sticker | ")),
            "image": s.get("image") or "",
            "rarityColor": (s.get("rarity") or {}).get("color") or "#4b69ff",
            "effect": s.get("effect") or "",
        }

    st_lines: list[str] = [
        "// Auto-generated by scripts/sync_data.py from ByMykel/CSGO-API — DO NOT EDIT MANUALLY",
        "",
        "export interface StickerData {",
        "  id: number;",
        "  name: string;",
        "  nameZh: string;",
        "  image: string;",
        "  rarityColor?: string;",
        "  effect?: string;",
        "}",
        "",
        "export const allStickers: StickerData[] = [",
    ]
    for sid in sorted(sticker_entries):
        st = sticker_entries[sid]
        eff_part = f', effect: "{q(st["effect"])}"' if st["effect"] else ""
        st_lines.append(
            f'  {{ id: {st["id"]}, name: "{q(st["name"])}", nameZh: "{q(st["nameZh"])}", image: "{q(st["image"])}", rarityColor: "{q(st["rarityColor"])}"{eff_part} }},'
        )
    st_lines.extend([
        "];",
        "",
        "export function getStickerImageUrl(image: string): string {",
        '  if (!image) return "";',
        '  if (image.startsWith("http")) return image;',
        "  return `https://cdn.steamstatic.com/apps/730/icons/${image}.png`;",
        "}",
        "",
    ])
    STICKERS_TS.write_text("\n".join(st_lines), encoding="utf-8")

    # ── 7. Write Panel/src/data/keychains.ts ────────────────────────────────
    zh_kc_by_def = {int(k["def_index"]): k for k in zh_keychains if k.get("def_index")}
    kc_entries: dict[int, dict[str, Any]] = {}
    for k in en_keychains:
        if not k.get("def_index"):
            continue
        kid = int(k["def_index"])
        zk = zh_kc_by_def.get(kid, {})
        kc_entries[kid] = {
            "id": kid,
            "name": strip_prefix(k.get("name", ""), ("Charm | ",)),
            "nameZh": strip_prefix(zk.get("name", k.get("name", "")), ("挂件 | ", "Charm | ")),
            "image": k.get("image") or "",
            "rarityColor": (k.get("rarity") or {}).get("color") or "#4b69ff",
        }

    kc_lines: list[str] = [
        "// Auto-generated by scripts/sync_data.py from ByMykel/CSGO-API — DO NOT EDIT MANUALLY",
        "",
        "export interface KeychainData {",
        "  id: number;",
        "  name: string;",
        "  nameZh: string;",
        "  image: string;",
        "  rarityColor?: string;",
        "}",
        "",
        "export const allKeychains: KeychainData[] = [",
    ]
    for kid in sorted(kc_entries):
        kc = kc_entries[kid]
        kc_lines.append(
            f'  {{ id: {kc["id"]}, name: "{q(kc["name"])}", nameZh: "{q(kc["nameZh"])}", image: "{q(kc["image"])}", rarityColor: "{q(kc["rarityColor"])}" }},'
        )
    kc_lines.extend([
        "];",
        "",
        "export function getKeychainImageUrl(image: string): string {",
        '  if (!image) return "";',
        '  if (image.startsWith("http")) return image;',
        "  return `https://cdn.steamstatic.com/apps/730/icons/${image}.png`;",
        "}",
        "",
    ])
    KEYCHAINS_TS.write_text("\n".join(kc_lines), encoding="utf-8")

    # ── 8. Write Panel/src/data/collectibles.ts ─────────────────────────────
    zh_col_by_def = {int(c["def_index"]): c for c in zh_collectibles if c.get("def_index")}
    col_entries: dict[int, dict[str, Any]] = {}
    for c in en_collectibles:
        if not c.get("def_index"):
            continue
        ctype = c.get("type")
        if ctype in EXCLUDED_COLLECTIBLE_TYPES:
            continue
        cid = int(c["def_index"])
        zc = zh_col_by_def.get(cid, {})
        cat = ctype or "Veteran Coin"
        if cat in ("Old Pick'Em Trophy", "Fantasy Trophy"):
            cat = "Pick'Em Coin"
        col_entries[cid] = {
            "id": cid,
            "name": c.get("name", ""),
            "nameZh": zc.get("name", c.get("name", "")),
            "category": cat,
            "image": c.get("image") or "",
            "rarityColor": (c.get("rarity") or {}).get("color") or "#eb4b4b",
        }

    col_lines: list[str] = [
        "// Auto-generated by scripts/sync_data.py from ByMykel/CSGO-API — DO NOT EDIT MANUALLY",
        "",
        "export interface CollectibleData {",
        "  id: number;",
        "  name: string;",
        "  nameZh: string;",
        "  category: string;",
        "  image: string;",
        "  rarityColor?: string;",
        "}",
        "",
        "export const collectibleCategories = [",
        "  'All',",
        "  'Pin',",
        "  'Service Medal',",
        "  'Operation Coin',",
        "  'Tournament Finalist Trophy',",
        "  \"Pick'Em Coin\",",
        "  'Premier Season Coin',",
        "  'Map Contributor Coin',",
        "  'Veteran Coin',",
        "] as const;",
        "",
        "export const allCollectibles: CollectibleData[] = [",
    ]
    for cid in sorted(col_entries):
        col = col_entries[cid]
        col_lines.append(
            f'  {{ id: {col["id"]}, name: "{q(col["name"])}", nameZh: "{q(col["nameZh"])}", category: "{q(col["category"])}", image: "{q(col["image"])}", rarityColor: "{q(col["rarityColor"])}" }},'
        )
    col_lines.extend(["];", ""])
    COLLECTIBLES_TS.write_text("\n".join(col_lines), encoding="utf-8")

    # ── 9. Update addons/.../Data/StaticData.cs ─────────────────────────────
    cs_text = STATIC_DATA_CS.read_text(encoding="utf-8")

    # All knife paint IDs across all knives
    all_knife_paint_ids = sorted({pid for m in knife_paints.values() for pid in m if pid > 0})
    kp_rows = []
    for i in range(0, len(all_knife_paint_ids), 12):
        kp_rows.append("        " + ", ".join(str(x) for x in all_knife_paint_ids[i : i + 12]) + ",")
    cs_text = replace_between(
        cs_text,
        "public static readonly int[] KnifePaints =\n    {",
        "\n    };",
        "\n" + "\n".join(kp_rows),
    )

    # All glove (DefIndex, PaintKit) pairs
    gl_rows = []
    for gdef, _ in GLOVE_ORDER:
        pids = sorted(glove_paints.get(gdef, {}))
        for i in range(0, len(pids), 4):
            chunk = pids[i : i + 4]
            gl_rows.append("        " + ", ".join(f"({gdef}, {pid})" for pid in chunk) + ",")
    cs_text = replace_between(
        cs_text,
        "public static readonly (ushort DefIndex, int PaintKit)[] Gloves =\n    {",
        "\n    };",
        "\n" + "\n".join(gl_rows),
    )

    # GunPaints dictionary
    gp_rows = []
    for wid in sorted(gun_paints):
        pids = sorted(gun_paints[wid])
        gp_rows.append(f"        [{wid}] = [{', '.join(str(x) for x in pids)}],")
    cs_text = replace_between(
        cs_text,
        "public static readonly Dictionary<ushort, int[]> GunPaints = new()\n    {",
        "\n    };",
        "\n" + "\n".join(gp_rows),
    )

    # Music KitIds pool (excluding 1 = default Valve CS2 kit)
    kit_ids = [kid for kid in sorted(kits_by_id) if kid != 1]
    kit_rows = []
    for i in range(0, len(kit_ids), 10):
        chunk = kit_ids[i : i + 10]
        kit_rows.append("        " + ", ".join(f"{x:3d}" for x in chunk) + ",")
    cs_text = replace_between(
        cs_text,
        "public static readonly int[] KitIds =\n    {",
        "\n    };",
        "\n" + "\n".join(kit_rows),
    )

    STATIC_DATA_CS.write_text(cs_text, encoding="utf-8")

    print(
        f"Sync complete!\n"
        f"  Weapon paints : {sum(len(v) for v in gun_paints.values())} across {len(gun_paints)} weapons\n"
        f"  Knife paints  : {sum(len(v) for v in knife_paints.values())} across {len(knife_paints)} knives ({len(all_knife_paint_ids)} unique finishes)\n"
        f"  Glove paints  : {sum(len(v) for v in glove_paints.values())} across {len(glove_paints)} glove types\n"
        f"  Stickers      : {len(sticker_entries)}\n"
        f"  Keychains     : {len(kc_entries)}\n"
        f"  Agents        : {len(ct_agents_list)} CT + {len(t_agents_list)} T\n"
        f"  Music Kits    : {len(music_kits_list)} ({len(kit_ids)} in random pool)\n"
        f"  Collectibles  : {len(col_entries)} wearable pins/medals/trophies\n"
        f"  skins_en.json : {len(skins_en_out)} legacy_model entries"
    )


if __name__ == "__main__":
    sync_all()
    sys.exit(0)
