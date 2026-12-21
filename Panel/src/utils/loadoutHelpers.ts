import type { Loadout, Team } from '../types/loadout';
import { weapons } from '../data/weapons';
import { weaponPaints, gloves, agentModels, musicKits } from '../data/skins';
import { knives } from '../data/knives';
import { knifeSkinsByType } from '../data/knifeSkins';

export type WearTierCode = 'FN' | 'MW' | 'FT' | 'WW' | 'BS';

export interface WearTierInfo {
  code: WearTierCode;
  min: number;
  max: number;
  defaultVal: number;
  colorClass: string;
  barColor: string;
}

export const WEAR_TIERS: readonly WearTierInfo[] = [
  { code: 'FN', min: 0.0, max: 0.07, defaultVal: 0.005, colorClass: 'text-emerald-300 border-emerald-500/40 bg-emerald-500/15', barColor: '#10b981' },
  { code: 'MW', min: 0.07, max: 0.15, defaultVal: 0.08, colorClass: 'text-lime-300 border-lime-500/40 bg-lime-500/15', barColor: '#84cc16' },
  { code: 'FT', min: 0.15, max: 0.38, defaultVal: 0.18, colorClass: 'text-amber-300 border-amber-500/40 bg-amber-500/15', barColor: '#f59e0b' },
  { code: 'WW', min: 0.38, max: 0.45, defaultVal: 0.40, colorClass: 'text-orange-300 border-orange-500/40 bg-orange-500/15', barColor: '#f97316' },
  { code: 'BS', min: 0.45, max: 1.0, defaultVal: 0.55, colorClass: 'text-rose-300 border-rose-500/40 bg-rose-500/15', barColor: '#f43f5e' },
] as const;

export function getWearTier(wear: number): WearTierInfo {
  if (wear < 0.07) return WEAR_TIERS[0];
  if (wear < 0.15) return WEAR_TIERS[1];
  if (wear < 0.38) return WEAR_TIERS[2];
  if (wear < 0.45) return WEAR_TIERS[3];
  return WEAR_TIERS[4];
}

/** Lowest wear value the in-game renderer composites reliably. */
export const MIN_WEAR = 0.001;

export function clampWear(value: number, minFloat = 0, maxFloat = 1): number {
  // CS2 renders a fallback wear of exactly 0 as the stock texture on some
  // weapons, so the studio never saves anything below MIN_WEAR.
  const safeMin = Number.isFinite(minFloat) ? minFloat : 0;
  const safeMax = Number.isFinite(maxFloat) ? maxFloat : 1;
  const lo = Math.min(0.9999, Math.max(MIN_WEAR, safeMin));
  const hi = Math.max(lo, Math.min(1, safeMax));
  if (!Number.isFinite(value)) return lo;
  return Number(Math.min(hi, Math.max(lo, value)).toFixed(4));
}

export function clampSeed(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1000, Math.max(0, Math.round(value)));
}

export function createDefaultLoadout(): Loadout {
  return {
    weaponPaints: {},
    weaponWears: {},
    weaponSeeds: {},
    weaponPaintsCt: {},
    weaponWearsCt: {},
    weaponSeedsCt: {},
    weaponPaintsT: {},
    weaponWearsT: {},
    weaponSeedsT: {},
    weaponStickers: {},
    weaponKeychains: {},
    weaponNametags: {},
    weaponStatTrak: {},
    knifeIndex: -1,
    knifePaint: -1,
    knifeWear: 0.01,
    knifeSeed: 0,
    knifeIndexCt: -1,
    knifePaintCt: -1,
    knifeWearCt: 0.01,
    knifeSeedCt: 0,
    knifeIndexT: -1,
    knifePaintT: -1,
    knifeWearT: 0.01,
    knifeSeedT: 0,
    gloveIndexCt: -1,
    glovePaintCt: -1,
    gloveWearCt: 0.01,
    gloveSeedCt: 0,
    gloveDefIndexCt: 0,
    gloveIndexT: -1,
    glovePaintT: -1,
    gloveWearT: 0.01,
    gloveSeedT: 0,
    gloveDefIndexT: 0,
    agentModelCt: -1,
    agentModelT: -1,
    agentModelPathCt: '',
    agentModelPathT: '',
    musicKit: -1,
    pinId: -1,
    useRandom: true,
  };
}

// ── Loadout validation ────────────────────────────────────────────────
// The saved loadout is plain JSON and can contain weapon/skin pairs that do
// not exist in the current catalog. The most common source is a file saved by
// an older panel build (v1.8.x had XM1014/Negev/Nova defindexes mixed up) or a
// hand-edited export. The plugin would paint such a kit onto the wrong weapon,
// which CS2 renders as a scrambled texture. Drop invalid entries at load time
// so the studio and the in-game result always agree.

function isValidWeaponPaint(defindex: number, paintId: number): boolean {
  if (!Number.isInteger(paintId) || paintId <= 0) return false;
  const pool = weaponPaints[defindex];
  return Array.isArray(pool) && pool.some((p) => p.id === paintId);
}

interface SanitizedWeaponMaps {
  paints: Record<number, number>;
  wears: Record<number, number>;
  seeds: Record<number, number>;
}

/**
 * v1.8.x panels listed Negev as DefIndex 25, Nova as 28 and XM1014 as 35, while
 * CS2 (and the current panel) use XM1014=25, Negev=28, Nova=35. A loadout saved by
 * such a build therefore stores each finish under a different weapon's DefIndex;
 * the plugin painted that kit onto the wrong gun and CS2 rendered it as a broken
 * texture. Move the finish to the weapon that actually owns it.
 */
const LEGACY_SHOTGUN_DEFINDEX_REMAP: ReadonlyArray<readonly [number, number]> = [
  [25, 28], // old "Negev" slot -> real Negev
  [28, 35], // old "Nova" slot -> real Nova
  [35, 25], // old "XM1014" slot -> real XM1014
];

function repairLegacyShotgunDefindexes(
  paints: Record<number, number>,
  wears: Record<number, number>,
  seeds: Record<number, number>,
): void {
  interface Move {
    from: number;
    to: number;
    paint: number;
    wear?: number;
    seed?: number;
  }

  const moves: Move[] = [];
  for (const [from, to] of LEGACY_SHOTGUN_DEFINDEX_REMAP) {
    const paint = paints[from];
    if (paint === undefined) continue;
    // Already a valid finish for this weapon: the save file uses current DefIndexes.
    if (weaponPaints[from]?.some((p) => p.id === paint)) continue;
    // Not a finish the rotated weapon owns either: leave it to the sanitizer.
    if (!weaponPaints[to]?.some((p) => p.id === paint)) continue;
    moves.push({ from, to, paint, wear: wears[from], seed: seeds[from] });
  }
  if (moves.length === 0) return;

  // The three slots form a cycle, so clear every source first.
  for (const move of moves) {
    delete paints[move.from];
    delete wears[move.from];
    delete seeds[move.from];
  }
  for (const move of moves) {
    if (paints[move.to] !== undefined) continue;
    paints[move.to] = move.paint;
    if (move.wear !== undefined) wears[move.to] = move.wear;
    if (move.seed !== undefined) seeds[move.to] = move.seed;
  }
}

function sanitizeWeaponMaps(
  paints: Record<number, number>,
  wears: Record<number, number>,
  seeds: Record<number, number>,
): SanitizedWeaponMaps {
  const cleanPaints: Record<number, number> = {};
  const cleanWears: Record<number, number> = {};
  const cleanSeeds: Record<number, number> = {};

  for (const [rawDefindex, rawPaint] of Object.entries(paints)) {
    const defindex = Number(rawDefindex);
    const paintId = Number(rawPaint);
    if (!Number.isInteger(defindex) || !weaponPaints[defindex]) continue;
    if (!isValidWeaponPaint(defindex, paintId)) continue;

    const paint = weaponPaints[defindex].find((p) => p.id === paintId);
    cleanPaints[defindex] = paintId;
    cleanWears[defindex] = clampWear(
      Number(wears[defindex]),
      paint?.minFloat ?? 0,
      paint?.maxFloat ?? 1,
    );
    const rawSeed = seeds[defindex];
    const seed = Number(rawSeed);
    if (rawSeed !== undefined && rawSeed !== null && Number.isFinite(seed)) {
      cleanSeeds[defindex] = clampSeed(seed);
    }
  }

  return { paints: cleanPaints, wears: cleanWears, seeds: cleanSeeds };
}

interface SanitizedKnife {
  index: number;
  paint: number;
  wear: number;
  seed: number;
}

function sanitizeKnife(index: number, paintId: number, wear: number, seed: number): SanitizedKnife {
  const idx = Number(index);
  const pid = Number(paintId);
  const safeWear = Number(wear);
  const safeSeed = clampSeed(Number(seed));
  if (!Number.isInteger(idx) || idx < 0 || idx >= knives.length) {
    return { index: -1, paint: -1, wear: clampWear(safeWear), seed: safeSeed };
  }

  const pool = knifeSkinsByType[knives[idx].defindex] ?? [];
  const chosen = pool.find((p) => p.id === pid);
  return {
    index: idx,
    paint: chosen ? chosen.id : -1,
    wear: clampWear(safeWear, chosen?.minFloat ?? 0, chosen?.maxFloat ?? 1),
    seed: safeSeed,
  };
}

interface SanitizedGlove {
  index: number;
  defindex: number;
  paint: number;
  wear: number;
  seed: number;
}

function sanitizeGlove(
  index: number,
  defindex: number,
  paintId: number,
  wear: number,
  seed: number,
): SanitizedGlove {
  const idx = Number(index);
  const def = Number(defindex);
  const pid = Number(paintId);
  const safeWear = Number(wear);
  const safeSeed = clampSeed(Number(seed));

  // The defindex is authoritative; the array index is kept in sync for the editor UI.
  let glove = gloves.find((g) => g.defindex === def);
  if (!glove && Number.isInteger(idx) && idx >= 0 && idx < gloves.length) {
    glove = gloves[idx];
  }
  if (!glove) {
    return { index: -1, defindex: 0, paint: -1, wear: clampWear(safeWear), seed: safeSeed };
  }

  if (!Number.isInteger(pid) || pid <= 0) {
    // No finish picked yet: keep the glove type and let the plugin roll a finish.
    return {
      index: gloves.indexOf(glove),
      defindex: glove.defindex,
      paint: -1,
      wear: clampWear(safeWear, 0.06, 0.8),
      seed: safeSeed,
    };
  }

  const chosen = glove.paints.find((p) => p.id === pid);
  return {
    index: gloves.indexOf(glove),
    defindex: glove.defindex,
    paint: chosen ? chosen.id : -1,
    wear: clampWear(safeWear, chosen?.minFloat ?? 0.06, chosen?.maxFloat ?? 0.8),
    seed: safeSeed,
  };
}

interface SanitizedAgent {
  index: number;
  path: string;
}

function sanitizeAgent(index: number, path: string, pool: readonly { model: string }[]): SanitizedAgent {
  const idx = Number(index);
  const normalizedPath = String(path ?? '').replace(/\\/g, '/');
  const byPath = pool.findIndex((a) => a.model.replace(/\\/g, '/') === normalizedPath);
  if (byPath >= 0) return { index: byPath, path: pool[byPath].model };
  if (Number.isInteger(idx) && idx >= 0 && idx < pool.length) {
    return { index: idx, path: pool[idx].model };
  }
  return { index: -1, path: '' };
}

/**
 * Normalizes and migrates any saved/imported partial loadout object (including
 * pre-v1.6 shared weapon/knife maps) into a complete strongly-typed Loadout.
 */
export function migrateLoadout(saved: Partial<Loadout> | null | undefined): Loadout {
  const base = createDefaultLoadout();
  if (!saved || typeof saved !== 'object') return base;

  const merged: Loadout = {
    ...base,
    ...saved,
    weaponPaints: { ...(saved.weaponPaints ?? {}) },
    weaponWears: { ...(saved.weaponWears ?? {}) },
    weaponSeeds: { ...(saved.weaponSeeds ?? {}) },
    weaponPaintsCt: { ...(saved.weaponPaintsCt ?? {}) },
    weaponWearsCt: { ...(saved.weaponWearsCt ?? {}) },
    weaponSeedsCt: { ...(saved.weaponSeedsCt ?? {}) },
    weaponPaintsT: { ...(saved.weaponPaintsT ?? {}) },
    weaponWearsT: { ...(saved.weaponWearsT ?? {}) },
    weaponSeedsT: { ...(saved.weaponSeedsT ?? {}) },
    weaponStickers: { ...(saved.weaponStickers ?? {}) },
    weaponKeychains: { ...(saved.weaponKeychains ?? {}) },
    weaponNametags: { ...(saved.weaponNametags ?? {}) },
    weaponStatTrak: { ...(saved.weaponStatTrak ?? {}) },
  };

  const hasTeamPaints =
    Object.keys(merged.weaponPaintsCt).length > 0 ||
    Object.keys(merged.weaponPaintsT).length > 0;
  if (!hasTeamPaints && Object.keys(merged.weaponPaints).length > 0) {
    merged.weaponPaintsCt = { ...merged.weaponPaints };
    merged.weaponPaintsT = { ...merged.weaponPaints };
    merged.weaponWearsCt = { ...merged.weaponWears };
    merged.weaponWearsT = { ...merged.weaponWears };
    merged.weaponSeedsCt = { ...merged.weaponSeeds };
    merged.weaponSeedsT = { ...merged.weaponSeeds };
  }

  const hasTeamKnife = merged.knifeIndexCt >= 0 || merged.knifeIndexT >= 0;
  if (!hasTeamKnife && merged.knifeIndex >= 0) {
    merged.knifeIndexCt = merged.knifeIndex;
    merged.knifeIndexT = merged.knifeIndex;
    merged.knifePaintCt = merged.knifePaint;
    merged.knifePaintT = merged.knifePaint;
    merged.knifeWearCt = merged.knifeWear;
    merged.knifeWearT = merged.knifeWear;
    merged.knifeSeedCt = merged.knifeSeed;
    merged.knifeSeedT = merged.knifeSeed;
  }

  // Recover finishes saved under the pre-v2.0 shotgun DefIndex mixup, then drop
  // anything the current CS2 catalog cannot resolve, so a migrated loadout never
  // asks the plugin to paint a kit onto a weapon it does not belong to.
  repairLegacyShotgunDefindexes(merged.weaponPaintsCt, merged.weaponWearsCt, merged.weaponSeedsCt);
  repairLegacyShotgunDefindexes(merged.weaponPaintsT, merged.weaponWearsT, merged.weaponSeedsT);

  const ct = sanitizeWeaponMaps(merged.weaponPaintsCt, merged.weaponWearsCt, merged.weaponSeedsCt);
  merged.weaponPaintsCt = ct.paints;
  merged.weaponWearsCt = ct.wears;
  merged.weaponSeedsCt = ct.seeds;

  const t = sanitizeWeaponMaps(merged.weaponPaintsT, merged.weaponWearsT, merged.weaponSeedsT);
  merged.weaponPaintsT = t.paints;
  merged.weaponWearsT = t.wears;
  merged.weaponSeedsT = t.seeds;

  const knifeCt = sanitizeKnife(merged.knifeIndexCt, merged.knifePaintCt, merged.knifeWearCt, merged.knifeSeedCt);
  merged.knifeIndexCt = knifeCt.index;
  merged.knifePaintCt = knifeCt.paint;
  merged.knifeWearCt = knifeCt.wear;
  merged.knifeSeedCt = knifeCt.seed;

  const knifeT = sanitizeKnife(merged.knifeIndexT, merged.knifePaintT, merged.knifeWearT, merged.knifeSeedT);
  merged.knifeIndexT = knifeT.index;
  merged.knifePaintT = knifeT.paint;
  merged.knifeWearT = knifeT.wear;
  merged.knifeSeedT = knifeT.seed;

  const gloveCt = sanitizeGlove(
    merged.gloveIndexCt,
    merged.gloveDefIndexCt,
    merged.glovePaintCt,
    merged.gloveWearCt,
    merged.gloveSeedCt,
  );
  merged.gloveIndexCt = gloveCt.index;
  merged.gloveDefIndexCt = gloveCt.defindex;
  merged.glovePaintCt = gloveCt.paint;
  merged.gloveWearCt = gloveCt.wear;
  merged.gloveSeedCt = gloveCt.seed;

  const gloveT = sanitizeGlove(
    merged.gloveIndexT,
    merged.gloveDefIndexT,
    merged.glovePaintT,
    merged.gloveWearT,
    merged.gloveSeedT,
  );
  merged.gloveIndexT = gloveT.index;
  merged.gloveDefIndexT = gloveT.defindex;
  merged.glovePaintT = gloveT.paint;
  merged.gloveWearT = gloveT.wear;
  merged.gloveSeedT = gloveT.seed;

  const agentCt = sanitizeAgent(merged.agentModelCt, merged.agentModelPathCt, agentModels.ct);
  merged.agentModelCt = agentCt.index;
  merged.agentModelPathCt = agentCt.path;

  const agentT = sanitizeAgent(merged.agentModelT, merged.agentModelPathT, agentModels.t);
  merged.agentModelT = agentT.index;
  merged.agentModelPathT = agentT.path;

  if (!Number.isFinite(merged.musicKit) || !musicKits.some((k) => k.id === merged.musicKit)) {
    merged.musicKit = -1;
  }

  return merged;
}

/**
 * Mirrors CT per-team fields into the legacy shared fields so older deployed
 * plugin builds continue reading a sensible loadout.
 */
export function buildSavePayload(loadout: Loadout): Loadout {
  return {
    ...loadout,
    weaponPaints: { ...loadout.weaponPaintsCt },
    weaponWears: { ...loadout.weaponWearsCt },
    weaponSeeds: { ...loadout.weaponSeedsCt },
    knifeIndex: loadout.knifeIndexCt,
    knifePaint: loadout.knifePaintCt,
    knifeWear: loadout.knifeWearCt,
    knifeSeed: loadout.knifeSeedCt,
  };
}

export function serializeLoadoutCanonical(loadout: Loadout): string {
  const normalized = buildSavePayload(loadout);
  return JSON.stringify(normalized);
}

export function areLoadoutsEqual(a: Loadout, b: Loadout): boolean {
  return serializeLoadoutCanonical(a) === serializeLoadoutCanonical(b);
}

/**
 * Copies weapon skins, wear, seed, knife, and gloves from `sourceTeam` to the
 * opposite team in one atomic operation.
 */
export function copyTeamLoadout(loadout: Loadout, sourceTeam: Team): Loadout {
  if (sourceTeam === 'ct') {
    return {
      ...loadout,
      weaponPaintsT: { ...loadout.weaponPaintsCt },
      weaponWearsT: { ...loadout.weaponWearsCt },
      weaponSeedsT: { ...loadout.weaponSeedsCt },
      knifeIndexT: loadout.knifeIndexCt,
      knifePaintT: loadout.knifePaintCt,
      knifeWearT: loadout.knifeWearCt,
      knifeSeedT: loadout.knifeSeedCt,
      gloveIndexT: loadout.gloveIndexCt,
      glovePaintT: loadout.glovePaintCt,
      gloveWearT: loadout.gloveWearCt,
      gloveSeedT: loadout.gloveSeedCt,
      gloveDefIndexT: loadout.gloveDefIndexCt,
    };
  }
  return {
    ...loadout,
    weaponPaintsCt: { ...loadout.weaponPaintsT },
    weaponWearsCt: { ...loadout.weaponWearsT },
    weaponSeedsCt: { ...loadout.weaponSeedsT },
    knifeIndexCt: loadout.knifeIndexT,
    knifePaintCt: loadout.knifePaintT,
    knifeWearCt: loadout.knifeWearT,
    knifeSeedCt: loadout.knifeSeedT,
    gloveIndexCt: loadout.gloveIndexT,
    glovePaintCt: loadout.glovePaintT,
    gloveWearCt: loadout.gloveWearT,
    gloveSeedCt: loadout.gloveSeedT,
    gloveDefIndexCt: loadout.gloveDefIndexT,
  };
}

/**
 * Generates a curated random loadout across all weapons, knives, gloves,
 * agents, and music kits so users can preview and tweak random rolls directly.
 */
export function generateRandomizedLoadout(existing: Loadout): Loadout {
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];

  const weaponPaintsCt: Record<number, number> = {};
  const weaponWearsCt: Record<number, number> = {};
  const weaponPaintsT: Record<number, number> = {};
  const weaponWearsT: Record<number, number> = {};

  for (const w of weapons) {
    const pool = weaponPaints[w.defindex];
    if (!pool || pool.length === 0) continue;
    const ctSkin = pick(pool);
    const tSkin = pick(pool);
    weaponPaintsCt[w.defindex] = ctSkin.id;
    weaponWearsCt[w.defindex] = clampWear(0.01, ctSkin.minFloat ?? 0, ctSkin.maxFloat ?? 1);
    weaponPaintsT[w.defindex] = tSkin.id;
    weaponWearsT[w.defindex] = clampWear(0.01, tSkin.minFloat ?? 0, tSkin.maxFloat ?? 1);
  }

  const knifeIdxCt = Math.floor(Math.random() * knives.length);
  const knifeIdxT = Math.floor(Math.random() * knives.length);
  const knifeSkinsCt = knifeSkinsByType[knives[knifeIdxCt].defindex] ?? [];
  const knifeSkinsT = knifeSkinsByType[knives[knifeIdxT].defindex] ?? [];

  const gloveIdxCt = Math.floor(Math.random() * gloves.length);
  const gloveIdxT = Math.floor(Math.random() * gloves.length);
  const gloveCt = gloves[gloveIdxCt];
  const gloveT = gloves[gloveIdxT];

  const agentIdxCt = Math.floor(Math.random() * agentModels.ct.length);
  const agentIdxT = Math.floor(Math.random() * agentModels.t.length);

  const validKits = musicKits.filter((k) => k.id > 1);
  const chosenKit = validKits.length > 0 ? pick(validKits).id : -1;

  return {
    ...existing,
    weaponPaintsCt,
    weaponWearsCt,
    weaponSeedsCt: {},
    weaponPaintsT,
    weaponWearsT,
    weaponSeedsT: {},
    knifeIndexCt: knifeIdxCt,
    knifePaintCt: knifeSkinsCt.length > 0 ? pick(knifeSkinsCt).id : -1,
    knifeWearCt: 0.01,
    knifeSeedCt: 0,
    knifeIndexT: knifeIdxT,
    knifePaintT: knifeSkinsT.length > 0 ? pick(knifeSkinsT).id : -1,
    knifeWearT: 0.01,
    knifeSeedT: 0,
    gloveIndexCt: gloveIdxCt,
    gloveDefIndexCt: gloveCt.defindex,
    glovePaintCt: pick(gloveCt.paints).id,
    gloveWearCt: 0.06,
    gloveSeedCt: 0,
    gloveIndexT: gloveIdxT,
    gloveDefIndexT: gloveT.defindex,
    glovePaintT: pick(gloveT.paints).id,
    gloveWearT: 0.06,
    gloveSeedT: 0,
    agentModelCt: agentIdxCt,
    agentModelPathCt: agentModels.ct[agentIdxCt]?.model ?? '',
    agentModelT: agentIdxT,
    agentModelPathT: agentModels.t[agentIdxT]?.model ?? '',
    musicKit: chosenKit,
  };
}

export interface LoadoutStats {
  ctWeapons: number;
  tWeapons: number;
  totalWeapons: number;
  stickersCount: number;
  charmsCount: number;
  statTrakCount: number;
  nametagsCount: number;
}

export function getLoadoutStats(loadout: Loadout): LoadoutStats {
  let stickersCount = 0;
  for (const list of Object.values(loadout.weaponStickers)) {
    stickersCount += list.filter((s) => s.id > 0).length;
  }
  const charmsCount = Object.values(loadout.weaponKeychains).filter((k) => k.id > 0).length;
  const statTrakCount = Object.values(loadout.weaponStatTrak).filter((s) => s.enabled).length;
  const nametagsCount = Object.values(loadout.weaponNametags).filter((n) => n.trim().length > 0).length;

  return {
    ctWeapons: Object.keys(loadout.weaponPaintsCt).length,
    tWeapons: Object.keys(loadout.weaponPaintsT).length,
    totalWeapons: weapons.length,
    stickersCount,
    charmsCount,
    statTrakCount,
    nametagsCount,
  };
}
