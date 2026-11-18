import { useState, useEffect } from 'react';
import { Sparkles, ExternalLink, X } from 'lucide-react';
import { openUrl } from '@tauri-apps/plugin-opener';
import { tauriApi } from '../../services/tauriApi';
import type { UpdateCheckResult } from '../../types/api';
import { useT } from '../../i18n';

export default function UpdateBanner() {
  const { t } = useT();
  const [updateInfo, setUpdateInfo] = useState<UpdateCheckResult | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let active = true;
    tauriApi
      .checkUpdate()
      .then((res) => {
        if (active && res.updateAvailable) {
          setUpdateInfo(res);
        }
      })
      .catch(() => {
        /* ignore offline errors silently on startup */
      });
    return () => {
      active = false;
    };
  }, []);

  if (!updateInfo || dismissed) return null;

  return (
    <div className="shrink-0 px-5 py-2 bg-gradient-to-r from-amber-500/15 via-amber-500/10 to-sky-500/10 border-b border-amber-400/30 flex items-center justify-between gap-3 animate-fade-in">
      <div className="flex items-center gap-2.5 min-w-0">
        <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
        <span className="text-xs font-semibold text-amber-200 truncate">
          {t('update.available', { version: updateInfo.latestVersion })}
        </span>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => openUrl(updateInfo.releaseUrl)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors"
        >
          <span>{t('update.download')}</span>
          <ExternalLink className="w-3 h-3" />
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors"
          aria-label={t('update.dismiss')}
          title={t('update.dismiss')}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
