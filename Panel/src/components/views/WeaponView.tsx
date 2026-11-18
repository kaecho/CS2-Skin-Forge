import { useState, useMemo } from 'react';
import { Search, X, Sparkles, Tag, Link2, Filter } from 'lucide-react';
import {
  weaponCategories,
  weapons,
  type WeaponCategory,
} from '../../data/weapons';
import { weaponPaints } from '../../data/skins';
import { getWeaponDefaultImage } from '../../data/weaponImages';
import { useT, type I18nKey } from '../../i18n';
import { useLoadoutStore } from '../../store/loadoutStore';
import { getWearTier } from '../../utils/loadoutHelpers';
import { matchesBilingualQuery, resolveItemName } from '../../utils/localization';
import WeaponEditorModal from '../editors/WeaponEditorModal';

const CATEGORY_LABEL_KEYS: Record<WeaponCategory, I18nKey> = {
  All: 'weapon.all',
  Pistols: 'weapon.pistols',
  Rifles: 'weapon.rifles',
  Snipers: 'weapon.snipers',
  SMGs: 'weapon.smgs',
  Heavy: 'weapon.heavy',
};

export default function WeaponView() {
  const { t, lang } = useT();
  const { loadout, activeTeam: team } = useLoadoutStore();
  const [selectedCategory, setSelectedCategory] = useState<WeaponCategory>('All');
  const [search, setSearch] = useState('');
  const [onlyConfigured, setOnlyConfigured] = useState(false);
  const [editingWeapon, setEditingWeapon] = useState<number | null>(null);

  const paints = team === 'ct' ? loadout.weaponPaintsCt : loadout.weaponPaintsT;
  const wears = team === 'ct' ? loadout.weaponWearsCt : loadout.weaponWearsT;

  const filteredWeapons = useMemo(() => {
    return weapons.filter((w) => {
      if (selectedCategory !== 'All' && w.category !== selectedCategory) return false;
      const paintId = paints[w.defindex];
      const paint =
        paintId !== undefined
          ? weaponPaints[w.defindex]?.find((p) => p.id === paintId)
          : undefined;
      const hasAnyAttachment =
        (loadout.weaponStickers[w.defindex]?.some((s) => s.id > 0) ?? false) ||
        (loadout.weaponKeychains[w.defindex]?.id ?? 0) > 0 ||
        Boolean(loadout.weaponNametags[w.defindex]?.trim()) ||
        Boolean(loadout.weaponStatTrak[w.defindex]?.enabled);

      if (onlyConfigured && paintId === undefined && !hasAnyAttachment) return false;

      if (!search.trim()) return true;
      if (matchesBilingualQuery(w, search)) return true;
      if (paint && matchesBilingualQuery(paint, search)) return true;
      return false;
    });
  }, [selectedCategory, paints, loadout, onlyConfigured, search]);

  return (
    <div className="space-y-4">
      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {weaponCategories.map((cat) => {
            const count =
              cat === 'All'
                ? weapons.length
                : weapons.filter((w) => w.category === cat).length;
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  active
                    ? 'bg-amber-500 text-slate-950 shadow-[0_2px_10px_rgba(245,158,11,0.25)]'
                    : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.08] border border-white/[0.07]'
                }`}
              >
                <span>{t(CATEGORY_LABEL_KEYS[cat])}</span>
                <span
                  className={`text-[10px] font-mono ${
                    active ? 'text-slate-900/70' : 'text-slate-500'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setOnlyConfigured((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all border ${
              onlyConfigured
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/40'
                : 'bg-white/[0.03] text-slate-400 hover:text-white border-white/[0.07]'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>{t('weapon.configuredFilter')}</span>
          </button>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('toolbar.searchWeapons')}
            className="input-field !pl-8 !pr-7 !py-1.5"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Weapon Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3">
        {filteredWeapons.map((weapon) => {
          const hasCt = loadout.weaponPaintsCt[weapon.defindex] !== undefined;
          const hasT = loadout.weaponPaintsT[weapon.defindex] !== undefined;
          const paintId = paints[weapon.defindex];
          const paint =
            paintId !== undefined
              ? weaponPaints[weapon.defindex]?.find((p) => p.id === paintId)
              : undefined;
          const wear = wears[weapon.defindex] ?? 0.01;
          const wearTier = paint ? getWearTier(wear) : null;
          const stickerCount =
            loadout.weaponStickers[weapon.defindex]?.filter((s) => s.id > 0).length ?? 0;
          const hasCharm = (loadout.weaponKeychains[weapon.defindex]?.id ?? 0) > 0;
          const hasStatTrak = Boolean(loadout.weaponStatTrak[weapon.defindex]?.enabled);
          const nametag = loadout.weaponNametags[weapon.defindex]?.trim();
          const rarityColor = paint?.rarityColor;

          return (
            <button
              key={weapon.defindex}
              type="button"
              onClick={() => setEditingWeapon(weapon.defindex)}
              className={`group forge-card forge-card-hover relative flex flex-col p-3 text-left overflow-hidden ${
                paint ? '!border-white/[0.12]' : ''
              }`}
            >
              {/* Ambient rarity spotlight */}
              {rarityColor && (
                <div
                  className="absolute inset-x-4 top-3 h-16 rounded-full blur-2xl opacity-25 group-hover:opacity-40 transition-opacity pointer-events-none"
                  style={{ backgroundColor: rarityColor }}
                />
              )}

              {/* Card Header Row: StatTrak/Nametag + CT/T indicators */}
              <div className="relative z-[1] flex items-center justify-between gap-1 mb-1 min-h-[18px]">
                <div className="flex items-center gap-1">
                  {hasStatTrak && (
                    <span className="px-1.5 py-0.2 rounded bg-orange-500/20 border border-orange-500/40 text-[9px] font-bold text-orange-300">
                      ST™
                    </span>
                  )}
                  {nametag && (
                    <span
                      className="p-0.5 rounded bg-amber-500/15 text-amber-300"
                      title={nametag}
                    >
                      <Tag className="w-2.5 h-2.5" />
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  {hasCt && (
                    <span
                      className="px-1 rounded text-[9px] font-bold bg-sky-500/20 text-sky-300 border border-sky-400/30"
                      title="CT"
                    >
                      CT
                    </span>
                  )}
                  {hasT && (
                    <span
                      className="px-1 rounded text-[9px] font-bold bg-orange-500/20 text-orange-300 border border-orange-400/30"
                      title="T"
                    >
                      T
                    </span>
                  )}
                </div>
              </div>

              {/* Weapon Render */}
              <div className="relative z-[1] flex items-center justify-center h-20 my-1">
                <img
                  src={paint?.image || getWeaponDefaultImage(weapon.defindex)}
                  alt={weapon.name}
                  className="max-h-20 w-full object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.6)] group-hover:scale-105 transition-transform duration-150"
                  loading="lazy"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.visibility = 'hidden';
                  }}
                />
              </div>

              {/* Weapon & Skin Labels */}
              <div className="relative z-[1] mt-auto pt-1.5 space-y-0.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-bold text-white truncate">
                    {resolveItemName(weapon, lang)}
                  </span>
                  {wearTier && (
                    <span className="text-[9.5px] font-mono font-semibold text-slate-400 shrink-0">
                      {wearTier.code}
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`text-[11px] truncate ${
                      paint ? 'font-medium text-amber-300/95' : 'text-slate-500'
                    }`}
                  >
                    {paint ? resolveItemName(paint, lang) : t('weapon.noPaint')}
                  </span>

                  {(stickerCount > 0 || hasCharm) && (
                    <div className="flex items-center gap-1 shrink-0">
                      {stickerCount > 0 && (
                        <span className="inline-flex items-center gap-0.5 px-1 rounded bg-purple-500/15 text-purple-300 text-[9px] font-bold">
                          <Sparkles className="w-2.5 h-2.5" />
                          {stickerCount}
                        </span>
                      )}
                      {hasCharm && (
                        <span className="inline-flex items-center px-1 rounded bg-amber-500/15 text-amber-300 text-[9px]">
                          <Link2 className="w-2.5 h-2.5" />
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Rarity bottom bar */}
              {rarityColor && (
                <div
                  className="absolute inset-x-0 bottom-0 h-[2.5px]"
                  style={{ backgroundColor: rarityColor }}
                />
              )}
            </button>
          );
        })}

        {filteredWeapons.length === 0 && (
          <div className="col-span-full text-center py-16 text-xs text-slate-500">
            {t('picker.noResults')}
          </div>
        )}
      </div>

      {editingWeapon !== null && (
        <WeaponEditorModal
          defindex={editingWeapon}
          onClose={() => setEditingWeapon(null)}
        />
      )}
    </div>
  );
}
