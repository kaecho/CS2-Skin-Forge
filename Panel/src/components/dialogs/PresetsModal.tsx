import { useState } from 'react';
import {
  FolderHeart,
  Plus,
  Download,
  Upload,
  Play,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { open, save } from '@tauri-apps/plugin-dialog';
import { tauriApi } from '../../services/tauriApi';
import { useT } from '../../i18n';
import { useLoadoutStore, loadoutActions } from '../../store/loadoutStore';
import { pushToast } from '../../store/toastStore';
import { buildSavePayload, getLoadoutStats } from '../../utils/loadoutHelpers';
import Modal from '../ui/Modal';

interface PresetsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function PresetsModal({ isOpen, onClose }: PresetsModalProps) {
  const { t } = useT();
  const { loadout, presets } = useLoadoutStore();
  const [nameInput, setNameInput] = useState('');
  const [busy, setBusy] = useState(false);

  if (!isOpen) return null;

  const handleSaveNew = async () => {
    const trimmed = nameInput.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    try {
      await loadoutActions.saveNewPreset(trimmed);
      setNameInput('');
      pushToast(t('presets.saved', { name: trimmed }), 'success');
    } catch (err) {
      pushToast(String(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleLoadPreset = (presetName: string, presetLoadout: typeof loadout) => {
    loadoutActions.replaceLoadout(presetLoadout, false);
    pushToast(t('presets.loaded', { name: presetName }), 'success');
    onClose();
  };

  const handleOverwrite = async (id: string, presetName: string) => {
    setBusy(true);
    try {
      await loadoutActions.overwritePreset(id);
      pushToast(t('presets.saved', { name: presetName }), 'success');
    } catch (err) {
      pushToast(String(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    setBusy(true);
    try {
      await loadoutActions.deletePreset(id);
    } catch (err) {
      pushToast(String(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleExportJson = async () => {
    try {
      const target = await save({
        defaultPath: 'cs2-skin-forge-loadout.json',
        filters: [{ name: 'JSON', extensions: ['json'] }],
      });
      if (!target) return;
      await tauriApi.exportLoadoutFile(target, buildSavePayload(loadout));
      pushToast(t('presets.exported'), 'success');
    } catch (err) {
      pushToast(String(err), 'error');
    }
  };

  const handleImportJson = async () => {
    try {
      const selected = await open({
        multiple: false,
        directory: false,
        filters: [{ name: 'JSON', extensions: ['json'] }],
      });
      if (!selected || typeof selected !== 'string') return;
      const imported = await tauriApi.importLoadoutFile(selected);
      loadoutActions.replaceLoadout(imported, false);
      pushToast(t('presets.imported'), 'success');
      onClose();
    } catch (err) {
      pushToast(String(err), 'error');
    }
  };

  return (
    <Modal
      size="lg"
      title={
        <span className="flex items-center gap-2">
          <FolderHeart className="w-4 h-4 text-amber-400" />
          <span>{t('presets.title')}</span>
        </span>
      }
      onClose={onClose}
      headerExtra={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleImportJson}
            className="btn-secondary !py-1 !px-2.5 !text-xs"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{t('presets.importJson')}</span>
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="btn-secondary !py-1 !px-2.5 !text-xs"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t('presets.exportJson')}</span>
          </button>
        </div>
      }
      footer={
        <div className="flex justify-end">
          <button type="button" onClick={onClose} className="btn-secondary">
            {t('common.close')}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <p className="text-xs text-slate-400">{t('presets.subtitle')}</p>

        {/* Save Current Loadout Form */}
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void handleSaveNew();
            }}
            placeholder={t('presets.namePlaceholder')}
            maxLength={48}
            className="forge-input flex-1"
          />
          <button
            type="button"
            onClick={handleSaveNew}
            disabled={!nameInput.trim() || busy}
            className="btn-primary shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{t('presets.saveNew')}</span>
          </button>
        </div>

        {/* Saved Presets List */}
        {presets.length === 0 ? (
          <div className="p-8 rounded-2xl bg-white/[0.02] border border-dashed border-white/[0.08] text-center text-xs text-slate-500">
            {t('presets.empty')}
          </div>
        ) : (
          <div className="space-y-2 max-h-[48vh] overflow-y-auto pr-1">
            {presets.map((preset) => {
              const stats = getLoadoutStats(preset.loadout);
              const updatedStr = new Date(preset.updatedAt).toLocaleString();
              return (
                <div
                  key={preset.id}
                  className="p-3.5 rounded-xl bg-[#131824] border border-white/[0.07] hover:border-white/[0.14] flex items-center justify-between gap-3 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-white truncate">{preset.name}</div>
                    <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-slate-400 font-mono">
                      <span>CT {stats.ctWeapons}</span>
                      <span>·</span>
                      <span>T {stats.tWeapons}</span>
                      {stats.stickersCount > 0 && (
                        <>
                          <span>·</span>
                          <span>{stats.stickersCount} Stickers</span>
                        </>
                      )}
                      <span>·</span>
                      <span className="text-slate-500">{updatedStr}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleLoadPreset(preset.name, preset.loadout)}
                      className="btn-primary !py-1.5 !px-3 !text-xs"
                    >
                      <Play className="w-3 h-3" />
                      <span>{t('presets.load')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOverwrite(preset.id, preset.name)}
                      disabled={busy}
                      className="btn-secondary !py-1.5 !px-2.5 !text-xs"
                      title={t('presets.overwrite')}
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{t('presets.overwrite')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(preset.id)}
                      disabled={busy}
                      className="btn-danger !py-1.5 !px-2.5 !text-xs"
                      title={t('presets.delete')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}
