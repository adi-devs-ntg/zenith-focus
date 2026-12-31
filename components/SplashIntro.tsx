import React, { useEffect, useRef, useState } from 'react';
import { Zap } from 'lucide-react';

interface SplashIntroProps {
  isLight?: boolean;
  onFinish: () => void;
}

const BRAND_WORDS = [
  { text: 'ZENITH', accent: false },
  { text: 'FOCUS', accent: true },
];

const PARTICLES = [
  { left: '16%', top: '28%', size: 3, delay: '0.1s', dur: '3.4s', dx: '12px', dy: '-38px' },
  { left: '28%', top: '68%', size: 2.5, delay: '0.35s', dur: '3.8s', dx: '-10px', dy: '-44px' },
  { left: '38%', top: '22%', size: 2, delay: '0.2s', dur: '3.2s', dx: '18px', dy: '-30px' },
  { left: '62%', top: '72%', size: 3, delay: '0.05s', dur: '3.6s', dx: '-16px', dy: '-42px' },
  { left: '74%', top: '26%', size: 2.5, delay: '0.45s', dur: '3.5s', dx: '10px', dy: '-36px' },
  { left: '84%', top: '62%', size: 2, delay: '0.25s', dur: '3.9s', dx: '-14px', dy: '-34px' },
  { left: '49%', top: '78%', size: 2, delay: '0.5s', dur: '3.1s', dx: '8px', dy: '-46px' },
  { left: '22%', top: '50%', size: 2.5, delay: '0.15s', dur: '3.7s', dx: '14px', dy: '-32px' },
  { left: '78%', top: '42%', size: 2, delay: '0.4s', dur: '3.3s', dx: '-12px', dy: '-40px' },
];

export const SplashIntro: React.FC<SplashIntroProps> = ({ isLight = false, onFinish }) => {
  const [exiting, setExiting] = useState(false);
  const exitedRef = useRef(false);
  const onFinishRef = useRef(onFinish);

  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  // Run auto-exit strictly ONCE so parent re-renders during startup never reset the timer.
  useEffect(() => {
    let doneTimer: number | null = null;
    const triggerExit = (exitDurationMs: number) => {
      if (exitedRef.current) return;
      exitedRef.current = true;
      setExiting(true);
      doneTimer = window.setTimeout(() => onFinishRef.current(), exitDurationMs);
    };

    const autoExitTimer = window.setTimeout(() => triggerExit(520), 2000);

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        window.clearTimeout(autoExitTimer);
        triggerExit(260);
      }
    };
    window.addEventListener('keydown', handleKey);

    return () => {
      window.clearTimeout(autoExitTimer);
      if (doneTimer !== null) window.clearTimeout(doneTimer);
      window.removeEventListener('keydown', handleKey);
    };
  }, []);

  let charIndex = 0;

  return (
    <div
      className={`fixed inset-0 z-[999999] flex flex-col items-center justify-center overflow-hidden select-none preserve-case-scope font-sans splash-root ${
        exiting ? 'splash-exit' : ''
      } ${isLight ? 'bg-[#FAF7F5] text-zinc-900' : 'bg-[#050505] text-white'}`}
    >
      <style>{`
        .splash-root {
          transition:
            opacity 0.52s cubic-bezier(0.22, 1, 0.36, 1),
            transform 0.52s cubic-bezier(0.22, 1, 0.36, 1),
            filter 0.52s cubic-bezier(0.22, 1, 0.36, 1);
          will-change: opacity, transform, filter;
        }
        .splash-exit {
          opacity: 0;
          transform: scale(1.09);
          filter: blur(8px);
          pointer-events: none;
        }
        @keyframes splashAuroraDrift {
          0%   { transform: translate3d(-4%, -3%, 0) scale(0.85); opacity: 0.25; }
          50%  { transform: translate3d(3%, 2%, 0) scale(1.12); opacity: 0.92; }
          100% { transform: translate3d(-2%, 1%, 0) scale(1.22); opacity: 0.72; }
        }
        @keyframes splashAuroraSecondary {
          0%   { transform: translate3d(6%, 5%, 0) scale(0.8); opacity: 0; }
          50%  { transform: translate3d(-4%, -2%, 0) scale(1.08); opacity: 0.55; }
          100% { transform: translate3d(2%, -3%, 0) scale(1.18); opacity: 0.35; }
        }
        @keyframes splashParticleFloat {
          0%   { transform: translate3d(0, 0, 0) scale(0.4); opacity: 0; }
          25%  { opacity: 0.75; }
          100% { transform: translate3d(var(--dx), var(--dy), 0) scale(1); opacity: 0; }
        }
        @keyframes splashRingDraw {
          0%   { stroke-dashoffset: 340; opacity: 0; transform: rotate(-90deg) scale(0.75); }
          55%  { opacity: 1; }
          100% { stroke-dashoffset: 0; opacity: 0.9; transform: rotate(90deg) scale(1); }
        }
        @keyframes splashOrbitSpin {
          0%   { transform: rotate(0deg) scale(0.72); opacity: 0; }
          30%  { opacity: 0.85; }
          100% { transform: rotate(180deg) scale(1); opacity: 0.55; }
        }
        @keyframes splashPulseHalo {
          0%   { transform: scale(0.7); opacity: 0.55; }
          100% { transform: scale(2.15); opacity: 0; }
        }
        @keyframes splashEmblemIn {
          0%   { transform: perspective(500px) rotateX(22deg) rotateY(-18deg) scale(0.42); opacity: 0; }
          58%  { transform: perspective(500px) rotateX(-4deg) rotateY(4deg) scale(1.07); opacity: 1; }
          100% { transform: perspective(500px) rotateX(0deg) rotateY(0deg) scale(1); opacity: 1; }
        }
        @keyframes splashShine {
          0%   { transform: translateX(-160%) skewX(-24deg); opacity: 0; }
          25%  { opacity: 1; }
          100% { transform: translateX(260%) skewX(-24deg); opacity: 0; }
        }
        @keyframes splashLetterReveal {
          0%   { transform: translateY(22px) scale(0.9); opacity: 0; filter: blur(4px); }
          65%  { transform: translateY(-2px) scale(1.02); opacity: 1; filter: blur(0); }
          100% { transform: translateY(0) scale(1); opacity: 1; filter: blur(0); }
        }
        @keyframes splashTaglineIn {
          0%   { transform: translateY(8px); opacity: 0; letter-spacing: 0.28em; }
          100% { transform: translateY(0); opacity: 1; letter-spacing: 0.12em; }
        }
        @keyframes splashProgressFill {
          0%   { transform: scaleX(0); }
          100% { transform: scaleX(1); }
        }
        @keyframes splashShimmer {
          0%   { transform: translateX(-120%); }
          100% { transform: translateX(280%); }
        }
        .splash-aurora-1 {
          animation: splashAuroraDrift 2.5s cubic-bezier(0.22, 1, 0.36, 1) forwards;
          will-change: transform, opacity;
        }
        .splash-aurora-2 {
          animation: splashAuroraSecondary 2.5s cubic-bezier(0.22, 1, 0.36, 1) forwards;
          will-change: transform, opacity;
        }
        .splash-particle {
          animation: splashParticleFloat var(--dur) ease-out var(--delay) infinite;
          will-change: transform, opacity;
        }
        .splash-ring-svg {
          transform-origin: center;
          animation: splashRingDraw 1.25s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .splash-orbit {
          animation: splashOrbitSpin 2.4s linear forwards;
          will-change: transform, opacity;
        }
        .splash-halo {
          animation: splashPulseHalo 1.9s cubic-bezier(0.16, 1, 0.3, 1) 0.3s infinite;
          will-change: transform, opacity;
        }
        .splash-emblem {
          opacity: 0;
          animation: splashEmblemIn 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards;
          will-change: transform, opacity;
        }
        .splash-shine {
          opacity: 0;
          animation: splashShine 1.05s cubic-bezier(0.22, 1, 0.36, 1) 0.58s forwards;
        }
        .splash-letter {
          display: inline-block;
          opacity: 0;
          animation: splashLetterReveal 0.52s cubic-bezier(0.22, 1, 0.36, 1) forwards;
          will-change: transform, opacity, filter;
        }
        .splash-tagline {
          opacity: 0;
          animation: splashTaglineIn 0.65s cubic-bezier(0.22, 1, 0.36, 1) 0.92s forwards;
        }
        .splash-progress {
          transform-origin: left center;
          animation: splashProgressFill 2s cubic-bezier(0.22, 1, 0.36, 1) forwards;
          will-change: transform;
        }
        .splash-shimmer {
          animation: splashShimmer 1.15s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .splash-aurora-1, .splash-aurora-2, .splash-particle, .splash-orbit, .splash-halo, .splash-shimmer {
            animation: none !important;
          }
          .splash-emblem, .splash-letter, .splash-tagline {
            opacity: 1 !important;
            animation: none !important;
            filter: none !important;
          }
        }
      `}</style>

      {/* Ambient multi-layered breathing accent backdrop */}
      <div
        className="splash-aurora-1 absolute w-[520px] h-[520px] rounded-full pointer-events-none"
        style={{
          background: isLight
            ? 'radial-gradient(circle, rgb(var(--accent-rgb) / 0.20) 0%, rgb(var(--accent-rgb) / 0.06) 45%, transparent 72%)'
            : 'radial-gradient(circle, rgb(var(--accent-rgb) / 0.30) 0%, rgb(var(--accent-rgb) / 0.08) 45%, transparent 72%)',
        }}
      />
      <div
        className="splash-aurora-2 absolute w-[380px] h-[380px] rounded-full pointer-events-none"
        style={{
          background: isLight
            ? 'radial-gradient(circle, rgb(var(--accent-rgb) / 0.14) 0%, transparent 72%)'
            : 'radial-gradient(circle, rgb(var(--accent-rgb) / 0.18) 0%, transparent 72%)',
        }}
      />

      {/* Subtle drifting micro-particles */}
      {PARTICLES.map((p, idx) => (
        <span
          key={idx}
          className={`splash-particle absolute rounded-full pointer-events-none ${
            isLight ? 'bg-[#FF5B1F]/45' : 'bg-[#FF9E6D]/60'
          }`}
          style={{
            left: p.left,
            top: p.top,
            width: `${p.size}px`,
            height: `${p.size}px`,
            '--dx': p.dx,
            '--dy': p.dy,
            '--delay': p.delay,
            '--dur': p.dur,
            boxShadow: isLight ? 'none' : '0 0 8px rgb(var(--accent-rgb) / 0.65)',
          } as React.CSSProperties}
        />
      ))}

      {/* Precision orbital ring draw & 3D emblem */}
      <div className="relative flex items-center justify-center w-36 h-36 mb-6">
        <span
          className={`splash-halo absolute w-24 h-24 rounded-full border pointer-events-none ${
            isLight ? 'border-[#FF5B1F]/35' : 'border-[#FF5B1F]/45'
          }`}
        />

        {/* Rotating dashed precision orbit */}
        <span
          className={`splash-orbit absolute w-32 h-32 rounded-full border border-dashed pointer-events-none ${
            isLight ? 'border-[#FF5B1F]/35' : 'border-[#FF5B1F]/40'
          }`}
        />

        {/* Self-drawing SVG orbital arc */}
        <svg viewBox="0 0 120 120" className="absolute w-28 h-28 pointer-events-none overflow-visible">
          <circle
            cx="60"
            cy="60"
            r="52"
            fill="none"
            stroke="var(--accent)"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeDasharray="340"
            className="splash-ring-svg"
            style={{ filter: isLight ? 'none' : 'drop-shadow(0 0 6px rgb(var(--accent-rgb) / 0.6))' }}
          />
        </svg>

        {/* 3D-feel emblem with specular diagonal light sweep */}
        <div
          className={`splash-emblem relative w-20 h-20 rounded-3xl border flex items-center justify-center overflow-hidden ${
            isLight
              ? 'bg-white border-zinc-200 shadow-[0_20px_50px_rgba(0,0,0,0.12),inset_0_1px_0_rgba(255,255,255,0.9)]'
              : 'bg-gradient-to-br from-[#18181b] to-[#0c0c0e] border-[#FF5B1F]/50 shadow-[0_0_60px_rgba(255,91,31,0.34),inset_0_1px_0_rgba(255,255,255,0.12)]'
          }`}
        >
          <span className="splash-shine absolute inset-y-0 w-10 bg-gradient-to-r from-transparent via-white/45 to-transparent pointer-events-none" />
          <Zap size={38} className="text-[#FF5B1F] relative z-10" fill="currentColor" />
        </div>
      </div>

      {/* Staggered kinetic letter reveal */}
      <h1
        aria-label="Zenith Focus"
        className="relative flex items-center justify-center gap-4 text-4xl sm:text-5xl font-black tracking-[0.14em] leading-none"
        style={{ fontFamily: '"Plus Jakarta Sans", "Inter", system-ui, sans-serif' }}
      >
        {BRAND_WORDS.map((word) => (
          <span key={word.text} className="inline-flex">
            {word.text.split('').map((char) => {
              const delay = 0.22 + charIndex * 0.05;
              charIndex += 1;
              return (
                <span
                  key={`${word.text}-${charIndex}`}
                  className={`splash-letter ${
                    word.accent
                      ? 'text-[#FF5B1F]'
                      : isLight
                      ? 'text-zinc-900'
                      : 'text-white'
                  }`}
                  style={{
                    animationDelay: `${delay}s`,
                    textShadow: word.accent
                      ? isLight
                        ? '0 0 22px rgb(var(--accent-rgb) / 0.22)'
                        : '0 0 30px rgb(var(--accent-rgb) / 0.50)'
                      : 'none',
                  }}
                >
                  {char}
                </span>
              );
            })}
          </span>
        ))}
      </h1>

      {/* Animated tagline */}
      <p
        className={`splash-tagline relative mt-3.5 text-xs sm:text-sm font-medium ${
          isLight ? 'text-zinc-600' : 'text-zinc-400'
        }`}
      >
        Lock in your day. Compound your focus.
      </p>

      {/* Fluid shimmer progress hairline */}
      <div
        className={`relative mt-8 w-52 h-[2px] rounded-full overflow-hidden ${
          isLight ? 'bg-zinc-200' : 'bg-white/10'
        }`}
      >
        <div className="splash-progress relative h-full w-full bg-gradient-to-r from-[#FF5B1F] via-[#FF8A5B] to-[#FF5B1F] overflow-hidden shadow-[0_0_14px_rgba(255,91,31,0.65)]">
          <span className="splash-shimmer absolute inset-y-0 w-16 bg-gradient-to-r from-transparent via-white/70 to-transparent" />
        </div>
      </div>
    </div>
  );
};
