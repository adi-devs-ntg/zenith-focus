export type ThemePreset = 'cyan' | 'emerald' | 'amber' | 'crimson' | 'ice';

export interface ThemeColors {
  primary: string;
  secondary: string;
  darkBg: string;
  gridBg: string;
  glow: string;
  lineMuted: string;
  lineThick: string;
}

export interface AppState {
  theme: ThemePreset;
  showGrid: boolean;
  showScanLine: boolean;
  showAuxiliary: boolean;
  showCallouts: boolean;
  textStyle: 'bars' | 'blank';
  animationSpeed: 'stop' | 'slow' | 'medium' | 'fast';
  activeSection: string | null;
  coreRotation: number;
  rotationMode: 'auto' | 'interactive';
}
