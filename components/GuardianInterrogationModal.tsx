import React, { useState, useEffect, useRef } from 'react';
import { Shield, AlertTriangle, Clock, ArrowRight } from 'lucide-react';
import { speakZeincy } from '../utils/gemini';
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
    remainingQuota = 2,
    appLimit = 2,
    appUsed = 0,
    isQuotaExhausted = false,
    dailyGoalMet = false,
    onClose,
    onGrantAccess
}) => {
    const availableOptions = TIMER_OPTIONS.filter(m => m <= Math.max(0, remainingQuota));
    const [selectedDuration, setSelectedDuration] = useState<number>(() =>
        availableOptions.length > 0 ? Math.min(2, availableOptions[availableOptions.length - 1]) : 1
    );
    const hasPromptedVoiceRef = useRef(false);

    useEffect(() => {
        if (hasPromptedVoiceRef.current) return;
        hasPromptedVoiceRef.current = true;
        if (isQuotaExhausted || availableOptions.length === 0) {
            speakZeincy(`Daily limit reached for ${appName}. Access is locked. Return to focus.`);
        } else {
            speakZeincy(`${appName} detected. You have ${remainingQuota} ${remainingQuota === 1 ? 'minute' : 'minutes'} left today. Choose a timer or return to focus.`);
        }
    }, [appName, isQuotaExhausted, remainingQuota, availableOptions.length]);

    const handleAllow = (minutes: number) => {
        if (isQuotaExhausted || remainingQuota < 1) return;
        onGrantAccess?.(appName, Math.min(minutes, remainingQuota), `${minutes}m timer`);
        onClose?.();
    };

    const effectiveExhausted = isQuotaExhausted || remainingQuota < 1;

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
                                Guardian · {remainingQuota}m / {appLimit}m left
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
                            Daily Limit Reached ({appUsed}/{appLimit}m)
                        </h3>
                        <p className="text-xs text-zinc-400">
                            Access is strictly locked for today. Return to focus.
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
                            <Clock size={12} className="text-zinc-500" />
                            <span>Pick a quick timer (up to {remainingQuota}m left today) — locked after time is up.</span>
                        </p>
                    </div>

                    {/* Timer Selector capped to remaining daily quota */}
                    <div className={`grid gap-2 ${availableOptions.length <= 2 ? 'grid-cols-2' : 'grid-cols-5'}`}>
                        {availableOptions.map((min) => {
                            const active = selectedDuration === min;
                            return (
                                <button
                                    key={min}
                                    type="button"
                                    aria-pressed={active}
                                    onClick={() => setSelectedDuration(min)}
                                    className={`h-12 rounded-xl text-sm font-mono font-bold transition-all cursor-pointer border ${
                                        active
                                            ? 'bg-white/15 border-white/50 text-white shadow-sm'
                                            : 'bg-white/[0.02] border-white/10 text-zinc-400 hover:text-white hover:border-white/25'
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
                            onClick={() => handleAllow(selectedDuration)}
                            style={{ color: '#ffffff' }}
                            className="h-10 px-5 rounded-xl bg-[#FF5B1F] hover:bg-[#FF7138] text-white font-bold text-xs uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer shadow-[0_0_18px_rgba(255,91,31,0.38)]"
                        >
                            <span>Allow {selectedDuration}m</span>
                            <ArrowRight size={13} />
                        </button>
                    </div>
                </div>
            )}
        </PopupShell>
    );
};
