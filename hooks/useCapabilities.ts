import { useState, useEffect } from 'react';
import type { PlatformCapabilities } from '../global';

const WEB_FALLBACK_CAPABILITIES: PlatformCapabilities = {
  isElectron: false,
  platform: 'web',
  activeWindowMonitoring: false,
  urlInspection: false,
  tabClose: false,
  processKill: false,
  reason: 'Running in Web/PWA — OS-level window tracking, tab closing, and app blocking require the Windows desktop app.',
};

export function useCapabilities(): PlatformCapabilities {
  const [capabilities, setCapabilities] = useState<PlatformCapabilities>(() => {
    const hasElectron = typeof window !== 'undefined' && Boolean(window.electronAPI);
    if (!hasElectron) return WEB_FALLBACK_CAPABILITIES;
    return {
      isElectron: true,
      platform: 'unknown',
      activeWindowMonitoring: Boolean(window.electronAPI?.onWindowChanged),
      urlInspection: false,
      tabClose: false,
      processKill: false,
      reason: null,
    };
  });

  useEffect(() => {
    const api = typeof window !== 'undefined' ? window.electronAPI : undefined;
    if (!api?.getCapabilities) return;
    let active = true;
    api.getCapabilities().then((caps) => {
      if (active && caps) setCapabilities(caps);
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  return capabilities;
}
