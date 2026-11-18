import { useState } from 'react';
import {
  FolderSearch,
  DownloadCloud,
  Terminal,
  Palette,
  Zap,
  ChevronLeft,
  ChevronRight,
  Check,
} from 'lucide-react';
import { useT, type I18nKey } from '../../i18n';
import Modal from '../ui/Modal';

interface TutorialModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const STEPS: {
  titleKey: I18nKey;
  descKey: I18nKey;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { titleKey: 'tutorial.step1.title', descKey: 'tutorial.step1.desc', Icon: FolderSearch },
  { titleKey: 'tutorial.step2.title', descKey: 'tutorial.step2.desc', Icon: DownloadCloud },
  { titleKey: 'tutorial.step3.title', descKey: 'tutorial.step3.desc', Icon: Terminal },
  { titleKey: 'tutorial.step4.title', descKey: 'tutorial.step4.desc', Icon: Palette },
  { titleKey: 'tutorial.step5.title', descKey: 'tutorial.step5.desc', Icon: Zap },
];

export default function TutorialModal({ isOpen, onClose }: TutorialModalProps) {
  const { t } = useT();
  const [step, setStep] = useState(0);

  if (!isOpen) return null;

  const isLast = step === STEPS.length - 1;
  const current = STEPS[step];
  const StepIcon = current.Icon;

  const handleClose = () => {
    setStep(0);
    onClose();
  };

  return (
    <Modal
      size="md"
      title={t('tutorial.title')}
      onClose={handleClose}
      headerExtra={
        <button
          type="button"
          onClick={handleClose}
          className="btn-ghost !px-2 !py-1 text-xs"
        >
          {t('tutorial.skip')}
        </button>
      }
      footer={
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            {STEPS.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setStep(idx)}
                className={`h-1.5 rounded-full transition-all duration-200 ${
                  idx === step
                    ? 'w-6 bg-amber-400'
                    : idx < step
                      ? 'w-2.5 bg-amber-400/45'
                      : 'w-2.5 bg-white/[0.12]'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep(step - 1)}
                className="btn-secondary"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>{t('tutorial.prev')}</span>
              </button>
            )}
            {isLast ? (
              <button type="button" onClick={handleClose} className="btn-primary">
                <Check className="w-3.5 h-3.5" />
                <span>{t('tutorial.done')}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStep(step + 1)}
                className="btn-primary"
              >
                <span>{t('tutorial.next')}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      }
    >
      <div className="py-2 space-y-4">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500/20 to-orange-500/10 border border-amber-400/30 flex items-center justify-center shrink-0">
            <StepIcon className="w-6 h-6 text-amber-400" />
          </div>
          <div className="space-y-1.5 min-w-0">
            <div className="text-[11px] font-mono text-amber-400/90">
              0{step + 1} / 0{STEPS.length}
            </div>
            <h3 className="text-base font-extrabold text-white tracking-tight">
              {t(current.titleKey)}
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">{t(current.descKey)}</p>
          </div>
        </div>

        {step === 2 && (
          <div className="p-3 rounded-xl bg-black/40 border border-white/[0.08] font-mono text-xs text-emerald-300 select-all">
            -insecure
          </div>
        )}

        {step === 4 && (
          <div className="grid grid-cols-3 gap-2 pt-1">
            {['skin_reload', 'skin_random', 'skin_reset'].map((cmd) => (
              <div
                key={cmd}
                className="px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/[0.08] font-mono text-[11px] text-amber-300 text-center select-all"
              >
                {cmd}
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}
