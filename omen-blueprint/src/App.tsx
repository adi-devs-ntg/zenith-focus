import React, { useState, useEffect } from 'react';
import { AppState } from './types';
import { THEMES } from './constants';
import GridBackground from './components/GridBackground';
import BlueprintHeader from './components/BlueprintHeader';
import CentralDevice from './components/CentralDevice';
import CalloutLayers from './components/CalloutLayers';
import AuxiliaryViews from './components/AuxiliaryViews';
import ControlPanel from './components/ControlPanel';

export default function App() {
  // Initialize default technical state matching the image
  const [state, setState] = useState<AppState>({
    theme: 'cyan',
    showGrid: true,
    showScanLine: true,
    showAuxiliary: true,
    showCallouts: true,
    textStyle: 'bars',
    animationSpeed: 'slow',
    activeSection: null,
    coreRotation: 0,
    rotationMode: 'auto',
  });

  const colors = THEMES[state.theme];

  // Rotate the core if requested
  useEffect(() => {
    if (state.animationSpeed === 'stop') return;
    
    let animationFrameId: number;
    let lastTime = performance.now();
    
    const speedMultiplier = 
      state.animationSpeed === 'slow' ? 0.015 :
      state.animationSpeed === 'medium' ? 0.04 : 0.1;

    const animate = (time: number) => {
      const delta = time - lastTime;
      lastTime = time;
      
      setState((prev) => ({
        ...prev,
        coreRotation: (prev.coreRotation + delta * speedMultiplier) % 360,
      }));
      
      animationFrameId = requestAnimationFrame(animate);
    };

    animationFrameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationFrameId);
  }, [state.animationSpeed]);

  const handleSetSection = (sectionId: string | null) => {
    setState((prev) => ({ ...prev, activeSection: sectionId }));
  };

  return (
    <div
      className="relative w-screen h-screen flex items-center justify-center select-none overflow-hidden transition-all duration-700 bg-[#020508]"
      style={{ backgroundColor: colors.darkBg }}
    >
      {/* 16:9 Aspect Ratio Blueprint Stage */}
      <div className="relative w-full h-full max-w-[1920px] max-h-[1080px] aspect-[16/9] flex items-center justify-center p-4">
        
        {/* Dynamic Grid Background Layer */}
        <GridBackground colors={colors} showGrid={state.showGrid} />

        {/* Technical Scanning Laser Line */}
        {state.showScanLine && (
          <div
            className="absolute inset-x-0 pointer-events-none z-20 scan-line"
            style={{
              background: `linear-gradient(to bottom, transparent 0%, ${colors.primary}40 50%, transparent 100%)`,
              height: '8%',
              opacity: 0.15,
            }}
          />
        )}

        {/* Blueprint Title Header Panel */}
        <BlueprintHeader colors={colors} textStyle={state.textStyle} />

        {/* Main Vector Drawing SVG Canvas */}
        <svg
          className="absolute inset-0 w-full h-full z-10"
          viewBox="0 0 1920 1080"
          preserveAspectRatio="xMidYMid meet"
        >
          {/* 1. Intricate Central Device */}
          <CentralDevice
            colors={colors}
            animationSpeed={state.animationSpeed}
            activeSection={state.activeSection}
            setActiveSection={handleSetSection}
            coreRotation={state.coreRotation}
          />

          {/* 2. Interactive Callout Pointer Lines */}
          {state.showCallouts && (
            <CalloutLayers
              colors={colors}
              textStyle={state.textStyle}
              activeSection={state.activeSection}
              setActiveSection={handleSetSection}
            />
          )}

          {/* 3. Margins Auxiliary/Isometric Views */}
          {state.showAuxiliary && (
            <AuxiliaryViews
              colors={colors}
              textStyle={state.textStyle}
              activeSection={state.activeSection}
              setActiveSection={handleSetSection}
            />
          )}
        </svg>

        {/* Floating System Controller Panel */}
        <ControlPanel state={state} setState={setState} colors={colors} />
        
        {/* Aesthetic Corner Specifications Text block for blueprint completeness */}
        {state.textStyle === 'bars' && (
          <div className="absolute bottom-8 right-8 z-30 flex flex-col gap-1.5 opacity-40 select-none pointer-events-none font-mono">
            <div className="flex gap-2 items-center">
              <div className="w-10 h-3 rounded-sm" style={{ backgroundColor: colors.primary }} />
              <div className="w-32 h-2 rounded-sm" style={{ backgroundColor: colors.primary }} />
            </div>
            <div className="w-24 h-1 rounded-sm" style={{ backgroundColor: colors.primary }} />
          </div>
        )}
      </div>
    </div>
  );
}
