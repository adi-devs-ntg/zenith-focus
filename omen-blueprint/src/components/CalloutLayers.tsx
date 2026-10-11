import React from 'react';
import { ThemeColors } from '../types';
import { BLUEPRINT_SECTIONS, BlueprintSection } from '../constants';

interface CalloutLayersProps {
  colors: ThemeColors;
  textStyle: 'bars' | 'blank';
  activeSection: string | null;
  setActiveSection: (section: string | null) => void;
}

export default function CalloutLayers({
  colors,
  textStyle,
  activeSection,
  setActiveSection,
}: CalloutLayersProps) {
  // Helper to draw the custom polyline for the drafting label
  const getCalloutPath = (section: BlueprintSection) => {
    const { calloutX, calloutY, labelX, labelY } = section;
    const isLeft = labelX < 960;

    if (isLeft) {
      // Bends for left-side callouts
      const bendX = labelX + 150;
      return `M ${calloutX} ${calloutY} L ${bendX} ${labelY + 30} L ${labelX} ${labelY + 30}`;
    } else {
      // Bends for right-side callouts
      const bendX = labelX - 50;
      return `M ${calloutX} ${calloutY} L ${bendX} ${labelY + 30} L ${labelX + 180} ${labelY + 30}`;
    }
  };

  return (
    <g className="select-none pointer-events-none">
      {BLUEPRINT_SECTIONS.map((section) => {
        const isActive = activeSection === section.id;
        const opacity = activeSection === null ? 0.7 : isActive ? 1 : 0.25;
        const isLeft = section.labelX < 960;

        return (
          <g
            key={`callout-${section.id}`}
            className="transition-all duration-300"
            style={{ opacity }}
          >
            {/* Callout Line */}
            <path
              d={getCalloutPath(section)}
              fill="none"
              stroke={colors.primary}
              strokeWidth={isActive ? '2' : '1'}
              strokeDasharray={isActive ? 'none' : '4 1'}
              strokeOpacity={isActive ? '1' : '0.6'}
              className={isActive ? 'glow-cyan transition-all duration-300' : 'transition-all duration-300'}
            />

            {/* Target Dot on Device */}
            <circle
              cx={section.calloutX}
              cy={section.calloutY}
              r={isActive ? '5' : '3'}
              fill={colors.primary}
              stroke={colors.darkBg}
              strokeWidth="1"
              className={isActive ? 'glow-cyan' : ''}
            />

            {/* Label Block (Strict No-Text: Mock Geometric Paragraphs) */}
            <g transform={`translate(${section.labelX}, ${section.labelY})`}>
              {/* Header block (large bar mimicking the bold title) */}
              <rect
                x="0"
                y="0"
                width={isLeft ? '200' : '180'}
                height="15"
                fill={colors.primary}
                fillOpacity={isActive ? '0.9' : '0.65'}
                className={isActive ? 'glow-cyan' : ''}
              />

              {/* Description blocks (smaller thin bars representing details text lines) */}
              {textStyle === 'bars' && (
                <g transform="translate(0, 24)">
                  {section.textWidths.map((wRatio, idx) => (
                    <rect
                      key={`desc-bar-${section.id}-${idx}`}
                      x="0"
                      y={idx * 10}
                      width={(isLeft ? 200 : 180) * (wRatio / 100)}
                      height="5"
                      fill={colors.primary}
                      fillOpacity={isActive ? '0.5' : '0.3'}
                    />
                  ))}
                </g>
              )}
            </g>
          </g>
        );
      })}
    </g>
  );
}
