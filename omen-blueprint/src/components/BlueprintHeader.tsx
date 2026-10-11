import React from 'react';
import { ThemeColors } from '../types';

interface BlueprintHeaderProps {
  colors: ThemeColors;
  textStyle: 'bars' | 'blank';
}

export default function BlueprintHeader({ colors, textStyle }: BlueprintHeaderProps) {
  if (textStyle === 'blank') {
    return null;
  }

  return (
    <div className="absolute top-12 left-1/2 -translate-x-1/2 flex flex-col items-center text-center pointer-events-none select-none z-10">
      {/* 1. MAIN TITLE BAR: Mimicking "THE 'OMEN' BLUEPRINT" */}
      <div className="flex gap-2 items-center mb-3">
        {/* Decorative corner brackets left */}
        <div
          className="w-4 h-8 border-l-2 border-t-2 border-b-2"
          style={{ borderColor: colors.primary }}
        />
        
        {/* Segmented title blocks matching the exact word lengths of "THE 'OMEN' BLUEPRINT" */}
        <div className="flex gap-4 px-4">
          {/* "THE" block */}
          <div
            className="h-8 w-16 rounded-sm glow-cyan"
            style={{ backgroundColor: colors.primary, opacity: 0.9 }}
          />
          {/* "OMEN" block with inner gap */}
          <div className="flex gap-[2px]">
            <div
              className="h-8 w-6 rounded-sm glow-cyan"
              style={{ backgroundColor: colors.primary, opacity: 0.95 }}
            />
            <div
              className="h-8 w-16 rounded-sm glow-cyan"
              style={{ backgroundColor: colors.primary, opacity: 0.95 }}
            />
            <div
              className="h-8 w-6 rounded-sm glow-cyan"
              style={{ backgroundColor: colors.primary, opacity: 0.95 }}
            />
          </div>
          {/* "BLUEPRINT" block */}
          <div
            className="h-8 w-44 rounded-sm glow-cyan"
            style={{ backgroundColor: colors.primary, opacity: 0.9 }}
          />
        </div>

        {/* Decorative corner brackets right */}
        <div
          className="w-4 h-8 border-r-2 border-t-2 border-b-2"
          style={{ borderColor: colors.primary }}
        />
      </div>

      {/* 2. SUBTITLE BAR: Mimicking "CLASSIFIED / TOP SECRET" */}
      <div className="flex gap-3 items-center mb-2">
        {/* "CLASSIFIED" */}
        <div
          className="h-3 w-28 rounded-sm opacity-60"
          style={{ backgroundColor: colors.primary }}
        />
        {/* "/" */}
        <div
          className="h-3 w-1 opacity-40 rotate-12"
          style={{ backgroundColor: colors.primary }}
        />
        {/* "TOP" */}
        <div
          className="h-3 w-10 rounded-sm opacity-60"
          style={{ backgroundColor: colors.primary }}
        />
        {/* "SECRET" */}
        <div
          className="h-3 w-16 rounded-sm opacity-60"
          style={{ backgroundColor: colors.primary }}
        />
      </div>

      {/* 3. TERTIARY BAR: Mimicking "SYSTEMS DEVELOPMENT FILE" */}
      <div className="flex gap-2 items-center">
        <div
          className="h-2 w-14 rounded-sm opacity-45"
          style={{ backgroundColor: colors.primary }}
        />
        <div
          className="h-2 w-32 rounded-sm opacity-45"
          style={{ backgroundColor: colors.primary }}
        />
        <div
          className="h-2 w-12 rounded-sm opacity-45"
          style={{ backgroundColor: colors.primary }}
        />
      </div>

      {/* Fine Horizontal Dividing lines */}
      <div className="flex items-center gap-1 mt-4">
        <div className="w-12 h-[1px] opacity-30" style={{ backgroundColor: colors.primary }} />
        <div className="w-2 h-2 rounded-full opacity-60" style={{ backgroundColor: colors.primary }} />
        <div className="w-320 h-[1px] opacity-40" style={{ backgroundColor: colors.primary }} />
        <div className="w-2 h-2 rounded-full opacity-60" style={{ backgroundColor: colors.primary }} />
        <div className="w-12 h-[1px] opacity-30" style={{ backgroundColor: colors.primary }} />
      </div>
    </div>
  );
}
