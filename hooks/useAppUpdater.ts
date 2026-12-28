import { useState, useEffect, useCallback } from 'react';

export type UpdateStatus =
  | 'idle'
  | 'checking'
  | 'available'
  | 'downloading'
  | 'downloaded'
  | 'up-to-date'
  | 'dev-mode'
  | 'error';

export interface AppUpdaterState {
  status: UpdateStatus;
  currentVersion: string;
  availableVersion: string | null;
  mode: 'instant' | 'full' | null;
  sizeMB: string | null;
  percent: number;
  message: string | null;
  dismissed: boolean;
  checkForUpdates: () => Promise<void>;
  installUpdate: () => void;
  dismissBanner: () => void;
}

export function useAppUpdater(): AppUpdaterState {
  const [status, setStatus] = useState<UpdateStatus>('idle');
  const [currentVersion, setCurrentVersion] = useState<string>('');
  const [availableVersion, setAvailableVersion] = useState<string | null>(null);
  const [mode, setMode] = useState<'instant' | 'full' | null>(null);
  const [sizeMB, setSizeMB] = useState<string | null>(null);
  const [percent, setPercent] = useState<number>(0);
  const [message, setMessage] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState<boolean>(false);

  useEffect(() => {
    const api = window.electronAPI;
    if (!api) return;

    api.getAppVersion?.().then((v) => {
      if (v) setCurrentVersion(v);
    }).catch(() => {});

    const unsubscribe = api.onUpdateStatus?.((payload) => {
      setStatus(payload.status);
      if (payload.version) setAvailableVersion(payload.version);
      if (payload.mode) setMode(payload.mode);
      if (typeof payload.size === 'number' && payload.size > 0) {
        setSizeMB((payload.size / (1024 * 1024)).toFixed(1));
      }
      if (typeof payload.percent === 'number') setPercent(Math.round(payload.percent));
      if (payload.status === 'available' || payload.status === 'downloaded') {
        setDismissed(false);
        setMessage(null);
      } else if (payload.status === 'error') {
        setMessage(payload.message || 'Could not check for updates.');
      } else if (payload.status === 'up-to-date') {
        setMessage('You are on the latest version.');
      }
    });

    return () => {
      unsubscribe?.();
    };
  }, []);

  const checkForUpdates = useCallback(async () => {
    const api = window.electronAPI;
    if (!api?.checkForUpdates) {
      setStatus('dev-mode');
      setMessage('Updates are only available in the installed desktop app.');
      return;
    }

    setStatus('checking');
    setMessage(null);
    const res = await api.checkForUpdates();
    if (res?.status === 'dev-mode') {
      setStatus('dev-mode');
      setMessage(res.message || 'Auto-updates run only in the installed app.');
    } else if (res?.status === 'error') {
      setStatus('error');
      setMessage(res.error || 'Could not check for updates.');
    }
  }, []);

  const installUpdate = useCallback(() => {
    window.electronAPI?.installUpdate?.();
  }, []);

  const dismissBanner = useCallback(() => {
    setDismissed(true);
  }, []);

  return {
    status,
    currentVersion,
    availableVersion,
    mode,
    sizeMB,
    percent,
    message,
    dismissed,
    checkForUpdates,
    installUpdate,
    dismissBanner,
  };
}
