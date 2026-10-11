import React from 'react';
import { ThemeColors } from '../types';

interface GridBackgroundProps {
  colors: ThemeColors;
  showGrid: boolean;
}

export default function GridBackground({ colors, showGrid }: GridBackgroundProps) {
  return (
    <div
      className="absolute inset-0 transition-all duration-700 select-none overflow-hidden"
      style={{
        backgroundColor: colors.darkBg,
        backgroundImage: showGrid
          ? `
            linear-gradient(to right, ${colors.lineMuted} 1px, transparent 1px),
            linear-gradient(to bottom, ${colors.lineMuted} 1px, transparent 1px),
            linear-gradient(to right, ${colors.lineThick} 1px, transparent 1px),
            linear-gradient(to bottom, ${colors.lineThick} 1px, transparent 1px)
          `
          : 'none',
        backgroundSize: '20px 20px, 20px 20px, 100px 100px, 100px 100px',
      }}
    />
  );
}
