import { useState } from 'react';
import { RotateCcw, Edit3 } from 'lucide-react';
import type { Team } from '../../types/loadout';
import { gloves, getGloveTypeImage } from '../../data/skins';
import { useT } from '../../i18n';
import { useLoadoutStore, loadoutActions } from '../../store/loadoutStore';
import { getWearTier } from '../../utils/loadoutHelpers';
import { resolveItemName } from '../../utils/localization';
import GloveEditorModal from '../editors/GloveEditorModal';

export default function GloveView() {
  const { t, lang } = useT();
  const { loadout, activeTeam: team } = useLoadoutStore();
  const [editingGloveIdx, setEditingGloveIdx] = useState<number | null>(null);

  const indexKey = team === 'ct' ? 'gloveIndexCt' : 'gloveIndexT';
  const currentIndex = loadout[indexKey];

  const validPaintFor = (gloveIdx: number, paint: number): number => {
    const glove = gloves[gloveIdx];
    if (!glove || glove.paints.length === 0) return -1;
    return glove.paints.some((p) => p.id === paint) ? paint : glove.paints[0].id;
  };

  const handleGloveClick = (index: number) => {
    if (currentIndex !== index) {
      const glove = gloves[index];
      const curPaint = team === 'ct' ? loadout.glovePaintCt : loadout.glovePaintT;
      const newPaint = validPaintFor(index, curPaint);
      loadoutActions.update(
        team === 'ct'
          ? { gloveIndexCt: index, glovePaintCt: newPaint, gloveDefIndexCt: glove.defindex }
          : { gloveIndexT: index, glovePaintT: newPaint, gloveDefIndexT: glove.defindex },
      );
    }
    setEditingGloveIdx(index);
  };

  const clearTeamGloves = (targetTeam: Team) => {
    loadoutActions.update(
      targetTeam === 'ct'
        ? { gloveIndexCt: -1, glovePaintCt: -1, gloveDefIndexCt: 0 }
        : { gloveIndexT: -1, glovePaintT: -1, gloveDefIndexT: 0 },
    );
  };

  const renderTeamHero = (side: Team) => {
    const gIdx = side === 'ct' ? loadout.gloveIndexCt : loadout.gloveIndexT;
    const gPaint = side === 'ct' ? loadout.glovePaintCt : loadout.glovePaintT;
    const gWear = side === 'ct' ? loadout.gloveWearCt : loadout.gloveWearT;
    const glove = gIdx >= 0 && gIdx < gloves.length ? gloves[gIdx] : undefined;
    const paint =
      glove && gPaint >= 0 ? glove.paints.find((p) => p.id === gPaint) : undefined;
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
          {glove ? (
            <img
              src={paint?.image || getGloveTypeImage(glove.defindex, glove.codename)}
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
              {side === 'ct' ? t('glove.ct') : t('glove.t')}
            </span>
            {glove && (
              <span className="text-[10px] font-mono text-slate-400">
                {getWearTier(gWear).code}
              </span>
            )}
          </div>
          <div className="text-xs font-bold text-white truncate mt-0.5">
            {glove ? resolveItemName(glove, lang) : t('preview.random')}
          </div>
          <div className="text-[11px] text-amber-300/90 truncate">
            {paint ? resolveItemName(paint, lang) : t('glove.selectType')}
          </div>
        </div>

        {glove && (
          <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => {
                loadoutActions.setActiveTeam(side);
                setEditingGloveIdx(gIdx);
              }}
              className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 transition-colors"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => clearTeamGloves(side)}
              className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 transition-colors"
              title={t('glove.clearTeam', { team: side.toUpperCase() })}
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
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {renderTeamHero('ct')}
        {renderTeamHero('t')}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {gloves.map((glove, index) => {
          const isSelected = currentIndex === index;
          const isCt = loadout.gloveIndexCt === index;
          const isT = loadout.gloveIndexT === index;
          const activePaintId =
            team === 'ct' ? loadout.glovePaintCt : loadout.glovePaintT;
          const activePaint = isSelected
            ? glove.paints.find((p) => p.id === activePaintId)
            : undefined;

          return (
            <button
              key={glove.defindex}
              type="button"
              onClick={() => handleGloveClick(index)}
              className={`group forge-card forge-card-hover relative flex flex-col p-4 text-left overflow-hidden ${
                isSelected ? 'forge-card-selected' : ''
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-mono text-slate-500">
                  {t('glove.finishesCount', { n: glove.paints.length })}
                </span>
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

              <div className="h-24 flex items-center justify-center my-2">
                <img
                  src={activePaint?.image || getGloveTypeImage(glove.defindex, glove.codename)}
                  alt={glove.name}
                  className="max-h-24 w-full object-contain drop-shadow-[0_8px_14px_rgba(0,0,0,0.65)] group-hover:scale-105 transition-transform duration-150"
                  loading="lazy"
                />
              </div>

              <div className="mt-auto">
                <div className="text-xs font-bold text-white truncate">
                  ★ {resolveItemName(glove, lang)}
                </div>
                <div className="text-[11px] text-amber-300/90 truncate">
                  {activePaint ? resolveItemName(activePaint, lang) : t('glove.selectPaint')}
                </div>
              </div>

              <div className="absolute inset-x-0 bottom-0 h-[2.5px] bg-[#eb4b4b]/75" />
            </button>
          );
        })}
      </div>

      {editingGloveIdx !== null && (
        <GloveEditorModal
          gloveIndex={editingGloveIdx}
          onGloveIndexChange={setEditingGloveIdx}
          onClose={() => setEditingGloveIdx(null)}
        />
      )}
    </div>
  );
}
