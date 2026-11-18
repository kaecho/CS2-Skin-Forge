import { useState, useMemo } from 'react';
import { Search, X, RotateCcw } from 'lucide-react';
import type { Team } from '../../types/loadout';
import { agentModels } from '../../data/skins';
import { useT } from '../../i18n';
import { useLoadoutStore, loadoutActions } from '../../store/loadoutStore';
import { matchesBilingualQuery, resolveItemName } from '../../utils/localization';

function splitAgentTitle(full: string): { character: string; faction: string } {
  const parts = full.split('|');
  if (parts.length >= 2) {
    return { character: parts[0].trim(), faction: parts.slice(1).join('|').trim() };
  }
  return { character: full, faction: '' };
}

export default function AgentView() {
  const { t, lang } = useT();
  const { loadout, activeTeam: team } = useLoadoutStore();
  const [search, setSearch] = useState('');

  const models = team === 'ct' ? agentModels.ct : agentModels.t;
  const currentIdx = team === 'ct' ? loadout.agentModelCt : loadout.agentModelT;

  const filtered = useMemo(() => {
    return models
      .map((model, index) => ({ model, index }))
      .filter(({ model }) => matchesBilingualQuery(model, search));
  }, [models, search]);

  const handleSelect = (index: number) => {
    const chosen = models[index];
    if (!chosen) return;
    loadoutActions.update(
      team === 'ct'
        ? { agentModelCt: index, agentModelPathCt: chosen.model }
        : { agentModelT: index, agentModelPathT: chosen.model },
    );
  };

  const clearTeamAgent = (side: Team) => {
    loadoutActions.update(
      side === 'ct'
        ? { agentModelCt: -1, agentModelPathCt: '' }
        : { agentModelT: -1, agentModelPathT: '' },
    );
  };

  const renderHero = (side: Team) => {
    const pool = side === 'ct' ? agentModels.ct : agentModels.t;
    const idx = side === 'ct' ? loadout.agentModelCt : loadout.agentModelT;
    const agent = idx >= 0 && idx < pool.length ? pool[idx] : undefined;
    const activeSide = team === side;
    const parsed = agent ? splitAgentTitle(resolveItemName(agent, lang)) : null;

    return (
      <div
        onClick={() => loadoutActions.setActiveTeam(side)}
        className={`forge-card relative p-3.5 flex items-center gap-3.5 cursor-pointer ${
          activeSide
            ? side === 'ct'
              ? 'ring-1 ring-sky-400/50 !border-sky-400/40'
              : 'ring-1 ring-orange-400/50 !border-orange-400/40'
            : 'opacity-80 hover:opacity-100'
        }`}
      >
        <div className="w-14 h-14 rounded-lg bg-black/35 border border-white/[0.06] flex items-center justify-center shrink-0 overflow-hidden">
          {agent?.image ? (
            <img src={agent.image} alt="" className="w-full h-full object-contain" />
          ) : (
            <span className="text-xs font-bold text-slate-500">{side.toUpperCase()}</span>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div
            className={`text-[10px] font-bold uppercase ${
              side === 'ct' ? 'text-sky-400' : 'text-orange-400'
            }`}
          >
            {side === 'ct' ? t('agent.ct') : t('agent.t')}
          </div>
          <div className="text-xs font-bold text-white truncate mt-0.5">
            {parsed ? parsed.character : t('preview.random')}
          </div>
          {parsed?.faction && (
            <div className="text-[11px] text-slate-400 truncate">{parsed.faction}</div>
          )}
        </div>
        {agent && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              clearTeamAgent(side);
            }}
            className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 transition-colors"
            title={t('agent.clearTeam', { team: side.toUpperCase() })}
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {renderHero('ct')}
        {renderHero('t')}
      </div>

      <div className="relative max-w-sm">
        <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('agent.search')}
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

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3">
        {filtered.map(({ model, index }) => {
          const isSelected = currentIdx === index;
          const rColor = model.rarityColor || '#4b69ff';
          const { character, faction } = splitAgentTitle(resolveItemName(model, lang));

          return (
            <button
              key={model.id}
              type="button"
              onClick={() => handleSelect(index)}
              className={`group forge-card forge-card-hover relative flex flex-col p-3 text-center overflow-hidden ${
                isSelected ? 'forge-card-selected' : ''
              }`}
            >
              <div
                className="absolute inset-x-4 top-2 h-16 rounded-full blur-2xl opacity-20 group-hover:opacity-35 pointer-events-none"
                style={{ backgroundColor: rColor }}
              />
              <img
                src={model.image}
                alt={character}
                className="relative z-[1] w-full h-24 object-contain mb-2 drop-shadow-[0_6px_12px_rgba(0,0,0,0.6)] group-hover:scale-105 transition-transform duration-150"
                loading="lazy"
              />
              <div className="relative z-[1] mt-auto">
                <div className="text-xs font-bold text-white truncate">{character}</div>
                {faction && (
                  <div className="text-[10.5px] text-slate-400 truncate mt-0.5">{faction}</div>
                )}
              </div>
              <div
                className="absolute inset-x-0 bottom-0 h-[2.5px]"
                style={{ backgroundColor: rColor }}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
