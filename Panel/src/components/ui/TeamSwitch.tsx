import { Shield, Flame } from 'lucide-react';
import type { Team } from '../../types/loadout';

interface TeamSwitchProps {
  team: Team;
  onChange: (team: Team) => void;
  ctLabel?: string;
  tLabel?: string;
  size?: 'sm' | 'md';
}

export default function TeamSwitch({
  team,
  onChange,
  ctLabel = 'CT',
  tLabel = 'T',
  size = 'md',
}: TeamSwitchProps) {
  const pad = size === 'sm' ? 'px-2.5 py-1 text-[11px]' : 'px-3.5 py-1.5 text-xs';
  const iconSize = size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5';

  return (
    <div className="inline-flex p-0.5 gap-0.5 bg-[#080a10] rounded-lg border border-white/[0.08]">
      <button
        type="button"
        onClick={() => onChange('ct')}
        className={`inline-flex items-center justify-center gap-1.5 rounded-md font-bold transition-all duration-150 ${pad} ${
          team === 'ct'
            ? 'bg-sky-500/20 text-sky-300 border border-sky-400/40 shadow-[0_0_12px_rgba(56,189,248,0.18)]'
            : 'text-slate-400 hover:text-slate-200 border border-transparent'
        }`}
      >
        <Shield className={iconSize} />
        <span>{ctLabel}</span>
      </button>
      <button
        type="button"
        onClick={() => onChange('t')}
        className={`inline-flex items-center justify-center gap-1.5 rounded-md font-bold transition-all duration-150 ${pad} ${
          team === 't'
            ? 'bg-orange-500/20 text-orange-300 border border-orange-400/40 shadow-[0_0_12px_rgba(251,146,60,0.18)]'
            : 'text-slate-400 hover:text-slate-200 border border-transparent'
        }`}
      >
        <Flame className={iconSize} />
        <span>{tLabel}</span>
      </button>
    </div>
  );
}
