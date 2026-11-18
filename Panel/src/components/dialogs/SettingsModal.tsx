import { useState, useEffect } from 'react';
import {
  Settings,
  FolderOpen,
  Search,
  DownloadCloud,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  Globe,
  RefreshCw,
} from 'lucide-react';
import { open } from '@tauri-apps/plugin-dialog';
import { tauriApi } from '../../services/tauriApi';
import type { AppConfig, PluginCheckResult } from '../../types/api';
import { useT } from '../../i18n';
import { useLoadoutStore, loadoutActions } from '../../store/loadoutStore';
import { pushToast } from '../../store/toastStore';
import Modal from '../ui/Modal';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: AppConfig;
  onConfigUpdated: (next: AppConfig) => void;
  pluginCheck: PluginCheckResult | null;
  onRefreshPluginCheck: () => Promise<PluginCheckResult | null>;
}

export default function SettingsModal({
  isOpen,
  onClose,
  config,
  onConfigUpdated,
  pluginCheck,
  onRefreshPluginCheck,
}: SettingsModalProps) {
  const { t, lang, changeLanguage, languages } = useT();
  const { autoApply } = useLoadoutStore();

  const [pathInput, setPathInput] = useState(config.cs2Path ?? '');
  const [candidates, setCandidates] = useState<string[]>([]);
  const [detectBusy, setDetectBusy] = useState(false);
  const [deployBusy, setDeployBusy] = useState(false);
  const [confirmWipe, setConfirmWipe] = useState(false);

  useEffect(() => {
    setPathInput(config.cs2Path ?? '');
    setConfirmWipe(false);
  }, [config.cs2Path, isOpen]);

  if (!isOpen) return null;

  const persistConfig = async (next: AppConfig) => {
    await tauriApi.saveConfig(next);
    onConfigUpdated(next);
  };

  const handleLanguageChange = async (code: string) => {
    changeLanguage(code);
    await persistConfig({ ...config, language: code, autoApply });
  };

  const applySelectedPath = async (rawPath: string) => {
    const trimmed = rawPath.trim();
    if (!trimmed) return;
    try {
      const res = await tauriApi.selectCs2Path(trimmed);
      const chosen = res.selected ?? trimmed;
      setPathInput(chosen);
      await persistConfig({ ...config, language: lang, cs2Path: chosen, autoApply });
      await onRefreshPluginCheck();
      if (res.valid) {
        pushToast(t('settings.detectSuccess', { path: chosen }), 'success');
      } else {
        pushToast(t('settings.detectNoCsgo'), 'warning');
      }
    } catch (err) {
      pushToast(t('settings.detectFailed', { error: String(err) }), 'error');
    }
  };

  const handleBrowse = async () => {
    try {
      const picked = await open({
        directory: true,
        multiple: false,
        title: t('settings.browseTitle'),
      });
      if (picked && typeof picked === 'string') {
        await applySelectedPath(picked);
      }
    } catch (err) {
      pushToast(String(err), 'error');
    }
  };

  const handleAutoDetect = async () => {
    setDetectBusy(true);
    try {
      const res = await tauriApi.detectCs2Path();
      setCandidates(res.candidates);
      if (res.selected && res.valid) {
        setPathInput(res.selected);
        await persistConfig({ ...config, language: lang, cs2Path: res.selected, autoApply });
        await onRefreshPluginCheck();
        pushToast(t('settings.detectSuccess', { path: res.selected }), 'success');
      } else if (res.needsChoice && res.candidates.length > 1) {
        pushToast(t('settings.detectNeedsChoice'), 'info');
      } else if (!res.steamFound) {
        pushToast(t('settings.detectNoSteam'), 'warning');
      } else {
        pushToast(
          t('settings.detectNotFound', { paths: res.searched.slice(0, 3).join(', ') }),
          'warning',
        );
      }
    } catch (err) {
      pushToast(t('settings.detectFailed', { error: String(err) }), 'error');
    } finally {
      setDetectBusy(false);
    }
  };

  const handleDeployAddons = async () => {
    setDeployBusy(true);
    try {
      await tauriApi.deployAddons();
      const check = await onRefreshPluginCheck();
      if (check?.allPresent && !check.versionMismatch) {
        pushToast(t('status.deployed'), 'success');
      } else {
        pushToast(t('status.deployVerifyFailed'), 'warning');
      }
    } catch (err) {
      pushToast(`${t('status.deployError')}: ${String(err)}`, 'error');
    } finally {
      setDeployBusy(false);
    }
  };

  const handleWipeLoadout = async () => {
    if (!confirmWipe) {
      setConfirmWipe(true);
      return;
    }
    try {
      const cleared = await tauriApi.resetLoadouts();
      loadoutActions.resetToDefault(true);
      setConfirmWipe(false);
      pushToast(
        cleared > 0 ? t('status.resetDone', { n: cleared }) : t('status.resetEmpty'),
        'info',
      );
    } catch (err) {
      pushToast(String(err), 'error');
    }
  };

  const pluginHealthy = Boolean(
    pluginCheck?.pathConfigured &&
      pluginCheck?.allPresent &&
      !pluginCheck?.versionMismatch &&
      pluginCheck?.counterstrikesharpInstalled,
  );

  return (
    <Modal
      size="lg"
      title={
        <span className="flex items-center gap-2">
          <Settings className="w-4 h-4 text-amber-400" />
          <span>{t('settings.title')}</span>
        </span>
      }
      onClose={onClose}
      footer={
        <div className="flex justify-end">
          <button type="button" onClick={onClose} className="btn-primary">
            {t('common.done')}
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Language Selector */}
        <div className="space-y-2">
          <label className="section-label flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-slate-400" />
            <span>{t('settings.language')}</span>
          </label>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {languages.map((item) => {
              const active = lang === item.code;
              return (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => void handleLanguageChange(item.code)}
                  className={`px-2.5 py-2 rounded-xl border text-xs font-semibold transition-all ${
                    active
                      ? 'bg-amber-500/20 border-amber-400/45 text-amber-300'
                      : 'bg-white/[0.03] border-white/[0.07] text-slate-300 hover:bg-white/[0.06]'
                  }`}
                >
                  <div className="text-[10px] font-mono opacity-65">{item.flag}</div>
                  <div className="truncate">{item.label}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* CS2 Path Configuration */}
        <div className="space-y-2">
          <div>
            <label className="section-label">{t('settings.cs2Path')}</label>
            <p className="text-[11px] text-slate-500 mt-0.5">{t('settings.cs2PathHint')}</p>
          </div>
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <input
              type="text"
              value={pathInput}
              onChange={(e) => setPathInput(e.target.value)}
              onBlur={() => {
                if (pathInput.trim() && pathInput.trim() !== (config.cs2Path ?? '')) {
                  void applySelectedPath(pathInput);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void applySelectedPath(pathInput);
              }}
              placeholder="C:\Program Files (x86)\Steam\steamapps\common\Counter-Strike Global Offensive\game\csgo"
              className="forge-input flex-1 font-mono text-xs"
            />
            <button
              type="button"
              onClick={handleBrowse}
              className="btn-secondary shrink-0"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>{t('settings.browse')}</span>
            </button>
            <button
              type="button"
              onClick={handleAutoDetect}
              disabled={detectBusy}
              className="btn-secondary shrink-0"
            >
              <Search className={`w-3.5 h-3.5 ${detectBusy ? 'animate-pulse' : ''}`} />
              <span>{t('settings.detect')}</span>
            </button>
          </div>

          {candidates.length > 1 && (
            <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.07] space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-300">
                {t('settings.detectedInstalls')}
              </div>
              {candidates.map((cand) => (
                <button
                  key={cand}
                  type="button"
                  onClick={() => void applySelectedPath(cand)}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg bg-black/30 hover:bg-white/[0.06] text-xs font-mono text-amber-300 truncate transition-colors"
                >
                  {cand}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* CS2 Environment Health & One-Click Deployment */}
        <div className="p-4 rounded-2xl bg-[#131824] border border-white/[0.08] space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-extrabold text-white">
                {t('settings.pluginStatus')}
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {t('settings.deployAddonsHint')}
              </p>
            </div>
            <button
              type="button"
              onClick={handleDeployAddons}
              disabled={deployBusy || !pathInput.trim()}
              className="btn-primary shrink-0"
            >
              {deployBusy ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <DownloadCloud className="w-3.5 h-3.5" />
              )}
              <span>{t('settings.deployAddons')}</span>
            </button>
          </div>

          {pluginCheck && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              {/* CounterStrikeSharp Status */}
              <div className="p-2.5 rounded-xl bg-black/30 border border-white/[0.06] flex items-center justify-between gap-2">
                <span className="text-xs text-slate-300 font-medium">CounterStrikeSharp</span>
                <span
                  className={`text-[11px] font-semibold ${
                    pluginCheck.counterstrikesharpInstalled
                      ? 'text-emerald-400'
                      : 'text-amber-300'
                  }`}
                >
                  {pluginCheck.counterstrikesharpInstalled
                    ? t('settings.installed')
                    : t('settings.notInstalled')}
                </span>
              </div>

              {/* PlayerSkinMod Status */}
              <div className="p-2.5 rounded-xl bg-black/30 border border-white/[0.06] flex items-center justify-between gap-2">
                <span className="text-xs text-slate-300 font-medium">PlayerSkinMod</span>
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                    pluginHealthy ? 'text-emerald-400' : 'text-amber-300'
                  }`}
                >
                  {pluginHealthy ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>v{pluginCheck.deployedVersion ?? pluginCheck.panelVersion}</span>
                    </>
                  ) : pluginCheck.versionMismatch ? (
                    <>
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>{t('settings.versionMismatchShort')}</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>
                        {pluginCheck.missingFiles.length > 0
                          ? t('settings.missingFiles', {
                              files: pluginCheck.missingFiles.join(', '),
                            })
                          : t('status.pathNotConfigured')}
                      </span>
                    </>
                  )}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Wipe Saved Loadout Danger Card */}
        <div className="p-3.5 rounded-xl bg-rose-500/[0.05] border border-rose-500/20 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-bold text-rose-200">{t('settings.clearData')}</div>
            <p className="text-[11px] text-slate-400 mt-0.5">{t('settings.clearDataHint')}</p>
          </div>
          <button
            type="button"
            onClick={handleWipeLoadout}
            className="btn-danger shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>
              {confirmWipe ? t('settings.clearDataConfirm') : t('settings.clearData')}
            </span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
