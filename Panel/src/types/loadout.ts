export type Team = 'ct' | 't';

export type NavSection =
  | 'weapons'
  | 'knives'
  | 'gloves'
  | 'agents'
  | 'music'
  | 'pins';

export interface StickerInfo {
  id: number;
  offsetX?: number;
  offsetY?: number;
  wear?: number;
  scale?: number;
  rotation?: number;
}

export interface KeychainInfo {
  id: number;
  offsetX?: number;
  offsetY?: number;
  offsetZ?: number;
  seed?: number;
}

export interface StatTrakInfo {
  enabled: boolean;
  count: number;
}

export interface Loadout {
  // Legacy shared weapon maps (mirrored from CT for older deployed plugins)
  weaponPaints: Record<number, number>;
  weaponWears: Record<number, number>;
  weaponSeeds: Record<number, number>;

  // Per-team weapon skins (v1.6.0+)
  weaponPaintsCt: Record<number, number>;
  weaponWearsCt: Record<number, number>;
  weaponSeedsCt: Record<number, number>;
  weaponPaintsT: Record<number, number>;
  weaponWearsT: Record<number, number>;
  weaponSeedsT: Record<number, number>;

  // Shared weapon cosmetics & metadata
  weaponStickers: Record<number, StickerInfo[]>;
  weaponKeychains: Record<number, KeychainInfo>;
  weaponNametags: Record<number, string>;
  weaponStatTrak: Record<number, StatTrakInfo>;

  // Legacy shared knife fields (mirrored from CT)
  knifeIndex: number;
  knifePaint: number;
  knifeWear: number;
  knifeSeed: number;

  // Per-team knives
  knifeIndexCt: number;
  knifePaintCt: number;
  knifeWearCt: number;
  knifeSeedCt: number;
  knifeIndexT: number;
  knifePaintT: number;
  knifeWearT: number;
  knifeSeedT: number;

  // Per-team gloves
  gloveIndexCt: number;
  glovePaintCt: number;
  gloveWearCt: number;
  gloveSeedCt: number;
  gloveDefIndexCt: number;
  gloveIndexT: number;
  glovePaintT: number;
  gloveWearT: number;
  gloveSeedT: number;
  gloveDefIndexT: number;

  // Per-team agents
  agentModelCt: number;
  agentModelT: number;
  agentModelPathCt: string;
  agentModelPathT: string;

  // Global profile cosmetics
  musicKit: number;
  pinId: number;

  // Whether unconfigured weapons/items fall back to random skins in-game
  useRandom: boolean;
}

export interface LoadoutPreset {
  id: string;
  name: string;
  updatedAt: number;
  loadout: Loadout;
}
