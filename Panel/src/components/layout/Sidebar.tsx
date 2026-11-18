import {
  Crosshair,
  Swords,
  Hand,
  UserCheck,
  Disc3,
  Medal,
  FolderHeart,
  Shuffle,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { openUrl } from '@tauri-apps/plugin-opener';
import type { NavSection } from '../../types/loadout';
import type { PluginCheckResult } from '../../types/api';
import { useT, type I18nKey } from '../../i18n';
import { useAppVersion } from '../../hooks/useAppVersion';
import { useLoadoutStore, loadoutActions } from '../../store/loadoutStore';
import { getLoadoutStats } from '../../utils/loadoutHelpers';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  onOpenPresets: () => void;
  onOpenSettings: () => void;
  pluginCheck: PluginCheckResult | null;
}

const NAV_ITEMS: {
  id: NavSection;
  labelKey: I18nKey;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'weapons', labelKey: 'tab.weapons', Icon: Crosshair },
  { id: 'knives', labelKey: 'tab.knives', Icon: Swords },
  { id: 'gloves', labelKey: 'tab.gloves', Icon: Hand },
  { id: 'agents', labelKey: 'tab.agents', Icon: UserCheck },
  { id: 'music', labelKey: 'tab.music', Icon: Disc3 },
  { id: 'pins', labelKey: 'tab.pins', Icon: Medal },
];

export default function Sidebar({
  activeSection,
  onSelectSection,
  onOpenPresets,
  onOpenSettings,
  pluginCheck,
}: SidebarProps) {
  const { t } = useT();
  const version = useAppVersion();
  const { loadout, presets } = useLoadoutStore();
  const stats = getLoadoutStats(loadout);

  const pluginHealthy = Boolean(
    pluginCheck?.pathConfigured &&
      pluginCheck?.allPresent &&
      !pluginCheck?.versionMismatch &&
      pluginCheck?.counterstrikesharpInstalled,
  );

  const getBadge = (id: NavSection): React.ReactNode => {
    switch (id) {
      case 'weapons':
        return stats.ctWeapons > 0 || stats.tWeapons > 0 ? (
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.06] text-slate-300">
            {stats.ctWeapons}/{stats.tWeapons}
          </span>
        ) : null;
      case 'knives':
        return loadout.knifeIndexCt >= 0 || loadout.knifeIndexT >= 0 ? (
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
        ) : null;
      case 'gloves':
        return loadout.gloveIndexCt >= 0 || loadout.gloveIndexT >= 0 ? (
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
        ) : null;
      case 'agents':
        return loadout.agentModelCt >= 0 || loadout.agentModelT >= 0 ? (
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
        ) : null;
      case 'music':
        return loadout.musicKit > 0 ? (
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
        ) : null;
      case 'pins':
        return loadout.pinId > 0 ? (
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
        ) : null;
    }
  };

  return (
    <aside className="w-56 shrink-0 bg-[#0a0d14]/95 border-r border-white/[0.065] flex flex-col justify-between select-none">
      {/* Top Brand + Nav */}
      <div>
        <div
          className="px-4 py-4 border-b border-white/[0.06] flex items-center gap-3"
          data-tauri-drag-region
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 via-amber-500 to-orange-600 flex items-center justify-center shadow-[0_4px_16px_rgba(245,158,11,0.3)] shrink-0">
            <Crosshair className="w-5 h-5 text-slate-950 stroke-[2.5]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-extrabold text-white tracking-tight truncate">
                Skin Forge
              </span>
              {version && (
                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  v{version}
                </span>
              )}
            </div>
            <p className="text-[10.5px] text-slate-500 truncate">{t('app.subtitle')}</p>
          </div>
        </div>

        <nav className="p-2.5 space-y-1">
          {NAV_ITEMS.map(({ id, labelKey, Icon }) => {
            const active = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectSection(id)}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-all duration-150 ${
                  active
                    ? 'bg-gradient-to-r from-amber-500/20 to-amber-500/[0.04] text-amber-300 border border-amber-400/35 shadow-[0_2px_12px_rgba(245,158,11,0.1)]'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04] border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-amber-400' : ''}`} />
                  <span className="truncate">{t(labelKey)}</span>
                </span>
                {getBadge(id)}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Controls & Plugin Status */}
      <div className="p-3 space-y-2.5 border-t border-white/[0.06]">
        {/* Presets Manager Button */}
        <button
          type="button"
          onClick={onOpenPresets}
          className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-semibold text-slate-200 transition-colors"
        >
          <span className="flex items-center gap-2 truncate">
            <FolderHeart className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="truncate">{t('presets.title')}</span>
          </span>
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/40 text-slate-400">
            {presets.length}
          </span>
        </button>

        {/* Explicit Randomize-Unset Switch */}
        <div
          onClick={() => loadoutActions.update({ useRandom: !loadout.useRandom })}
          title={t('toolbar.randomFillHint')}
          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/[0.025] hover:bg-white/[0.05] border border-white/[0.06] cursor-pointer transition-colors"
        >
          <span className="flex items-center gap-2 text-[11px] font-medium text-slate-300 truncate">
            <Shuffle className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="truncate">{t('toolbar.randomFill')}</span>
          </span>
          <div
            className={`w-7 h-4 rounded-full p-0.5 transition-colors shrink-0 ${
              loadout.useRandom ? 'bg-amber-500' : 'bg-slate-700'
            }`}
          >
            <div
              className={`w-3 h-3 rounded-full bg-white transition-transform ${
                loadout.useRandom ? 'translate-x-3' : 'translate-x-0'
              }`}
            />
          </div>
        </div>

        {/* Plugin Health Status Pill */}
        <button
          type="button"
          onClick={onOpenSettings}
          className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl border text-left transition-colors ${
            pluginHealthy
              ? 'bg-emerald-500/[0.07] border-emerald-500/25 text-emerald-300 hover:bg-emerald-500/[0.12]'
              : 'bg-amber-500/[0.09] border-amber-500/30 text-amber-300 hover:bg-amber-500/[0.15]'
          }`}
        >
          {pluginHealthy ? (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          )}
          <span className="text-[11px] font-semibold truncate flex-1">
            {pluginHealthy ? t('plugin.ready') : t('plugin.needsSetup')}
          </span>
          <span className="text-[9.5px] font-mono opacity-75">{t('app.vacSafe')}</span>
        </button>

        <button
          type="button"
          onClick={() => openUrl('https://github.com/kaecho/CS2-Skin-Forge')}
          className="w-full text-center text-[10px] text-slate-500 hover:text-slate-300 transition-colors truncate"
        >
          {t('app.openSourceNotice')}
        </button>
      </div>
    </aside>
  );
}
