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

export function clampWear(value: number, minFloat = 0, maxFloat = 1): number {
  if (!Number.isFinite(value)) return Math.max(0.0001, minFloat);
  const lo = Math.max(0, Math.min(1, minFloat));
  const hi = Math.max(lo, Math.min(1, maxFloat));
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
