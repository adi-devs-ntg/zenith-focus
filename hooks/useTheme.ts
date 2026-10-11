import { useState, useEffect } from 'react';
import { THEMES } from '../wallpaper/constants';
import type { ThemePreset, ThemeColors } from '../wallpaper/types';

export function useTheme() {
  const [themeName, setThemeName] = useState<ThemePreset>(() => {
    return (localStorage.getItem('zenith_theme') as ThemePreset) || 'cyan';
  });

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'zenith_theme' && e.newValue) {
        setThemeName(e.newValue as ThemePreset);
      }
    };
    
    // Listen to changes from other windows
    window.addEventListener('storage', handleStorage);
    
    // Also set up a custom event listener for same-window updates
    // In case the widget and the controller are in the same window,
    // the 'storage' event won't trigger for the window that made the change.
    const handleLocalUpdate = (e: CustomEvent) => {
      if (e.detail && e.detail.theme) {
        setThemeName(e.detail.theme as ThemePreset);
      }
    };
    window.addEventListener('zenith_theme_changed', handleLocalUpdate as EventListener);
    
    return () => {
        window.removeEventListener('storage', handleStorage);
        window.removeEventListener('zenith_theme_changed', handleLocalUpdate as EventListener);
    };
  }, []);

  return { themeName, colors: THEMES[themeName] };
}
