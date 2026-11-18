import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import { dismissToast, useToasts, type ToastKind } from '../../store/toastStore';

const STYLES: Record<ToastKind, string> = {
  success: 'border-emerald-500/40 bg-[#0d1f18]/95 text-emerald-200 shadow-emerald-950/50',
  error: 'border-rose-500/40 bg-[#221015]/95 text-rose-200 shadow-rose-950/50',
  warning: 'border-amber-500/40 bg-[#21190c]/95 text-amber-200 shadow-amber-950/50',
  info: 'border-sky-500/40 bg-[#0d1926]/95 text-sky-200 shadow-sky-950/50',
};

export default function ToastContainer() {
  const toasts = useToasts();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[90] flex flex-col gap-2 max-w-sm pointer-events-none">
      {toasts.map((toast) => {
        const Icon =
          toast.kind === 'success'
            ? CheckCircle2
            : toast.kind === 'error'
              ? AlertCircle
              : toast.kind === 'warning'
                ? AlertTriangle
                : Info;
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto animate-fade-in flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border backdrop-blur-md shadow-xl ${STYLES[toast.kind]}`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span className="text-xs font-medium flex-1 leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="p-0.5 rounded opacity-60 hover:opacity-100 transition-opacity"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
