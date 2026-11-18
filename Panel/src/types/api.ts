export interface AppConfig {
  language: string | null;
  cs2Path: string | null;
  autoApply?: boolean;
}

export interface PluginCheckResult {
  allPresent: boolean;
  missingFiles: string[];
  versionMismatch: boolean;
  deployedVersion: string | null;
  panelVersion: string;
  counterstrikesharpInstalled: boolean;
  pathConfigured: boolean;
}

export interface DetectResult {
  candidates: string[];
  selected: string | null;
  valid: boolean;
  needsChoice: boolean;
  steamFound: boolean;
  searched: string[];
}

export interface UpdateCheckResult {
  currentVersion: string;
  latestVersion: string;
  updateAvailable: boolean;
  releaseUrl: string;
  releaseNotes: string;
}
