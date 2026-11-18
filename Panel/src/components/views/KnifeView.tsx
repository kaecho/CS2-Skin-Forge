import { useState } from 'react';
import { RotateCcw, Edit3 } from 'lucide-react';
import type { Team } from '../../types/loadout';
import { knives, getKnifeImageUrl } from '../../data/knives';
import { knifeSkinsByType } from '../../data/knifeSkins';
import { useT } from '../../i18n';
import { useLoadoutStore, loadoutActions } from '../../store/loadoutStore';
import { getWearTier } from '../../utils/loadoutHelpers';
import { resolveItemName } from '../../utils/localization';
import KnifeEditorModal from '../editors/KnifeEditorModal';

export default function KnifeView() {
  const { t, lang } = useT();
  const { loadout, activeTeam: team } = useLoadoutStore();
  const [editingKnifeIdx, setEditingKnifeIdx] = useState<number | null>(null);

  const indexKey = team === 'ct' ? 'knifeIndexCt' : 'knifeIndexT';
  const paintKey = team === 'ct' ? 'knifePaintCt' : 'knifePaintT';
  const currentIndex = loadout[indexKey];

  const handleKnifeClick = (index: number) => {
    if (currentIndex !== index) {
      const curPaint = loadout[paintKey];
      const newDefindex = knives[index].defindex;
      const paintStillValid =
        curPaint >= 0 && (knifeSkinsByType[newDefindex] ?? []).some((s) => s.id === curPaint);
      loadoutActions.update({
        [indexKey]: index,
        [paintKey]: paintStillValid ? curPaint : -1,
      });
    }
    setEditingKnifeIdx(index);
  };

  const clearTeamKnife = (targetTeam: Team) => {
    loadoutActions.update(
      targetTeam === 'ct'
        ? { knifeIndexCt: -1, knifePaintCt: -1 }
        : { knifeIndexT: -1, knifePaintT: -1 },
    );
  };

  const renderTeamHero = (side: Team) => {
    const kIdx = side === 'ct' ? loadout.knifeIndexCt : loadout.knifeIndexT;
    const kPaint = side === 'ct' ? loadout.knifePaintCt : loadout.knifePaintT;
    const kWear = side === 'ct' ? loadout.knifeWearCt : loadout.knifeWearT;
    const knife = kIdx >= 0 && kIdx < knives.length ? knives[kIdx] : undefined;
    const skin =
      knife && kPaint >= 0
        ? knifeSkinsByType[knife.defindex]?.find((s) => s.id === kPaint)
        : undefined;
    const activeSide = team === side;

    return (
      <div
        onClick={() => loadoutActions.setActiveTeam(side)}
        className={`forge-card relative p-3.5 flex items-center gap-3.5 cursor-pointer overflow-hidden ${
          activeSide
            ? side === 'ct'
              ? 'ring-1 ring-sky-400/50 !border-sky-400/40'
              : 'ring-1 ring-orange-400/50 !border-orange-400/40'
            : 'opacity-80 hover:opacity-100'
        }`}
      >
        <div className="w-20 h-14 flex items-center justify-center shrink-0 bg-black/30 rounded-lg border border-white/[0.06] p-1.5">
          {knife ? (
            <img
              src={skin?.image || getKnifeImageUrl(knife.defindex)}
              alt=""
              className="w-full h-full object-contain drop-shadow"
            />
          ) : (
            <span className="text-lg font-bold text-slate-600">★</span>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <span
              className={`text-[10px] font-bold uppercase ${
                side === 'ct' ? 'text-sky-400' : 'text-orange-400'
              }`}
            >
              {side === 'ct' ? t('knife.ct') : t('knife.t')}
            </span>
            {knife && (
              <span className="text-[10px] font-mono text-slate-400">
                {getWearTier(kWear).code}
              </span>
            )}
          </div>
          <div className="text-xs font-bold text-white truncate mt-0.5">
            {knife ? resolveItemName(knife, lang) : t('preview.random')}
          </div>
          <div className="text-[11px] text-amber-300/90 truncate">
            {skin ? resolveItemName(skin, lang) : knife ? t('preview.random') : t('knife.selectType')}
          </div>
        </div>

        {knife && (
          <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => {
                loadoutActions.setActiveTeam(side);
                setEditingKnifeIdx(kIdx);
              }}
              className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 transition-colors"
              title={t('common.change')}
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => clearTeamKnife(side)}
              className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 transition-colors"
              title={t('knife.clearTeam', { team: side.toUpperCase() })}
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Dual-Team Knife Showcase */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {renderTeamHero('ct')}
        {renderTeamHero('t')}
      </div>

      {/* 20 Knife Models Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3">
        {knives.map((knife, index) => {
          const isSelected = currentIndex === index;
          const isCt = loadout.knifeIndexCt === index;
          const isT = loadout.knifeIndexT === index;
          const activePaint = isSelected ? loadout[paintKey] : -1;
          const skin =
            activePaint >= 0
              ? knifeSkinsByType[knife.defindex]?.find((s) => s.id === activePaint)
              : undefined;
          const skinCount = knifeSkinsByType[knife.defindex]?.length ?? 0;

          return (
            <button
              key={knife.defindex}
              type="button"
              onClick={() => handleKnifeClick(index)}
              className={`group forge-card forge-card-hover relative flex flex-col p-3 text-left overflow-hidden ${
                isSelected ? 'forge-card-selected' : ''
              }`}
            >
              <div className="flex items-center justify-between mb-1 min-h-[16px]">
                <span className="text-[10px] font-mono text-slate-500">{skinCount}</span>
                <div className="flex gap-1">
                  {isCt && (
                    <span className="px-1 rounded text-[9px] font-bold bg-sky-500/20 text-sky-300 border border-sky-400/30">
                      CT
                    </span>
                  )}
                  {isT && (
                    <span className="px-1 rounded text-[9px] font-bold bg-orange-500/20 text-orange-300 border border-orange-400/30">
                      T
                    </span>
                  )}
                </div>
              </div>

              <div className="h-20 flex items-center justify-center my-1">
                <img
                  src={skin?.image || getKnifeImageUrl(knife.defindex)}
                  alt={knife.name}
                  className="max-h-20 w-full object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.6)] group-hover:scale-105 transition-transform duration-150"
                  loading="lazy"
                />
              </div>

              <div className="mt-auto pt-1">
                <div className="text-xs font-bold text-white truncate">
                  ★ {resolveItemName(knife, lang)}
                </div>
                <div className="text-[11px] text-amber-300/90 truncate">
                  {skin ? resolveItemName(skin, lang) : t('knife.selectPaint')}
                </div>
              </div>

              <div className="absolute inset-x-0 bottom-0 h-[2px] bg-[#eb4b4b]/70" />
            </button>
          );
        })}
      </div>

      {editingKnifeIdx !== null && (
        <KnifeEditorModal
          knifeIndex={editingKnifeIdx}
          onKnifeIndexChange={setEditingKnifeIdx}
          onClose={() => setEditingKnifeIdx(null)}
        />
      )}
    </div>
  );
}
