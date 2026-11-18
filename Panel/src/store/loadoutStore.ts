import { useSyncExternalStore } from 'react';
import type { Loadout, LoadoutPreset, Team } from '../types/loadout';
import {
  areLoadoutsEqual,
  buildSavePayload,
  copyTeamLoadout,
  createDefaultLoadout,
  generateRandomizedLoadout,
  migrateLoadout,
} from '../utils/loadoutHelpers';
import { tauriApi } from '../services/tauriApi';

interface LoadoutStoreState {
  loadout: Loadout;
  savedSnapshot: Loadout;
  isDirty: boolean;
  isSaving: boolean;
  activeTeam: Team;
  autoApply: boolean;
  presets: LoadoutPreset[];
}

let state: LoadoutStoreState = {
  loadout: createDefaultLoadout(),
  savedSnapshot: createDefaultLoadout(),
  isDirty: false,
  isSaving: false,
  activeTeam: 'ct',
  autoApply: false,
  presets: [],
};

let autoApplyTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function setState(partial: Partial<LoadoutStoreState>) {
  state = { ...state, ...partial };
  emit();
}

function scheduleAutoSaveIfEnabled() {
  if (!state.autoApply || !state.isDirty) return;
  if (autoApplyTimer) clearTimeout(autoApplyTimer);
  autoApplyTimer = setTimeout(() => {
    void loadoutActions.applyToGame({ silent: true });
  }, 450);
}

export const loadoutActions = {
  hydrate(saved: Partial<Loadout> | null | undefined, presets: LoadoutPreset[], autoApply = false) {
    const normalized = migrateLoadout(saved);
    state = {
      ...state,
      loadout: normalized,
      savedSnapshot: normalized,
      isDirty: false,
      presets: Array.isArray(presets) ? presets : [],
      autoApply,
    };
    emit();
  },

  setActiveTeam(team: Team) {
    if (state.activeTeam === team) return;
    setState({ activeTeam: team });
  },

  setAutoApply(enabled: boolean) {
    setState({ autoApply: enabled });
    if (enabled && state.isDirty) {
      scheduleAutoSaveIfEnabled();
    }
  },

  update(updates: Partial<Loadout> | ((prev: Loadout) => Loadout)) {
    const next =
      typeof updates === 'function'
        ? updates(state.loadout)
        : { ...state.loadout, ...updates };
    const isDirty = !areLoadoutsEqual(next, state.savedSnapshot);
    setState({ loadout: next, isDirty });
    scheduleAutoSaveIfEnabled();
  },

  replaceLoadout(raw: Partial<Loadout>, markSaved = false) {
    const next = migrateLoadout(raw);
    const savedSnapshot = markSaved ? next : state.savedSnapshot;
    const isDirty = !areLoadoutsEqual(next, savedSnapshot);
    setState({ loadout: next, savedSnapshot, isDirty });
    if (!markSaved) scheduleAutoSaveIfEnabled();
  },

  resetToDefault(markSaved = false) {
    const clean = createDefaultLoadout();
    const savedSnapshot = markSaved ? clean : state.savedSnapshot;
    setState({
      loadout: clean,
      savedSnapshot,
      isDirty: !areLoadoutsEqual(clean, savedSnapshot),
    });
    if (!markSaved) scheduleAutoSaveIfEnabled();
  },

  syncTeam(sourceTeam: Team) {
    const next = copyTeamLoadout(state.loadout, sourceTeam);
    setState({
      loadout: next,
      isDirty: !areLoadoutsEqual(next, state.savedSnapshot),
    });
    scheduleAutoSaveIfEnabled();
  },

  rollRandomAll() {
    const next = generateRandomizedLoadout(state.loadout);
    setState({
      loadout: next,
      isDirty: !areLoadoutsEqual(next, state.savedSnapshot),
    });
    scheduleAutoSaveIfEnabled();
  },

  async applyToGame(opts?: { silent?: boolean }): Promise<boolean> {
    if (autoApplyTimer) {
      clearTimeout(autoApplyTimer);
      autoApplyTimer = null;
    }
    setState({ isSaving: true });
    try {
      const payload = buildSavePayload(state.loadout);
      await tauriApi.saveLoadout(0, payload);
      setState({
        savedSnapshot: state.loadout,
        isDirty: false,
        isSaving: false,
      });
      return true;
    } catch (err) {
      setState({ isSaving: false });
      if (!opts?.silent) {
        console.error('Failed to save loadout:', err);
      }
      return false;
    }
  },

  async saveNewPreset(name: string): Promise<LoadoutPreset> {
    const preset: LoadoutPreset = {
      id: `preset-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: name.trim(),
      updatedAt: Date.now(),
      loadout: buildSavePayload(state.loadout),
    };
    const nextPresets = [preset, ...state.presets];
    setState({ presets: nextPresets });
    await tauriApi.savePresets(nextPresets);
    return preset;
  },

  async overwritePreset(id: string): Promise<void> {
    const nextPresets = state.presets.map((p) =>
      p.id === id
        ? { ...p, updatedAt: Date.now(), loadout: buildSavePayload(state.loadout) }
        : p,
    );
    setState({ presets: nextPresets });
    await tauriApi.savePresets(nextPresets);
  },

  async deletePreset(id: string): Promise<void> {
    const nextPresets = state.presets.filter((p) => p.id !== id);
    setState({ presets: nextPresets });
    await tauriApi.savePresets(nextPresets);
  },
};

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useLoadoutStore(): LoadoutStoreState {
  return useSyncExternalStore(subscribe, () => state);
}
