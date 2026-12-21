import { describe, it, expect } from 'vitest';
import {
  areLoadoutsEqual,
  buildSavePayload,
  clampSeed,
  clampWear,
  copyTeamLoadout,
  createDefaultLoadout,
  generateRandomizedLoadout,
  getLoadoutStats,
  getWearTier,
  migrateLoadout,
} from '../utils/loadoutHelpers';
import {
  getRarityTierFromColor,
  matchesBilingualQuery,
  resolveItemName,
} from '../utils/localization';
import { EN } from '../i18n/keys';
import { DICTS } from '../i18n/dictionary';
import { translate } from '../i18n';
import { weapons } from '../data/weapons';

describe('loadoutHelpers', () => {
  it('migrates legacy pre-v1.6 shared weapon and knife fields to both CT and T', () => {
    const legacy = migrateLoadout({
      weaponPaints: { 7: 675, 9: 344 },
      weaponWears: { 7: 0.03 },
      knifeIndex: 4,
      knifePaint: 415,
      knifeWear: 0.008,
      knifeSeed: 387,
    });

    expect(legacy.weaponPaintsCt).toEqual({ 7: 675, 9: 344 });
    expect(legacy.weaponPaintsT).toEqual({ 7: 675, 9: 344 });
    expect(legacy.weaponWearsCt[7]).toBe(0.03);
    expect(legacy.knifeIndexCt).toBe(4);
    expect(legacy.knifeIndexT).toBe(4);
    expect(legacy.knifePaintCt).toBe(415);
    expect(legacy.knifePaintT).toBe(415);
    expect(legacy.knifeSeedCt).toBe(387);
    expect(legacy.pinId).toBe(-1);
  });

  it('handles null or undefined safely in migrateLoadout', () => {
    const clean = migrateLoadout(null);
    expect(clean).toEqual(createDefaultLoadout());
  });

  it('mirrors CT fields into legacy shared fields in buildSavePayload', () => {
    const loadout = createDefaultLoadout();
    loadout.weaponPaintsCt = { 7: 490 };
    loadout.weaponPaintsT = { 7: 180 };
    loadout.knifeIndexCt = 2;
    loadout.knifePaintCt = 38;

    const payload = buildSavePayload(loadout);
    expect(payload.weaponPaints).toEqual({ 7: 490 });
    expect(payload.knifeIndex).toBe(2);
    expect(payload.knifePaint).toBe(38);
    expect(payload.weaponPaintsT).toEqual({ 7: 180 });
  });

  it('copies CT <-> T loadouts atomically via copyTeamLoadout', () => {
    const loadout = createDefaultLoadout();
    loadout.weaponPaintsCt = { 1: 37, 7: 675 };
    loadout.knifeIndexCt = 8;
    loadout.knifePaintCt = 569;
    loadout.gloveIndexCt = 3;
    loadout.glovePaintCt = 10037;
    loadout.gloveDefIndexCt = 5030;

    const synced = copyTeamLoadout(loadout, 'ct');
    expect(synced.weaponPaintsT).toEqual({ 1: 37, 7: 675 });
    expect(synced.knifeIndexT).toBe(8);
    expect(synced.knifePaintT).toBe(569);
    expect(synced.gloveIndexT).toBe(3);
    expect(synced.glovePaintT).toBe(10037);
    expect(synced.gloveDefIndexT).toBe(5030);
  });

  it('clamps wear within skin min/max float limits and maps wear tiers accurately', () => {
    expect(clampWear(0.001, 0.06, 0.8)).toBe(0.06);
    expect(clampWear(0.95, 0.06, 0.8)).toBe(0.8);
    expect(clampWear(0.123456, 0, 1)).toBe(0.1235);
    expect(clampWear(0, 0, 1)).toBe(0.001);
    expect(clampWear(Number.NaN, 0, 1)).toBe(0.001);
    expect(clampSeed(1500)).toBe(1000);
    expect(clampSeed(-20)).toBe(0);

    expect(getWearTier(0.01).code).toBe('FN');
    expect(getWearTier(0.09).code).toBe('MW');
    expect(getWearTier(0.22).code).toBe('FT');
    expect(getWearTier(0.41).code).toBe('WW');
    expect(getWearTier(0.65).code).toBe('BS');
  });

  it('compares canonical loadouts and generates valid randomized loadouts', () => {
    const a = createDefaultLoadout();
    const b = createDefaultLoadout();
    expect(areLoadoutsEqual(a, b)).toBe(true);

    const rolled = generateRandomizedLoadout(a);
    expect(areLoadoutsEqual(a, rolled)).toBe(false);
    const stats = getLoadoutStats(rolled);
    expect(stats.ctWeapons).toBeGreaterThan(25);
    expect(stats.tWeapons).toBeGreaterThan(25);
    expect(rolled.knifeIndexCt).toBeGreaterThanOrEqual(0);
    expect(rolled.gloveIndexCt).toBeGreaterThanOrEqual(0);
  });

  it('drops weapon paint combos the current CS2 catalog does not contain', () => {
    // 601 is AUG | Syd Mead: a stale loadout can hold it under AK-47 (7) because an
    // older panel build had weapon defindexes mixed up. Painting it on the AK is
    // what CS2 renders as a corrupted texture, so migration must drop it.
    const migrated = migrateLoadout({
      weaponPaintsCt: { 7: 601, 9: 344, 9999: 5 },
      weaponWearsCt: { 7: 0, 9: 0.02 },
      weaponSeedsCt: { 7: 5000 },
    });

    expect(migrated.weaponPaintsCt).toEqual({ 9: 344 });
    expect(migrated.weaponWearsCt[9]).toBe(0.02);
    expect(migrated.weaponWearsCt[7]).toBeUndefined();
    expect(migrated.weaponSeedsCt).toEqual({});
  });

  it('repairs finishes saved by pre-v2.0 panels with mixed-up shotgun DefIndexes', () => {
    // v1.8.x saved Negev under 25, Nova under 28 and XM1014 under 35.
    const migrated = migrateLoadout({
      weaponPaintsCt: { 25: 144, 28: 62, 35: 42 }, // Negev | Wall Bang, Nova | Bloomstick, XM1014 | Blue Steel
      weaponWearsCt: { 25: 0.1, 28: 0.2, 35: 0.3 },
    });

    expect(migrated.weaponPaintsCt).toEqual({ 25: 42, 28: 144, 35: 62 });
    expect(migrated.weaponWearsCt[25]).toBe(0.3);
    expect(migrated.weaponWearsCt[28]).toBe(0.1);
    expect(migrated.weaponWearsCt[35]).toBe(0.2);

    // Correctly saved entries are left untouched.
    const current = migrateLoadout({ weaponPaintsCt: { 25: 42, 28: 144, 35: 62 } });
    expect(current.weaponPaintsCt).toEqual({ 25: 42, 28: 144, 35: 62 });
  });

  it('keeps glove and knife selections consistent with the catalog', () => {
    const migrated = migrateLoadout({
      gloveIndexCt: 1, // Sport Gloves
      gloveDefIndexCt: 5032, // Hand Wraps -> defindex wins
      glovePaintCt: 10084,
      gloveWearCt: 0.02,
      gloveIndexT: 99,
      gloveDefIndexT: 0,
      glovePaintT: 0,
      knifeIndexCt: 4,
      knifePaintCt: 415,
    });

    expect(migrated.gloveDefIndexCt).toBe(5032);
    expect(migrated.gloveIndexCt).toBe(3); // Hand Wraps is index 3 in the panel catalog
    expect(migrated.glovePaintCt).toBe(10084);
    expect(migrated.gloveIndexT).toBe(-1);
    expect(migrated.glovePaintT).toBe(-1);
    expect(migrated.knifeIndexCt).toBe(4);
    expect(migrated.knifePaintCt).toBe(415);
  });
});

describe('localization & weapon DefIndex integrity', () => {
  it('matches items by English name, Chinese name, or numeric ID', () => {
    const skin = { id: 1124, name: 'Printstream', nameZh: '印花集' };
    expect(matchesBilingualQuery(skin, 'print')).toBe(true);
    expect(matchesBilingualQuery(skin, '印花')).toBe(true);
    expect(matchesBilingualQuery(skin, '1124')).toBe(true);
    expect(matchesBilingualQuery(skin, '#1124')).toBe(true);
    expect(matchesBilingualQuery(skin, 'asiimov')).toBe(false);

    expect(resolveItemName(skin, 'schinese')).toBe('印花集');
    expect(resolveItemName(skin, 'english')).toBe('Printstream');
    expect(getRarityTierFromColor('#eb4b4b')).toBe('covert');
  });

  it('has complete 6-language coverage for every i18n key', () => {
    const allKeys = Object.keys(EN);
    for (const [locale, dict] of Object.entries(DICTS)) {
      if (locale === 'english') continue;
      for (const key of allKeys) {
        expect(dict[key as keyof typeof EN], `Missing ${key} in ${locale}`).toBeTruthy();
      }
    }
    expect(translate('schinese', 'presets.loaded', { name: 'Red' })).toContain('Red');
  });

  it('maps XM1014 (25), Negev (28), Nova (35), and SSG 08 (40) to exact CS2 DefIndexes', () => {
    const byDef = new Map(weapons.map((w) => [w.defindex, w]));
    expect(byDef.get(25)?.name).toBe('XM1014');
    expect(byDef.get(28)?.name).toBe('Negev');
    expect(byDef.get(35)?.name).toBe('Nova');
    expect(byDef.get(40)?.category).toBe('Snipers');
  });
});
