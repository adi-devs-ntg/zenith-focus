import React, { useEffect, useState } from 'react';
import { BlockingOverlay, BlockingType } from './BlockingOverlay';
import { IdleSessionModal } from './IdleSessionModal';
import { ScheduledItem, Task } from '../types';
import { ACCENT_THEME_STORAGE_KEY, applyAccentTheme, getAccentTheme } from '../utils/theme';

export type FloatingPopupPayload =
  | {
      kind: 'blocking';
      isBlackText?: boolean;
      textSize?: 'normal' | 'large' | 'xl';
      zoomFactor?: number;
      hasCompletedAllObjectives?: boolean;
      blockingState: {
        type: BlockingType;
        appName: string;
        processId?: number;
        winTitle?: string;
        winUrl?: string;
        distractionReason?: string;
        objectiveTitle?: string;
        remainingQuota?: number;
        appLimit?: number;
        appUsed?: number;
        isQuotaExhausted?: boolean;
        canExtend?: boolean;
        dailyGoalMet?: boolean;
        isFocusSessionActive?: boolean;
        isRestLockedByPomodoro?: boolean;
        todayFocusMinutes?: number;
        restCountToday?: number;
        needsFocusForRest?: boolean;
      };
    }
  | {
      kind: 'idle';
      isBlackText?: boolean;
      textSize?: 'normal' | 'large' | 'xl';
      zoomFactor?: number;
      idleMinutes: number;
      seq?: number;
      pendingTasks: Task[];
      scheduledItems: ScheduledItem[];
    };

interface PopupErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class PopupErrorBoundary extends React.Component<
  { children: React.ReactNode; onDismiss: () => void; onOpenApp: () => void },
  PopupErrorBoundaryState
> {
  state: PopupErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): PopupErrorBoundaryState {
    return { hasError: true, message: error?.message || 'Unexpected popup render error.' };
  }

  componentDidCatch(error: Error) {
    console.error('[FloatingPopup] Render crash caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 flex items-center justify-center p-4">
          <div className="popup-card rounded-2xl p-5 max-w-sm w-full text-center space-y-3 font-sans">
            <h2 className="text-sm font-bold popup-title">Popup display error</h2>
            <p className="text-xs popup-muted break-words">{this.state.message}</p>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={this.props.onOpenApp}
                className="px-4 py-2 rounded-xl bg-[#FF5B1F] text-white text-xs font-bold cursor-pointer"
              >
                Open App
              </button>
              <button
                type="button"
                onClick={this.props.onDismiss}
                className="px-4 py-2 rounded-xl popup-surface text-xs font-semibold cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export const FloatingPopupView: React.FC = () => {
  const [payload, setPayload] = useState<FloatingPopupPayload | null>(null);

  useEffect(() => {
    document.documentElement.style.background = 'transparent';
    document.body.style.background = 'transparent';
    const root = document.getElementById('root');
    if (root) root.style.background = 'transparent';

    const unsubscribe = window.electronAPI?.onFloatingPopupData?.((data: FloatingPopupPayload) => {
      if (data) setPayload(data);
    });
    window.electronAPI?.getFloatingPopupData?.().then((data: FloatingPopupPayload | null) => {
      if (data) setPayload(data);
    });
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, []);

  useEffect(() => {
    document.body.classList.toggle('black-text-mode', Boolean(payload?.isBlackText));
    applyAccentTheme(getAccentTheme());
    const onStorage = (e: StorageEvent) => {
      if (e.key === ACCENT_THEME_STORAGE_KEY) {
        applyAccentTheme(getAccentTheme());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [payload?.isBlackText]);

  useEffect(() => {
    const applyDisplaySettings = () => {
      const storedTextSize = localStorage.getItem('zenith_text_size') as 'normal' | 'large' | 'xl' | null;
      const effectiveTextSize = payload?.textSize || storedTextSize || 'large';
      document.documentElement.style.fontSize = '16px';
      document.body.classList.remove('text-size-normal', 'text-size-large', 'text-size-xl');
      document.body.classList.add(`text-size-${effectiveTextSize}`);

      const storedZoom = parseFloat(localStorage.getItem('zenith_zoom_factor') || '0.69');
      const effectiveZoom = payload?.zoomFactor || (Number.isFinite(storedZoom) && storedZoom > 0 ? storedZoom : 0.69);
      window.electronAPI?.setZoomFactor?.(effectiveZoom);
    };

    applyDisplaySettings();
    window.addEventListener('storage', applyDisplaySettings);
    return () => window.removeEventListener('storage', applyDisplaySettings);
  }, [payload?.textSize, payload?.zoomFactor]);

  const sendAction = (action: Record<string, any>) => {
    window.electronAPI?.sendFloatingPopupAction?.(action);
  };

  if (!payload) return null;

  const safePendingTasks =
    payload.kind === 'idle' && Array.isArray(payload.pendingTasks)
      ? payload.pendingTasks.filter(Boolean)
      : [];
  const safeScheduledItems =
    payload.kind === 'idle' && Array.isArray(payload.scheduledItems)
      ? payload.scheduledItems.filter(Boolean)
      : [];

  return (
    <PopupErrorBoundary
      onDismiss={() => sendAction({ type: payload.kind === 'idle' ? 'idle-dismiss' : 'blocking-close' })}
      onOpenApp={() => window.electronAPI?.focusApp?.()}
    >
      <style>{`
        html, body, #root { background: transparent !important; }
        .popup-backdrop { background: transparent !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }
      `}</style>
      {payload.kind === 'blocking' && (
        <BlockingOverlay
          type={payload.blockingState.type}
          appName={payload.blockingState.appName}
          processId={payload.blockingState.processId}
          winTitle={payload.blockingState.winTitle}
          winUrl={payload.blockingState.winUrl}
          distractionReason={payload.blockingState.distractionReason}
          objectiveTitle={payload.blockingState.objectiveTitle}
          remainingQuota={payload.blockingState.remainingQuota}
          appLimit={payload.blockingState.appLimit}
          appUsed={payload.blockingState.appUsed}
          isQuotaExhausted={payload.blockingState.isQuotaExhausted}
          canExtend={payload.blockingState.canExtend}
          dailyGoalMet={payload.blockingState.dailyGoalMet}
          isFocusSessionActive={payload.blockingState.isFocusSessionActive}
          isRestLockedByPomodoro={payload.blockingState.isRestLockedByPomodoro}
          hasCompletedAllObjectives={payload.hasCompletedAllObjectives}
          onIgnore={() => sendAction({ type: 'blocking-ignore' })}
          onStartFocus={() => sendAction({ type: 'blocking-start-focus' })}
          onGoToFocusTimer={() => sendAction({ type: 'blocking-go-to-focus' })}
          onClose={() => sendAction({ type: 'blocking-close' })}
          onAutoTimeout={() => sendAction({ type: 'blocking-timeout' })}
          onSpeechDone={() => sendAction({ type: 'blocking-speech-done' })}
          onAcknowledge={() => sendAction({ type: 'blocking-acknowledge' })}
          onGrantAccess={(appName, minutes, reason) =>
            sendAction({ type: 'blocking-grant-access', appName, minutes, reason })
          }
          onNavigateSafeViewer={() => sendAction({ type: 'blocking-safe-viewer' })}
        />
      )}
      {payload.kind === 'idle' && (
        <IdleSessionModal
          isOpen={true}
          idleMinutes={payload.idleMinutes}
          pendingTasks={safePendingTasks}
          scheduledItems={safeScheduledItems}
          isBlackText={payload.isBlackText}
          onStartSession={(durationMinutes, taskId, taskTitle) =>
            sendAction({ type: 'idle-start-session', durationMinutes, taskId, taskTitle })
          }
          onDismiss={() => sendAction({ type: 'idle-dismiss' })}
          onOpenCustomTimer={() => sendAction({ type: 'idle-custom-timer' })}
        />
      )}
    </PopupErrorBoundary>
  );
};
