import { useState } from 'react';
import {
  Crosshair,
  ExternalLink,
  RefreshCw,
  BookOpen,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { openUrl } from '@tauri-apps/plugin-opener';
import { tauriApi } from '../../services/tauriApi';
import type { UpdateCheckResult } from '../../types/api';
import { useT } from '../../i18n';
import { useAppVersion } from '../../hooks/useAppVersion';
import Modal from '../ui/Modal';

interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenTutorial: () => void;
}

const CREDITS = [
  { name: 'CounterStrikeSharp', url: 'https://github.com/roflmuffin/CounterStrikeSharp' },
  { name: 'ByMykel / CSGO-API', url: 'https://github.com/ByMykel/CSGO-API' },
  { name: 'Nereziel / cs2-WeaponPaints', url: 'https://github.com/Nereziel/cs2-WeaponPaints' },
  { name: 'Tauri v2 Framework', url: 'https://v2.tauri.app' },
];

export default function AboutModal({
  isOpen,
  onClose,
  onOpenTutorial,
}: AboutModalProps) {
  const { t } = useT();
  const version = useAppVersion();
  const [checking, setChecking] = useState(false);
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(null);
  const [checkError, setCheckError] = useState(false);

  if (!isOpen) return null;

  const handleCheckUpdate = async () => {
    setChecking(true);
    setCheckError(false);
    try {
      const res = await tauriApi.checkUpdate();
      setUpdateResult(res);
    } catch {
      setCheckError(true);
    } finally {
      setChecking(false);
    }
  };

  return (
    <Modal
      size="md"
      title={t('about.title')}
      onClose={onClose}
      footer={
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenTutorial();
            }}
            className="btn-secondary"
          >
            <BookOpen className="w-3.5 h-3.5 text-amber-400" />
            <span>{t('tutorial.open')}</span>
          </button>
          <button type="button" onClick={onClose} className="btn-primary">
            {t('common.close')}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Brand Header Card */}
        <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-500/12 via-white/[0.02] to-transparent border border-white/[0.08] flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 via-amber-500 to-orange-600 flex items-center justify-center shadow-[0_6px_20px_rgba(245,158,11,0.3)] shrink-0">
            <Crosshair className="w-6 h-6 text-slate-950 stroke-[2.5]" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h3 className="text-base font-extrabold text-white tracking-tight">
                {t('app.title')}
              </h3>
              {version && (
                <span className="badge-pill !text-amber-300 !border-amber-400/35 !bg-amber-500/15 font-mono">
                  v{version}
                </span>
              )}
              <span className="badge-pill font-mono">GPL-3.0</span>
            </div>
            <p className="text-xs text-slate-400 mt-1">{t('about.description')}</p>
          </div>
        </div>

        {/* Update Checker */}
        <div className="p-3.5 rounded-xl bg-white/[0.025] border border-white/[0.07] space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => openUrl('https://github.com/kaecho/CS2-Skin-Forge')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400 hover:text-sky-300 transition-colors"
            >
              <span>{t('about.github')}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={handleCheckUpdate}
              disabled={checking}
              className="btn-secondary !py-1.5 !px-3"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
              <span>{checking ? t('update.checking') : t('update.check')}</span>
            </button>
          </div>

          {checkError && (
            <div className="text-xs text-rose-400">{t('update.failed')}</div>
          )}

          {updateResult && !checkError && (
            <div
              className={`p-2.5 rounded-lg border text-xs flex items-center justify-between gap-2 ${
                updateResult.updateAvailable
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                  : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
              }`}
            >
              <span className="flex items-center gap-2">
                {updateResult.updateAvailable ? (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>
                      {t('update.available', { version: updateResult.latestVersion })}
                    </span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>{t('update.upToDate')}</span>
                  </>
                )}
              </span>

              {updateResult.updateAvailable && (
                <button
                  type="button"
                  onClick={() => openUrl(updateResult.releaseUrl)}
                  className="btn-primary !py-1 !px-2.5 !text-[11px]"
                >
                  {t('update.download')}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Credits */}
        <div className="space-y-2">
          <div className="section-label">{t('about.credits')}</div>
          <div className="grid grid-cols-2 gap-2">
            {CREDITS.map((c) => (
              <button
                key={c.name}
                type="button"
                onClick={() => openUrl(c.url)}
                className="p-2.5 rounded-xl bg-white/[0.025] hover:bg-white/[0.06] border border-white/[0.06] flex items-center justify-between gap-2 text-left transition-colors"
              >
                <span className="text-xs font-medium text-slate-300 truncate">{c.name}</span>
                <ExternalLink className="w-3 h-3 text-slate-500 shrink-0" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
