import { useState, useEffect } from 'react';
import { ShieldAlert, ExternalLink, CheckCircle2 } from 'lucide-react';
import { openUrl } from '@tauri-apps/plugin-opener';
import { useT } from '../../i18n';
import Modal from '../ui/Modal';

const DISCLAIMER_KEY = 'cs2skinmod.disclaimer.accepted';

interface DisclaimerModalProps {
  onAccepted?: () => void;
}

export default function DisclaimerModal({ onAccepted }: DisclaimerModalProps) {
  const { t, lang, changeLanguage, languages } = useT();
  const [show, setShow] = useState(false);
  const [accepted, setAccepted] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem(DISCLAIMER_KEY)) {
        setShow(true);
      }
    } catch {
      setShow(true);
    }
  }, []);

  if (!show) return null;

  const handleConfirm = () => {
    try {
      localStorage.setItem(DISCLAIMER_KEY, 'true');
    } catch {
      /* ignore */
    }
    setShow(false);
    onAccepted?.();
  };

  return (
    <Modal
      size="md"
      dismissable={false}
      title={
        <span className="flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-amber-400" />
          <span>{t('disclaimer.title')}</span>
        </span>
      }
      headerExtra={
        <div className="flex items-center gap-1">
          {languages.map((item) => (
            <button
              key={item.code}
              type="button"
              onClick={() => changeLanguage(item.code)}
              className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-colors ${
                lang === item.code
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                  : 'text-slate-400 hover:text-white'
              }`}
              title={item.label}
            >
              {item.flag}
            </button>
          ))}
        </div>
      }
      footer={
        <button
          type="button"
          onClick={handleConfirm}
          disabled={!accepted}
          className="btn-primary w-full justify-center py-2.5"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>{t('disclaimer.confirm')}</span>
        </button>
      }
    >
      <div className="space-y-4">
        <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.07] text-xs text-slate-300 leading-relaxed">
          {t('disclaimer.p1')}
        </div>

        <div className="p-3.5 rounded-xl bg-amber-500/[0.08] border border-amber-500/30 text-xs text-amber-200 leading-relaxed font-medium">
          {t('disclaimer.p2')}
        </div>

        <div className="p-3.5 rounded-xl bg-sky-500/[0.07] border border-sky-500/25 flex items-center justify-between gap-3">
          <span className="text-xs text-sky-200 leading-relaxed">{t('disclaimer.p3')}</span>
          <button
            type="button"
            onClick={() => openUrl('https://github.com/kaecho/CS2-Skin-Forge')}
            className="btn-secondary !py-1.5 !px-2.5 shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>GitHub</span>
          </button>
        </div>

        <label className="flex items-center gap-2.5 pt-1 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={accepted}
            onChange={(e) => setAccepted(e.target.checked)}
            className="w-4 h-4 rounded accent-amber-500 cursor-pointer"
          />
          <span className="text-xs font-semibold text-slate-200">
            {t('disclaimer.acceptLabel')}
          </span>
        </label>
      </div>
    </Modal>
  );
}
