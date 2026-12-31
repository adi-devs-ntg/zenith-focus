import React, { useState, useEffect, useCallback } from 'react';
import { Play, Pause, Maximize2 } from 'lucide-react';
import { ACCENT_THEME_STORAGE_KEY, applyAccentTheme, getAccentTheme } from '../utils/theme';

interface LiveSessionState {
  timeLeft: number;
  sessionStartTimeLeft: number;
  isActive: boolean;
  mode: string;
  pomodoroState: string;
  lastUpdate?: number;
  activeTaskId?: string | null;
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  }
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

export const MiniTimerWidget: React.FC = () => {
  const [liveSession, setLiveSession] = useState<LiveSessionState | null>(null);
  const [exactTimeLeft, setExactTimeLeft] = useState<number>(25 * 60);
  const [isLight, setIsLight] = useState<boolean>(
    () => localStorage.getItem('zenith_text_color_mode') === 'black'
  );

  const syncState = useCallback(() => {
    try {
      const raw = localStorage.getItem('zenith_live_session');
      if (raw) {
        const parsed = JSON.parse(raw) as LiveSessionState;
        setLiveSession(parsed);
        if (typeof parsed.timeLeft === 'number') {
          const elapsed =
            parsed.isActive && typeof parsed.lastUpdate === 'number'
              ? Math.max(0, Math.floor((Date.now() - parsed.lastUpdate) / 1000))
              : 0;
          setExactTimeLeft(Math.max(0, parsed.timeLeft - elapsed));
        }
      }
      setIsLight(localStorage.getItem('zenith_text_color_mode') === 'black');
    } catch (e) {
      console.error('Failed to parse zenith_live_session in MiniTimer', e);
    }
  }, []);

  useEffect(() => {
    syncState();
    applyAccentTheme(getAccentTheme());
    const interval = setInterval(syncState, 1000);
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'zenith_live_session' || e.key === 'zenith_text_color_mode') {
        syncState();
      }
      if (e.key === ACCENT_THEME_STORAGE_KEY) {
        applyAccentTheme(getAccentTheme());
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => {
      clearInterval(interval);
      window.removeEventListener('storage', handleStorage);
    };
  }, [syncState]);

  const isActive = Boolean(liveSession?.isActive);
  const sessionTotal = liveSession?.sessionStartTimeLeft || 25 * 60;
  const hasElapsed = sessionTotal > 0 && exactTimeLeft < sessionTotal && exactTimeLeft > 0;
  const progress = sessionTotal > 0 ? Math.max(0, Math.min(1, (sessionTotal - exactTimeLeft) / sessionTotal)) : 0;

  const handleTogglePlayPause = (e: React.MouseEvent) => {
    e.stopPropagation();
    window.electronAPI?.sendTimerCommand?.({ action: 'toggle' });
  };

  const handleExpandApp = () => {
    window.electronAPI?.focusApp?.();
  };

  const dotColor = isActive
    ? 'bg-[#FF5B1F] shadow-[0_0_10px_rgba(255,91,31,0.9)]'
    : hasElapsed
      ? 'bg-amber-400/90 shadow-[0_0_8px_rgba(251,191,36,0.5)]'
      : isLight
        ? 'bg-zinc-400'
        : 'bg-zinc-500';

  const cardClasses = isLight
    ? 'bg-white/95 border-zinc-900/12 text-zinc-900 shadow-[0_6px_18px_rgba(0,0,0,0.12)]'
    : 'bg-[#111114]/95 border-white/[0.12] text-white shadow-[0_6px_18px_rgba(0,0,0,0.45)]';

  const secondaryBtnClasses = isLight
    ? 'bg-zinc-900/[0.06] text-zinc-600 hover:text-zinc-900 hover:bg-zinc-900/[0.12]'
    : 'bg-white/[0.06] text-zinc-300 hover:text-white hover:bg-white/[0.14]';

  const progressTrackClasses = isLight ? 'bg-zinc-900/[0.08]' : 'bg-white/[0.08]';
  const progressFillClasses = isActive
    ? 'bg-gradient-to-r from-[#FF5B1F] to-[#FF8A5B] shadow-[0_0_8px_rgba(255,91,31,0.75)]'
    : hasElapsed
      ? 'bg-amber-400/80'
      : 'bg-[#FF5B1F]/40';

  return (
    <div className="w-full h-full flex items-center justify-center p-1 select-none bg-transparent box-border overflow-hidden">
      {/* Content-hugging frosted pill (never has dead side gaps) */}
      <div
        onDoubleClick={handleExpandApp}
        style={{
          WebkitAppRegion: 'drag',
          fontFamily: '"Plus Jakarta Sans", "Inter", system-ui, sans-serif',
        } as React.CSSProperties}
        className={`w-fit rounded-full border backdrop-blur-xl relative overflow-hidden flex items-center pl-3.5 pr-2 py-2 gap-3 transition-colors cursor-move ${cardClasses}`}
      >
        {/* Left: Status dot + larger crisp digits */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="relative flex items-center justify-center w-2 h-2 shrink-0">
            {isActive && (
              <span className="absolute -inset-0.5 rounded-full bg-[#FF5B1F] opacity-55 animate-ping" />
            )}
            <span className={`relative w-2 h-2 rounded-full transition-colors ${dotColor}`} />
          </div>

          <span
            style={{
              fontFamily: '"Plus Jakarta Sans", "Inter", system-ui, sans-serif',
              fontVariantNumeric: 'tabular-nums',
              fontFeatureSettings: '"zero" 0, "tnum" 1',
            }}
            className={`${exactTimeLeft >= 3600 ? 'text-[18px]' : 'text-[23px]'} font-bold tracking-tight leading-none tabular-nums whitespace-nowrap`}
          >
            {formatClock(exactTimeLeft)}
          </span>
        </div>

        {/* Right: Play/Pause + Expand */}
        <div
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
          className="flex items-center gap-1.5 shrink-0"
        >
          <button
            type="button"
            onClick={handleTogglePlayPause}
            aria-label={isActive ? 'Pause timer' : 'Start timer'}
            title={isActive ? 'Pause' : 'Resume'}
            className="w-8 h-8 rounded-full flex items-center justify-center bg-[#FF5B1F] text-white hover:bg-[#FF7138] active:scale-95 transition-all duration-150 cursor-pointer shadow-[0_0_12px_rgba(255,91,31,0.35)]"
          >
            {isActive ? (
              <Pause size={13} fill="currentColor" strokeWidth={2.2} />
            ) : (
              <Play size={13} fill="currentColor" strokeWidth={2.2} className="ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={handleExpandApp}
            aria-label="Return to Zenith Focus"
            title="Open Zenith Focus"
            className={`w-8 h-8 rounded-full flex items-center justify-center active:scale-95 transition-all duration-150 cursor-pointer ${secondaryBtnClasses}`}
          >
            <Maximize2 size={13} strokeWidth={2} />
          </button>
        </div>

        {/* Bottom 2px elapsed progress bar */}
        <div className={`absolute bottom-0 left-0 right-0 h-[2px] ${progressTrackClasses}`}>
          <div
            className={`h-full transition-[width] duration-500 ease-linear ${progressFillClasses}`}
            style={{ width: `${Math.round(progress * 1000) / 10}%` }}
          />
        </div>
      </div>
    </div>
  );
};
