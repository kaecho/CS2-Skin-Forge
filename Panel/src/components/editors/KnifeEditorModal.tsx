import { useState, useMemo } from 'react';
import { Copy, Check } from 'lucide-react';
import type { Team } from '../../types/loadout';
import { knives, getKnifeImageUrl } from '../../data/knives';
import { knifeSkinsByType } from '../../data/knifeSkins';
import { useT } from '../../i18n';
import { useLoadoutStore, loadoutActions } from '../../store/loadoutStore';
import { clampWear } from '../../utils/loadoutHelpers';
import { resolveItemName } from '../../utils/localization';
import Modal from '../ui/Modal';
import PickerGrid from '../ui/PickerGrid';
import TeamSwitch from '../ui/TeamSwitch';
import WearFloatBar from '../ui/WearFloatBar';

interface KnifeEditorModalProps {
  knifeIndex: number;
  onKnifeIndexChange: (index: number) => void;
  onClose: () => void;
}

export default function KnifeEditorModal({
  knifeIndex,
  onKnifeIndexChange,
  onClose,
}: KnifeEditorModalProps) {
  const { t, lang } = useT();
  const { loadout, activeTeam: team } = useLoadoutStore();
  const [copied, setCopied] = useState(false);

  const knife = knives[knifeIndex];
  const skins = useMemo(
    () => (knife ? (knifeSkinsByType[knife.defindex] ?? []) : []),
    [knife],
  );

  const indexKey = team === 'ct' ? 'knifeIndexCt' : 'knifeIndexT';
  const paintKey = team === 'ct' ? 'knifePaintCt' : 'knifePaintT';
  const wearKey = team === 'ct' ? 'knifeWearCt' : 'knifeWearT';
  const seedKey = team === 'ct' ? 'knifeSeedCt' : 'knifeSeedT';

  const currentPaint = loadout[paintKey];
  const currentWear = loadout[wearKey];
  const currentSeed = loadout[seedKey];
  const selectedSkin = currentPaint >= 0 ? skins.find((s) => s.id === currentPaint) : undefined;
  const knifeName = knife ? resolveItemName(knife, lang) : '?';
  const rarityColor = selectedSkin?.rarityColor || '#eb4b4b';

  // Non-destructive team switch: view the other team's configured knife if it
  // already has one, instead of clobbering it!
  const handleTeamSwitch = (newTeam: Team) => {
    const targetIdx = newTeam === 'ct' ? loadout.knifeIndexCt : loadout.knifeIndexT;
    loadoutActions.setActiveTeam(newTeam);
    if (targetIdx >= 0 && targetIdx < knives.length) {
      onKnifeIndexChange(targetIdx);
    } else {
      loadoutActions.update(
        newTeam === 'ct'
          ? { knifeIndexCt: knifeIndex, knifePaintCt: -1 }
          : { knifeIndexT: knifeIndex, knifePaintT: -1 },
      );
    }
  };

  const handlePaintSelect = (paintId: number) => {
    const chosen = skins.find((s) => s.id === paintId);
    const nextWear = clampWear(currentWear, chosen?.minFloat ?? 0, chosen?.maxFloat ?? 1);
    loadoutActions.update({
      [indexKey]: knifeIndex,
      [paintKey]: paintId,
      [wearKey]: nextWear,
    });
  };

  const clearPaint = () => {
    loadoutActions.update({ [paintKey]: -1 });
  };

  const copyToOtherTeam = () => {
    loadoutActions.update(
      team === 'ct'
        ? {
            knifeIndexT: knifeIndex,
            knifePaintT: currentPaint,
            knifeWearT: currentWear,
            knifeSeedT: currentSeed,
          }
        : {
            knifeIndexCt: knifeIndex,
            knifePaintCt: currentPaint,
            knifeWearCt: currentWear,
            knifeSeedCt: currentSeed,
          },
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <Modal
      size="editor"
      onClose={onClose}
      title={
        <>
          <img
            src={knife ? getKnifeImageUrl(knife.defindex) : ''}
            alt=""
            className="w-9 h-6 object-contain"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = 'none';
            }}
          />
          <span className="truncate">{knifeName}</span>
        </>
      }
      headerExtra={
        <TeamSwitch
          size="sm"
          team={team}
          onChange={handleTeamSwitch}
          ctLabel={t('team.ct')}
          tLabel={t('team.t')}
        />
      }
      footer={
        <div className="flex items-center gap-2.5">
          <div className="flex-1" />
          <button type="button" onClick={copyToOtherTeam} className="btn-secondary !py-1.5">
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>
              {copied ? t('team.copied') : team === 'ct' ? t('team.copyToT') : t('team.copyToCt')}
            </span>
          </button>
          <button type="button" onClick={onClose} className="btn-primary !py-1.5 !px-5">
            {t('common.done')}
          </button>
        </div>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8">
          <PickerGrid
            items={skins}
            selectedId={currentPaint >= 0 ? currentPaint : null}
            onSelect={handlePaintSelect}
            onClear={clearPaint}
            clearLabel={t('preview.random')}
            showRarityFilter={false}
          />
        </div>

        <div className="lg:col-span-4 space-y-3 lg:sticky lg:top-2">
          <div className="relative overflow-hidden rounded-xl bg-[#0a0d14] border border-white/[0.08] p-4">
            <div
              className="absolute inset-x-6 top-2 h-24 rounded-full blur-2xl opacity-30 pointer-events-none"
              style={{ backgroundColor: rarityColor }}
            />
            <img
              src={selectedSkin?.image || (knife ? getKnifeImageUrl(knife.defindex) : '')}
              alt={knifeName}
              className="relative z-[1] w-full h-32 object-contain mx-auto drop-shadow-[0_10px_18px_rgba(0,0,0,0.7)]"
            />
            <div className="relative z-[1] mt-2 text-center">
              <div className="text-xs font-bold text-white truncate">
                ★ {knifeName}{' '}
                {selectedSkin && (
                  <span className="text-amber-300">| {resolveItemName(selectedSkin, lang)}</span>
                )}
              </div>
              {!selectedSkin && (
                <div className="text-[11px] text-slate-400 mt-0.5">{t('preview.random')}</div>
              )}
            </div>
            <div
              className="absolute inset-x-0 bottom-0 h-1"
              style={{ backgroundColor: rarityColor }}
            />
          </div>

          <WearFloatBar
            wear={currentWear}
            seed={currentSeed}
            minFloat={selectedSkin?.minFloat ?? 0}
            maxFloat={selectedSkin?.maxFloat ?? 1}
            onWearChange={(w) => loadoutActions.update({ [wearKey]: w })}
            onSeedChange={(s) => loadoutActions.update({ [seedKey]: s })}
          />
        </div>
      </div>
    </Modal>
  );
}
