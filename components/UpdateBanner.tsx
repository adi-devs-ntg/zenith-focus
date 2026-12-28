import React from 'react';
import { Download, RefreshCw, Zap, X } from 'lucide-react';
import type { AppUpdaterState } from '../hooks/useAppUpdater';

interface UpdateBannerProps {
  updater: AppUpdaterState;
  isBlackText?: boolean;
}

export const UpdateBanner: React.FC<UpdateBannerProps> = ({ updater, isBlackText = false }) => {
  const { status, availableVersion, mode, sizeMB, percent, dismissed, installUpdate, dismissBanner } = updater;

  const isVisible =
    !dismissed && (status === 'available' || status === 'downloading' || status === 'downloaded');
  if (!isVisible) return null;

  const isReady = status === 'downloaded';
  const isInstant = mode === 'instant';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-5 right-5 z-[9990] w-[312px] rounded-2xl border backdrop-blur-2xl p-4 shadow-2xl transition-all ${
        isBlackText
          ? 'bg-white/90 border-black/10 text-zinc-900 shadow-black/10'
          : 'bg-[#120F0D]/92 border-white/15 text-white shadow-black/50'
      }`}
    >
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-xl bg-[#FF5B1F]/15 text-[#FF5B1F] shrink-0">
          {isReady ? (
            isInstant ? <Zap size={16} /> : <RefreshCw size={16} />
          ) : (
            <Download size={16} className="animate-pulse" />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <p className="text-xs font-bold tracking-wide uppercase truncate">
                {isReady
                  ? `Update Ready${availableVersion ? ` · v${availableVersion}` : ''}`
                  : `Updating${availableVersion ? ` to v${availableVersion}` : ''}`}
              </p>
              {isInstant && (
                <span className="shrink-0 px-1.5 py-0.5 rounded-md bg-[#FF5B1F]/15 text-[#FF5B1F] text-[9px] font-bold uppercase tracking-wider">
                  Instant
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={dismissBanner}
              aria-label="Dismiss update notification"
              className="opacity-50 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none transition-opacity cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>

          {isReady ? (
            <>
              <p className={`text-[11px] mt-1 ${isBlackText ? 'text-zinc-600' : 'text-zinc-400'}`}>
                {isInstant
                  ? `Reload now to apply${sizeMB ? ` (${sizeMB} MB)` : ''}. No restart required.`
                  : 'Restart Zenith Focus to install this full update silently.'}
              </p>
              <button
                type="button"
                onClick={installUpdate}
                className="mt-3 w-full py-2 px-3 rounded-xl bg-[#FF5B1F] hover:bg-[#ff6e38] active:scale-[0.99] text-white text-xs font-semibold shadow-[0_4px_14px_rgba(255,91,31,0.35)] transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                {isInstant ? <Zap size={13} /> : <RefreshCw size={13} />}
                {isInstant ? 'Reload to Update' : 'Update & Restart'}
              </button>
            </>
          ) : (
            <div className="mt-2 space-y-1.5">
              <div className={`h-1.5 w-full rounded-full overflow-hidden ${isBlackText ? 'bg-black/10' : 'bg-white/10'}`}>
                <div
                  className="h-full bg-[#FF5B1F] transition-all duration-200"
                  style={{ width: `${Math.max(4, percent)}%` }}
                />
              </div>
              <p className={`text-[11px] tabular-nums ${isBlackText ? 'text-zinc-600' : 'text-zinc-400'}`}>
                {percent > 0 ? `${percent}%` : 'Starting…'}
                {sizeMB ? ` · ${sizeMB} MB` : ''}
                {isInstant ? ' instant patch' : ' full update'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
