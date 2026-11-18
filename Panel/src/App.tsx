import { useState, useEffect, useCallback } from 'react';
import { AlertTriangle, DownloadCloud, RefreshCw } from 'lucide-react';
import type { NavSection } from './types/loadout';
import type { AppConfig, PluginCheckResult } from './types/api';
import { tauriApi } from './services/tauriApi';
import { setLanguage, useT } from './i18n';
import { useLoadoutStore, loadoutActions } from './store/loadoutStore';
import { pushToast } from './store/toastStore';
import Sidebar from './components/layout/Sidebar';
import TopBar from './components/layout/TopBar';
import UpdateBanner from './components/layout/UpdateBanner';
import LoadoutDock from './components/layout/LoadoutDock';
import WeaponView from './components/views/WeaponView';
import KnifeView from './components/views/KnifeView';
import GloveView from './components/views/GloveView';
import AgentView from './components/views/AgentView';
import MusicKitView from './components/views/MusicKitView';
import PinView from './components/views/PinView';
import SettingsModal from './components/dialogs/SettingsModal';
import PresetsModal from './components/dialogs/PresetsModal';
import AboutModal from './components/dialogs/AboutModal';
import TutorialModal from './components/dialogs/TutorialModal';
import DisclaimerModal from './components/dialogs/DisclaimerModal';
import Modal from './components/ui/Modal';
import ToastContainer from './components/ui/ToastContainer';

const TUTORIAL_SEEN_KEY = 'cs2skinmod.tutorial.seen';

export default function App() {
  const { t, lang } = useT();
  const { autoApply } = useLoadoutStore();

  const [activeSection, setActiveSection] = useState<NavSection>('weapons');
  const [showInspector, setShowInspector] = useState(true);
  const [config, setConfig] = useState<AppConfig>({
    language: null,
    cs2Path: null,
    autoApply: false,
  });
  const [pluginCheck, setPluginCheck] = useState<PluginCheckResult | null>(null);

  const [showSettings, setShowSettings] = useState(false);
  const [showPresets, setShowPresets] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [showPluginPrompt, setShowPluginPrompt] = useState(false);
  const [deployingPrompt, setDeployingPrompt] = useState(false);

  const refreshPluginCheck = useCallback(async (): Promise<PluginCheckResult | null> => {
    try {
      const check = await tauriApi.checkPluginFiles();
      setPluginCheck(check);
      return check;
    } catch {
      return null;
    }
  }, []);

  // Bootstrap config, CS2 auto-detect, saved loadout, presets, and plugin health
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        let cfg = await tauriApi.getConfig();
        if (cfg.language) {
          setLanguage(cfg.language);
        }

        if (!cfg.cs2Path) {
          try {
            const detected = await tauriApi.detectCs2Path();
            if (detected.selected && detected.valid) {
              cfg = { ...cfg, cs2Path: detected.selected };
              await tauriApi.saveConfig(cfg);
            }
          } catch {
            /* ignore silent startup detection failures */
          }
        }

        const [savedLoadout, presets, check] = await Promise.all([
          tauriApi.loadLoadout(0).catch(() => null),
          tauriApi.getPresets().catch(() => []),
          tauriApi.checkPluginFiles().catch(() => null),
        ]);

        if (!mounted) return;

        setConfig(cfg);
        loadoutActions.hydrate(savedLoadout, presets, Boolean(cfg.autoApply));
        setPluginCheck(check);

        if (
          check?.pathConfigured &&
          (!check.allPresent || check.versionMismatch || !check.counterstrikesharpInstalled)
        ) {
          setShowPluginPrompt(true);
        }
      } catch (err) {
        console.error('Initialization failed:', err);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const handleApply = useCallback(async () => {
    if (!config.cs2Path) {
      pushToast(t('status.pathNotConfigured'), 'warning');
      setShowSettings(true);
      return;
    }
    const ok = await loadoutActions.applyToGame();
    if (ok) {
      pushToast(t('status.applied'), 'success');
    } else {
      pushToast(t('status.error'), 'error');
    }
  }, [config.cs2Path, t]);

  const handleReset = useCallback(() => {
    loadoutActions.resetToDefault(false);
    pushToast(t('status.reset'), 'info');
  }, [t]);

  const handleToggleAutoApply = useCallback(async () => {
    const next = !autoApply;
    loadoutActions.setAutoApply(next);
    const updatedCfg: AppConfig = { ...config, language: lang, autoApply: next };
    setConfig(updatedCfg);
    try {
      await tauriApi.saveConfig(updatedCfg);
    } catch {
      /* ignore */
    }
  }, [autoApply, config, lang]);

  // Global Ctrl+S / Cmd+S shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void handleApply();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleApply]);

  const handlePromptDeploy = async () => {
    setDeployingPrompt(true);
    try {
      await tauriApi.deployAddons();
      const check = await refreshPluginCheck();
      setShowPluginPrompt(false);
      if (check?.allPresent && !check.versionMismatch) {
        pushToast(t('status.deployed'), 'success');
      } else {
        pushToast(t('status.deployVerifyFailed'), 'warning');
      }
    } catch (err) {
      pushToast(`${t('status.deployError')}: ${String(err)}`, 'error');
    } finally {
      setDeployingPrompt(false);
    }
  };

  const handleDisclaimerAccepted = () => {
    try {
      if (!localStorage.getItem(TUTORIAL_SEEN_KEY)) {
        localStorage.setItem(TUTORIAL_SEEN_KEY, 'true');
        setShowTutorial(true);
      }
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-[#07090e] text-slate-100">
      {/* Left Studio Navigation Sidebar */}
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        onOpenPresets={() => setShowPresets(true)}
        onOpenSettings={() => setShowSettings(true)}
        pluginCheck={pluginCheck}
      />

      {/* Main Studio Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <TopBar
          activeSection={activeSection}
          showInspector={showInspector}
          onToggleInspector={() => setShowInspector((v) => !v)}
          onApply={() => void handleApply()}
          onReset={handleReset}
          onToggleAutoApply={() => void handleToggleAutoApply()}
          onOpenSettings={() => setShowSettings(true)}
          onOpenAbout={() => setShowAbout(true)}
        />

        <UpdateBanner />

        <div className="flex-1 flex min-h-0 overflow-hidden">
          <main className="flex-1 overflow-y-auto p-5 min-w-0">
            {activeSection === 'weapons' && <WeaponView />}
            {activeSection === 'knives' && <KnifeView />}
            {activeSection === 'gloves' && <GloveView />}
            {activeSection === 'agents' && <AgentView />}
            {activeSection === 'music' && <MusicKitView />}
            {activeSection === 'pins' && <PinView />}
          </main>

          {showInspector && <LoadoutDock onNavigate={setActiveSection} />}
        </div>
      </div>

      {/* Dialogs & Overlays */}
      <SettingsModal
        isOpen={showSettings}
        onClose={() => setShowSettings(false)}
        config={config}
        onConfigUpdated={setConfig}
        pluginCheck={pluginCheck}
        onRefreshPluginCheck={refreshPluginCheck}
      />

      <PresetsModal isOpen={showPresets} onClose={() => setShowPresets(false)} />

      <AboutModal
        isOpen={showAbout}
        onClose={() => setShowAbout(false)}
        onOpenTutorial={() => setShowTutorial(true)}
      />

      <TutorialModal isOpen={showTutorial} onClose={() => setShowTutorial(false)} />

      <DisclaimerModal onAccepted={handleDisclaimerAccepted} />

      {showPluginPrompt && (
        <Modal
          size="sm"
          title={
            <span className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <span>{t('setup.pluginWarning')}</span>
            </span>
          }
          onClose={() => setShowPluginPrompt(false)}
          footer={
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPluginPrompt(false)}
                className="btn-secondary"
              >
                {t('setup.remindLater')}
              </button>
              <button
                type="button"
                onClick={handlePromptDeploy}
                disabled={deployingPrompt}
                className="btn-primary"
              >
                {deployingPrompt ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <DownloadCloud className="w-3.5 h-3.5" />
                )}
                <span>{t('setup.deployNow')}</span>
              </button>
            </div>
          }
        >
          <div className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
            <p>{t('setup.pluginWarningMessage')}</p>
            {!pluginCheck?.counterstrikesharpInstalled && (
              <p className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-200">
                {t('setup.cssMissing')}
              </p>
            )}
          </div>
        </Modal>
      )}

      <ToastContainer />
    </div>
  );
}
