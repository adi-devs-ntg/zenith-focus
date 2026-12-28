import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Zap } from 'lucide-react';

interface SplashIntroProps {
  isLight?: boolean;
  onFinish: () => void;
}

const BRAND_WORDS = [
  { text: 'ZENITH', accent: false },
  { text: 'FOCUS', accent: true },
];

export const SplashIntro: React.FC<SplashIntroProps> = ({ isLight = false, onFinish }) => {
  const [exiting, setExiting] = useState(false);
  const exitedRef = useRef(false);
  const doneTimerRef = useRef<number | null>(null);

  const triggerExit = useCallback((durationMs: number) => {
    if (exitedRef.current) return;
    exitedRef.current = true;
    setExiting(true);
    doneTimerRef.current = window.setTimeout(onFinish, durationMs);
  }, [onFinish]);

  useEffect(() => {
    const autoExitTimer = window.setTimeout(() => triggerExit(450), 2200);

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        window.clearTimeout(autoExitTimer);
        triggerExit(280);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.clearTimeout(autoExitTimer);
      if (doneTimerRef.current !== null) window.clearTimeout(doneTimerRef.current);
      window.removeEventListener('keydown', handleKey);
    };
  }, [triggerExit]);

  const handleClick = () => triggerExit(260);

  let charIndex = 0;

  return (
    <div
      onClick={handleClick}
      className={`fixed inset-0 z-[999999] flex flex-col items-center justify-center overflow-hidden select-none cursor-pointer preserve-case-scope font-sans splash-root ${
        exiting ? 'splash-exit' : ''
      } ${isLight ? 'bg-[#FAF7F5] text-zinc-900' : 'bg-[#050505] text-white'}`}
    >
      <style>{`
        .splash-root {
          transition: opacity 0.45s cubic-bezier(0.22, 1, 0.36, 1), transform 0.45s cubic-bezier(0.22, 1, 0.36, 1);
          will-change: opacity, transform;
        }
        .splash-exit {
          opacity: 0;
          transform: scale(1.035);
          pointer-events: none;
        }
        @keyframes splashOrbPulse {
          0%   { transform: scale(0.55); opacity: 0; }
          45%  { transform: scale(1.05); opacity: 1; }
          100% { transform: scale(1.22); opacity: 0.78; }
        }
        @keyframes splashRingExpand {
          0%   { transform: scale(0.4); opacity: 0.55; }
          100% { transform: scale(2.1); opacity: 0; }
        }
        @keyframes splashLogoPop {
          0%   { transform: scale(0.35) rotate(-18deg); opacity: 0; }
          55%  { transform: scale(1.08) rotate(3deg); opacity: 1; }
          100% { transform: scale(1) rotate(0deg); opacity: 1; }
        }
        @keyframes splashShine {
          0%   { transform: translateX(-140%) skewX(-22deg); }
          100% { transform: translateX(220%) skewX(-22deg); }
        }
        @keyframes splashLetterIn {
          0%   { transform: translateY(24px) scale(0.92); opacity: 0; }
          65%  { transform: translateY(-2px) scale(1.02); opacity: 1; }
          100% { transform: translateY(0) scale(1); opacity: 1; }
        }
        @keyframes splashTagline {
          0%   { transform: translateY(10px); opacity: 0; letter-spacing: 0.24em; }
          100% { transform: translateY(0); opacity: 1; letter-spacing: 0.1em; }
        }
        @keyframes splashProgress {
          0%   { transform: scaleX(0); }
          100% { transform: scaleX(1); }
        }
        @keyframes splashShimmer {
          0%   { transform: translateX(-100%); }
          100% { transform: translateX(250%); }
        }
        .splash-orb {
          animation: splashOrbPulse 2.1s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
        }
        .splash-ring {
          animation: splashRingExpand 1.9s cubic-bezier(0.16, 1, 0.3, 1) infinite !important;
        }
        .splash-ring-delay {
          animation: splashRingExpand 1.9s cubic-bezier(0.16, 1, 0.3, 1) 0.65s infinite !important;
        }
        .splash-logo {
          animation: splashLogoPop 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
          opacity: 0;
        }
        .splash-shine {
          animation: splashShine 1.1s ease-in-out 0.55s forwards !important;
        }
        .splash-letter {
          display: inline-block;
          opacity: 0;
          animation: splashLetterIn 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
        }
        .splash-tagline {
          opacity: 0;
          animation: splashTagline 0.7s cubic-bezier(0.22, 1, 0.36, 1) 0.95s forwards !important;
        }
        .splash-progress {
          transform-origin: left center;
          animation: splashProgress 2.1s cubic-bezier(0.22, 1, 0.36, 1) forwards !important;
        }
        .splash-shimmer {
          animation: splashShimmer 1.2s ease-in-out infinite !important;
        }
      `}</style>

      {/* Breathing ember radial glow */}
      <div
        className="splash-orb absolute w-[460px] h-[460px] rounded-full pointer-events-none"
        style={{
          background: isLight
            ? 'radial-gradient(circle, rgba(255,91,31,0.22) 0%, rgba(255,91,31,0.06) 45%, transparent 72%)'
            : 'radial-gradient(circle, rgba(255,91,31,0.34) 0%, rgba(255,91,31,0.08) 45%, transparent 72%)',
        }}
      />

      {/* Expanding radar rings behind emblem */}
      <div className="relative flex items-center justify-center mb-7">
        <span
          className={`splash-ring absolute w-24 h-24 rounded-full border pointer-events-none ${
            isLight ? 'border-[#FF5B1F]/40' : 'border-[#FF5B1F]/50'
          }`}
        />
        <span
          className={`splash-ring-delay absolute w-24 h-24 rounded-full border pointer-events-none ${
            isLight ? 'border-[#FF5B1F]/30' : 'border-[#FF5B1F]/35'
          }`}
        />

        {/* Logo emblem with diagonal light sweep */}
        <div
          className={`splash-logo relative w-20 h-20 rounded-3xl border flex items-center justify-center overflow-hidden ${
            isLight
              ? 'bg-white border-orange-200 shadow-[0_18px_48px_rgba(255,91,31,0.24)]'
              : 'bg-[#120F0D] border-[#FF5B1F]/45 shadow-[0_0_55px_rgba(255,91,31,0.35)]'
          }`}
        >
          <span className="splash-shine absolute inset-y-0 w-10 bg-gradient-to-r from-transparent via-white/40 to-transparent pointer-events-none" />
          <Zap size={38} className="text-[#FF5B1F] relative z-10" fill="currentColor" />
        </div>
      </div>

      {/* Staggered letter-by-letter ZENITH FOCUS wordmark */}
      <h1
        aria-label="Zenith Focus"
        className="relative flex items-center justify-center gap-4 text-4xl sm:text-5xl font-black tracking-[0.12em] leading-none"
        style={{ fontFamily: '"Plus Jakarta Sans", "Inter", system-ui, sans-serif' }}
      >
        {BRAND_WORDS.map((word) => (
          <span key={word.text} className="inline-flex">
            {word.text.split('').map((char) => {
              const delay = 0.24 + charIndex * 0.055;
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
                        ? '0 0 24px rgba(255,91,31,0.28)'
                        : '0 0 28px rgba(255,91,31,0.55)'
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

      {/* Progress bar with moving shimmer */}
      <div
        className={`relative mt-9 w-48 h-1 rounded-full overflow-hidden ${
          isLight ? 'bg-zinc-200' : 'bg-white/10'
        }`}
      >
        <div className="splash-progress relative h-full w-full bg-gradient-to-r from-[#FF5B1F] to-[#FF9E6D] overflow-hidden shadow-[0_0_12px_rgba(255,91,31,0.6)]">
          <span className="splash-shimmer absolute inset-y-0 w-16 bg-gradient-to-r from-transparent via-white/60 to-transparent" />
        </div>
      </div>
    </div>
  );
};
