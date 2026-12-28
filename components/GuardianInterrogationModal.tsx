import React, { useState } from 'react';
import { Shield, AlertTriangle, Clock, ArrowRight } from 'lucide-react';
import { SHARED_DISTRACTION_LIMIT_MINUTES } from '../constants';
import { usePopupSpeech } from '../hooks/usePopupSpeech';
import { PopupShell, POPUP_BADGE_CLASSES } from './PopupShell';

interface GuardianInterrogationModalProps {
    appName: string;
    processId?: number;
    winTitle?: string;
    remainingQuota?: number;
    appLimit?: number;
    appUsed?: number;
    isQuotaExhausted?: boolean;
    hasCompletedAllObjectives?: boolean;
    dailyGoalMet?: boolean;
    onClose?: () => void;
    onGrantAccess?: (appName: string, reminderMinutes?: number, reason?: string) => void;
    onNavigateSafeViewer?: () => void;
}

const TIMER_OPTIONS = [1, 2, 3, 4, 5];

export const GuardianInterrogationModal: React.FC<GuardianInterrogationModalProps> = ({
    appName,
    remainingQuota = SHARED_DISTRACTION_LIMIT_MINUTES,
    appLimit = SHARED_DISTRACTION_LIMIT_MINUTES,
    appUsed = 0,
    isQuotaExhausted = false,
    dailyGoalMet = false,
    onClose,
    onGrantAccess
}) => {
    const safeRemaining = Math.max(0, remainingQuota);
    const [selectedDuration, setSelectedDuration] = useState<number>(() =>
        safeRemaining >= 2 ? 2 : Math.max(1, safeRemaining)
    );
    const effectiveExhausted = isQuotaExhausted || safeRemaining < 1;
    const effectiveSelectedDuration = Math.min(selectedDuration, Math.max(1, safeRemaining));
    const promptText = effectiveExhausted
        ? `Daily shared rest limit reached. ${appName} is locked for today. Return to focus.`
        : `Distraction detected: ${appName}. You have ${safeRemaining} ${safeRemaining === 1 ? 'minute' : 'minutes'} of shared rest time left today. Pick a timer or return to focus.`;

    usePopupSpeech(promptText, true, `${appName}|${effectiveExhausted}|${safeRemaining}`);

    const handleAllow = (minutes: number) => {
        if (effectiveExhausted) return;
        onGrantAccess?.(appName, Math.min(minutes, safeRemaining), `${minutes}m timer`);
        onClose?.();
    };

    return (
        <PopupShell
            size="lg"
            accent="danger"
            zIndexClass="z-[9999]"
            onClose={onClose}
            showCloseButton
            className="max-w-[460px] font-sans select-none"
        >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 pb-4 mb-5 border-b border-white/10 pr-8">
                <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${POPUP_BADGE_CLASSES.danger}`}>
                        <Shield size={17} />
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2">
                            <span className="text-[10px] font-mono font-bold tracking-wider popup-muted uppercase">
                                Guardian · {safeRemaining}m / {appLimit}m left
                            </span>
                            {dailyGoalMet && (
                                <span className="text-[10px] font-mono text-neon uppercase font-bold">
                                    Goal Met
                                </span>
                            )}
                        </div>
                        <h2 className="text-base font-bold popup-title tracking-tight mt-0.5 truncate">
                            {appName}
                        </h2>
                    </div>
                </div>
            </div>

            {effectiveExhausted ? (
                <div className="p-5 rounded-xl bg-white/[0.02] border border-white/10 space-y-4 text-center">
                    <AlertTriangle size={20} className="text-rose-400 mx-auto" />
                    <div className="space-y-1">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                            Shared Daily Limit Reached ({appUsed}/{appLimit}m)
                        </h3>
                        <p className="text-xs text-zinc-400">
                            All distraction apps are locked for today. Return to focus.
                        </p>
                    </div>
                    <div className="pt-1 flex items-center justify-center">
                        <button
                            type="button"
                            onClick={onClose}
                            style={{ color: '#ffffff' }}
                            className="h-10 px-6 bg-[#FF5B1F] hover:bg-[#FF7138] text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all cursor-pointer shadow-[0_0_18px_rgba(255,91,31,0.38)]"
                        >
                            Return to Focus
                        </button>
                    </div>
                </div>
            ) : (
                <div className="space-y-5">
                    <div>
                        <h3 className="text-base font-bold text-white tracking-tight">
                            Distraction detected: {appName}
                        </h3>
                        <p className="text-xs text-zinc-400 mt-1 flex items-center gap-1.5">
                            <Clock size={12} className="text-zinc-500 shrink-0" />
                            <span>Pick a quick timer ({safeRemaining}m shared rest left today) — locked after time is up.</span>
                        </p>
                    </div>

                    {/* Fixed 5-block Timer Selector (1m..5m); disables blocks above remaining shared pool */}
                    <div className="grid grid-cols-5 gap-2">
                        {TIMER_OPTIONS.map((min) => {
                            const disabled = min > safeRemaining;
                            const active = effectiveSelectedDuration === min && !disabled;
                            return (
                                <button
                                    key={min}
                                    type="button"
                                    disabled={disabled}
                                    aria-pressed={active}
                                    onClick={() => setSelectedDuration(min)}
                                    className={`h-12 rounded-xl text-sm font-mono font-bold transition-all border ${
                                        disabled
                                            ? 'opacity-35 cursor-not-allowed bg-white/[0.01] border-white/[0.06] text-zinc-500'
                                            : active
                                            ? 'cursor-pointer bg-white/15 border-white/50 text-white shadow-sm'
                                            : 'cursor-pointer bg-white/[0.02] border-white/10 text-zinc-400 hover:text-white hover:border-white/25'
                                    }`}
                                >
                                    {min}m
                                </button>
                            );
                        })}
                    </div>

                    {/* Actions */}
                    <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                            type="button"
                            onClick={onClose}
                            className="h-10 px-4 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 hover:text-white text-xs font-medium uppercase tracking-wider transition-colors cursor-pointer"
                        >
                            Return to Focus
                        </button>
                        <button
                            type="button"
                            onClick={() => handleAllow(effectiveSelectedDuration)}
                            style={{ color: '#ffffff' }}
                            className="h-10 px-5 rounded-xl bg-[#FF5B1F] hover:bg-[#FF7138] text-white font-bold text-xs uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer shadow-[0_0_18px_rgba(255,91,31,0.38)]"
                        >
                            <span>Allow {effectiveSelectedDuration}m</span>
                            <ArrowRight size={13} />
                        </button>
                    </div>
                </div>
            )}
        </PopupShell>
    );
};
