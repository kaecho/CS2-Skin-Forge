import { useState, useMemo } from 'react';
import { Search, X, Music, RotateCcw } from 'lucide-react';
import { musicKits } from '../../data/skins';
import { useT } from '../../i18n';
import { useLoadoutStore, loadoutActions } from '../../store/loadoutStore';
import { matchesBilingualQuery, resolveItemName } from '../../utils/localization';

function splitMusicLabel(raw: string): { artist: string; track: string } {
  for (const sep of [' - ', '，', ', ']) {
    const idx = raw.indexOf(sep);
    if (idx > 0) {
      return {
        artist: raw.slice(0, idx).trim(),
        track: raw.slice(idx + sep.length).trim(),
      };
    }
  }
  return { artist: '', track: raw };
}

export default function MusicKitView() {
  const { t, lang } = useT();
  const { loadout } = useLoadoutStore();
  const [search, setSearch] = useState('');

  const selectedKit = musicKits.find((k) => k.id === loadout.musicKit);

  const filtered = useMemo(
    () => musicKits.filter((kit) => matchesBilingualQuery(kit, search)),
    [search],
  );

  return (
    <div className="space-y-4">
      {/* Equipped Music Kit Banner */}
      <div className="forge-card p-3.5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-14 h-14 rounded-lg bg-black/35 border border-white/[0.06] flex items-center justify-center shrink-0 overflow-hidden">
            {selectedKit?.image ? (
              <img src={selectedKit.image} alt="" className="w-full h-full object-contain" />
            ) : (
              <Music className="w-6 h-6 text-amber-400/70" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
              {t('music.title')}
            </div>
            <div className="text-xs font-bold text-white truncate mt-0.5">
              {selectedKit ? resolveItemName(selectedKit, lang) : t('preview.random')}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="relative w-52 sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('music.search')}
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

          {selectedKit && (
            <button
              type="button"
              onClick={() => loadoutActions.update({ musicKit: -1 })}
              className="btn-secondary !py-1.5"
              title={t('music.clear')}
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Music Kit Gallery */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
        {filtered.map((kit) => {
          const isSelected = loadout.musicKit === kit.id;
          const label = resolveItemName(kit, lang);
          const { artist, track } = splitMusicLabel(label);

          return (
            <button
              key={kit.id}
              type="button"
              onClick={() => loadoutActions.update({ musicKit: kit.id })}
              className={`group forge-card forge-card-hover flex items-center gap-3 p-2.5 text-left ${
                isSelected ? 'forge-card-selected' : ''
              }`}
            >
              <div className="w-12 h-12 rounded-lg bg-black/35 border border-white/[0.06] flex items-center justify-center shrink-0 overflow-hidden p-1">
                <img
                  src={kit.image}
                  alt={label}
                  className="w-full h-full object-contain group-hover:scale-105 transition-transform"
                  loading="lazy"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-white truncate">{track}</div>
                {artist && (
                  <div className="text-[11px] text-slate-400 truncate mt-0.5">{artist}</div>
                )}
              </div>
              <span className="text-[9.5px] font-mono text-slate-600 shrink-0">#{kit.id}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
