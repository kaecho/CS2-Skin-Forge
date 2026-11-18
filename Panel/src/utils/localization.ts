export interface BilingualNamed {
  id?: number | string;
  name: string;
  nameZh?: string;
}

export function isChineseLocale(lang: string): boolean {
  return lang === 'schinese' || lang === 'tchinese';
}

export function resolveItemName(item: BilingualNamed, lang: string): string {
  if (isChineseLocale(lang)) {
    return item.nameZh || item.name;
  }
  return item.name;
}

export function resolveItemSubtitle(item: BilingualNamed, lang: string): string | undefined {
  if (isChineseLocale(lang) && item.nameZh && item.nameZh !== item.name) {
    return item.name;
  }
  return undefined;
}

/**
 * Bilingual search matcher — allows finding any CS2 skin/sticker/agent/pin by
 * either its English name (e.g. "printstream", "doppler", "sapphire"), Chinese
 * name (e.g. "印花集", "多普勒", "蓝宝石"), or numeric ID.
 */
export function matchesBilingualQuery(
  item: { id?: number | string; name: string; nameZh?: string },
  rawQuery: string,
): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  if (item.name.toLowerCase().includes(q)) return true;
  if (item.nameZh && item.nameZh.toLowerCase().includes(q)) return true;
  if (item.id !== undefined && String(item.id) === q.replace(/^#/, '')) return true;
  return false;
}

export type RarityTierKey =
  | 'contraband'
  | 'covert'
  | 'classified'
  | 'restricted'
  | 'milspec'
  | 'industrial'
  | 'consumer';

export function getRarityTierFromColor(hex?: string): RarityTierKey {
  const c = (hex ?? '').toLowerCase();
  if (c === '#e4ae39') return 'contraband';
  if (c === '#eb4b4b') return 'covert';
  if (c === '#d32ce6') return 'classified';
  if (c === '#8847ff') return 'restricted';
  if (c === '#4b69ff') return 'milspec';
  if (c === '#5e98d9') return 'industrial';
  return 'consumer';
}
