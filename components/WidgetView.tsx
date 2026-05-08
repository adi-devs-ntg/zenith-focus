import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { getStats, getTodayDateString } from '../utils/storage';
import { UserStats } from '../types';
import { Target, Play } from 'lucide-react';

export const WidgetView: React.FC = () => {
    const [stats, setStats] = useState<UserStats | null>(null);

    const loadStats = async () => {
        const s = await getStats();
        setStats(s);
    };

    useEffect(() => {
        loadStats();
        // Refresh every 5 seconds to keep sync
        const interval = setInterval(loadStats, 5000);
        return () => clearInterval(interval);
    }, []);

    if (!stats) return null;

    const todayStr = getTodayDateString();
    const todaySessions = stats.sessions.filter(s => s.date === todayStr && s.verdict !== 'INVALID');
    const completedSeconds = todaySessions.reduce((acc, s) => acc + s.duration, 0);
    const targetSeconds = stats.dailyGoalSeconds;
    const remainingSeconds = Math.max(0, targetSeconds - completedSeconds);

    const formatTime = (totalSeconds: number) => {
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        return `${hours}H ${minutes}M`;
    };

    return (
        <div className="w-full h-full flex flex-col p-4 select-none drag-region overflow-hidden">
            {/* Background Glow */}
            <div className="absolute inset-0 bg-black/40 backdrop-blur-3xl border border-white/10 rounded-2xl overflow-hidden shadow-2xl">
                <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />
                <div className="absolute -top-24 -left-24 w-48 h-48 bg-white/5 blur-[100px] rounded-full" />
            </div>

            <div className="relative z-10 flex flex-col h-full group">
                {/* Header */}
                <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                        <div className="p-1 bg-white/10 rounded-lg">
                            <Target size={14} className="text-white/70" />
                        </div>
                        <span className="text-[10px] uppercase tracking-[0.2em] font-bold text-white/50">
                            Today's Focus Goal
                        </span>
                    </div>
                    <button 
                        onClick={() => (window as any).electronAPI?.toggleWidget()}
                        className="no-drag opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-white/10 rounded text-gray-500 hover:text-white"
                    >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                            <path d="M18 6L6 18M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                {/* Stats Grid */}
                <div className="flex-1 flex flex-col justify-center">
                    <div className="grid grid-cols-3 gap-2 items-center">
                        <div className="flex flex-col items-center justify-center gap-1">
                            <span className="text-[10px] font-bold text-white/40 tracking-[0.2em] uppercase">Target</span>
                            <span className="text-lg font-bold text-white/80 tracking-widest leading-none">{formatTime(targetSeconds)}</span>
                        </div>
                        <div className="flex flex-col items-center justify-center gap-1">
                            <span className="text-[10px] font-bold text-white/40 tracking-[0.2em] uppercase">Completed</span>
                            <span className="text-lg font-bold text-neon tracking-widest drop-shadow-[0_0_8px_rgba(204,255,0,0.3)] leading-none">
                                {formatTime(completedSeconds)}
                            </span>
                        </div>
                        <div className="flex flex-col items-center justify-center gap-1">
                            <span className="text-[10px] font-bold text-white/40 tracking-[0.2em] uppercase">Remaining</span>
                            <span className="text-lg font-bold text-white/80 tracking-widest leading-none">{formatTime(remainingSeconds)}</span>
                        </div>
                    </div>
                </div>

                {/* Action Button */}
                <div className="mt-8 no-drag">
                    <button 
                        onClick={() => (window as any).electronAPI?.focusApp()}
                        className="w-full py-2 bg-white text-black text-[12px] font-black tracking-[0.2em] rounded-xl hover:bg-white/90 active:scale-[0.98] transition-all flex items-center justify-center gap-2 group/btn shadow-[0_10px_30px_rgba(0,0,0,0.5)]"
                    >
                        FOCUS NOW
                        <Play size={12} fill="currentColor" className="group-hover/btn:translate-x-0.5 transition-transform" />
                    </button>
                </div>

                {/* Subtle progress indicator line at the very bottom */}
                <div className="absolute bottom-0 left-0 right-0 h-px bg-white/5">
                    <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(100, (completedSeconds / targetSeconds) * 100)}%` }}
                        className="h-full bg-neon/50 shadow-[0_0_8px_#ccff00]"
                    />
                </div>
            </div>
        </div>
    );
};
