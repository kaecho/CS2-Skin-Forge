import { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import type { Team } from '../../types/loadout';
import { gloves, getGloveTypeImage } from '../../data/skins';
import { useT } from '../../i18n';
import { useLoadoutStore, loadoutActions } from '../../store/loadoutStore';
import { clampWear } from '../../utils/loadoutHelpers';
import { resolveItemName } from '../../utils/localization';
import Modal from '../ui/Modal';
import PickerGrid from '../ui/PickerGrid';
import TeamSwitch from '../ui/TeamSwitch';
import WearFloatBar from '../ui/WearFloatBar';

interface GloveEditorModalProps {
  gloveIndex: number;
  onGloveIndexChange: (index: number) => void;
  onClose: () => void;
}

export default function GloveEditorModal({
  gloveIndex,
  onGloveIndexChange,
  onClose,
}: GloveEditorModalProps) {
  const { t, lang } = useT();
  const { loadout, activeTeam: team } = useLoadoutStore();
  const [copied, setCopied] = useState(false);

  const glove = gloves[gloveIndex];
  const paintKey = team === 'ct' ? 'glovePaintCt' : 'glovePaintT';
  const wearKey = team === 'ct' ? 'gloveWearCt' : 'gloveWearT';
  const seedKey = team === 'ct' ? 'gloveSeedCt' : 'gloveSeedT';

  const currentPaint = loadout[paintKey];
  const currentWear = loadout[wearKey];
  const currentSeed = loadout[seedKey];
  const selectedPaint =
    currentPaint >= 0 ? glove?.paints.find((p) => p.id === currentPaint) : undefined;
  const gloveName = glove ? resolveItemName(glove, lang) : '?';
  const rarityColor = selectedPaint?.rarityColor || '#eb4b4b';

  // Non-destructive team switch: navigate to the other team's configured glove
  // if present, rather than clobbering it!
  const handleTeamSwitch = (newTeam: Team) => {
    const targetIdx = newTeam === 'ct' ? loadout.gloveIndexCt : loadout.gloveIndexT;
    loadoutActions.setActiveTeam(newTeam);
    if (targetIdx >= 0 && targetIdx < gloves.length) {
      onGloveIndexChange(targetIdx);
    } else if (glove) {
      const defaultPaint = glove.paints[0]?.id ?? -1;
      loadoutActions.update(
        newTeam === 'ct'
          ? { gloveIndexCt: gloveIndex, gloveDefIndexCt: glove.defindex, glovePaintCt: defaultPaint }
          : { gloveIndexT: gloveIndex, gloveDefIndexT: glove.defindex, glovePaintT: defaultPaint },
      );
    }
  };

  const handlePaintSelect = (paintId: number) => {
    if (!glove) return;
    const chosen = glove.paints.find((p) => p.id === paintId);
    const nextWear = clampWear(currentWear, chosen?.minFloat ?? 0.06, chosen?.maxFloat ?? 0.8);
    loadoutActions.update(
      team === 'ct'
        ? {
            gloveIndexCt: gloveIndex,
            gloveDefIndexCt: glove.defindex,
            glovePaintCt: paintId,
            gloveWearCt: nextWear,
          }
        : {
            gloveIndexT: gloveIndex,
            gloveDefIndexT: glove.defindex,
            glovePaintT: paintId,
            gloveWearT: nextWear,
          },
    );
  };

  const copyToOtherTeam = () => {
    if (!glove) return;
    loadoutActions.update(
      team === 'ct'
        ? {
            gloveIndexT: gloveIndex,
            glovePaintT: currentPaint,
            gloveWearT: currentWear,
            gloveSeedT: currentSeed,
            gloveDefIndexT: glove.defindex,
          }
        : {
            gloveIndexCt: gloveIndex,
            glovePaintCt: currentPaint,
            gloveWearCt: currentWear,
            gloveSeedCt: currentSeed,
            gloveDefIndexCt: glove.defindex,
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
            src={glove ? getGloveTypeImage(glove.defindex, glove.codename) : ''}
            alt=""
            className="w-8 h-8 object-contain"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = 'none';
            }}
          />
          <span className="truncate">{gloveName}</span>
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
            items={glove?.paints ?? []}
            selectedId={currentPaint >= 0 ? currentPaint : null}
            onSelect={handlePaintSelect}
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
              src={
                selectedPaint?.image ||
                (glove ? getGloveTypeImage(glove.defindex, glove.codename) : '')
              }
              alt={gloveName}
              className="relative z-[1] w-full h-32 object-contain mx-auto drop-shadow-[0_10px_18px_rgba(0,0,0,0.7)]"
            />
            <div className="relative z-[1] mt-2 text-center">
              <div className="text-xs font-bold text-white truncate">
                ★ {gloveName}{' '}
                {selectedPaint && (
                  <span className="text-amber-300">| {resolveItemName(selectedPaint, lang)}</span>
                )}
              </div>
            </div>
            <div
              className="absolute inset-x-0 bottom-0 h-1"
              style={{ backgroundColor: rarityColor }}
            />
          </div>

          <WearFloatBar
            wear={currentWear}
            seed={currentSeed}
            minFloat={selectedPaint?.minFloat ?? 0.06}
            maxFloat={selectedPaint?.maxFloat ?? 0.8}
            onWearChange={(w) => loadoutActions.update({ [wearKey]: w })}
            onSeedChange={(s) => loadoutActions.update({ [seedKey]: s })}
          />
        </div>
      </div>
    </Modal>
  );
}
