import React, { useEffect } from 'react';
import { Bell, Play, Clock, ShieldCheck, ArrowRightLeft } from 'lucide-react';
import { ScheduledItem } from '../types';
import { PopupShell, POPUP_BADGE_CLASSES, POPUP_PRIMARY_BTN_CLASSES } from './PopupShell';

interface ScheduleAlertModalProps {
    item: ScheduledItem | null;
    isFocusing?: boolean;
    activeObjectiveTitle?: string;
    elapsedSeconds?: number;
    onStartNow: (item: ScheduledItem) => void;
    onDismiss: () => void;
    onSnooze?: (item: ScheduledItem, minutes: number) => void;
    onSaveAndSwitch?: (item: ScheduledItem) => void;
}

const formatElapsed = (totalSeconds: number): string => {
    const safe = Math.max(0, Math.floor(totalSeconds));
    const h = Math.floor(safe / 3600);
    const m = Math.floor((safe % 3600) / 60);
    const s = safe % 60;
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
};

export const ScheduleAlertModal: React.FC<ScheduleAlertModalProps> = ({
    item,
    isFocusing = false,
    activeObjectiveTitle = 'Focus session',
    elapsedSeconds = 0,
    onStartNow,
    onDismiss,
    onSnooze,
    onSaveAndSwitch
}) => {
    useEffect(() => {
        if (item && typeof window !== 'undefined' && window.electronAPI?.setAlwaysOnTop) {
            window.electronAPI.setAlwaysOnTop(true);
        }
        return () => {
            if (typeof window !== 'undefined' && window.electronAPI?.setAlwaysOnTop) {
                window.electronAPI.setAlwaysOnTop(false);
            }
        };
    }, [item]);

    if (!item) return null;

    if (isFocusing) {
        return (
            <PopupShell size="md" accent="warning" zIndexClass="z-[100000]" onClose={onDismiss} showCloseButton>
                {/* Non-destructive Header */}
                <div className="flex items-center gap-3 mb-4 pr-8">
                    <div className={`w-10 h-10 rounded-2xl border flex items-center justify-center shrink-0 ${POPUP_BADGE_CLASSES.warning}`}>
                        <Bell size={18} />
                    </div>
                    <div>
                        <span className="text-[10px] font-mono uppercase tracking-widest popup-muted font-semibold block">
                            Scheduled Reminder
                        </span>
                        <h2 className="text-lg font-bold tracking-tight popup-title">
                            Next block is due
                        </h2>
                    </div>
                </div>

                {/* Running Focus Protection Banner */}
                <div className="mb-3 px-3.5 py-2.5 rounded-xl bg-[#FF5B1F]/10 border border-[#FF5B1F]/30 flex items-center gap-2 text-xs">
                    <ShieldCheck size={14} className="text-[#FF5B1F] shrink-0" />
                    <span className="popup-title font-medium truncate">
                        Currently focusing on <strong>{activeObjectiveTitle}</strong> ({formatElapsed(elapsedSeconds)})
                    </span>
                </div>

                {/* Reminded Item Card */}
                <div className="popup-surface rounded-2xl p-4 mb-5 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-mono popup-muted">
                        <span className="popup-title font-semibold">
                            {item.timeFormatted} · {item.title}
                        </span>
                        <span>{item.durationMinutes || 45}m</span>
                    </div>
                </div>

                {/* Safe Non-Destructive Actions */}
                <div className="space-y-2">
                    <button
                        type="button"
                        onClick={onDismiss}
                        className={`w-full py-3 px-4 rounded-2xl font-black text-xs tracking-[0.14em] uppercase transition-all flex items-center justify-center gap-2 cursor-pointer ${POPUP_PRIMARY_BTN_CLASSES.neon}`}
                    >
                        <ShieldCheck size={14} />
                        <span>Keep Focusing</span>
                    </button>
                    <div className="flex items-center gap-2">
                        {onSnooze && (
                            <button
                                type="button"
                                onClick={() => onSnooze(item, 15)}
                                className="py-2.5 px-4 popup-surface popup-surface-hover rounded-xl font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer shrink-0"
                            >
                                Snooze 15m
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => (onSaveAndSwitch ? onSaveAndSwitch(item) : onStartNow(item))}
                            className="flex-1 py-2.5 px-4 popup-surface popup-surface-hover rounded-xl font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                        >
                            <ArrowRightLeft size={13} />
                            <span>Save Current &amp; Switch</span>
                        </button>
                    </div>
                </div>
            </PopupShell>
        );
    }

    return (
        <PopupShell size="md" accent="neon" zIndexClass="z-[100000]" onClose={onDismiss} showCloseButton>
            {/* Header */}
            <div className="flex items-center gap-3 mb-5 pr-8">
                <div className={`w-10 h-10 rounded-2xl border flex items-center justify-center ${POPUP_BADGE_CLASSES.neon}`}>
                    <Bell size={18} />
                </div>
                <div>
                    <span className="text-[10px] font-mono uppercase tracking-widest popup-muted font-semibold block">
                        Schedule Reminder
                    </span>
                    <h2 className="text-lg font-bold tracking-tight popup-title">
                        Time to begin
                    </h2>
                </div>
            </div>

            {/* Content Card */}
            <div className="popup-surface rounded-2xl p-4 mb-6 space-y-2.5">
                <div className="flex items-center justify-between">
                    <span className="text-xs font-mono popup-title flex items-center gap-1.5 font-medium">
                        <Clock size={13} className="popup-muted" /> {item.timeFormatted}
                    </span>
                    {item.category && (
                        <span className="text-[10px] font-mono uppercase popup-muted px-2 py-0.5 rounded-md popup-surface">
                            {item.category}
                        </span>
                    )}
                </div>

                <h3 className="text-base font-bold popup-title">
                    {item.title}
                </h3>

                <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs font-mono popup-muted">
                    <span>Duration</span>
                    <span className="popup-title font-semibold">{item.durationMinutes || 45} min</span>
                </div>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2.5">
                <button
                    onClick={() => onStartNow(item)}
                    className={`flex-1 py-3 px-4 rounded-2xl font-black text-xs tracking-[0.16em] uppercase transition-all flex items-center justify-center gap-2 cursor-pointer ${POPUP_PRIMARY_BTN_CLASSES.neon}`}
                >
                    <Play size={14} className="fill-current" />
                    <span>Start Session</span>
                </button>
                <button
                    onClick={onDismiss}
                    className="py-3 px-5 popup-surface popup-surface-hover rounded-2xl font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer"
                >
                    Dismiss
                </button>
            </div>
        </PopupShell>
    );
};
