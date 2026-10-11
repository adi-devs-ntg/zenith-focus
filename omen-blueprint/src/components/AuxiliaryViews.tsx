import React, { useState } from 'react';
import { ThemeColors } from '../types';

interface AuxiliaryViewsProps {
  colors: ThemeColors;
  textStyle: 'bars' | 'blank';
  activeSection: string | null;
  setActiveSection: (section: string | null) => void;
}

export default function AuxiliaryViews({ colors, textStyle, activeSection, setActiveSection }: AuxiliaryViewsProps) {
  // Local state for interactive switches or ticks
  const [legendStates, setLegendStates] = useState([true, true, false, false]);
  const [activeSegment, setActiveSegment] = useState<number | null>(null);

  // Helper to render abstract text lines mimicking technical titles or descriptions
  const renderMockText = (widthRatios: number[], height = 5, gap = 4, className = '') => {
    if (textStyle === 'blank') return null;
    return (
      <div className={`flex flex-col gap-[${gap}px] ${className}`} style={{ gap: `${gap}px` }}>
        {widthRatios.map((w, index) => (
          <div
            key={`mock-text-${index}`}
            className="rounded-sm transition-all duration-300"
            style={{
              width: `${w}%`,
              height: `${height}px`,
              backgroundColor: colors.primary,
              opacity: index === 0 ? 0.75 : 0.45,
            }}
          />
        ))}
      </div>
    );
  };

  return (
    <g className="select-none">
      {/* ================================================================= */}
      {/* 1. TOP-LEFT AUXILIARY: SMALL ROTATED NESTED DIAMOND WIREFRAME    */}
      {/* ================================================================= */}
      <g transform="translate(250, 200)" className="transition-all duration-300 hover:scale-105 cursor-pointer">
        {/* Hover detection area */}
        <circle cx="0" cy="0" r="80" fill="transparent" />
        
        {/* Outermost wireframe */}
        <polygon points="0,-70 70,0 0,70 -70,0" fill="none" stroke={colors.primary} strokeWidth="1" strokeOpacity="0.4" />
        <polygon points="0,-60 60,0 0,60 -60,0" fill="none" stroke={colors.primary} strokeWidth="1.5" strokeOpacity="0.85" className="glow-cyan" />
        <polygon points="0,-45 45,0 0,45 -45,0" fill="none" stroke={colors.primary} strokeWidth="1" strokeOpacity="0.6" strokeDasharray="3 3" />
        <circle cx="0" cy="0" r="20" fill="none" stroke={colors.primary} strokeWidth="1" strokeOpacity="0.5" />
        <circle cx="0" cy="0" r="5" fill={colors.primary} stroke="none" />
        
        {/* Radial cross lines */}
        <line x1="-80" y1="0" x2="80" y2="0" stroke={colors.primary} strokeWidth="0.5" strokeOpacity="0.3" strokeDasharray="2 2" />
        <line x1="0" y1="-80" x2="0" y2="80" stroke={colors.primary} strokeWidth="0.5" strokeOpacity="0.3" strokeDasharray="2 2" />
        
        {/* Subtle angle markings */}
        <path d="M -50 -50 L -45 -50 L -50 -45 Z" fill="none" stroke={colors.primary} strokeWidth="1" strokeOpacity="0.6" />
        <path d="M 50 -50 L 45 -50 L 50 -45 Z" fill="none" stroke={colors.primary} strokeWidth="1" strokeOpacity="0.6" />
        <path d="M -50 50 L -45 50 L -50 45 Z" fill="none" stroke={colors.primary} strokeWidth="1" strokeOpacity="0.6" />
        <path d="M 50 50 L 45 50 L 50 45 Z" fill="none" stroke={colors.primary} strokeWidth="1" strokeOpacity="0.6" />
      </g>


      {/* ================================================================= */}
      {/* 2. MIDDLE-LEFT AUXILIARY: CAPSULE SIDE-VIEW OF CORE              */}
      {/* ================================================================= */}
      <g transform="translate(130, 330)" className="transition-all duration-300">
        {/* Title Indicator Block */}
        <line x1="0" y1="0" x2="160" y2="0" stroke={colors.primary} strokeWidth="1" strokeOpacity="0.4" />
        <line x1="0" y1="0" x2="0" y2="340" stroke={colors.primary} strokeWidth="1" strokeOpacity="0.4" />
        
        {/* Main capsule housing (side profile) */}
        <g transform="translate(110, 0)">
          {/* Outer capsule contour */}
          <rect
            x="-20"
            y="20"
            width="40"
            height="300"
            rx="12"
            fill="none"
            stroke={colors.primary}
            strokeWidth="2"
            strokeOpacity="0.85"
            className="glow-cyan"
          />
          {/* Inner chassis segments */}
          <rect x="-14" y="28" width="28" height="284" rx="8" fill="none" stroke={colors.primary} strokeWidth="1" strokeOpacity="0.4" />
          <line x1="0" y1="20" x2="0" y2="320" stroke={colors.primary} strokeWidth="1.5" strokeDasharray="10 5" strokeOpacity="0.6" />

          {/* Detailed horizontal slot incisions */}
          {Array.from({ length: 9 }).map((_, i) => {
            const y = 50 + i * 30;
            return (
              <g key={`side-slot-${i}`} className="transition-all duration-200 hover:opacity-100 opacity-70">
                <rect x="-10" y={y} width="20" height="8" rx="2" fill="none" stroke={colors.primary} strokeWidth="1" />
                <line x1="-6" y1={y + 4} x2="6" y2={y + 4} stroke={colors.primary} strokeWidth="1.5" />
              </g>
            );
          })}

          {/* Central thick mechanical interface band */}
          <rect x="-24" y="155" width="48" height="30" rx="3" fill={colors.darkBg} stroke={colors.primary} strokeWidth="2" className="glow-cyan" />
          <line x1="-24" y1="170" x2="24" y2="170" stroke={colors.primary} strokeWidth="1" />
          <circle cx="-12" cy="170" r="2" fill={colors.primary} />
          <circle cx="12" cy="170" r="2" fill={colors.primary} />
          
          {/* Small technical notes indicator line */}
          <path d="M 24 170 L 60 170 L 75 185" fill="none" stroke={colors.primary} strokeWidth="1" strokeOpacity="0.8" />
          {/* Technical horizontal details pointers */}
          <line x1="-20" y1="20" x2="-40" y2="20" stroke={colors.primary} strokeWidth="1" strokeOpacity="0.5" />
          <line x1="-20" y1="320" x2="-40" y2="320" stroke={colors.primary} strokeWidth="1" strokeOpacity="0.5" />
        </g>
      </g>


      {/* ================================================================= */}
      {/* 3. BOTTOM-LEFT AUXILIARY: 3D CONE / CUT-DIAMOND WIREFRAME       */}
      {/* ================================================================= */}
      <g transform="translate(130, 720)" className="transition-all duration-300">
        {/* Framing border */}
        <line x1="0" y1="0" x2="160" y2="0" stroke={colors.primary} strokeWidth="1" strokeOpacity="0.4" />
        <line x1="0" y1="0" x2="0" y2="190" stroke={colors.primary} strokeWidth="1" strokeOpacity="0.4" />

        <g transform="translate(110, 90)">
          {/* Top wide hexagon/diamond face */}
          <polygon
            points="-70,-45 -35,-60 35,-60 70,-45 35,-30 -35,-30"
            fill="none"
            stroke={colors.primary}
            strokeWidth="1.5"
            strokeOpacity="0.85"
            className="glow-cyan"
          />
          
          {/* Lines going down to the sharp bottom apex vertex */}
          <line x1="-70" y1="-45" x2="0" y2="55" stroke={colors.primary} strokeWidth="1.5" strokeOpacity="0.85" />
          <line x1="-35" y1="-30" x2="0" y2="55" stroke={colors.primary} strokeWidth="2" strokeOpacity="0.9" className="glow-cyan" />
          <line x1="35" y1="-30" x2="0" y2="55" stroke={colors.primary} strokeWidth="2" strokeOpacity="0.9" className="glow-cyan" />
          <line x1="70" y1="-45" x2="0" y2="55" stroke={colors.primary} strokeWidth="1.5" strokeOpacity="0.85" />
          
          {/* Hidden/Muted structural support lines in background */}
          <line x1="-35" y1="-60" x2="0" y2="55" stroke={colors.primary} strokeWidth="1" strokeOpacity="0.3" strokeDasharray="3 3" />
          <line x1="35" y1="-60" x2="0" y2="55" stroke={colors.primary} strokeWidth="1" strokeOpacity="0.3" strokeDasharray="3 3" />
          
          {/* Horizontal reinforcing rings inside cone */}
          <polygon
            points="-42,-5 -21,-14 21,-14 42,-5 21,4 -21,4"
            fill="none"
            stroke={colors.primary}
            strokeWidth="1"
            strokeOpacity="0.5"
            strokeDasharray="4 2"
          />
          <polygon
            points="-21,25 -10,20 10,20 21,25 10,30 -10,30"
            fill="none"
            stroke={colors.primary}
            strokeWidth="1"
            strokeOpacity="0.3"
          />

          {/* Dimension ticks indicator */}
          <line x1="70" y1="-45" x2="90" y2="-45" stroke={colors.primary} strokeWidth="1" strokeOpacity="0.6" />
          <line x1="0" y1="55" x2="90" y2="55" stroke={colors.primary} strokeWidth="1" strokeOpacity="0.6" />
          <line x1="85" y1="-45" x2="85" y2="55" stroke={colors.primary} strokeWidth="1" strokeOpacity="0.6" strokeDasharray="2 2" />
        </g>
      </g>


      {/* ================================================================= */}
      {/* 4. TOP-RIGHT AUXILIARY: LOW-ANGLE ISOMETRIC GEMSTONE WIREFRAME   */}
      {/* ================================================================= */}
      <g transform="translate(1550, 140)" className="transition-all duration-300">
        {/* Frame borders */}
        <line x1="120" y1="0" x2="0" y2="0" stroke={colors.primary} strokeWidth="1" strokeOpacity="0.4" />
        <line x1="120" y1="0" x2="120" y2="150" stroke={colors.primary} strokeWidth="1" strokeOpacity="0.4" />

        <g transform="translate(0, 75)">
          {/* Low angle isometric projection of the diamond core */}
          {/* Upper canopy polygon */}
          <polygon
            points="-50,-35 0,-50 50,-35 80,-5 0,15 -80,-5"
            fill="none"
            stroke={colors.primary}
            strokeWidth="1.5"
            strokeOpacity="0.85"
            className="glow-cyan"
          />
          {/* Bottom converging core shape */}
          <polygon
            points="-80,-5 0,55 80,-5 50,-35 0,-50 -50,-35"
            fill="none"
            stroke={colors.primary}
            strokeWidth="1"
            strokeOpacity="0.5"
          />
          {/* Central ridge lines */}
          <line x1="0" y1="-50" x2="0" y2="15" stroke={colors.primary} strokeWidth="1.5" strokeOpacity="0.8" />
          <line x1="0" y1="15" x2="0" y2="55" stroke={colors.primary} strokeWidth="2" strokeOpacity="0.9" className="glow-cyan" />
          <line x1="-50" y1="-35" x2="0" y2="15" stroke={colors.primary} strokeWidth="1" strokeOpacity="0.7" />
          <line x1="50" y1="-35" x2="0" y2="15" stroke={colors.primary} strokeWidth="1" strokeOpacity="0.7" />
          
          <line x1="-80" y1="-5" x2="0" y2="15" stroke={colors.primary} strokeWidth="1" strokeOpacity="0.7" />
          <line x1="80" y1="-5" x2="0" y2="15" stroke={colors.primary} strokeWidth="1" strokeOpacity="0.7" />
          
          {/* Floating diagnostic nodes */}
          <circle cx="0" cy="-50" r="3" fill={colors.primary} />
          <circle cx="-80" cy="-5" r="3" fill={colors.primary} />
          <circle cx="80" cy="-5" r="3" fill={colors.primary} />
          <circle cx="0" cy="55" r="3" fill={colors.primary} />
        </g>
      </g>


      {/* ================================================================= */}
      {/* 5. MIDDLE-RIGHT AUXILIARY: MECHANICAL CONNECTOR / SWITCH ASSEMBLY*/}
      {/* ================================================================= */}
      <g transform="translate(1550, 310)" className="transition-all duration-300">
        <line x1="120" y1="0" x2="120" y2="360" stroke={colors.primary} strokeWidth="1" strokeOpacity="0.4" />
        <line x1="120" y1="360" x2="0" y2="360" stroke={colors.primary} strokeWidth="1" strokeOpacity="0.4" />

        <g transform="translate(0, 180)">
          {/* Vertical core bar */}
          <rect x="-10" y="-120" width="20" height="240" rx="3" fill="none" stroke={colors.primary} strokeWidth="1.5" strokeOpacity="0.5" />
          <line x1="0" y1="-120" x2="0" y2="120" stroke={colors.primary} strokeWidth="1" strokeDasharray="5 5" strokeOpacity="0.6" />

          {/* Sliding measurement ring/cap */}
          <rect x="-18" y="-90" width="36" height="18" rx="2" fill={colors.darkBg} stroke={colors.primary} strokeWidth="2" className="glow-cyan" />
          <line x1="-18" y1="-81" x2="18" y2="-81" stroke={colors.primary} strokeWidth="1" />

          {/* Central thick mounting collar */}
          <rect x="-24" y="-20" width="48" height="40" rx="4" fill="none" stroke={colors.primary} strokeWidth="2" strokeOpacity="0.9" className="glow-cyan" />
          <line x1="-24" y1="0" x2="24" y2="0" stroke={colors.primary} strokeWidth="1" />
          <circle cx="0" cy="0" r="6" fill="none" stroke={colors.primary} strokeWidth="1.5" />

          {/* Lower lock bolt and thread grooves */}
          <g transform="translate(0, 60)">
            <rect x="-15" y="0" width="30" height="15" fill="none" stroke={colors.primary} strokeWidth="1.5" />
            <line x1="-12" y1="4" x2="12" y2="4" stroke={colors.primary} strokeWidth="1" />
            <line x1="-12" y1="8" x2="12" y2="8" stroke={colors.primary} strokeWidth="1" />
            <line x1="-12" y1="12" x2="12" y2="12" stroke={colors.primary} strokeWidth="1" />
          </g>

          {/* Measurement scale markers (ticks on left) */}
          {Array.from({ length: 11 }).map((_, i) => {
            const y = -100 + i * 20;
            const isMajor = i % 5 === 0;
            return (
              <line
                key={`mech-scale-${i}`}
                x1="-32"
                y1={y}
                x2={isMajor ? '-18' : '-24'}
                y2={y}
                stroke={colors.primary}
                strokeWidth={isMajor ? '1.5' : '1'}
                strokeOpacity={isMajor ? '0.8' : '0.4'}
              />
            );
          })}

          {/* Visual selector buttons labeled 1, 2, 3, 4, 5, 6 as interactive toggle boxes on right */}
          <g transform="translate(32, -80)">
            {Array.from({ length: 6 }).map((_, i) => {
              const y = i * 26;
              const isSelected = activeSegment === i;
              return (
                <g
                  key={`switch-block-${i}`}
                  transform={`translate(0, ${y})`}
                  className="cursor-pointer"
                  onClick={() => setActiveSegment(isSelected ? null : i)}
                >
                  <rect
                    x="0"
                    y="0"
                    width="18"
                    height="18"
                    rx="3"
                    fill={isSelected ? colors.primary : colors.darkBg}
                    fillOpacity={isSelected ? 0.35 : 0.1}
                    stroke={colors.primary}
                    strokeWidth={isSelected ? '2' : '1'}
                    className={isSelected ? 'glow-cyan' : ''}
                  />
                  {/* Small inner indicator design */}
                  <line x1="4" y1="9" x2="14" y2="9" stroke={colors.primary} strokeWidth="1.5" strokeOpacity={isSelected ? 1 : 0.6} />
                  {isMajorSegment(i) && (
                    <circle cx="9" cy="9" r="2.5" fill={colors.primary} />
                  )}
                </g>
              );
            })}
          </g>
        </g>
      </g>


      {/* ================================================================= */}
      {/* 6. BOTTOM-RIGHT AUXILIARY: LEGEND TABLE & REVISION DETAILS        */}
      {/* ================================================================= */}
      <g transform="translate(1550, 710)" className="transition-all duration-300">
        {/* Outermost border framing the double panel */}
        <line x1="120" y1="0" x2="120" y2="210" stroke={colors.primary} strokeWidth="1" strokeOpacity="0.4" />

        {/* Dynamic Legend Panel */}
        <g transform="translate(-180, 20)">
          {/* Header Panel Outline */}
          <rect x="0" y="0" width="280" height="180" fill="none" stroke={colors.primary} strokeWidth="1.5" strokeOpacity="0.8" />
          
          {/* Panel title mock-block */}
          <rect x="10" y="10" width="80" height="12" fill={colors.primary} fillOpacity="0.8" className="glow-cyan" />
          <line x1="10" y1="30" x2="270" y2="30" stroke={colors.primary} strokeWidth="1" strokeOpacity="0.5" />

          {/* Interactive Legend items */}
          {legendStates.map((isActive, index) => {
            const y = 45 + index * 30;
            return (
              <g
                key={`legend-item-${index}`}
                transform={`translate(10, ${y})`}
                className="cursor-pointer group"
                onClick={() => {
                  const copy = [...legendStates];
                  copy[index] = !copy[index];
                  setLegendStates(copy);
                }}
              >
                {/* Status Indicator circle light */}
                <circle
                  cx="245"
                  cy="10"
                  r="5"
                  fill={isActive ? colors.primary : 'none'}
                  stroke={colors.primary}
                  strokeWidth="1.5"
                  className={isActive ? 'glow-cyan' : ''}
                />
                
                {/* Horizontal text bars indicating the status item name */}
                <g className="transition-all duration-200 group-hover:opacity-100 opacity-80">
                  <rect x="0" y="4" width={index === 0 ? 110 : index === 1 ? 130 : index === 2 ? 100 : 120} height="7" fill={colors.primary} fillOpacity="0.75" />
                  <rect x="0" y="14" width={index === 0 ? 40 : index === 1 ? 55 : index === 2 ? 30 : 50} height="4" fill={colors.primary} fillOpacity="0.4" />
                </g>
                <line x1="0" y1="24" x2="260" y2="24" stroke={colors.primary} strokeWidth="0.5" strokeOpacity="0.25" />
              </g>
            );
          })}
        </g>

        {/* Dynamic Revision Code Indicator (Bottom Right Corner) */}
        <g transform="translate(-180, 210)">
          <rect x="0" y="0" width="280" height="110" fill="none" stroke={colors.primary} strokeWidth="1.5" strokeOpacity="0.8" />
          
          {/* Left Block: Revision details */}
          <g transform="translate(15, 15)">
            {/* Revision title (mimicking REVISION 1.3) */}
            <rect x="0" y="5" width="100" height="14" fill={colors.primary} fillOpacity="0.8" />
            <rect x="0" y="24" width="70" height="6" fill={colors.primary} fillOpacity="0.45" />
          </g>

          {/* Right Block: Approved by details */}
          <g transform="translate(15, 60)">
            {/* Approved title (mimicking APPROVED BY: [REDACTED]) */}
            <rect x="0" y="5" width="140" height="12" fill={colors.primary} fillOpacity="0.5" />
            <rect x="0" y="22" width="180" height="14" fill={colors.primary} fillOpacity="0.85" className="glow-cyan" />
          </g>
        </g>
      </g>
    </g>
  );

  function isMajorSegment(i: number) {
    return i === 1 || i === 3 || i === 5;
  }
}
