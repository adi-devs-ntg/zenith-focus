import React, { useEffect, useState } from 'react';
import { BlockingOverlay, BlockingType } from './BlockingOverlay';
import { IdleSessionModal } from './IdleSessionModal';
import { ScheduledItem, Task } from '../types';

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
        dailyGoalMet?: boolean;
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
      pendingTasks: Task[];
      scheduledItems: ScheduledItem[];
    };

export const FloatingPopupView: React.FC = () => {
  const [payload, setPayload] = useState<FloatingPopupPayload | null>(null);

  useEffect(() => {
    document.documentElement.style.background = 'transparent';
    document.body.style.background = 'transparent';
    const root = document.getElementById('root');
    if (root) root.style.background = 'transparent';

    const unsubscribe = window.electronAPI?.onFloatingPopupData?.((data: FloatingPopupPayload) => {
      setPayload(data);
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
  }, [payload?.isBlackText]);

  useEffect(() => {
    const applyDisplaySettings = () => {
      const storedTextSize = localStorage.getItem('zenith_text_size') as 'normal' | 'large' | 'xl' | null;
      const effectiveTextSize = payload?.textSize || storedTextSize || 'normal';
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

  return (
    <>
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
          dailyGoalMet={payload.blockingState.dailyGoalMet}
          hasCompletedAllObjectives={payload.hasCompletedAllObjectives}
          onIgnore={() => sendAction({ type: 'blocking-ignore' })}
          onStartFocus={() => sendAction({ type: 'blocking-start-focus' })}
          onClose={() => sendAction({ type: 'blocking-close' })}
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
          pendingTasks={payload.pendingTasks}
          scheduledItems={payload.scheduledItems}
          isBlackText={payload.isBlackText}
          onStartSession={(durationMinutes, taskId, taskTitle) =>
            sendAction({ type: 'idle-start-session', durationMinutes, taskId, taskTitle })
          }
          onDismiss={() => sendAction({ type: 'idle-dismiss' })}
          onOpenCustomTimer={() => sendAction({ type: 'idle-custom-timer' })}
        />
      )}
    </>
  );
};
