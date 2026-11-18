import { useState, useMemo } from 'react';
import { Copy, Check, RotateCcw, Tag, Award, Trash2 } from 'lucide-react';
import type { StickerInfo } from '../../types/loadout';
import { weapons } from '../../data/weapons';
import { weaponPaints } from '../../data/skins';
import { allKeychains, getKeychainImageUrl } from '../../data/keychains';
import { getWeaponDefaultImage } from '../../data/weaponImages';
import { useT } from '../../i18n';
import { useLoadoutStore, loadoutActions } from '../../store/loadoutStore';
import { useStickersCatalog, getStickerImageUrl } from '../../hooks/useAsyncCatalog';
import { clampWear } from '../../utils/loadoutHelpers';
import { resolveItemName } from '../../utils/localization';
import Modal from '../ui/Modal';
import PickerGrid from '../ui/PickerGrid';
import TeamSwitch from '../ui/TeamSwitch';
import WearFloatBar from '../ui/WearFloatBar';

type EditorTab = 'skin' | 'stickers' | 'keychain' | 'details';

interface WeaponEditorModalProps {
  defindex: number;
  onClose: () => void;
}

const EMPTY_STICKERS: StickerInfo[] = [
  { id: 0 },
  { id: 0 },
  { id: 0 },
  { id: 0 },
  { id: 0 },
];

function SliderField({
  label,
  min,
  max,
  step,
  value,
  onChange,
  format,
}: {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <label className="text-[11px] text-slate-400">{label}</label>
        <span className="text-[11px] font-mono text-slate-300 tabular-nums">
          {format ? format(value) : value.toFixed(2)}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full"
      />
    </div>
  );
}

export default function WeaponEditorModal({ defindex, onClose }: WeaponEditorModalProps) {
  const { t, lang } = useT();
  const { loadout, activeTeam: team } = useLoadoutStore();
  const [tab, setTab] = useState<EditorTab>('skin');
  const [activeStickerSlot, setActiveStickerSlot] = useState(0);
  const [copied, setCopied] = useState(false);

  const weapon = weapons.find((w) => w.defindex === defindex);
  const paintsForWeapon = useMemo(() => weaponPaints[defindex] ?? [], [defindex]);

  const paintsKey = team === 'ct' ? 'weaponPaintsCt' : 'weaponPaintsT';
  const wearsKey = team === 'ct' ? 'weaponWearsCt' : 'weaponWearsT';
  const seedsKey = team === 'ct' ? 'weaponSeedsCt' : 'weaponSeedsT';
  const otherPaintsKey = team === 'ct' ? 'weaponPaintsT' : 'weaponPaintsCt';
  const otherWearsKey = team === 'ct' ? 'weaponWearsT' : 'weaponWearsCt';
  const otherSeedsKey = team === 'ct' ? 'weaponSeedsT' : 'weaponSeedsCt';

  const paints = loadout[paintsKey];
  const wears = loadout[wearsKey];
  const seeds = loadout[seedsKey];
  const currentPaintId = paints[defindex];
  const currentPaint =
    currentPaintId !== undefined
      ? paintsForWeapon.find((p) => p.id === currentPaintId)
      : undefined;

  const stickers = loadout.weaponStickers[defindex] ?? EMPTY_STICKERS;
  const hasStickers = stickers.some((s) => s.id > 0);
  const { stickers: allStickers, loading: stickersLoading } = useStickersCatalog(
    tab === 'stickers' || hasStickers,
  );
  const stickerById = useMemo(() => {
    const map = new Map<number, (typeof allStickers)[number]>();
    for (const s of allStickers) map.set(s.id, s);
    return map;
  }, [allStickers]);

  const currentSticker = stickers[activeStickerSlot] ?? { id: 0 };
  const keychain = loadout.weaponKeychains[defindex];
  const hasKeychain = (keychain?.id ?? 0) > 0;
  const nametag = loadout.weaponNametags[defindex] ?? '';
  const statTrak = loadout.weaponStatTrak[defindex];
  const hasDetails = nametag.trim().length > 0 || Boolean(statTrak?.enabled);

  const displayName = weapon ? resolveItemName(weapon, lang) : `#${defindex}`;
  const previewImage = currentPaint?.image || getWeaponDefaultImage(defindex);
  const rarityColor = currentPaint?.rarityColor || '#64748b';

  const handlePaintSelect = (paintId: number) => {
    const selected = paintsForWeapon.find((p) => p.id === paintId);
    const minF = selected?.minFloat ?? 0;
    const maxF = selected?.maxFloat ?? 1;
    const existingWear = wears[defindex] ?? 0.01;
    const nextWear = clampWear(existingWear, minF, maxF);

    loadoutActions.update({
      [paintsKey]: { ...paints, [defindex]: paintId },
      [wearsKey]: { ...wears, [defindex]: nextWear },
    });
  };

  const clearTeamPaint = () => {
    const removeKey = <T,>(map: Record<number, T>) => {
      const next = { ...map };
      delete next[defindex];
      return next;
    };
    loadoutActions.update({
      [paintsKey]: removeKey(paints),
      [wearsKey]: removeKey(wears),
      [seedsKey]: removeKey(seeds),
    });
  };

  const resetWeapon = () => {
    const removeKey = <T,>(map: Record<number, T>) => {
      const next = { ...map };
      delete next[defindex];
      return next;
    };
    loadoutActions.update({
      weaponPaintsCt: removeKey(loadout.weaponPaintsCt),
      weaponPaintsT: removeKey(loadout.weaponPaintsT),
      weaponWearsCt: removeKey(loadout.weaponWearsCt),
      weaponWearsT: removeKey(loadout.weaponWearsT),
      weaponSeedsCt: removeKey(loadout.weaponSeedsCt),
      weaponSeedsT: removeKey(loadout.weaponSeedsT),
      weaponStickers: removeKey(loadout.weaponStickers),
      weaponKeychains: removeKey(loadout.weaponKeychains),
      weaponNametags: removeKey(loadout.weaponNametags),
      weaponStatTrak: removeKey(loadout.weaponStatTrak),
    });
  };

  const copyToOtherTeam = () => {
    if (currentPaintId === undefined) return;
    loadoutActions.update({
      [otherPaintsKey]: { ...loadout[otherPaintsKey], [defindex]: currentPaintId },
      [otherWearsKey]: { ...loadout[otherWearsKey], [defindex]: wears[defindex] ?? 0.01 },
      [otherSeedsKey]: { ...loadout[otherSeedsKey], [defindex]: seeds[defindex] ?? 0 },
    });
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const setSticker = (slot: number, info: StickerInfo) => {
    const next = [...(loadout.weaponStickers[defindex] ?? EMPTY_STICKERS)];
    next[slot] = info;
    if (next.every((s) => s.id === 0)) {
      const cleaned = { ...loadout.weaponStickers };
      delete cleaned[defindex];
      loadoutActions.update({ weaponStickers: cleaned });
    } else {
      loadoutActions.update({ weaponStickers: { ...loadout.weaponStickers, [defindex]: next } });
    }
  };

  const clearAllStickers = () => {
    const cleaned = { ...loadout.weaponStickers };
    delete cleaned[defindex];
    loadoutActions.update({ weaponStickers: cleaned });
  };

  const handleStickerSelect = (stickerId: number) => {
    setSticker(activeStickerSlot, {
      id: stickerId,
      scale: currentSticker.id > 0 ? (currentSticker.scale ?? 1) : 1,
      wear: currentSticker.id > 0 ? (currentSticker.wear ?? 0) : 0,
      rotation: currentSticker.id > 0 ? (currentSticker.rotation ?? 0) : 0,
      offsetX: currentSticker.id > 0 ? (currentSticker.offsetX ?? 0) : 0,
      offsetY: currentSticker.id > 0 ? (currentSticker.offsetY ?? 0) : 0,
    });
  };

  const handleStickerField = (field: keyof StickerInfo, value: number) => {
    setSticker(activeStickerSlot, { ...currentSticker, [field]: value });
  };

  const resetStickerTransform = () => {
    if (!currentSticker || currentSticker.id <= 0) return;
    setSticker(activeStickerSlot, {
      id: currentSticker.id,
      scale: 1,
      wear: 0,
      rotation: 0,
      offsetX: 0,
      offsetY: 0,
    });
  };

  const handleKeychainSelect = (keychainId: number) => {
    const existing = keychain ?? { id: 0, offsetX: 0, offsetY: 0, offsetZ: 0, seed: 0 };
    loadoutActions.update({
      weaponKeychains: {
        ...loadout.weaponKeychains,
        [defindex]: { ...existing, id: keychainId },
      },
    });
  };

  const clearKeychain = () => {
    const next = { ...loadout.weaponKeychains };
    delete next[defindex];
    loadoutActions.update({ weaponKeychains: next });
  };

  const handleKeychainField = (field: 'offsetX' | 'offsetY' | 'offsetZ' | 'seed', value: number) => {
    const existing = keychain ?? { id: 0, offsetX: 0, offsetY: 0, offsetZ: 0, seed: 0 };
    loadoutActions.update({
      weaponKeychains: {
        ...loadout.weaponKeychains,
        [defindex]: { ...existing, [field]: value },
      },
    });
  };

  const resetKeychainTransform = () => {
    if (!keychain || keychain.id <= 0) return;
    loadoutActions.update({
      weaponKeychains: {
        ...loadout.weaponKeychains,
        [defindex]: { id: keychain.id, offsetX: 0, offsetY: 0, offsetZ: 0, seed: 0 },
      },
    });
  };

  const handleNametagChange = (name: string) => {
    const next = { ...loadout.weaponNametags };
    if (name.trim() === '') delete next[defindex];
    else next[defindex] = name;
    loadoutActions.update({ weaponNametags: next });
  };

  const handleStatTrakToggle = () => {
    const next = { ...loadout.weaponStatTrak };
    if (next[defindex]?.enabled) delete next[defindex];
    else next[defindex] = { enabled: true, count: 0 };
    loadoutActions.update({ weaponStatTrak: next });
  };

  const handleStatTrakCount = (count: number) => {
    const existing = loadout.weaponStatTrak[defindex] ?? { enabled: true, count: 0 };
    loadoutActions.update({
      weaponStatTrak: {
        ...loadout.weaponStatTrak,
        [defindex]: { ...existing, count: Math.max(0, Math.min(999999, count)) },
      },
    });
  };

  const stickerPickerItems = useMemo(
    () =>
      allStickers.map((s) => ({
        id: s.id,
        name: s.name,
        nameZh: s.nameZh,
        image: getStickerImageUrl(s.image),
        rarityColor: s.rarityColor,
        effect: s.effect,
      })),
    [allStickers],
  );

  const keychainPickerItems = useMemo(
    () =>
      allKeychains.map((k) => ({
        id: k.id,
        name: k.name,
        nameZh: k.nameZh,
        image: getKeychainImageUrl(k.image),
        rarityColor: k.rarityColor,
      })),
    [],
  );

  const tabs: { id: EditorTab; label: string; active?: boolean }[] = [
    { id: 'skin', label: t('editor.tabSkin'), active: currentPaintId !== undefined },
    { id: 'stickers', label: t('editor.tabStickers'), active: hasStickers },
    { id: 'keychain', label: t('editor.tabKeychain'), active: hasKeychain },
    { id: 'details', label: t('editor.tabDetails'), active: hasDetails },
  ];

  // Weapon Showcase Card rendered in the right inspector column across tabs
  const ShowcaseCard = (
    <div className="relative overflow-hidden rounded-xl bg-[#0a0d14] border border-white/[0.08] p-4">
      <div
        className="absolute inset-x-6 top-2 h-24 rounded-full blur-2xl opacity-30 pointer-events-none"
        style={{ backgroundColor: rarityColor }}
      />
      <div className="relative z-[1] flex items-center justify-between gap-2 mb-2">
        <span
          className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
            team === 'ct'
              ? 'bg-sky-500/15 text-sky-300 border-sky-400/30'
              : 'bg-orange-500/15 text-orange-300 border-orange-400/30'
          }`}
        >
          {team.toUpperCase()}
        </span>
        {statTrak?.enabled && (
          <span className="px-2 py-0.5 rounded bg-orange-500/20 border border-orange-500/40 text-[10px] font-mono font-bold text-orange-300">
            StatTrak™ {String(statTrak.count).padStart(6, '0')}
          </span>
        )}
      </div>

      <img
        src={previewImage}
        alt={displayName}
        className="relative z-[1] w-full h-32 object-contain mx-auto drop-shadow-[0_10px_18px_rgba(0,0,0,0.7)]"
        onError={(e) => {
          (e.target as HTMLImageElement).style.visibility = 'hidden';
        }}
      />

      <div className="relative z-[1] mt-2 text-center">
        <div className="text-xs font-bold text-white truncate">
          {displayName}{' '}
          {currentPaint && (
            <span className="text-amber-300">| {resolveItemName(currentPaint, lang)}</span>
          )}
        </div>
        {nametag.trim() && (
          <div className="text-[11px] italic text-amber-200/80 mt-0.5 truncate">
            “{nametag.trim()}”
          </div>
        )}
        {!currentPaint && (
          <div className="text-[11px] text-slate-500 mt-0.5">{t('editor.noSkinSelected')}</div>
        )}
      </div>

      {/* Visual Sticker + Charm miniature strip */}
      {(hasStickers || hasKeychain) && (
        <div className="relative z-[1] mt-3 pt-2.5 border-t border-white/[0.06] flex items-center justify-center gap-1.5">
          {stickers.map((s, idx) => {
            if (s.id <= 0) return null;
            const st = stickerById.get(s.id);
            return (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setTab('stickers');
                  setActiveStickerSlot(idx);
                }}
                className="w-8 h-8 rounded-lg bg-white/[0.05] border border-white/10 p-1 hover:border-amber-400/50 transition-colors"
                title={st ? resolveItemName(st, lang) : `#${s.id}`}
              >
                {st?.image && (
                  <img src={getStickerImageUrl(st.image)} alt="" className="w-full h-full object-contain" />
                )}
              </button>
            );
          })}
          {hasKeychain && keychain && (
            <button
              type="button"
              onClick={() => setTab('keychain')}
              className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-400/30 p-1 hover:border-amber-400/60 transition-colors"
              title={t('editor.tabKeychain')}
            >
              {(() => {
                const kc = allKeychains.find((k) => k.id === keychain.id);
                return kc ? (
                  <img src={getKeychainImageUrl(kc.image)} alt="" className="w-full h-full object-contain" />
                ) : null;
              })()}
            </button>
          )}
        </div>
      )}

      <div
        className="absolute inset-x-0 bottom-0 h-1"
        style={{ backgroundColor: rarityColor }}
      />
    </div>
  );

  return (
    <Modal
      size="editor"
      onClose={onClose}
      title={
        <>
          <img
            src={getWeaponDefaultImage(defindex)}
            alt=""
            className="w-9 h-6 object-contain"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = 'none';
            }}
          />
          <span className="truncate">{displayName}</span>
        </>
      }
      headerExtra={
        <TeamSwitch
          size="sm"
          team={team}
          onChange={loadoutActions.setActiveTeam}
          ctLabel={t('team.ct')}
          tLabel={t('team.t')}
        />
      }
      footer={
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={resetWeapon}
            className="btn-danger !py-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t('editor.resetItem')}</span>
          </button>
          <div className="flex-1" />
          {currentPaintId !== undefined && (
            <button
              type="button"
              onClick={copyToOtherTeam}
              className="btn-secondary !py-1.5"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>
                {copied ? t('team.copied') : team === 'ct' ? t('team.copyToT') : t('team.copyToCt')}
              </span>
            </button>
          )}
          <button type="button" onClick={onClose} className="btn-primary !py-1.5 !px-5">
            {t('common.done')}
          </button>
        </div>
      }
    >
      {/* Sub-navigation tabs */}
      <div className="flex gap-1 mb-4 bg-[#080a10] p-1 rounded-xl border border-white/[0.07]">
        {tabs.map((tabInfo) => (
          <button
            key={tabInfo.id}
            type="button"
            onClick={() => setTab(tabInfo.id)}
            className={`relative flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all ${
              tab === tabInfo.id
                ? 'bg-amber-500 text-slate-950 shadow'
                : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
            }`}
          >
            {tabInfo.label}
            {tabInfo.active && tab !== tabInfo.id && (
              <span className="absolute top-1.5 right-2 w-1.5 h-1.5 bg-emerald-400 rounded-full" />
            )}
          </button>
        ))}
      </div>

      {/* ── Finish / Skin Tab ── */}
      {tab === 'skin' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8">
            <PickerGrid
              items={paintsForWeapon}
              selectedId={currentPaintId ?? null}
              onSelect={handlePaintSelect}
              onClear={clearTeamPaint}
            />
          </div>
          <div className="lg:col-span-4 space-y-3 lg:sticky lg:top-2">
            {ShowcaseCard}
            {currentPaintId !== undefined && (
              <WearFloatBar
                wear={wears[defindex] ?? 0.01}
                seed={seeds[defindex] ?? 0}
                minFloat={currentPaint?.minFloat ?? 0}
                maxFloat={currentPaint?.maxFloat ?? 1}
                onWearChange={(w) =>
                  loadoutActions.update({ [wearsKey]: { ...wears, [defindex]: w } })
                }
                onSeedChange={(s) =>
                  loadoutActions.update({ [seedsKey]: { ...seeds, [defindex]: s } })
                }
              />
            )}
          </div>
        </div>
      )}

      {/* ── Stickers Tab ── */}
      {tab === 'stickers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8">
            <PickerGrid
              items={stickerPickerItems}
              selectedId={currentSticker.id > 0 ? currentSticker.id : null}
              onSelect={handleStickerSelect}
              searchPlaceholder={t('sticker.searchPlaceholder')}
              tile="sm"
              pageSize={140}
              showRarityFilter={true}
              showEffectFilter={true}
              loading={stickersLoading}
            />
          </div>
          <div className="lg:col-span-4 space-y-3 lg:sticky lg:top-2">
            {ShowcaseCard}

            {/* 5 Visual Sticker Slots */}
            <div className="p-3 bg-[#0a0d14]/90 rounded-xl border border-white/[0.07] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-300">{t('editor.tabStickers')}</span>
                {hasStickers && (
                  <button
                    type="button"
                    onClick={clearAllStickers}
                    className="text-[11px] text-rose-400 hover:text-rose-300 inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>{t('sticker.clearAll')}</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {[0, 1, 2, 3, 4].map((slot) => {
                  const slotSticker = stickers[slot];
                  const filled = (slotSticker?.id ?? 0) > 0;
                  const meta = filled ? stickerById.get(slotSticker.id) : undefined;
                  const active = activeStickerSlot === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setActiveStickerSlot(slot)}
                      className={`relative h-12 rounded-lg flex flex-col items-center justify-center border transition-all ${
                        active
                          ? 'bg-amber-500/15 border-amber-400 text-amber-200 shadow-[0_0_10px_rgba(245,158,11,0.2)]'
                          : filled
                            ? 'bg-white/[0.05] border-white/15 text-slate-200 hover:bg-white/[0.09]'
                            : 'bg-white/[0.02] border-white/[0.07] text-slate-500 hover:bg-white/[0.06]'
                      }`}
                    >
                      {filled && meta?.image ? (
                        <img
                          src={getStickerImageUrl(meta.image)}
                          alt=""
                          className="w-8 h-8 object-contain"
                        />
                      ) : (
                        <span className="text-xs font-bold">{slot + 1}</span>
                      )}
                      <span className="absolute top-0.5 left-1 text-[8px] font-mono opacity-60">
                        {slot + 1}
                      </span>
                    </button>
                  );
                })}
              </div>

              {currentSticker.id > 0 ? (
                (() => {
                  const data = stickerById.get(currentSticker.id);
                  return (
                    <div className="flex items-center gap-2.5 p-2 rounded-lg bg-white/[0.03] border border-white/[0.06]">
                      {data?.image && (
                        <img
                          src={getStickerImageUrl(data.image)}
                          alt=""
                          className="w-9 h-9 object-contain shrink-0"
                        />
                      )}
                      <span className="text-xs font-semibold text-white flex-1 min-w-0 truncate">
                        {data ? resolveItemName(data, lang) : `#${currentSticker.id}`}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSticker(activeStickerSlot, { id: 0 })}
                        className="p-1 text-rose-400 hover:text-rose-300"
                        title={t('common.clear')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })()
              ) : (
                <p className="text-[11px] text-slate-500 text-center py-2">
                  {t('sticker.empty')}
                </p>
              )}
            </div>

            {currentSticker.id > 0 && (
              <div className="p-3.5 bg-[#0a0d14]/90 rounded-xl border border-white/[0.07] space-y-2.5">
                <div className="flex items-center justify-between">
                  <h5 className="text-xs font-bold text-slate-300">{t('pos.title')}</h5>
                  <button
                    type="button"
                    onClick={resetStickerTransform}
                    className="text-[10px] text-slate-400 hover:text-white inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{t('pos.reset')}</span>
                  </button>
                </div>
                <SliderField
                  label={t('pos.offsetX')}
                  min={-2}
                  max={2}
                  step={0.01}
                  value={currentSticker.offsetX ?? 0}
                  onChange={(v) => handleStickerField('offsetX', v)}
                />
                <SliderField
                  label={t('pos.offsetY')}
                  min={-2}
                  max={2}
                  step={0.01}
                  value={currentSticker.offsetY ?? 0}
                  onChange={(v) => handleStickerField('offsetY', v)}
                />
                <SliderField
                  label={t('pos.scale')}
                  min={0.1}
                  max={5}
                  step={0.01}
                  value={currentSticker.scale ?? 1}
                  onChange={(v) => handleStickerField('scale', v)}
                />
                <SliderField
                  label={t('pos.rotation')}
                  min={-180}
                  max={180}
                  step={1}
                  value={currentSticker.rotation ?? 0}
                  onChange={(v) => handleStickerField('rotation', v)}
                  format={(v) => `${Math.round(v)}°`}
                />
                <SliderField
                  label={t('pos.wear')}
                  min={0}
                  max={1}
                  step={0.01}
                  value={currentSticker.wear ?? 0}
                  onChange={(v) => handleStickerField('wear', v)}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Keychain / Charm Tab ── */}
      {tab === 'keychain' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8">
            <PickerGrid
              items={keychainPickerItems}
              selectedId={hasKeychain ? keychain!.id : null}
              onSelect={handleKeychainSelect}
              onClear={clearKeychain}
              clearLabel={t('keychain.none')}
              searchPlaceholder={t('keychain.searchPlaceholder')}
              tile="sm"
              pageSize={100}
            />
          </div>
          <div className="lg:col-span-4 space-y-3 lg:sticky lg:top-2">
            {ShowcaseCard}

            {hasKeychain && keychain ? (
              <div className="p-3.5 bg-[#0a0d14]/90 rounded-xl border border-white/[0.07] space-y-3">
                {(() => {
                  const data = allKeychains.find((k) => k.id === keychain.id);
                  return (
                    <div className="flex items-center gap-2.5 pb-2.5 border-b border-white/[0.06]">
                      {data && (
                        <img
                          src={getKeychainImageUrl(data.image)}
                          alt=""
                          className="w-10 h-10 object-contain"
                        />
                      )}
                      <span className="text-xs font-bold text-white flex-1 min-w-0 truncate">
                        {data ? resolveItemName(data, lang) : `#${keychain.id}`}
                      </span>
                      <button
                        type="button"
                        onClick={clearKeychain}
                        className="p-1 text-rose-400 hover:text-rose-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })()}

                <div className="flex items-center justify-between">
                  <h5 className="text-xs font-bold text-slate-300">{t('pos.title')}</h5>
                  <button
                    type="button"
                    onClick={resetKeychainTransform}
                    className="text-[10px] text-slate-400 hover:text-white inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{t('pos.reset')}</span>
                  </button>
                </div>

                <SliderField
                  label={t('pos.offsetX')}
                  min={-5}
                  max={5}
                  step={0.01}
                  value={keychain.offsetX ?? 0}
                  onChange={(v) => handleKeychainField('offsetX', v)}
                />
                <SliderField
                  label={t('pos.offsetY')}
                  min={-5}
                  max={5}
                  step={0.01}
                  value={keychain.offsetY ?? 0}
                  onChange={(v) => handleKeychainField('offsetY', v)}
                />
                <SliderField
                  label={t('pos.offsetZ')}
                  min={-5}
                  max={5}
                  step={0.01}
                  value={keychain.offsetZ ?? 0}
                  onChange={(v) => handleKeychainField('offsetZ', v)}
                />
                <div className="flex items-center justify-between pt-1">
                  <label className="text-[11px] text-slate-400">{t('pos.seed')}</label>
                  <input
                    type="number"
                    min={0}
                    max={99999}
                    value={keychain.seed ?? 0}
                    onChange={(e) => handleKeychainField('seed', parseInt(e.target.value, 10) || 0)}
                    className="num-input !w-24"
                  />
                </div>
              </div>
            ) : (
              <div className="p-4 bg-[#0a0d14]/90 rounded-xl border border-white/[0.07] text-center text-xs text-slate-500">
                {t('keychain.none')}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Details Tab (Nametag & StatTrak™) ── */}
      {tab === 'details' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="p-5 bg-[#0a0d14]/90 rounded-xl border border-white/[0.07] space-y-5">
              {/* Nametag */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-200 flex items-center gap-2">
                  <Tag className="w-3.5 h-3.5 text-amber-400" />
                  <span>{t('weapon.nametag')}</span>
                </label>
                <input
                  type="text"
                  placeholder={t('weapon.nametagPlaceholder')}
                  value={nametag}
                  onChange={(e) => handleNametagChange(e.target.value)}
                  maxLength={64}
                  className="input-field"
                />
              </div>

              {/* StatTrak™ */}
              <div className="pt-4 border-t border-white/[0.06] space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-200 flex items-center gap-2">
                    <Award className="w-3.5 h-3.5 text-orange-400" />
                    <span>{t('weapon.stattrak')}</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleStatTrakToggle}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all border ${
                      statTrak?.enabled
                        ? 'bg-orange-500/20 text-orange-300 border-orange-400/40 shadow-[0_0_12px_rgba(251,146,60,0.18)]'
                        : 'bg-white/[0.04] text-slate-400 hover:bg-white/[0.08] border-white/[0.09]'
                    }`}
                  >
                    {statTrak?.enabled ? t('btn.enabled') : t('btn.disabled')}
                  </button>
                </div>

                {statTrak?.enabled && (
                  <div className="flex items-center justify-between pt-1">
                    <label className="text-xs text-slate-400">{t('weapon.stattrakCount')}</label>
                    <input
                      type="number"
                      min={0}
                      max={999999}
                      value={statTrak.count}
                      onChange={(e) => handleStatTrakCount(parseInt(e.target.value, 10) || 0)}
                      className="num-input !w-28"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="lg:col-span-5 space-y-3">
            {ShowcaseCard}
          </div>
        </div>
      )}
    </Modal>
  );
}
