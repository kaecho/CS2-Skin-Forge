import { Dices } from 'lucide-react';
import { useT } from '../../i18n';
import { WEAR_TIERS, clampSeed, clampWear, getWearTier } from '../../utils/loadoutHelpers';

interface WearFloatBarProps {
  wear: number;
  seed: number;
  minFloat?: number;
  maxFloat?: number;
  onWearChange: (wear: number) => void;
  onSeedChange: (seed: number) => void;
}

export default function WearFloatBar({
  wear,
  seed,
  minFloat = 0,
  maxFloat = 1,
  onWearChange,
  onSeedChange,
}: WearFloatBarProps) {
  const { t } = useT();
  const tier = getWearTier(wear);
  const clampedMin = Math.max(0, Math.min(1, minFloat));
  const clampedMax = Math.max(clampedMin, Math.min(1, maxFloat));
  const markerLeftPct = Math.min(100, Math.max(0, wear * 100));

  return (
    <div className="space-y-4 p-3.5 bg-[#0a0d14]/90 rounded-xl border border-white/[0.07]">
      {/* Float Spectrum Section */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-300">{t('weapon.wear')}</span>
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${tier.colorClass}`}>
              {tier.code}
            </span>
          </div>
          <input
            type="number"
            min={clampedMin}
            max={clampedMax}
            step={0.0001}
            value={wear}
            onChange={(e) => {
              const parsed = parseFloat(e.target.value);
              if (!Number.isNaN(parsed)) onWearChange(clampWear(parsed, clampedMin, clampedMax));
            }}
            className="num-input !w-24"
          />
        </div>

        {/* CSFloat-style segmented color spectrum */}
        <div className="relative h-3 rounded-full overflow-hidden bg-slate-900 border border-white/10">
          <div className="absolute inset-0 flex">
            <div style={{ width: '7%' }} className="bg-emerald-500/80" title="FN 0.00 - 0.07" />
            <div style={{ width: '8%' }} className="bg-lime-500/80" title="MW 0.07 - 0.15" />
            <div style={{ width: '23%' }} className="bg-amber-500/80" title="FT 0.15 - 0.38" />
            <div style={{ width: '7%' }} className="bg-orange-500/80" title="WW 0.38 - 0.45" />
            <div style={{ width: '55%' }} className="bg-rose-500/80" title="BS 0.45 - 1.00" />
          </div>

          {/* Locked out-of-range overlays */}
          {clampedMin > 0 && (
            <div
              style={{ width: `${clampedMin * 100}%` }}
              className="absolute inset-y-0 left-0 bg-black/75 border-r border-white/30"
            />
          )}
          {clampedMax < 1 && (
            <div
              style={{ width: `${(1 - clampedMax) * 100}%` }}
              className="absolute inset-y-0 right-0 bg-black/75 border-l border-white/30"
            />
          )}

          {/* Pointer needle */}
          <div
            style={{ left: `${markerLeftPct}%` }}
            className="absolute top-0 bottom-0 w-1 -ml-0.5 bg-white shadow-[0_0_6px_#fff] rounded-full pointer-events-none"
          />
        </div>

        <input
          type="range"
          min={clampedMin}
          max={clampedMax}
          step={0.0005}
          value={wear}
          onChange={(e) => onWearChange(clampWear(parseFloat(e.target.value), clampedMin, clampedMax))}
          className="w-full"
        />

        {/* Preset pills */}
        <div className="flex items-center justify-between gap-1">
          {WEAR_TIERS.map((preset) => {
            const disabled = preset.max <= clampedMin || preset.min >= clampedMax;
            const targetVal = clampWear(preset.defaultVal, clampedMin, clampedMax);
            const active = tier.code === preset.code && !disabled;
            return (
              <button
                key={preset.code}
                type="button"
                disabled={disabled}
                onClick={() => onWearChange(targetVal)}
                className={`flex-1 py-1 rounded-md text-[10px] font-bold transition-all border ${
                  active
                    ? preset.colorClass
                    : 'text-slate-400 border-white/[0.06] bg-white/[0.03] hover:text-white hover:bg-white/[0.08] disabled:opacity-25 disabled:pointer-events-none'
                }`}
              >
                {preset.code}
              </button>
            );
          })}
        </div>

        {(clampedMin > 0 || clampedMax < 1) && (
          <div className="text-[10px] text-slate-500 font-mono text-right">
            {t('wearseed.floatRange', { min: clampedMin.toFixed(2), max: clampedMax.toFixed(2) })}
          </div>
        )}
      </div>

      {/* Pattern Seed Section */}
      <div className="space-y-2 pt-2 border-t border-white/[0.06]">
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-semibold text-slate-300">
            {t('weapon.seed')}{' '}
            <span className="text-[10px] font-normal text-slate-500">({t('wearseed.randomHint')})</span>
          </label>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSeedChange(Math.floor(Math.random() * 1000) + 1)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold bg-white/[0.05] hover:bg-white/[0.1] text-slate-300 border border-white/[0.08] transition-colors"
              title={t('wearseed.randomSeed')}
            >
              <Dices className="w-3 h-3 text-amber-400" />
              <span>{t('wearseed.randomSeed')}</span>
            </button>
            <input
              type="number"
              min={0}
              max={1000}
              step={1}
              value={seed}
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                onSeedChange(Number.isNaN(v) ? 0 : clampSeed(v));
              }}
              className="num-input !w-16"
            />
          </div>
        </div>
        <input
          type="range"
          min={0}
          max={1000}
          step={1}
          value={seed}
          onChange={(e) => onSeedChange(parseInt(e.target.value, 10))}
          className="w-full"
        />
      </div>
    </div>
  );
}
