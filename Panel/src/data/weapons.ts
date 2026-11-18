export type WeaponCategory = 'All' | 'Pistols' | 'Rifles' | 'Snipers' | 'SMGs' | 'Heavy';

export interface Weapon {
  defindex: number;
  name: string;
  nameZh: string;
  category: Exclude<WeaponCategory, 'All'>;
  /** Native buy-menu faction in CS2 (both teams can still pick up & customize any gun). */
  faction: 'ct' | 't' | 'both';
}

export const weaponCategories: readonly WeaponCategory[] = [
  'All',
  'Pistols',
  'Rifles',
  'Snipers',
  'SMGs',
  'Heavy',
] as const;

export const weapons: readonly Weapon[] = [
  // Pistols
  { defindex: 61, name: 'USP-S', nameZh: 'USP 消音版', category: 'Pistols', faction: 'ct' },
  { defindex: 32, name: 'P2000', nameZh: 'P2000', category: 'Pistols', faction: 'ct' },
  { defindex: 4, name: 'Glock-18', nameZh: '格洛克 18 型', category: 'Pistols', faction: 't' },
  { defindex: 1, name: 'Desert Eagle', nameZh: '沙漠之鹰', category: 'Pistols', faction: 'both' },
  { defindex: 36, name: 'P250', nameZh: 'P250', category: 'Pistols', faction: 'both' },
  { defindex: 3, name: 'Five-SeveN', nameZh: 'FN57', category: 'Pistols', faction: 'ct' },
  { defindex: 30, name: 'Tec-9', nameZh: 'Tec-9', category: 'Pistols', faction: 't' },
  { defindex: 63, name: 'CZ75-Auto', nameZh: 'CZ75 自动手枪', category: 'Pistols', faction: 'both' },
  { defindex: 2, name: 'Dual Berettas', nameZh: '双持贝瑞塔', category: 'Pistols', faction: 'both' },
  { defindex: 64, name: 'R8 Revolver', nameZh: 'R8 左轮手枪', category: 'Pistols', faction: 'both' },

  // Rifles
  { defindex: 7, name: 'AK-47', nameZh: 'AK-47', category: 'Rifles', faction: 't' },
  { defindex: 16, name: 'M4A4', nameZh: 'M4A4', category: 'Rifles', faction: 'ct' },
  { defindex: 60, name: 'M4A1-S', nameZh: 'M4A1 消音版', category: 'Rifles', faction: 'ct' },
  { defindex: 13, name: 'Galil AR', nameZh: '加利尔 AR', category: 'Rifles', faction: 't' },
  { defindex: 10, name: 'FAMAS', nameZh: '法玛斯', category: 'Rifles', faction: 'ct' },
  { defindex: 39, name: 'SG 553', nameZh: 'SG 553', category: 'Rifles', faction: 't' },
  { defindex: 8, name: 'AUG', nameZh: 'AUG', category: 'Rifles', faction: 'ct' },

  // Snipers
  { defindex: 9, name: 'AWP', nameZh: 'AWP', category: 'Snipers', faction: 'both' },
  { defindex: 40, name: 'SSG 08', nameZh: 'SSG 08', category: 'Snipers', faction: 'both' },
  { defindex: 38, name: 'SCAR-20', nameZh: 'SCAR-20', category: 'Snipers', faction: 'ct' },
  { defindex: 11, name: 'G3SG1', nameZh: 'G3SG1', category: 'Snipers', faction: 't' },

  // SMGs
  { defindex: 34, name: 'MP9', nameZh: 'MP9', category: 'SMGs', faction: 'ct' },
  { defindex: 17, name: 'MAC-10', nameZh: 'MAC-10', category: 'SMGs', faction: 't' },
  { defindex: 33, name: 'MP7', nameZh: 'MP7', category: 'SMGs', faction: 'both' },
  { defindex: 23, name: 'MP5-SD', nameZh: 'MP5-SD', category: 'SMGs', faction: 'both' },
  { defindex: 24, name: 'UMP-45', nameZh: 'UMP-45', category: 'SMGs', faction: 'both' },
  { defindex: 19, name: 'P90', nameZh: 'P90', category: 'SMGs', faction: 'both' },
  { defindex: 26, name: 'PP-Bizon', nameZh: 'PP-野牛', category: 'SMGs', faction: 'both' },

  // Heavy & Equipment
  { defindex: 25, name: 'XM1014', nameZh: 'XM1014', category: 'Heavy', faction: 'both' },
  { defindex: 35, name: 'Nova', nameZh: '新星', category: 'Heavy', faction: 'both' },
  { defindex: 27, name: 'MAG-7', nameZh: 'MAG-7', category: 'Heavy', faction: 'ct' },
  { defindex: 29, name: 'Sawed-Off', nameZh: '截短霰弹枪', category: 'Heavy', faction: 't' },
  { defindex: 14, name: 'M249', nameZh: 'M249', category: 'Heavy', faction: 'both' },
  { defindex: 28, name: 'Negev', nameZh: '内格夫', category: 'Heavy', faction: 'both' },
  { defindex: 31, name: 'Zeus x27', nameZh: '宙斯 x27 电击枪', category: 'Heavy', faction: 'both' },
];

export function getWeaponsByCategory(category: WeaponCategory): readonly Weapon[] {
  if (category === 'All') return weapons;
  return weapons.filter((w) => w.category === category);
}
