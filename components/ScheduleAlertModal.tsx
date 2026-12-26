import React, { useEffect } from 'react';
import { Bell, Play, Clock } from 'lucide-react';
import { ScheduledItem } from '../types';
import { PopupShell, POPUP_BADGE_CLASSES, POPUP_PRIMARY_BTN_CLASSES } from './PopupShell';

interface ScheduleAlertModalProps {
    item: ScheduledItem | null;
    onStartNow: (item: ScheduledItem) => void;
    onDismiss: () => void;
}

export const ScheduleAlertModal: React.FC<ScheduleAlertModalProps> = ({
    item,
    onStartNow,
    onDismiss
}) => {
    useEffect(() => {
        if (item) {
            if (typeof window !== 'undefined' && window.electronAPI?.setAlwaysOnTop) {
                window.electronAPI.setAlwaysOnTop(true);
            }
        }
        return () => {
            if (typeof window !== 'undefined' && window.electronAPI?.setAlwaysOnTop) {
                window.electronAPI.setAlwaysOnTop(false);
            }
        };
    }, [item]);

    if (!item) return null;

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
