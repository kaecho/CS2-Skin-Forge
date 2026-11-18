import { useEffect, useState } from 'react';
import { getVersion } from '@tauri-apps/api/app';

let cachedVersion: string | null = null;

/** Reads the app version from Tauri (single source of truth: tauri.conf.json). */
export function useAppVersion(): string {
  const [version, setVersion] = useState<string>(cachedVersion ?? '');

  useEffect(() => {
    if (cachedVersion) return;
    getVersion()
      .then((v) => {
        cachedVersion = v;
        setVersion(v);
      })
      .catch(() => setVersion('2.0.0'));
  }, []);

  return version;
}
