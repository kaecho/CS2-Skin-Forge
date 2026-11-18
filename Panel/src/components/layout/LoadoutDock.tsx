import { Sparkles, Link2, Award, Tag, Music, Medal } from 'lucide-react';
import type { NavSection } from '../../types/loadout';
import { knives, getKnifeImageUrl } from '../../data/knives';
import { knifeSkinsByType } from '../../data/knifeSkins';
import { gloves, getGloveTypeImage, agentModels, musicKits } from '../../data/skins';
import { useCollectiblesCatalog } from '../../hooks/useAsyncCatalog';
import { useT } from '../../i18n';
import { useLoadoutStore } from '../../store/loadoutStore';
import { getLoadoutStats } from '../../utils/loadoutHelpers';
import { resolveItemName } from '../../utils/localization';

interface LoadoutDockProps {
  onNavigate: (section: NavSection) => void;
}

export default function LoadoutDock({ onNavigate }: LoadoutDockProps) {
  const { t, lang } = useT();
  const { loadout } = useLoadoutStore();
  const { collectibles } = useCollectiblesCatalog(loadout.pinId > 0);
  const stats = getLoadoutStats(loadout);

  const knifeCt = loadout.knifeIndexCt >= 0 ? knives[loadout.knifeIndexCt] : undefined;
  const knifeSkinCt =
    knifeCt && loadout.knifePaintCt >= 0
      ? knifeSkinsByType[knifeCt.defindex]?.find((s) => s.id === loadout.knifePaintCt)
      : undefined;

  const knifeT = loadout.knifeIndexT >= 0 ? knives[loadout.knifeIndexT] : undefined;
  const knifeSkinT =
    knifeT && loadout.knifePaintT >= 0
      ? knifeSkinsByType[knifeT.defindex]?.find((s) => s.id === loadout.knifePaintT)
      : undefined;

  const gloveCt = loadout.gloveIndexCt >= 0 ? gloves[loadout.gloveIndexCt] : undefined;
  const glovePaintCt =
    gloveCt && loadout.glovePaintCt >= 0
      ? gloveCt.paints.find((p) => p.id === loadout.glovePaintCt)
      : undefined;

  const gloveT = loadout.gloveIndexT >= 0 ? gloves[loadout.gloveIndexT] : undefined;
  const glovePaintT =
    gloveT && loadout.glovePaintT >= 0
      ? gloveT.paints.find((p) => p.id === loadout.glovePaintT)
      : undefined;

  const agentCt =
    loadout.agentModelCt >= 0 ? agentModels.ct[loadout.agentModelCt] : undefined;
  const agentT =
    loadout.agentModelT >= 0 ? agentModels.t[loadout.agentModelT] : undefined;

  const musicKit = musicKits.find((k) => k.id === loadout.musicKit);
  const pin = collectibles.find((c) => c.id === loadout.pinId);

  const ctPct = Math.round((stats.ctWeapons / stats.totalWeapons) * 100);
  const tPct = Math.round((stats.tWeapons / stats.totalWeapons) * 100);

  return (
    <aside className="w-72 shrink-0 border-l border-white/[0.065] bg-[#0a0d14]/85 overflow-y-auto p-3.5 space-y-3.5 hidden lg:block">
      <div className="flex items-center justify-between">
        <h3 className="section-label">{t('preview.title')}</h3>
        <span
          className={`badge-pill ${
            loadout.useRandom
              ? '!text-amber-300 !border-amber-500/30 !bg-amber-500/10'
              : '!text-sky-300 !border-sky-500/30 !bg-sky-500/10'
          }`}
        >
          {loadout.useRandom ? t('preview.random') : t('preview.custom')}
        </span>
      </div>

      {/* Weapon Completion Progress */}
      <button
        type="button"
        onClick={() => onNavigate('weapons')}
        className="w-full text-left p-3 rounded-xl bg-[#121620] hover:bg-[#171c28] border border-white/[0.065] space-y-2 transition-colors"
      >
        <div className="flex items-center justify-between text-xs font-bold text-white">
          <span>{t('preview.weapons')}</span>
          <span className="text-[10px] font-mono text-slate-400">
            CT {stats.ctWeapons}/{stats.totalWeapons} · T {stats.tWeapons}/{stats.totalWeapons}
          </span>
        </div>
        <div className="space-y-1.5">
          <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
            <div style={{ width: `${ctPct}%` }} className="h-full bg-sky-400 transition-all" />
          </div>
          <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
            <div style={{ width: `${tPct}%` }} className="h-full bg-orange-400 transition-all" />
          </div>
        </div>
      </button>

      {/* Knives Visual Summary */}
      <div className="space-y-1.5">
        <div className="section-label px-0.5">{t('preview.knife')}</div>
        <div className="grid grid-cols-2 gap-2">
          {[
            { side: 'CT', color: 'text-sky-400', knife: knifeCt, skin: knifeSkinCt },
            { side: 'T', color: 'text-orange-400', knife: knifeT, skin: knifeSkinT },
          ].map(({ side, color, knife, skin }) => (
            <button
              key={side}
              type="button"
              onClick={() => onNavigate('knives')}
              className="p-2.5 rounded-xl bg-[#121620] hover:bg-[#171c28] border border-white/[0.065] text-left transition-colors"
            >
              <div className={`text-[9.5px] font-bold ${color}`}>{side}</div>
              <div className="h-11 flex items-center justify-center my-1">
                {knife ? (
                  <img
                    src={skin?.image || getKnifeImageUrl(knife.defindex)}
                    alt=""
                    className="max-h-11 w-full object-contain"
                  />
                ) : (
                  <span className="text-xs text-slate-600">★</span>
                )}
              </div>
              <div className="text-[11px] font-semibold text-white truncate">
                {knife ? resolveItemName(knife, lang) : t('preview.random')}
              </div>
              <div className="text-[10px] text-amber-300/85 truncate">
                {skin ? resolveItemName(skin, lang) : ''}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Gloves Visual Summary */}
      <div className="space-y-1.5">
        <div className="section-label px-0.5">{t('preview.gloves')}</div>
        <div className="grid grid-cols-2 gap-2">
          {[
            { side: 'CT', color: 'text-sky-400', glove: gloveCt, paint: glovePaintCt },
            { side: 'T', color: 'text-orange-400', glove: gloveT, paint: glovePaintT },
          ].map(({ side, color, glove, paint }) => (
            <button
              key={side}
              type="button"
              onClick={() => onNavigate('gloves')}
              className="p-2.5 rounded-xl bg-[#121620] hover:bg-[#171c28] border border-white/[0.065] text-left transition-colors"
            >
              <div className={`text-[9.5px] font-bold ${color}`}>{side}</div>
              <div className="h-11 flex items-center justify-center my-1">
                {glove ? (
                  <img
                    src={paint?.image || getGloveTypeImage(glove.defindex, glove.codename)}
                    alt=""
                    className="max-h-11 w-full object-contain"
                  />
                ) : (
                  <span className="text-xs text-slate-600">★</span>
                )}
              </div>
              <div className="text-[11px] font-semibold text-white truncate">
                {glove ? resolveItemName(glove, lang) : t('preview.random')}
              </div>
              <div className="text-[10px] text-amber-300/85 truncate">
                {paint ? resolveItemName(paint, lang) : ''}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Agents Summary */}
      <div className="space-y-1.5">
        <div className="section-label px-0.5">{t('agent.title')}</div>
        <div className="grid grid-cols-2 gap-2">
          {[
            { side: 'CT', color: 'text-sky-400', agent: agentCt },
            { side: 'T', color: 'text-orange-400', agent: agentT },
          ].map(({ side, color, agent }) => (
            <button
              key={side}
              type="button"
              onClick={() => onNavigate('agents')}
              className="p-2.5 rounded-xl bg-[#121620] hover:bg-[#171c28] border border-white/[0.065] text-left transition-colors"
            >
              <div className={`text-[9.5px] font-bold ${color}`}>{side}</div>
              <div className="h-11 flex items-center justify-center my-1">
                {agent?.image ? (
                  <img src={agent.image} alt="" className="max-h-11 w-full object-contain" />
                ) : (
                  <span className="text-[11px] text-slate-600">{side}</span>
                )}
              </div>
              <div className="text-[11px] font-semibold text-white truncate">
                {agent ? resolveItemName(agent, lang).split('|')[0].trim() : t('preview.random')}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Music Kit & Pin */}
      <div className="space-y-2">
        <button
          type="button"
          onClick={() => onNavigate('music')}
          className="w-full flex items-center gap-2.5 p-2.5 rounded-xl bg-[#121620] hover:bg-[#171c28] border border-white/[0.065] text-left transition-colors"
        >
          <div className="w-9 h-9 rounded-lg bg-black/40 flex items-center justify-center shrink-0 p-1">
            {musicKit?.image ? (
              <img src={musicKit.image} alt="" className="w-full h-full object-contain" />
            ) : (
              <Music className="w-4 h-4 text-slate-500" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] text-slate-500">{t('preview.music')}</div>
            <div className="text-[11px] font-semibold text-white truncate">
              {musicKit ? resolveItemName(musicKit, lang) : t('preview.random')}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('pins')}
          className="w-full flex items-center gap-2.5 p-2.5 rounded-xl bg-[#121620] hover:bg-[#171c28] border border-white/[0.065] text-left transition-colors"
        >
          <div className="w-9 h-9 rounded-lg bg-black/40 flex items-center justify-center shrink-0 p-1">
            {pin?.image ? (
              <img src={pin.image} alt="" className="w-full h-full object-contain" />
            ) : (
              <Medal className="w-4 h-4 text-slate-500" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] text-slate-500">{t('preview.pin')}</div>
            <div className="text-[11px] font-semibold text-white truncate">
              {pin ? resolveItemName(pin, lang) : t('preview.notSelected')}
            </div>
          </div>
        </button>
      </div>

      {/* Attachments Counter Footer */}
      <div className="p-2.5 rounded-xl bg-black/25 border border-white/[0.05] grid grid-cols-2 gap-2 text-[11px] text-slate-400">
        <div className="flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-purple-400" />
          <span>{stats.stickersCount}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Link2 className="w-3.5 h-3.5 text-amber-400" />
          <span>{stats.charmsCount}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Award className="w-3.5 h-3.5 text-orange-400" />
          <span>{stats.statTrakCount} ST™</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Tag className="w-3.5 h-3.5 text-sky-400" />
          <span>{stats.nametagsCount}</span>
        </div>
      </div>
    </aside>
  );
}
