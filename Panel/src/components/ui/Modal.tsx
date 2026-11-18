import { useEffect, useCallback } from 'react';
import { X } from 'lucide-react';

type ModalSize = 'sm' | 'md' | 'lg' | 'editor';

interface ModalProps {
  title?: React.ReactNode;
  onClose?: () => void;
  children: React.ReactNode;
  size?: ModalSize;
  headerExtra?: React.ReactNode;
  footer?: React.ReactNode;
  dismissable?: boolean;
}

const SIZE_CLASS: Record<ModalSize, string> = {
  sm: 'max-w-md',
  md: 'max-w-xl',
  lg: 'max-w-3xl',
  editor: 'max-w-6xl w-[95vw] h-[88vh]',
};

export default function Modal({
  title,
  onClose,
  children,
  size = 'md',
  headerExtra,
  footer,
  dismissable = true,
}: ModalProps) {
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape' && dismissable) onClose?.();
    },
    [onClose, dismissable],
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && dismissable) onClose?.();
      }}
    >
      <div
        className={`forge-card animate-scale-in w-full ${SIZE_CLASS[size]} max-h-[92vh] flex flex-col overflow-hidden !bg-[#0e121b] !border-white/[0.1]`}
      >
        {(title !== undefined || dismissable) && (
          <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-white/[0.07] bg-[#0a0d14]/80 shrink-0">
            <div className="text-sm font-bold text-white truncate flex items-center gap-2.5 min-w-0">
              {title}
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              {headerExtra}
              {dismissable && onClose && (
                <button
                  onClick={onClose}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {footer && (
          <div className="px-5 py-3 border-t border-white/[0.07] shrink-0 bg-[#0a0d14]/90">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
