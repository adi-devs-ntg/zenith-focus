import React from 'react';
import { Bell, Flame, Play, X, Clock, Target, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { ScheduledItem } from '../types';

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
    if (!item) return null;

    return (
        <div className="fixed inset-0 z-[100000] bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div
                initial={{ scale: 0.94, opacity: 0, y: 16 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.96, opacity: 0 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="w-full max-w-lg bg-[#0d0d0f] border border-[#222228] rounded-2xl p-6 md:p-8 text-white shadow-2xl relative overflow-hidden"
            >
                {/* Dismiss Button Top Right */}
                <button
                    onClick={onDismiss}
                    className="absolute top-4 right-4 p-2 text-zinc-500 hover:text-white rounded-lg hover:bg-zinc-900 transition-colors cursor-pointer"
                    title="Dismiss alert"
                >
                    <X size={18} />
                </button>

                {/* Header */}
                <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 rounded-xl bg-zinc-900 border border-zinc-700/60 flex items-center justify-center text-zinc-100">
                        <Bell size={18} />
                    </div>
                    <div>
                        <span className="text-[11px] font-mono uppercase tracking-widest text-zinc-400 font-semibold block">
                            SCHEDULE REMINDER
                        </span>
                        <h2 className="text-xl font-bold tracking-tight text-white">
                            Time to begin
                        </h2>
                    </div>
                </div>

                {/* Main Schedule Content Card */}
                <div className="bg-[#141418] border border-[#26262e] rounded-xl p-5 mb-5 space-y-3">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-mono text-zinc-200 bg-zinc-800/80 px-2.5 py-1 rounded-md border border-zinc-700 flex items-center gap-1.5 font-medium">
                            <Clock size={13} className="text-zinc-400" /> {item.timeFormatted}
                        </span>
                        {item.category && (
                            <span className="text-[11px] font-mono uppercase text-zinc-400 bg-zinc-850 px-2.5 py-0.5 rounded border border-zinc-800">
                                {item.category}
                            </span>
                        )}
                    </div>

                    <h3 className="text-xl font-bold text-white tracking-normal">
                        {item.title}
                    </h3>

                    {item.description && (
                        <p className="text-xs text-zinc-400 leading-relaxed">
                            {item.description}
                        </p>
                    )}

                    <div className="pt-2.5 border-t border-zinc-800/80 flex items-center justify-between text-xs font-mono text-zinc-400">
                        <span>Allocated Duration:</span>
                        <span className="text-zinc-200 font-semibold">{item.durationMinutes || 45} Minutes</span>
                    </div>
                </div>

                {/* ZEINCY Voice Callout */}
                <div className="p-3.5 bg-zinc-900/90 border border-zinc-800 rounded-xl mb-6 text-xs text-zinc-300 flex items-start gap-3">
                    <Target size={16} className="text-zinc-400 flex-shrink-0 mt-0.5" />
                    <div>
                        <span className="font-semibold text-white mr-1.5">[ZEINCY]:</span>
                        Target time reached. Time to transition into execution mode.
                    </div>
                </div>

                {/* Modal Actions */}
                <div className="flex items-center gap-3">
                    <button
                        onClick={() => onStartNow(item)}
                        className="flex-1 py-3 px-4 bg-white hover:bg-zinc-200 text-black rounded-xl font-semibold text-xs tracking-wider uppercase transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm active:scale-[0.99]"
                    >
                        <Play size={14} className="fill-current" />
                        <span>Start Session</span>
                    </button>
                    <button
                        onClick={onDismiss}
                        className="py-3 px-5 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white rounded-xl font-semibold text-xs transition-colors border border-zinc-800 cursor-pointer"
                    >
                        Dismiss
                    </button>
                </div>
            </motion.div>
        </div>
    );
};
