import React, { useState, useEffect } from 'react';
import { Minus, Square, Copy, X } from 'lucide-react';

interface WindowControlsProps {
  isBlackText?: boolean;
}

export const WindowControls: React.FC<WindowControlsProps> = ({ isBlackText }) => {
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Check initial maximized state if API is available
    (window as any).electronAPI?.isWindowMaximized?.().then((max: boolean) => {
      setIsMaximized(!!max);
    });

    const unsub = (window as any).electronAPI?.onMaximizeChanged?.((max: boolean) => {
      setIsMaximized(max);
    });

    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, []);

  const handleMinimize = () => {
    if ((window as any).electronAPI?.minimizeWindow) {
      (window as any).electronAPI.minimizeWindow();
    } else {
      console.warn('[WindowControls] Electron main process needs to be restarted to load window controls IPC.');
    }
  };

  const handleMaximize = async () => {
    if ((window as any).electronAPI?.maximizeWindow) {
      const res = await (window as any).electronAPI.maximizeWindow();
      setIsMaximized(!!res);
    } else {
      console.warn('[WindowControls] Electron main process needs to be restarted to load window controls IPC.');
    }
  };

  const handleClose = () => {
    if ((window as any).electronAPI?.closeWindow) {
      (window as any).electronAPI.closeWindow();
    } else {
      window.close();
    }
  };

  return (
    <>
      {/* Draggable header strip across the top (stops well before the buttons) */}
      <div 
        className="fixed top-0 left-0 right-48 h-8 z-[9998] pointer-events-auto"
        style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
      />

      {/* 🌟 Frosted Glassmorphism Window Controls Pill */}
      <div 
        className={`fixed top-2.5 right-3.5 z-[9999] flex items-center gap-0.5 rounded-2xl backdrop-blur-2xl p-1 border shadow-xl select-none transition-all duration-300 pointer-events-auto ${
          isBlackText
            ? 'bg-white/60 border-white/80 shadow-black/[0.05] text-zinc-800'
            : 'bg-black/40 border-white/10 shadow-black/40 text-zinc-100'
        }`}
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        <button
          type="button"
          onClick={handleMinimize}
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
          className={`h-7 w-8 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
            isBlackText 
              ? 'hover:bg-black/10 active:bg-black/20 text-zinc-800' 
              : 'hover:bg-white/15 active:bg-white/25 text-zinc-100'
          }`}
          title="Minimize"
        >
          <Minus size={13} strokeWidth={2.5} />
        </button>

        <button
          type="button"
          onClick={handleMaximize}
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
          className={`h-7 w-8 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
            isBlackText 
              ? 'hover:bg-black/10 active:bg-black/20 text-zinc-800' 
              : 'hover:bg-white/15 active:bg-white/25 text-zinc-100'
          }`}
          title={isMaximized ? "Restore" : "Maximize"}
        >
          {isMaximized ? (
            <Copy size={11} strokeWidth={2.5} className="rotate-180" />
          ) : (
            <Square size={11} strokeWidth={2.5} />
          )}
        </button>

        <button
          type="button"
          onClick={handleClose}
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
          className={`h-7 w-8 rounded-xl flex items-center justify-center transition-all cursor-pointer hover:bg-rose-600 hover:text-white active:bg-rose-700 ${
            isBlackText ? 'text-zinc-800' : 'text-zinc-100'
          }`}
          title="Close"
        >
          <X size={14} strokeWidth={2.5} />
        </button>
      </div>
    </>
  );
};
