import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Play, Pause, X, Maximize2 } from 'lucide-react';

type ResizeDirection = 'top' | 'bottom' | 'left' | 'right' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

export const MiniTimerWidget: React.FC = () => {
  const [liveSession, setLiveSession] = useState<{
    timeLeft: number;
    sessionStartTimeLeft: number;
    isActive: boolean;
    mode: string;
    pomodoroState: string;
    lastUpdate?: number;
    activeTaskId?: string | null;
  } | null>(null);

  const [exactTimeLeft, setExactTimeLeft] = useState<number>(25 * 60);
  const [containerSize, setContainerSize] = useState({ width: 142, height: 52 });
  const containerRef = useRef<HTMLDivElement>(null);

  // Resize Dragging State Ref
  const resizeStateRef = useRef<{
    isResizing: boolean;
    direction: ResizeDirection;
    startX: number;
    startY: number;
    startBounds: { x: number; y: number; width: number; height: number };
  } | null>(null);

  // Measure container size dynamically for responsive scaling
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      setContainerSize({
        width: el.clientWidth || window.innerWidth || 142,
        height: el.clientHeight || window.innerHeight || 52,
      });
    };

    updateSize();
    const observer = new ResizeObserver(() => updateSize());
    observer.observe(el);
    window.addEventListener('resize', updateSize);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, []);

  // Sync state from localStorage directly
  const syncState = useCallback(() => {
    try {
      const raw = localStorage.getItem('zenith_live_session');
      if (raw) {
        const parsed = JSON.parse(raw);
        setLiveSession(parsed);
        if (typeof parsed.timeLeft === 'number') {
          const elapsed =
            parsed.isActive && typeof parsed.lastUpdate === 'number'
              ? Math.max(0, Math.floor((Date.now() - parsed.lastUpdate) / 1000))
              : 0;
          setExactTimeLeft(Math.max(0, parsed.timeLeft - elapsed));
        }
      }
    } catch (e) {
      console.error('Failed to parse zenith_live_session in MiniTimer', e);
    }
  }, []);

  useEffect(() => {
    syncState();
    const interval = setInterval(syncState, 1000);

    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'zenith_live_session') {
        syncState();
      }
    };
    window.addEventListener('storage', handleStorage);

    return () => {
      clearInterval(interval);
      window.removeEventListener('storage', handleStorage);
    };
  }, [syncState]);

  // Pointer drag resizing handlers for window borders & corners
  const startResizing = useCallback(async (e: React.PointerEvent, direction: ResizeDirection) => {
    e.preventDefault();
    e.stopPropagation();

    let currentBounds = { x: window.screenX || 0, y: window.screenY || 0, width: window.innerWidth || 142, height: window.innerHeight || 52 };
    if (window.electronAPI?.getMiniTimerBounds) {
      const b = await window.electronAPI.getMiniTimerBounds();
      if (b) currentBounds = b;
    }

    resizeStateRef.current = {
      isResizing: true,
      direction,
      startX: e.screenX,
      startY: e.screenY,
      startBounds: currentBounds,
    };

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const state = resizeStateRef.current;
      if (!state || !state.isResizing) return;

      const deltaX = moveEvent.screenX - state.startX;
      const deltaY = moveEvent.screenY - state.startY;

      let newWidth = state.startBounds.width;
      let newHeight = state.startBounds.height;
      let newX = state.startBounds.x;
      let newY = state.startBounds.y;

      const minW = 90;
      const maxW = 360;
      const minH = 36;
      const maxH = 180;

      switch (state.direction) {
        case 'right': {
          newWidth = Math.max(minW, Math.min(maxW, state.startBounds.width + deltaX));
          break;
        }
        case 'bottom': {
          newHeight = Math.max(minH, Math.min(maxH, state.startBounds.height + deltaY));
          break;
        }
        case 'bottom-right': {
          newWidth = Math.max(minW, Math.min(maxW, state.startBounds.width + deltaX));
          newHeight = Math.max(minH, Math.min(maxH, state.startBounds.height + deltaY));
          break;
        }
        case 'left': {
          const proposedW = state.startBounds.width - deltaX;
          newWidth = Math.max(minW, Math.min(maxW, proposedW));
          newX = state.startBounds.x + (state.startBounds.width - newWidth);
          break;
        }
        case 'top': {
          const proposedH = state.startBounds.height - deltaY;
          newHeight = Math.max(minH, Math.min(maxH, proposedH));
          newY = state.startBounds.y + (state.startBounds.height - newHeight);
          break;
        }
        case 'top-left': {
          const proposedW = state.startBounds.width - deltaX;
          const proposedH = state.startBounds.height - deltaY;
          newWidth = Math.max(minW, Math.min(maxW, proposedW));
          newHeight = Math.max(minH, Math.min(maxH, proposedH));
          newX = state.startBounds.x + (state.startBounds.width - newWidth);
          newY = state.startBounds.y + (state.startBounds.height - newHeight);
          break;
        }
        case 'top-right': {
          const proposedH = state.startBounds.height - deltaY;
          newWidth = Math.max(minW, Math.min(maxW, state.startBounds.width + deltaX));
          newHeight = Math.max(minH, Math.min(maxH, proposedH));
          newY = state.startBounds.y + (state.startBounds.height - newHeight);
          break;
        }
        case 'bottom-left': {
          const proposedW = state.startBounds.width - deltaX;
          newWidth = Math.max(minW, Math.min(maxW, proposedW));
          newHeight = Math.max(minH, Math.min(maxH, state.startBounds.height + deltaY));
          newX = state.startBounds.x + (state.startBounds.width - newWidth);
          break;
        }
      }

      if (window.electronAPI?.setMiniTimerBounds) {
        window.electronAPI.setMiniTimerBounds({
          x: Math.round(newX),
          y: Math.round(newY),
          width: Math.round(newWidth),
          height: Math.round(newHeight),
        });
      }
    };

    const handlePointerUp = () => {
      resizeStateRef.current = null;
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
  }, []);

  const timeLeft = exactTimeLeft;
  const sessionTotal = liveSession?.sessionStartTimeLeft || 25 * 60;
  const isActive = Boolean(liveSession?.isActive);

  // Progress ratio calculation (0 to 1)
  const progress = sessionTotal > 0 ? Math.max(0, Math.min(1, 1 - (timeLeft / sessionTotal))) : 0;

  // Scalable SVG Ring parameters
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);

  const handleTogglePlayPause = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.electronAPI?.sendTimerCommand) {
      window.electronAPI.sendTimerCommand({ action: 'toggle' });
    }
  };

  const handleExpandApp = () => {
    if (window.electronAPI?.focusApp) {
      window.electronAPI.focusApp();
    }
  };

  const handleClose = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.electronAPI?.closeMiniTimer) {
      window.electronAPI.closeMiniTimer();
    } else {
      window.close();
    }
  };

  // Format time display
  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;

  // Dynamic sizing based on container height
  const ringSize = useMemo(() => {
    const size = Math.min(containerSize.height - 10, 48);
    return Math.max(26, size);
  }, [containerSize.height]);

  const digitFontSize = Math.max(13, Math.min(Math.round(containerSize.height * 0.44), 30));
  const colonFontSize = Math.max(11, Math.min(Math.round(containerSize.height * 0.38), 24));
  const iconSize = Math.max(9, Math.min(Math.round(ringSize * 0.4), 18));

  return (
    <div 
      ref={containerRef}
      className="w-full h-full p-1 select-none font-sans flex flex-col box-border overflow-hidden bg-transparent relative group/window"
    >
      {/* ========================================================================= */}
      {/* RESIZE BORDER & CORNER HANDLES */}
      {/* ========================================================================= */}
      <div 
        onPointerDown={(e) => startResizing(e, 'top')}
        style={{ WebkitAppRegion: 'no-drag' } as any}
        className="absolute top-0 left-2 right-2 h-2 cursor-ns-resize z-50 pointer-events-auto" 
      />
      <div 
        onPointerDown={(e) => startResizing(e, 'bottom')}
        style={{ WebkitAppRegion: 'no-drag' } as any}
        className="absolute bottom-0 left-2 right-2 h-2 cursor-ns-resize z-50 pointer-events-auto" 
      />
      <div 
        onPointerDown={(e) => startResizing(e, 'left')}
        style={{ WebkitAppRegion: 'no-drag' } as any}
        className="absolute top-2 bottom-2 left-0 w-2 cursor-ew-resize z-50 pointer-events-auto" 
      />
      <div 
        onPointerDown={(e) => startResizing(e, 'right')}
        style={{ WebkitAppRegion: 'no-drag' } as any}
        className="absolute top-2 bottom-2 right-0 w-2 cursor-ew-resize z-50 pointer-events-auto" 
      />
      <div 
        onPointerDown={(e) => startResizing(e, 'top-left')}
        style={{ WebkitAppRegion: 'no-drag' } as any}
        className="absolute top-0 left-0 w-3 h-3 cursor-nwse-resize z-50 pointer-events-auto" 
      />
      <div 
        onPointerDown={(e) => startResizing(e, 'top-right')}
        style={{ WebkitAppRegion: 'no-drag' } as any}
        className="absolute top-0 right-0 w-3 h-3 cursor-nesw-resize z-50 pointer-events-auto" 
      />
      <div 
        onPointerDown={(e) => startResizing(e, 'bottom-left')}
        style={{ WebkitAppRegion: 'no-drag' } as any}
        className="absolute bottom-0 left-0 w-3 h-3 cursor-nesw-resize z-50 pointer-events-auto" 
      />
      <div 
        onPointerDown={(e) => startResizing(e, 'bottom-right')}
        style={{ WebkitAppRegion: 'no-drag' } as any}
        className="absolute bottom-0 right-0 w-3.5 h-3.5 cursor-nwse-resize z-50 pointer-events-auto flex items-end justify-end p-0.5" 
      >
        <div className="w-1.5 h-1.5 border-r border-b border-white/20 rounded-br group-hover/window:border-white/60 transition-colors" />
      </div>

      {/* Pure Black & White Snug Rectangle Card (No Glow) */}
      <div 
        onDoubleClick={handleExpandApp}
        style={{ WebkitAppRegion: 'drag' } as any}
        className="w-full h-full bg-[#0a0a0a] border border-white/20 rounded-xl flex items-center justify-between px-2 py-1 overflow-hidden relative shadow-md cursor-move"
      >
        {/* Left: Pure Monochrome Progress Ring with Embedded Play/Pause Button */}
        <div 
          style={{ WebkitAppRegion: 'no-drag', width: `${ringSize}px`, height: `${ringSize}px` } as any}
          className="relative shrink-0 flex items-center justify-center cursor-pointer group/ring"
          onClick={handleTogglePlayPause}
          title={isActive ? "Pause Focus" : "Start Focus"}
        >
          <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
            {/* Background Track Ring */}
            <circle
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke="rgba(255, 255, 255, 0.15)"
              strokeWidth="6.5"
            />

            {/* Solid Pure White Progress Arc (No Glow, No Gradients) */}
            <circle
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke="#ffffff"
              strokeWidth="6.5"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              className="transition-all duration-300 ease-linear"
            />
          </svg>

          {/* Embedded Central Play/Pause Icon Button (Monochrome Only) */}
          <div 
            className="absolute inset-0 m-auto rounded-full flex items-center justify-center transition-colors bg-white/[0.08] hover:bg-white/[0.18] text-white"
            style={{ width: `${ringSize * 0.72}px`, height: `${ringSize * 0.72}px` }}
          >
            {isActive ? (
              <Pause size={iconSize} fill="currentColor" />
            ) : (
              <Play size={iconSize} fill="currentColor" className="ml-0.5" />
            )}
          </div>
        </div>

        {/* Center: Timer Digits (Solid White, No Glow) */}
        <div 
          className="flex-1 flex items-center justify-center px-1.5 overflow-hidden cursor-move font-mono leading-none tracking-tight text-white"
          onClick={handleExpandApp}
        >
          <span style={{ fontSize: `${digitFontSize}px` }} className="font-bold font-mono text-white">
            {minutes.toString().padStart(2, '0')}
          </span>
          <span style={{ fontSize: `${colonFontSize}px` }} className="font-bold text-zinc-400 mx-0.5">
            :
          </span>
          <span style={{ fontSize: `${digitFontSize}px` }} className="font-bold font-mono text-white">
            {seconds.toString().padStart(2, '0')}
          </span>
        </div>

        {/* Right: Snug Micro Action Controls */}
        <div 
          style={{ WebkitAppRegion: 'no-drag' } as any}
          className="flex items-center gap-0.5 shrink-0"
        >
          <button
            onClick={handleExpandApp}
            className="p-1 text-zinc-500 hover:text-white hover:bg-white/10 rounded-md transition-colors cursor-pointer"
            title="Restore Zenith Focus"
          >
            <Maximize2 size={10} />
          </button>
          <button
            onClick={handleClose}
            className="p-1 text-zinc-500 hover:text-white hover:bg-white/10 rounded-md transition-colors cursor-pointer"
            title="Close Mini Timer"
          >
            <X size={10} />
          </button>
        </div>
      </div>
    </div>
  );
};
