import React, { useState } from 'react';
import { AppState, ThemePreset, ThemeColors } from '../types';
import { THEMES } from '../constants';
import {
  Layers,
  Activity,
  Maximize2,
  Minimize2,
  Sliders,
  Sparkles,
  Eye,
  EyeOff,
  Disc,
} from 'lucide-react';

interface ControlPanelProps {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  colors: ThemeColors;
}

export default function ControlPanel({ state, setState, colors }: ControlPanelProps) {
  const [isExpanded, setIsExpanded] = useState(true);

  const toggleGrid = () => setState((s) => ({ ...s, showGrid: !s.showGrid }));
  const toggleScanLine = () => setState((s) => ({ ...s, showScanLine: !s.showScanLine }));
  const toggleAuxiliary = () => setState((s) => ({ ...s, showAuxiliary: !s.showAuxiliary }));
  const toggleCallouts = () => setState((s) => ({ ...s, showCallouts: !s.showCallouts }));

  const setTheme = (theme: ThemePreset) => setState((s) => ({ ...s, theme }));
  const setTextStyle = (textStyle: 'bars' | 'blank') => setState((s) => ({ ...s, textStyle }));
  const setSpeed = (animationSpeed: AppState['animationSpeed']) =>
    setState((s) => ({ ...s, animationSpeed }));

  return (
    <div
      className="absolute bottom-8 left-8 z-30 transition-all duration-500 font-sans"
      style={{
        width: isExpanded ? '320px' : '64px',
      }}
    >
      {/* Console Box Outer Border */}
      <div
        className="backdrop-blur-md rounded-lg border transition-all duration-300"
        style={{
          borderColor: colors.primary,
          backgroundColor: 'rgba(4, 8, 13, 0.75)',
          boxShadow: `0 0 15px ${colors.glow}`,
        }}
      >
        {/* Header Bar */}
        <div
          className="flex items-center justify-between p-3 border-b cursor-pointer select-none"
          style={{ borderColor: `rgba(${parseInt(colors.primary.slice(1, 3), 16)}, ${parseInt(colors.primary.slice(3, 5), 16)}, ${parseInt(colors.primary.slice(5, 7), 16)}, 0.3)` }}
          onClick={() => setIsExpanded(!isExpanded)}
        >
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 animate-pulse" style={{ color: colors.primary }} />
            {isExpanded && (
              <span
                className="text-xs font-mono font-bold uppercase tracking-widest glow-text"
                style={{ color: colors.primary }}
              >
                SYSTEM CONSOLE
              </span>
            )}
          </div>
          <button className="focus:outline-none">
            {isExpanded ? (
              <Minimize2 className="w-4 h-4 opacity-70 hover:opacity-100" style={{ color: colors.primary }} />
            ) : (
              <Maximize2 className="w-4 h-4 opacity-70 hover:opacity-100" style={{ color: colors.primary }} />
            )}
          </button>
        </div>

        {isExpanded && (
          <div className="p-4 flex flex-col gap-4 text-xs font-mono select-none">
            {/* 1. Theme Selector */}
            <div className="flex flex-col gap-2">
              <span className="opacity-50 text-[10px] uppercase tracking-wider">Blueprint Vector Tint</span>
              <div className="grid grid-cols-5 gap-1">
                {(Object.keys(THEMES) as ThemePreset[]).map((themeName) => {
                  const themeColors = THEMES[themeName];
                  const isActive = state.theme === themeName;
                  return (
                    <button
                      key={themeName}
                      onClick={() => setTheme(themeName)}
                      className="p-1 rounded border text-[10px] uppercase font-bold transition-all duration-200 cursor-pointer"
                      style={{
                        borderColor: isActive ? colors.primary : 'rgba(255, 255, 255, 0.1)',
                        backgroundColor: isActive ? 'rgba(255, 255, 255, 0.05)' : 'transparent',
                        color: isActive ? colors.primary : '#94a3b8',
                        boxShadow: isActive ? `0 0 8px ${themeColors.glow}` : 'none',
                      }}
                    >
                      {themeName}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Visual Layers Toggle */}
            <div className="flex flex-col gap-2">
              <span className="opacity-50 text-[10px] uppercase tracking-wider">Schematic Layers</span>
              <div className="grid grid-cols-2 gap-2">
                {/* Grid */}
                <button
                  onClick={toggleGrid}
                  className="flex items-center justify-between p-2 rounded border transition-all duration-200 cursor-pointer"
                  style={{
                    borderColor: state.showGrid ? colors.primary : 'rgba(255, 255, 255, 0.1)',
                    color: state.showGrid ? colors.primary : '#94a3b8',
                  }}
                >
                  <span className="text-[10px]">GRID LAYOUT</span>
                  {state.showGrid ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                </button>
                {/* Laser scan line */}
                <button
                  onClick={toggleScanLine}
                  className="flex items-center justify-between p-2 rounded border transition-all duration-200 cursor-pointer"
                  style={{
                    borderColor: state.showScanLine ? colors.primary : 'rgba(255, 255, 255, 0.1)',
                    color: state.showScanLine ? colors.primary : '#94a3b8',
                  }}
                >
                  <span className="text-[10px]">LASER SCAN</span>
                  {state.showScanLine ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                </button>
                {/* Callout anchors */}
                <button
                  onClick={toggleCallouts}
                  className="flex items-center justify-between p-2 rounded border transition-all duration-200 cursor-pointer"
                  style={{
                    borderColor: state.showCallouts ? colors.primary : 'rgba(255, 255, 255, 0.1)',
                    color: state.showCallouts ? colors.primary : '#94a3b8',
                  }}
                >
                  <span className="text-[10px]">CALLOUTS</span>
                  {state.showCallouts ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                </button>
                {/* Auxiliary panel */}
                <button
                  onClick={toggleAuxiliary}
                  className="flex items-center justify-between p-2 rounded border transition-all duration-200 cursor-pointer"
                  style={{
                    borderColor: state.showAuxiliary ? colors.primary : 'rgba(255, 255, 255, 0.1)',
                    color: state.showAuxiliary ? colors.primary : '#94a3b8',
                  }}
                >
                  <span className="text-[10px]">AUX VIEWS</span>
                  {state.showAuxiliary ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {/* 3. Core Engine Speeds */}
            <div className="flex flex-col gap-2">
              <span className="opacity-50 text-[10px] uppercase tracking-wider">Core Energy Frequency</span>
              <div className="grid grid-cols-4 gap-1">
                {(['stop', 'slow', 'medium', 'fast'] as AppState['animationSpeed'][]).map((speed) => {
                  const isActive = state.animationSpeed === speed;
                  return (
                    <button
                      key={speed}
                      onClick={() => setSpeed(speed)}
                      className="p-1 rounded border text-[9px] uppercase font-bold transition-all duration-200 cursor-pointer"
                      style={{
                        borderColor: isActive ? colors.primary : 'rgba(255, 255, 255, 0.1)',
                        backgroundColor: isActive ? 'rgba(255, 255, 255, 0.05)' : 'transparent',
                        color: isActive ? colors.primary : '#94a3b8',
                      }}
                    >
                      {speed}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. Text Representation */}
            <div className="flex flex-col gap-2">
              <span className="opacity-50 text-[10px] uppercase tracking-wider">Aesthetic Labels Style</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setTextStyle('bars')}
                  className="p-1.5 rounded border text-[10px] uppercase font-bold transition-all duration-200 cursor-pointer"
                  style={{
                    borderColor: state.textStyle === 'bars' ? colors.primary : 'rgba(255, 255, 255, 0.1)',
                    color: state.textStyle === 'bars' ? colors.primary : '#94a3b8',
                  }}
                >
                  Tech Bars
                </button>
                <button
                  onClick={() => setTextStyle('blank')}
                  className="p-1.5 rounded border text-[10px] uppercase font-bold transition-all duration-200 cursor-pointer"
                  style={{
                    borderColor: state.textStyle === 'blank' ? colors.primary : 'rgba(255, 255, 255, 0.1)',
                    color: state.textStyle === 'blank' ? colors.primary : '#94a3b8',
                  }}
                >
                  Blank Minimal
                </button>
              </div>
            </div>

            {/* Bottom Status indicators */}
            <div
              className="mt-2 pt-2 border-t flex items-center justify-between text-[10px] opacity-60"
              style={{ borderColor: 'rgba(255, 255, 255, 0.1)' }}
            >
              <span>STATUS: LIVE_VECTOR</span>
              <span className="flex items-center gap-1">
                <span
                  className="w-2 h-2 rounded-full animate-ping"
                  style={{ backgroundColor: colors.primary }}
                />
                ONLINE
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
