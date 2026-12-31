export type AccentThemeId = 'orange' | 'mono' | 'green' | 'red' | 'blue';

export const ACCENT_THEME_STORAGE_KEY = 'zenith_accent_theme';
export const GLASS_LEVEL_STORAGE_KEY = 'zenith_glass_level';
export const LITE_MODE_STORAGE_KEY = 'zenith_lite_mode';

export interface AccentThemeOption {
  id: AccentThemeId;
  label: string;
  swatchDark: string;
  swatchLight: string;
}

export const ACCENT_THEMES: AccentThemeOption[] = [
  { id: 'orange', label: 'Orange', swatchDark: '#FF5B1F', swatchLight: '#FF5B1F' },
  { id: 'mono', label: 'Black & White', swatchDark: '#FFFFFF', swatchLight: '#09090B' },
  { id: 'green', label: 'Green', swatchDark: '#059669', swatchLight: '#059669' },
  { id: 'red', label: 'Red', swatchDark: '#DC2626', swatchLight: '#DC2626' },
  { id: 'blue', label: 'Blue', swatchDark: '#2563EB', swatchLight: '#2563EB' },
];

const VALID_ACCENTS = new Set<AccentThemeId>(['orange', 'mono', 'green', 'red', 'blue']);

export function normalizeAccentTheme(raw?: string | null): AccentThemeId {
  const id = (raw || '').trim().toLowerCase() as AccentThemeId;
  return VALID_ACCENTS.has(id) ? id : 'orange';
}

export function getAccentTheme(): AccentThemeId {
  if (typeof localStorage === 'undefined') return 'orange';
  return normalizeAccentTheme(localStorage.getItem(ACCENT_THEME_STORAGE_KEY));
}

export function applyAccentTheme(theme: AccentThemeId): void {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-accent', normalizeAccentTheme(theme));
}

export function setAccentTheme(theme: AccentThemeId): AccentThemeId {
  const normalized = normalizeAccentTheme(theme);
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(ACCENT_THEME_STORAGE_KEY, normalized);
    } catch {
      // ignore storage errors
    }
  }
  applyAccentTheme(normalized);
  return normalized;
}

export function isAutoLiteDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const mem = (navigator as any).deviceMemory;
  const cores = navigator.hardwareConcurrency;
  return (typeof mem === 'number' && mem <= 4) || (typeof cores === 'number' && cores <= 2);
}

export function getEffectiveLiteMode(): {
  isLite: boolean;
  manualOverride: 'true' | 'false' | null;
  autoDetected: boolean;
} {
  const autoDetected = isAutoLiteDevice();
  let manualOverride: 'true' | 'false' | null = null;
  if (typeof localStorage !== 'undefined') {
    const raw = localStorage.getItem(LITE_MODE_STORAGE_KEY);
    if (raw === 'true' || raw === 'false') manualOverride = raw;
  }
  const isLite = manualOverride === 'true' ? true : manualOverride === 'false' ? false : autoDetected;
  return { isLite, manualOverride, autoDetected };
}

export function setLiteModeOverride(enabled: boolean): void {
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(LITE_MODE_STORAGE_KEY, enabled ? 'true' : 'false');
    } catch {
      // ignore storage errors
    }
  }
  if (typeof document !== 'undefined') {
    document.body.classList.toggle('lite-mode', enabled);
  }
}

export function getSavedGlassLevel(): number {
  if (typeof localStorage === 'undefined') return 5;
  const saved = localStorage.getItem(GLASS_LEVEL_STORAGE_KEY);
  if (saved !== null) {
    const parsed = parseInt(saved, 10);
    if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 10) return parsed;
  }
  if (localStorage.getItem('zenith_widget_glass') === 'true') return 6;
  return 5;
}

/**
 * Updates shared CSS variables on :root so every `.glass-panel` across the app
 * responds instantaneously to the Settings Glassmorphism 1–10 slider.
 */
export function applyGlassVariables(glassLevel: number, isLight: boolean): void {
  if (typeof document === 'undefined') return;
  const lvl = Math.max(1, Math.min(10, Math.round(glassLevel)));
  const root = document.documentElement.style;

  // Blur scales smoothly 0px -> 24px; saturation 100% -> 180%
  const blurScale = [0, 6, 10, 13, 16, 19, 21, 22, 24, 24];
  const satScale = [100, 120, 130, 140, 150, 160, 168, 174, 178, 180];
  const darkPanelAlphas = [0.02, 0.16, 0.26, 0.36, 0.46, 0.56, 0.66, 0.76, 0.86, 0.96];
  const lightPanelAlphas = [0.04, 0.22, 0.34, 0.44, 0.55, 0.66, 0.76, 0.84, 0.92, 0.98];
  const darkCardAlphas = [0.02, 0.04, 0.05, 0.06, 0.07, 0.08, 0.10, 0.12, 0.14, 0.16];
  const lightCardAlphas = [0.10, 0.20, 0.30, 0.40, 0.50, 0.60, 0.70, 0.80, 0.90, 0.96];
  const darkBorderAlphas = [0.06, 0.08, 0.09, 0.10, 0.11, 0.12, 0.13, 0.14, 0.16, 0.18];
  const lightBorderAlphas = [0.08, 0.08, 0.09, 0.10, 0.10, 0.11, 0.12, 0.13, 0.14, 0.16];

  const idx = lvl - 1;
  const blurPx = blurScale[idx];
  const satPct = satScale[idx];
  const panelBg = isLight
    ? `rgba(255, 255, 255, ${lightPanelAlphas[idx]})`
    : `rgba(14, 14, 16, ${darkPanelAlphas[idx]})`;
  const cardBg = isLight
    ? `rgba(255, 255, 255, ${lightCardAlphas[idx]})`
    : `rgba(255, 255, 255, ${darkCardAlphas[idx]})`;
  const border = isLight
    ? `rgba(15, 15, 18, ${lightBorderAlphas[idx]})`
    : `rgba(255, 255, 255, ${darkBorderAlphas[idx]})`;
  const highlight = isLight
    ? `inset 0 1px 0 rgba(255, 255, 255, ${lvl === 1 ? 0 : 0.85})`
    : `inset 0 1px 0 rgba(255, 255, 255, ${lvl === 1 ? 0 : 0.12})`;
  const shadow =
    lvl <= 1
      ? 'none'
      : isLight
      ? `0 12px 32px rgba(15, 15, 20, ${0.03 + lvl * 0.005}), ${highlight}`
      : `0 14px 36px rgba(0, 0, 0, ${0.22 + lvl * 0.025}), ${highlight}`;

  root.setProperty('--glass-bg', panelBg);
  root.setProperty('--glass-card-bg', cardBg);
  root.setProperty('--glass-blur', `${blurPx}px`);
  root.setProperty('--glass-sat', `${satPct}%`);
  root.setProperty('--glass-border', border);
  root.setProperty('--glass-highlight', highlight);
  root.setProperty('--glass-shadow', shadow);
}
