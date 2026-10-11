import { ThemePreset, ThemeColors } from './types';

export const THEMES: Record<ThemePreset, ThemeColors> = {
  cyan: {
    primary: '#22d3ee',
    secondary: '#0891b2',
    darkBg: '#04080D',
    gridBg: '#0B1520',
    glow: 'rgba(34, 211, 238, 0.35)',
    lineMuted: 'rgba(34, 211, 238, 0.03)',
    lineThick: 'rgba(34, 211, 238, 0.08)'
  },
  emerald: {
    primary: '#34d399',
    secondary: '#059669',
    darkBg: '#020604',
    gridBg: '#06120c',
    glow: 'rgba(52, 211, 153, 0.35)',
    lineMuted: 'rgba(52, 211, 153, 0.03)',
    lineThick: 'rgba(52, 211, 153, 0.08)'
  },
  amber: {
    primary: '#fbbf24',
    secondary: '#d97706',
    darkBg: '#0b0702',
    gridBg: '#1b1206',
    glow: 'rgba(251, 191, 36, 0.35)',
    lineMuted: 'rgba(251, 191, 36, 0.03)',
    lineThick: 'rgba(251, 191, 36, 0.08)'
  },
  crimson: {
    primary: '#f87171',
    secondary: '#dc2626',
    darkBg: '#080202',
    gridBg: '#1c0707',
    glow: 'rgba(248, 113, 113, 0.35)',
    lineMuted: 'rgba(248, 113, 113, 0.03)',
    lineThick: 'rgba(248, 113, 113, 0.08)'
  },
  ice: {
    primary: '#e2f8ff',
    secondary: '#38bdf8',
    darkBg: '#030712',
    gridBg: '#0b1329',
    glow: 'rgba(226, 248, 255, 0.45)',
    lineMuted: 'rgba(226, 248, 255, 0.03)',
    lineThick: 'rgba(226, 248, 255, 0.08)'
  }
};

export interface BlueprintSection {
  id: string;
  name: string;
  description: string;
  calloutX: number;
  calloutY: number;
  labelX: number;
  labelY: number;
  textWidths: number[]; // Width ratios for the mock text bars
}

export const BLUEPRINT_SECTIONS: BlueprintSection[] = [
  {
    id: 'protocol',
    name: 'OMEN PROTOCOL INTEGRATION',
    description: 'Main communication backbone linking protocol handlers to core subsystems.',
    calloutX: 820,
    calloutY: 400,
    labelX: 520,
    labelY: 210,
    textWidths: [80, 100, 90, 60]
  },
  {
    id: 'amplifier',
    name: 'SIGNAL AMPLIFIER NODE 4',
    description: 'Dual-band orbital resonant feedback loop stabilizer with direct telemetry link.',
    calloutX: 1100,
    calloutY: 400,
    labelX: 1210,
    labelY: 230,
    textWidths: [100, 85, 95, 70]
  },
  {
    id: 'omen_redacted',
    name: 'PROJECT "OMEN" [REDACTED]',
    description: 'Classified auxiliary core engine matrix for multi-dimensional calculations.',
    calloutX: 1150,
    calloutY: 500,
    labelX: 1250,
    labelY: 350,
    textWidths: [90, 95, 80, 65]
  },
  {
    id: 'data_uplink',
    name: 'DATA UPLINK (OMEN-SPE)',
    description: 'High-altitude sub-harmonic array mapping secure spatial transactions.',
    calloutX: 1100,
    calloutY: 680,
    labelX: 1210,
    labelY: 740,
    textWidths: [100, 90, 75, 45]
  },
  {
    id: 'power_supply',
    name: 'POWER SUPPLY (12V/5A)',
    description: 'Isolated galvanic copper core transformer stabilizing structural energy grids.',
    calloutX: 960,
    calloutY: 800,
    labelX: 1100,
    labelY: 850,
    textWidths: [90, 100, 85, 55]
  },
  {
    id: 'signal_amplifier_node',
    name: 'SIGNAL AMPLIFIER NODE',
    description: 'Localized transceiver array tracking dynamic resonant waves.',
    calloutX: 820,
    calloutY: 680,
    labelX: 520,
    labelY: 740,
    textWidths: [85, 95, 80, 50]
  }
];
