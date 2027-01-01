import React, { useEffect, useRef, useState } from 'react';
import { Zap } from 'lucide-react';

interface SplashIntroProps {
  isLight?: boolean;
  onStartExit?: () => void;
  onFinish: () => void;
}

const BRAND_WORDS = [
  { text: 'ZENITH', accent: false, delay: '0.18s' },
  { text: 'FOCUS', accent: true, delay: '0.32s' },
];

export const SplashIntro: React.FC<SplashIntroProps> = ({ isLight = false, onStartExit, onFinish }) => {
  const [exiting, setExiting] = useState(false);
  const exitedRef = useRef(false);
  const onStartExitRef = useRef(onStartExit);
  const onFinishRef = useRef(onFinish);

  useEffect(() => {
    onStartExitRef.current = onStartExit;
    onFinishRef.current = onFinish;
  }, [onStartExit, onFinish]);

  // Run auto-exit strictly ONCE so parent re-renders during startup never reset the timer.
  useEffect(() => {
    let doneTimer: number | null = null;
    const triggerExit = (exitDurationMs: number) => {
      if (exitedRef.current) return;
      exitedRef.current = true;
      onStartExitRef.current?.();
      setExiting(true);
      doneTimer = window.setTimeout(() => onFinishRef.current(), exitDurationMs);
    };

    const autoExitTimer = window.setTimeout(() => triggerExit(320), 1450);

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        window.clearTimeout(autoExitTimer);
        triggerExit(200);
      }
    };
    window.addEventListener('keydown', handleKey);

    return () => {
      window.clearTimeout(autoExitTimer);
      if (doneTimer !== null) window.clearTimeout(doneTimer);
      window.removeEventListener('keydown', handleKey);
    };
  }, []);

  return (
    <div
      className={`fixed inset-0 z-[999999] flex flex-col items-center justify-center overflow-hidden select-none preserve-case-scope font-sans splash-root ${
        exiting ? 'splash-exit' : ''
      } ${isLight ? 'bg-[#FAF7F5] text-zinc-900' : 'bg-[#09090b] text-white'}`}
    >
      <style>{`
        /* Compositor-only (transform + opacity) animations — zero blur filter or layout reflow */
        .splash-root {
          transition:
            opacity 0.32s cubic-bezier(0.22, 1, 0.36, 1),
            transform 0.32s cubic-bezier(0.22, 1, 0.36, 1);
          will-change: transform, opacity;
          transform: translateZ(0);
        }
        .splash-exit {
          opacity: 0;
          transform: scale3d(1.025, 1.025, 1);
          pointer-events: none;
        }
        @keyframes splashRingDraw {
          0%   { stroke-dashoffset: 340; opacity: 0; transform: rotate(-90deg) scale3d(0.84, 0.84, 1); }
          45%  { opacity: 1; }
          100% { stroke-dashoffset: 0; opacity: 0.92; transform: rotate(90deg) scale3d(1, 1, 1); }
        }
        @keyframes splashOrbitSpin {
          0%   { transform: rotate(0deg) scale3d(0.84, 0.84, 1); opacity: 0; }
          30%  { opacity: 0.7; }
          100% { transform: rotate(120deg) scale3d(1, 1, 1); opacity: 0.5; }
        }
        @keyframes splashEmblemIn {
          0%   { transform: scale3d(0.74, 0.74, 1); opacity: 0; }
          65%  { transform: scale3d(1.03, 1.03, 1); opacity: 1; }
          100% { transform: scale3d(1, 1, 1); opacity: 1; }
        }
        @keyframes splashShine {
          0%   { transform: translate3d(-160%, 0, 0) skewX(-24deg); opacity: 0; }
          30%  { opacity: 0.9; }
          100% { transform: translate3d(260%, 0, 0) skewX(-24deg); opacity: 0; }
        }
        @keyframes splashWordIn {
          0%   { transform: translate3d(0, 14px, 0); opacity: 0; }
          100% { transform: translate3d(0, 0, 0); opacity: 1; }
        }
        @keyframes splashTaglineIn {
          0%   { transform: translate3d(0, 8px, 0); opacity: 0; }
          100% { transform: translate3d(0, 0, 0); opacity: 1; }
        }
        @keyframes splashProgressFill {
          0%   { transform: scaleX(0); }
          100% { transform: scaleX(1); }
        }
        .splash-ring-svg {
          transform-origin: center;
          animation: splashRingDraw 0.95s cubic-bezier(0.16, 1, 0.3, 1) forwards;
          will-change: transform, opacity;
        }
        .splash-orbit {
          animation: splashOrbitSpin 1.45s linear forwards;
          will-change: transform, opacity;
        }
        .splash-emblem {
          opacity: 0;
          animation: splashEmblemIn 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards;
          will-change: transform, opacity;
        }
        .splash-shine {
          opacity: 0;
          animation: splashShine 0.8s cubic-bezier(0.22, 1, 0.36, 1) 0.42s forwards;
          will-change: transform, opacity;
        }
        .splash-word {
          opacity: 0;
          animation: splashWordIn 0.42s cubic-bezier(0.22, 1, 0.36, 1) forwards;
          will-change: transform, opacity;
        }
        .splash-tagline {
          opacity: 0;
          letter-spacing: 0.12em;
          animation: splashTaglineIn 0.42s cubic-bezier(0.22, 1, 0.36, 1) 0.5s forwards;
          will-change: transform, opacity;
        }
        .splash-progress {
          transform-origin: left center;
          animation: splashProgressFill 1.42s cubic-bezier(0.22, 1, 0.36, 1) forwards;
          will-change: transform;
        }
        @media (prefers-reduced-motion: reduce) {
          .splash-orbit, .splash-ring-svg, .splash-shine {
            animation: none !important;
          }
          .splash-emblem, .splash-word, .splash-tagline {
            opacity: 1 !important;
            animation: none !important;
            transform: none !important;
          }
        }
      `}</style>

      {/* Static subtle radial accent glow (zero per-frame blur repaint) */}
      <div
        className="absolute w-[460px] h-[460px] rounded-full pointer-events-none"
        style={{
          background: isLight
            ? 'radial-gradient(circle, rgb(var(--accent-rgb) / 0.16) 0%, transparent 70%)'
            : 'radial-gradient(circle, rgb(var(--accent-rgb) / 0.24) 0%, transparent 70%)',
        }}
      />

      {/* Precision orbital ring draw & emblem */}
      <div className="relative flex items-center justify-center w-36 h-36 mb-6">
        <span
          className={`splash-orbit absolute w-32 h-32 rounded-full border border-dashed pointer-events-none ${
            isLight ? 'border-[#FF5B1F]/35' : 'border-[#FF5B1F]/40'
          }`}
        />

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
          />
        </svg>

        <div
          className={`splash-emblem relative w-20 h-20 rounded-3xl border flex items-center justify-center overflow-hidden ${
            isLight
              ? 'bg-white border-zinc-200 shadow-[0_18px_40px_rgba(0,0,0,0.10)]'
              : 'bg-gradient-to-br from-[#18181b] to-[#0c0c0e] border-[#FF5B1F]/50 shadow-[0_0_40px_var(--accent-glow)]'
          }`}
        >
          <span className="splash-shine absolute inset-y-0 w-10 bg-gradient-to-r from-transparent via-white/45 to-transparent pointer-events-none" />
          <Zap size={38} className="text-[#FF5B1F] relative z-10" fill="currentColor" />
        </div>
      </div>

      {/* Crisp word-level reveal */}
      <h1
        aria-label="Zenith Focus"
        className="relative flex items-center justify-center gap-3.5 text-4xl sm:text-5xl font-black tracking-[0.14em] leading-none"
        style={{ fontFamily: '"Plus Jakarta Sans", "Inter", system-ui, sans-serif' }}
      >
        {BRAND_WORDS.map((word) => (
          <span
            key={word.text}
            style={{ animationDelay: word.delay }}
            className={`splash-word ${
              word.accent
                ? 'text-[#FF5B1F]'
                : isLight
                ? 'text-zinc-900'
                : 'text-white'
            }`}
          >
            {word.text}
          </span>
        ))}
      </h1>

      <p
        className={`splash-tagline relative mt-3.5 text-xs sm:text-sm font-medium ${
          isLight ? 'text-zinc-600' : 'text-zinc-400'
        }`}
      >
        Lock in your day. Compound your focus.
      </p>

      <div
        className={`relative mt-8 w-52 h-[2px] rounded-full overflow-hidden ${
          isLight ? 'bg-zinc-200' : 'bg-white/10'
        }`}
      >
        <div className="splash-progress relative h-full w-full bg-gradient-to-r from-[#FF5B1F] via-[#FF8A5B] to-[#FF5B1F]" />
      </div>
    </div>
  );
};
