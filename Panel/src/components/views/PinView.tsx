import { useState, useMemo } from 'react';
import { Medal, RotateCcw } from 'lucide-react';
import { collectibleCategories } from '../../data/collectibles';
import { useCollectiblesCatalog } from '../../hooks/useAsyncCatalog';
import { useT, type I18nKey } from '../../i18n';
import { useLoadoutStore, loadoutActions } from '../../store/loadoutStore';
import { resolveItemName } from '../../utils/localization';
import PickerGrid from '../ui/PickerGrid';

export default function PinView() {
  const { t, lang } = useT();
  const { loadout } = useLoadoutStore();
  const { collectibles, loading } = useCollectiblesCatalog(true);
  const [category, setCategory] = useState<string>('All');

  const selectedPin = useMemo(
    () => collectibles.find((c) => c.id === loadout.pinId),
    [collectibles, loadout.pinId],
  );

  const filteredItems = useMemo(() => {
    if (category === 'All') return collectibles;
    return collectibles.filter((c) => c.category === category);
  }, [collectibles, category]);

  return (
    <div className="space-y-4">
      {/* Equipped Collectible Banner */}
      <div className="forge-card p-3.5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-14 h-14 rounded-lg bg-black/35 border border-white/[0.06] flex items-center justify-center shrink-0 overflow-hidden p-1.5">
            {selectedPin?.image ? (
              <img src={selectedPin.image} alt="" className="w-full h-full object-contain" />
            ) : (
              <Medal className="w-6 h-6 text-amber-400/70" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
              {t('pin.title')}
            </div>
            <div className="text-xs font-bold text-white truncate mt-0.5">
              {selectedPin ? resolveItemName(selectedPin, lang) : t('pin.none')}
            </div>
          </div>
        </div>

        {loadout.pinId > 0 && (
          <button
            type="button"
            onClick={() => loadoutActions.update({ pinId: -1 })}
            className="btn-secondary !py-1.5 shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t('common.clear')}</span>
          </button>
        )}
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-1.5">
        {collectibleCategories.map((cat) => {
          const active = category === cat;
          const labelKey = `pin.cat.${cat}` as I18nKey;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                active
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.08] border border-white/[0.07]'
              }`}
            >
              {t(labelKey)}
            </button>
          );
        })}
      </div>

      <PickerGrid
        items={filteredItems}
        selectedId={loadout.pinId > 0 ? loadout.pinId : null}
        onSelect={(id) => loadoutActions.update({ pinId: id })}
        onClear={() => loadoutActions.update({ pinId: -1 })}
        clearLabel={t('pin.none')}
        searchPlaceholder={t('pin.search')}
        tile="sm"
        pageSize={140}
        showRarityFilter={true}
        loading={loading}
      />
    </div>
  );
}
