import { useState, useMemo, useEffect, useRef } from 'react';
import { Search, X, Ban } from 'lucide-react';
import { useT } from '../../i18n';
import {
  getRarityTierFromColor,
  matchesBilingualQuery,
  resolveItemName,
  resolveItemSubtitle,
  type RarityTierKey,
} from '../../utils/localization';

export interface PickerItem {
  id: number;
  name: string;
  nameZh?: string;
  image?: string;
  rarityColor?: string;
  effect?: string;
  badge?: string;
}

interface PickerGridProps {
  items: readonly PickerItem[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  onClear?: () => void;
  clearLabel?: string;
  searchPlaceholder?: string;
  tile?: 'lg' | 'sm';
  pageSize?: number;
  showRarityFilter?: boolean;
  showEffectFilter?: boolean;
  loading?: boolean;
}

const RARITY_FILTERS: { key: RarityTierKey; color: string }[] = [
  { key: 'contraband', color: '#e4ae39' },
  { key: 'covert', color: '#eb4b4b' },
  { key: 'classified', color: '#d32ce6' },
  { key: 'restricted', color: '#8847ff' },
  { key: 'milspec', color: '#4b69ff' },
  { key: 'industrial', color: '#5e98d9' },
  { key: 'consumer', color: '#b0c3d9' },
];

const EFFECT_FILTERS = ['Gold', 'Holo', 'Foil', 'Glitter', 'Lenticular'] as const;

export default function PickerGrid({
  items,
  selectedId,
  onSelect,
  onClear,
  clearLabel,
  searchPlaceholder,
  tile = 'lg',
  pageSize = 120,
  showRarityFilter = true,
  showEffectFilter = false,
  loading = false,
}: PickerGridProps) {
  const { t, lang } = useT();
  const [search, setSearch] = useState('');
  const [rarityFilter, setRarityFilter] = useState<RarityTierKey | 'all'>('all');
  const [effectFilter, setEffectFilter] = useState<string>('all');
  const [limit, setLimit] = useState(pageSize);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setLimit(pageSize);
  }, [search, rarityFilter, effectFilter, items.length, pageSize]);

  const availableRarities = useMemo(() => {
    if (!showRarityFilter) return new Set<RarityTierKey>();
    const s = new Set<RarityTierKey>();
    for (const item of items) {
      if (item.rarityColor) s.add(getRarityTierFromColor(item.rarityColor));
    }
    return s;
  }, [items, showRarityFilter]);

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (rarityFilter !== 'all' && getRarityTierFromColor(item.rarityColor) !== rarityFilter) {
        return false;
      }
      if (effectFilter !== 'all' && item.effect !== effectFilter) {
        return false;
      }
      return matchesBilingualQuery(item, search);
    });
  }, [items, search, rarityFilter, effectFilter]);

  const visible = useMemo(() => filtered.slice(0, limit), [filtered, limit]);
  const hasMore = filtered.length > limit;

  // Automatic infinite scroll using IntersectionObserver
  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !hasMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setLimit((prev) => prev + pageSize);
        }
      },
      { rootMargin: '240px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, pageSize, visible.length]);

  const gridClass =
    tile === 'lg'
      ? 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-4 gap-2.5'
      : 'grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 xl:grid-cols-7 gap-2';
  const imgClass =
    tile === 'lg' ? 'w-full h-20 object-contain mb-1.5 drop-shadow-[0_6px_10px_rgba(0,0,0,0.55)]' : 'w-12 h-12 object-contain mb-1 drop-shadow';

  return (
    <div className="space-y-3">
      {/* Search + Rarity/Effect Filter Bar */}
      <div className="space-y-2 sticky top-0 z-10 bg-[#0e121b]/95 backdrop-blur-md pb-2">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder={searchPlaceholder ?? t('picker.searchSkins')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field !pl-9 !pr-20 !py-2"
          />
          <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="p-0.5 rounded text-slate-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <span className="text-[10px] font-mono text-slate-500">
              {filtered.length}
            </span>
          </div>
        </div>

        {(availableRarities.size > 1 || showEffectFilter) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {availableRarities.size > 1 && (
              <div className="inline-flex items-center gap-1 bg-black/35 px-2 py-1 rounded-lg border border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setRarityFilter('all')}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold transition-colors ${
                    rarityFilter === 'all' ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {t('rarity.all')}
                </button>
                {RARITY_FILTERS.filter((r) => availableRarities.has(r.key)).map((r) => {
                  const active = rarityFilter === r.key;
                  return (
                    <button
                      key={r.key}
                      type="button"
                      onClick={() => setRarityFilter(active ? 'all' : r.key)}
                      title={t(`rarity.${r.key}`)}
                      className={`w-4 h-4 rounded-full flex items-center justify-center transition-transform ${
                        active ? 'scale-125 ring-2 ring-white' : 'opacity-70 hover:opacity-100 hover:scale-110'
                      }`}
                      style={{ backgroundColor: r.color }}
                    />
                  );
                })}
              </div>
            )}

            {showEffectFilter && (
              <div className="inline-flex flex-wrap items-center gap-1 bg-black/35 px-1.5 py-1 rounded-lg border border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setEffectFilter('all')}
                  className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors ${
                    effectFilter === 'all' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {t('effect.all')}
                </button>
                {EFFECT_FILTERS.map((eff) => (
                  <button
                    key={eff}
                    type="button"
                    onClick={() => setEffectFilter(effectFilter === eff ? 'all' : eff)}
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors ${
                      effectFilter === eff ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {t(`effect.${eff}`)}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-16 gap-2.5">
          <div className="w-7 h-7 border-2 border-amber-500/30 border-t-amber-400 rounded-full animate-spin" />
          <span className="text-xs text-slate-500">{t('common.loading')}</span>
        </div>
      ) : (
        <>
          <div className={gridClass}>
            {onClear && !search.trim() && rarityFilter === 'all' && effectFilter === 'all' && (
              <button
                type="button"
                onClick={onClear}
                className={`flex flex-col items-center justify-center p-2.5 rounded-xl text-xs font-medium transition-all duration-150 border ${
                  selectedId === null
                    ? 'bg-amber-500/[0.12] text-amber-200 border-amber-400/60'
                    : 'bg-white/[0.02] text-slate-400 hover:bg-white/[0.06] border-dashed border-white/[0.12]'
                }`}
              >
                <Ban className={tile === 'lg' ? 'w-8 h-8 mb-2 opacity-50' : 'w-5 h-5 mb-1 opacity-50'} />
                <span className="truncate w-full text-center text-[11px]">
                  {clearLabel ?? t('picker.default')}
                </span>
              </button>
            )}

            {visible.map((item) => {
              const isSelected = item.id === selectedId;
              const primaryName = resolveItemName(item, lang);
              const secondaryName = tile === 'lg' ? resolveItemSubtitle(item, lang) : undefined;
              const rColor = item.rarityColor || '#4b69ff';

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelect(item.id)}
                  title={`${primaryName} (#${item.id})`}
                  className={`group relative flex flex-col items-center p-2.5 rounded-xl text-xs transition-all duration-150 border overflow-hidden ${
                    isSelected
                      ? 'bg-amber-500/[0.11] text-amber-100 border-amber-400/70 shadow-[0_0_18px_rgba(245,158,11,0.16)]'
                      : 'bg-[#141925] text-slate-200 hover:bg-[#1a2131] border-white/[0.06] hover:border-white/[0.15]'
                  }`}
                >
                  {/* Subtle radial rarity glow */}
                  <div
                    className="absolute inset-x-4 top-2 h-14 rounded-full blur-xl opacity-20 group-hover:opacity-35 transition-opacity pointer-events-none"
                    style={{ backgroundColor: rColor }}
                  />

                  {tile === 'lg' && (
                    <span className="absolute top-1.5 right-2 text-[9px] font-mono text-slate-500/80">
                      #{item.id}
                    </span>
                  )}

                  {item.image && (
                    <img
                      src={item.image}
                      alt={primaryName}
                      className={`relative z-[1] ${imgClass} group-hover:scale-105 transition-transform duration-150`}
                      loading="lazy"
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.visibility = 'hidden';
                      }}
                    />
                  )}

                  <span className="relative z-[1] truncate w-full text-center font-semibold text-[11px] leading-tight">
                    {primaryName}
                  </span>
                  {secondaryName && (
                    <span className="relative z-[1] truncate w-full text-center text-[9.5px] text-slate-500 leading-tight mt-0.5">
                      {secondaryName}
                    </span>
                  )}

                  {/* Bottom CS2 rarity bar */}
                  <div
                    className="absolute inset-x-0 bottom-0 h-[2.5px] opacity-85"
                    style={{ backgroundColor: rColor }}
                  />
                </button>
              );
            })}

            {visible.length === 0 && (
              <div className="col-span-full text-center text-xs text-slate-500 py-14">
                {t('picker.noResults')}
              </div>
            )}
          </div>

          {hasMore && (
            <div ref={sentinelRef} className="pt-1">
              <button
                type="button"
                onClick={() => setLimit((prev) => prev + pageSize)}
                className="w-full py-2 text-xs text-slate-400 bg-white/[0.03] hover:bg-white/[0.07] rounded-lg border border-white/[0.06] transition-colors"
              >
                {t('common.loadMore', { shown: visible.length, total: filtered.length })}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
