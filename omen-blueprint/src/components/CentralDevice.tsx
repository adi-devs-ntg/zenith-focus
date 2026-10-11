import React from 'react';
import { ThemeColors } from '../types';

interface CentralDeviceProps {
  colors: ThemeColors;
  animationSpeed: 'stop' | 'slow' | 'medium' | 'fast';
  activeSection: string | null;
  setActiveSection: (section: string | null) => void;
  coreRotation: number;
}

export default function CentralDevice({
  colors,
  animationSpeed,
  activeSection,
  setActiveSection,
  coreRotation,
}: CentralDeviceProps) {
  // Speed mapping for the CSS spinning animation
  const getSpinClass = () => {
    if (animationSpeed === 'stop') return '';
    if (animationSpeed === 'slow') return 'animate-[spin_40s_linear_infinite]';
    if (animationSpeed === 'medium') return 'animate-[spin_20s_linear_infinite]';
    return 'animate-[spin_8s_linear_infinite]';
  };

  const getCounterSpinClass = () => {
    if (animationSpeed === 'stop') return '';
    if (animationSpeed === 'slow') return 'animate-[spin_50s_linear_infinite_reverse]';
    if (animationSpeed === 'medium') return 'animate-[spin_25s_linear_infinite_reverse]';
    return 'animate-[spin_10s_linear_infinite_reverse]';
  };

  // Pulse animation for selected or active layers
  const getPulseClass = (id: string) => {
    return activeSection === id ? 'animate-pulse' : '';
  };

  return (
    <g className="select-none">
      {/* ================= BACKGROUND RADIAL GOW ================= */}
      <circle
        cx="960"
        cy="540"
        r="400"
        fill={`radial-gradient(circle, ${colors.glow} 0%, transparent 70%)`}
        opacity="0.15"
        pointerEvents="none"
      />

      {/* ================= DETAILED CORNER BLOCKS (CAPS) ================= */}
      {/* Top Cap */}
      <g className="transition-all duration-300" opacity={activeSection === 'protocol' ? 1 : 0.85}>
         <polygon
          points="920,140 1000,140 1020,90 900,90"
          fill="none"
          stroke={colors.primary}
          strokeWidth="2.5"
          className="glow-cyan"
        />
        <rect x="940" y="75" width="40" height="15" fill="none" stroke={colors.primary} strokeWidth="1.5" />
        <line x1="960" y1="90" x2="960" y2="140" stroke={colors.primary} strokeWidth="1.5" strokeDasharray="3 3" />
      </g>

      {/* Right Cap */}
      <g className="transition-all duration-300" opacity={activeSection === 'amplifier' || activeSection === 'omen_redacted' ? 1 : 0.85}>
         <polygon
          points="1360,500 1360,580 1410,600 1410,480"
          fill="none"
          stroke={colors.primary}
          strokeWidth="2.5"
          className="glow-cyan"
        />
        <rect x="1410" y="520" width="15" height="40" fill="none" stroke={colors.primary} strokeWidth="1.5" />
        <line x1="1360" y1="540" x2="1410" y2="540" stroke={colors.primary} strokeWidth="1.5" strokeDasharray="3 3" />
      </g>

      {/* Bottom Cap */}
      <g className="transition-all duration-300" opacity={activeSection === 'power_supply' ? 1 : 0.85}>
         <polygon
          points="920,940 1000,940 1020,990 900,990"
          fill="none"
          stroke={colors.primary}
          strokeWidth="2.5"
          className="glow-cyan"
        />
        <rect x="940" y="990" width="40" height="15" fill="none" stroke={colors.primary} strokeWidth="1.5" />
        <line x1="960" y1="940" x2="960" y2="990" stroke={colors.primary} strokeWidth="1.5" strokeDasharray="3 3" />
      </g>

      {/* Left Cap */}
      <g className="transition-all duration-300" opacity={activeSection === 'signal_amplifier_node' ? 1 : 0.85}>
         <polygon
          points="560,500 560,580 510,600 510,480"
          fill="none"
          stroke={colors.primary}
          strokeWidth="2.5"
          className="glow-cyan"
        />
        <rect x="495" y="520" width="15" height="40" fill="none" stroke={colors.primary} strokeWidth="1.5" />
        <line x1="510" y1="540" x2="560" y2="540" stroke={colors.primary} strokeWidth="1.5" strokeDasharray="3 3" />
      </g>


      {/* ================= MAIN ROTATED DIAMONDS (OUTER) ================= */}
      {/* Outer Diamond Double Line */}
      <polygon
        points="960,110 1390,540 960,970 530,540"
        fill="none"
        stroke={colors.primary}
        strokeWidth="4.5"
        className="glow-cyan"
        strokeOpacity="0.95"
      />
      <polygon
        points="960,125 1375,540 960,955 545,540"
        fill="none"
        stroke={colors.primary}
        strokeWidth="2.5"
        strokeOpacity="0.6"
        className="glow-cyan"
      />

      {/* Nested Mid Diamond */}
      <polygon
        points="960,165 1335,540 960,915 585,540"
        fill="none"
        stroke={colors.primary}
        strokeWidth="2.5"
        strokeDasharray="10 5"
        strokeOpacity="0.8"
        className="glow-cyan"
      />

      {/* Inner Solid Frame Diamond */}
      <polygon
        points="960,170 1330,540 960,910 590,540"
        fill="none"
        stroke={colors.primary}
        strokeWidth="3.5"
        strokeOpacity="0.9"
        className="glow-cyan"
      />


      {/* ================= QUADRANT CIRCUITS AND DETAILS ================= */}

      {/* 1. TOP-LEFT QUADRANT (Protocol) */}
      <g
        onMouseEnter={() => setActiveSection('protocol')}
        onMouseLeave={() => setActiveSection(null)}
        className="cursor-pointer transition-all duration-300"
        opacity={activeSection === 'protocol' ? 1 : 0.75}
      >
        {/* Fill zone for hover detection */}
        <polygon
          points="960,540 960,170 590,540"
          fill="transparent"
        />
        {/* Intricate circuitry design */}
        <path
          d="M 850 430 L 800 430 L 780 410 L 780 390"
          fill="none"
          stroke={colors.primary}
          strokeWidth="1.5"
        />
        <circle cx="780" cy="390" r="3" fill={colors.primary} />
        <path
          d="M 890 390 L 870 370 L 820 370"
          fill="none"
          stroke={colors.primary}
          strokeWidth="1"
          strokeDasharray="2 2"
        />
        <circle cx="820" cy="370" r="2" fill={colors.primary} />
        {/* Micro concentric rings */}
        <path d="M 860 480 A 110 110 0 0 1 900 440" fill="none" stroke={colors.primary} strokeWidth="3" />
        {/* Segmented bar graph */}
        <g transform="translate(810, 460) rotate(-45)">
          <rect x="0" y="0" width="3" height="15" fill={colors.primary} opacity="0.9" />
          <rect x="6" y="3" width="3" height="12" fill={colors.primary} opacity="0.7" />
          <rect x="12" y="5" width="3" height="10" fill={colors.primary} opacity="0.5" />
          <rect x="18" y="8" width="3" height="7" fill={colors.primary} opacity="0.3" />
        </g>
      </g>

      {/* 2. TOP-RIGHT QUADRANT (Amplifier / Redacted) */}
      <g
        onMouseEnter={() => setActiveSection('amplifier')}
        onMouseLeave={() => setActiveSection(null)}
        className="cursor-pointer transition-all duration-300"
        opacity={activeSection === 'amplifier' || activeSection === 'omen_redacted' ? 1 : 0.75}
      >
        <polygon
          points="960,540 960,170 1330,540"
          fill="transparent"
        />
        {/* Tech geometries */}
        <path
          d="M 1070 430 L 1120 430 L 1140 410 L 1140 390"
          fill="none"
          stroke={colors.primary}
          strokeWidth="1.5"
        />
        <circle cx="1140" cy="390" r="3" fill={colors.primary} />
        <path
          d="M 1030 390 L 1050 370 L 1100 370"
          fill="none"
          stroke={colors.primary}
          strokeWidth="1"
          strokeDasharray="2 2"
        />
        <circle cx="1100" cy="370" r="2" fill={colors.primary} />
        {/* Curved concentric arcs */}
        <path d="M 1060 480 A 110 110 0 0 0 1020 440" fill="none" stroke={colors.primary} strokeWidth="3" />
        {/* Futuristic waveform design */}
        <path
          d="M 1040 450 Q 1050 430 1060 450 T 1080 450"
          fill="none"
          stroke={colors.primary}
          strokeWidth="1.5"
        />
      </g>

      {/* 3. BOTTOM-RIGHT QUADRANT (Data Uplink) */}
      <g
        onMouseEnter={() => setActiveSection('data_uplink')}
        onMouseLeave={() => setActiveSection(null)}
        className="cursor-pointer transition-all duration-300"
        opacity={activeSection === 'data_uplink' ? 1 : 0.75}
      >
        <polygon
          points="960,540 960,910 1330,540"
          fill="transparent"
        />
        {/* Circuit tracks */}
        <path
          d="M 1070 650 L 1120 650 L 1140 670 L 1140 690"
          fill="none"
          stroke={colors.primary}
          strokeWidth="1.5"
        />
        <circle cx="1140" cy="690" r="3" fill={colors.primary} />
        <path
          d="M 1030 690 L 1050 710 L 1100 710"
          fill="none"
          stroke={colors.primary}
          strokeWidth="1"
          strokeDasharray="3 3"
        />
        {/* Technical concentric ticks */}
        <path d="M 1060 600 A 110 110 0 0 1 1020 640" fill="none" stroke={colors.primary} strokeWidth="3" />
        <line x1="1040" y1="620" x2="1055" y2="635" stroke={colors.primary} strokeWidth="2" />
        <line x1="1048" y1="612" x2="1063" y2="627" stroke={colors.primary} strokeWidth="1" />
      </g>

      {/* 4. BOTTOM-LEFT QUADRANT (Power Supply / Signal Node) */}
      <g
        onMouseEnter={() => setActiveSection('power_supply')}
        onMouseLeave={() => setActiveSection(null)}
        className="cursor-pointer transition-all duration-300"
        opacity={activeSection === 'power_supply' || activeSection === 'signal_amplifier_node' ? 1 : 0.75}
      >
        <polygon
          points="960,540 960,910 590,540"
          fill="transparent"
        />
        {/* Intricate detailed vectors */}
        <path
          d="M 850 650 L 800 650 L 780 670 L 780 690"
          fill="none"
          stroke={colors.primary}
          strokeWidth="1.5"
        />
        <circle cx="780" cy="690" r="3" fill={colors.primary} />
        {/* Double lines */}
        <line x1="820" y1="710" x2="890" y2="710" stroke={colors.primary} strokeWidth="1" />
        <line x1="820" y1="714" x2="890" y2="714" stroke={colors.primary} strokeWidth="0.5" />
        <path d="M 860 600 A 110 110 0 0 0 900 640" fill="none" stroke={colors.primary} strokeWidth="3" />
        <circle cx="880" cy="620" r="6" fill="none" stroke={colors.primary} strokeWidth="1.5" />
      </g>


      {/* ================= CENTRAL SPINNING CORES ================= */}
      {/* Outer spinning dash ring */}
      <g className={getSpinClass()} style={{ transformOrigin: '960px 540px' }}>
        <circle
          cx="960"
          cy="540"
          r="225"
          fill="none"
          stroke={colors.primary}
          strokeWidth="4.5"
          strokeDasharray="60 25 20 25"
          strokeOpacity="0.9"
          className="glow-cyan"
        />
        {/* Tick-marks on outer circle */}
        {Array.from({ length: 12 }).map((_, i) => {
          const angle = (i * 30 * Math.PI) / 180;
          const x1 = 960 + Math.cos(angle) * 225;
          const y1 = 540 + Math.sin(angle) * 225;
          const x2 = 960 + Math.cos(angle) * 240;
          const y2 = 540 + Math.sin(angle) * 240;
          return (
            <line
              key={`core-outer-tick-${i}`}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={colors.primary}
              strokeWidth="3"
              strokeOpacity="0.85"
            />
          );
        })}
      </g>

      {/* Middle spinning segmented ring */}
      <g className={getCounterSpinClass()} style={{ transformOrigin: '960px 540px' }}>
        <circle
          cx="960"
          cy="540"
          r="185"
          fill="none"
          stroke={colors.primary}
          strokeWidth="2.5"
          strokeDasharray="260 50"
          strokeOpacity="0.6"
        />
        <circle
          cx="960"
          cy="540"
          r="155"
          fill="none"
          stroke={colors.primary}
          strokeWidth="3"
          strokeDasharray="8 12"
          strokeOpacity="0.75"
        />
      </g>

      {/* Inner Core Rings */}
      <g className={getSpinClass()} style={{ transformOrigin: '960px 540px' }}>
        <circle
          cx="960"
          cy="540"
          r="125"
          fill="none"
          stroke={colors.primary}
          strokeWidth="6"
          strokeDasharray="20 40"
          className="glow-cyan"
        />
        <circle
          cx="960"
          cy="540"
          r="95"
          fill="none"
          stroke={colors.primary}
          strokeWidth="2.5"
          strokeOpacity="0.5"
        />
      </g>

      {/* Center solid core & Crosshairs (Absolute Center) */}
      <g>
        <circle
          cx="960"
          cy="540"
          r="60"
          fill="none"
          stroke={colors.primary}
          strokeWidth="4.5"
          strokeOpacity="0.95"
          className="glow-cyan"
        />
        <circle
          cx="960"
          cy="540"
          r="25"
          fill="none"
          stroke={colors.primary}
          strokeWidth="2.5"
        />
        <circle
          cx="960"
          cy="540"
          r="5"
          fill={colors.primary}
        />
        {/* Crosshair lines */}
        <line
          x1="860"
          y1="540"
          x2="1060"
          y2="540"
          stroke={colors.primary}
          strokeWidth="1.5"
          strokeOpacity="0.7"
          strokeDasharray="4 4"
        />
        <line
          x1="960"
          y1="440"
          x2="960"
          y2="640"
          stroke={colors.primary}
          strokeWidth="1.5"
          strokeOpacity="0.7"
          strokeDasharray="4 4"
        />
        {/* Mini corner-cross indicators */}
        <path d="M 930 510 L 930 515 L 935 515" fill="none" stroke={colors.primary} strokeWidth="1.5" />
        <path d="M 990 510 L 990 515 L 985 515" fill="none" stroke={colors.primary} strokeWidth="1.5" />
        <path d="M 930 570 L 930 565 L 935 565" fill="none" stroke={colors.primary} strokeWidth="1.5" />
        <path d="M 990 570 L 990 565 L 985 565" fill="none" stroke={colors.primary} strokeWidth="1.5" />
      </g>


      {/* ================= OUTWARD ARROW CHEVRONS ================= */}
      {/* Left Chevron */}
      <path
        d="M 570 525 L 550 540 L 570 555 M 580 525 L 560 540 L 580 555"
        fill="none"
        stroke={colors.primary}
        strokeWidth="2"
        strokeOpacity="0.8"
        className="glow-cyan"
      />
      {/* Right Chevron */}
      <path
        d="M 1350 525 L 1370 540 L 1350 555 M 1340 525 L 1360 540 L 1340 555"
        fill="none"
        stroke={colors.primary}
        strokeWidth="2"
        strokeOpacity="0.8"
        className="glow-cyan"
      />
    </g>
  );
}
