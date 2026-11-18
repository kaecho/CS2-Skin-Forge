import {
  Dices,
  RotateCcw,
  Zap,
  Check,
  ArrowRightLeft,
  PanelRight,
  HelpCircle,
  Settings,
} from 'lucide-react';
import type { NavSection } from '../../types/loadout';
import { useT, type I18nKey } from '../../i18n';
import { useLoadoutStore, loadoutActions } from '../../store/loadoutStore';
import { pushToast } from '../../store/toastStore';
import TeamSwitch from '../ui/TeamSwitch';

interface TopBarProps {
  activeSection: NavSection;
  showInspector: boolean;
  onToggleInspector: () => void;
  onApply: () => void;
  onReset: () => void;
  onToggleAutoApply: () => void;
  onOpenSettings: () => void;
  onOpenAbout: () => void;
}

const SECTION_TITLE_KEYS: Record<NavSection, I18nKey> = {
  weapons: 'weapon.title',
  knives: 'knife.title',
  gloves: 'glove.title',
  agents: 'agent.title',
  music: 'music.title',
  pins: 'pin.title',
};

export default function TopBar({
  activeSection,
  showInspector,
  onToggleInspector,
  onApply,
  onReset,
  onToggleAutoApply,
  onOpenSettings,
  onOpenAbout,
}: TopBarProps) {
  const { t } = useT();
  const { activeTeam, isDirty, isSaving, autoApply } = useLoadoutStore();

  const showTeamControls =
    activeSection === 'weapons' ||
    activeSection === 'knives' ||
    activeSection === 'gloves' ||
    activeSection === 'agents';

  const handleSyncTeam = () => {
    const from = activeTeam.toUpperCase();
    const to = activeTeam === 'ct' ? 'T' : 'CT';
    loadoutActions.syncTeam(activeTeam);
    pushToast(t('status.teamCopied', { from, to }), 'info');
  };

  const handleRollRandom = () => {
    loadoutActions.rollRandomAll();
    pushToast(t('status.randomized'), 'info');
  };

  return (
    <header
      className="h-14 shrink-0 px-5 border-b border-white/[0.065] bg-[#0a0d14]/85 backdrop-blur-md flex items-center justify-between gap-3"
      data-tauri-drag-region
    >
      {/* Left: Section Title + Team Switch */}
      <div className="flex items-center gap-3.5 min-w-0">
        <h2 className="text-sm font-extrabold text-white tracking-tight truncate">
          {t(SECTION_TITLE_KEYS[activeSection])}
        </h2>

        {showTeamControls && (
          <div className="flex items-center gap-1.5">
            <TeamSwitch
              size="sm"
              team={activeTeam}
              onChange={loadoutActions.setActiveTeam}
              ctLabel={t('team.ct')}
              tLabel={t('team.t')}
            />
            <button
              type="button"
              onClick={handleSyncTeam}
              className="btn-ghost !px-2 !py-1 !text-[11px] hidden md:inline-flex"
              title={activeTeam === 'ct' ? t('toolbar.copyCtToT') : t('toolbar.copyTToCt')}
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
              <span>{activeTeam === 'ct' ? t('toolbar.copyCtToT') : t('toolbar.copyTToCt')}</span>
            </button>
          </div>
        )}
      </div>

      {/* Right: Studio Action Bar */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={handleRollRandom}
          className="btn-secondary !py-1.5 !px-2.5"
          title={t('toolbar.randomizeHint')}
        >
          <Dices className="w-3.5 h-3.5 text-amber-400" />
          <span className="hidden sm:inline">{t('toolbar.randomize')}</span>
        </button>

        <button
          type="button"
          onClick={onReset}
          className="btn-secondary !py-1.5 !px-2.5"
          title={t('btn.reset')}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">{t('btn.reset')}</span>
        </button>

        <button
          type="button"
          onClick={onToggleAutoApply}
          title={t('toolbar.autoApplyHint')}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
            autoApply
              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/40'
              : 'bg-white/[0.04] text-slate-400 hover:text-white border-white/[0.08]'
          }`}
        >
          <Zap className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">{t('toolbar.autoApply')}</span>
        </button>

        <button
          type="button"
          onClick={onApply}
          disabled={isSaving}
          className="btn-primary !py-1.5 !px-3.5 relative"
          title="Ctrl+S"
        >
          <Check className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>{t('btn.apply')}</span>
          {isDirty && (
            <span
              className="w-2 h-2 rounded-full bg-rose-500 ring-2 ring-slate-950 animate-pulse"
              title={t('toolbar.unsaved')}
            />
          )}
        </button>

        <div className="w-px h-5 bg-white/[0.08] mx-0.5" />

        <button
          type="button"
          onClick={onToggleInspector}
          className={`p-1.5 rounded-lg transition-colors ${
            showInspector
              ? 'bg-white/[0.1] text-white'
              : 'text-slate-400 hover:text-white hover:bg-white/[0.06]'
          }`}
          title={t('toolbar.inspector')}
        >
          <PanelRight className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onOpenAbout}
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors"
          title={t('about.title')}
        >
          <HelpCircle className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors"
          title={t('settings.title')}
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
