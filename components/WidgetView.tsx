import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { getStats, getTodayDateString } from '../utils/storage';
import { UserStats } from '../types';
import { Target, Play, X, Zap } from 'lucide-react';

export const WidgetView: React.FC = () => {
    const [stats, setStats] = useState<UserStats | null>(null);

    const loadStats = async () => {
        const s = await getStats();
        setStats(s);
    };

    useEffect(() => {
        loadStats();
        const interval = setInterval(loadStats, 3000);
        return () => clearInterval(interval);
    }, []);

    if (!stats) return null;

    const todayStr = getTodayDateString();
    const todaySessions = stats.sessions.filter(s => s.date === todayStr && s.verdict !== 'INVALID');
    const completedSeconds = todaySessions.reduce((acc, s) => acc + s.duration, 0);
    const targetSeconds = stats.dailyGoalSeconds || 3600;
    const remainingSeconds = Math.max(0, targetSeconds - completedSeconds);
    const progressPercent = Math.min(100, Math.round((completedSeconds / targetSeconds) * 100));

    const formatTime = (totalSeconds: number) => {
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        if (hours > 0) {
            return `${hours}h ${minutes}m`;
        }
        return `${minutes}m`;
    };

    return (
        <div className="w-full h-full p-2 select-none font-sans flex flex-col box-border overflow-hidden bg-transparent">
            {/* Sleek Tactical Obsidian Container */}
            <div className="w-full h-full bg-[#070709]/95 backdrop-blur-2xl border border-white/[0.12] rounded-2xl flex flex-col justify-between overflow-hidden relative shadow-2xl ring-1 ring-white/5 p-3.5">
                
                {/* Header */}
                <div className="flex items-center justify-between drag-region pb-2.5 border-b border-white/[0.08]">
                    <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-[#ccff00] shadow-[0_0_8px_#ccff00]" />
                        <span className="text-xs font-mono font-bold uppercase tracking-wider text-white">
                            Today's Focus Goal
                        </span>
                    </div>

                    <div className="flex items-center gap-1.5 no-drag">
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-white/[0.04] border border-white/[0.08] text-[#ccff00]">
                            {progressPercent}%
                        </span>
                        <button 
                            onClick={() => (window as any).electronAPI?.toggleWidget?.()}
                            className="p-1 text-zinc-500 hover:text-white hover:bg-white/10 rounded-md transition-colors cursor-pointer"
                            title="Close Goal Widget"
                        >
                            <X size={12} />
                        </button>
                    </div>
                </div>

                {/* Modular 3-Cell Stats Grid */}
                <div className="grid grid-cols-3 gap-2 my-auto py-1">
                    <div className="flex flex-col items-center justify-center p-2 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                        <span className="text-[9.5px] font-mono text-zinc-500 uppercase font-semibold tracking-wider">Target</span>
                        <span className="text-xs font-mono font-bold text-white tracking-wide mt-0.5">{formatTime(targetSeconds)}</span>
                    </div>
                    <div className="flex flex-col items-center justify-center p-2 rounded-xl bg-white/[0.05] border border-white/[0.1]">
                        <span className="text-[9.5px] font-mono text-zinc-400 uppercase font-semibold tracking-wider">Done</span>
                        <span className="text-xs font-mono font-bold text-[#ccff00] tracking-wide mt-0.5">{formatTime(completedSeconds)}</span>
                    </div>
                    <div className="flex flex-col items-center justify-center p-2 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                        <span className="text-[9.5px] font-mono text-zinc-500 uppercase font-semibold tracking-wider">Left</span>
                        <span className="text-xs font-mono font-bold text-zinc-300 tracking-wide mt-0.5">{formatTime(remainingSeconds)}</span>
                    </div>
                </div>

                {/* Progress Bar Strip */}
                <div className="w-full bg-white/[0.06] h-1.5 rounded-full overflow-hidden relative mb-2.5">
                    <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${progressPercent}%` }}
                        transition={{ duration: 0.5, ease: 'easeOut' }}
                        className="h-full bg-gradient-to-r from-[#ccff00] to-emerald-400 rounded-full"
                    />
                </div>

                {/* High-Contrast Action Button */}
                <button 
                    onClick={() => (window as any).electronAPI?.focusApp?.()}
                    className="no-drag w-full py-2 bg-white hover:bg-zinc-200 active:scale-[0.98] text-black text-[11px] font-mono font-bold uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                >
                    <span>Focus Now</span>
                    <Play size={11} fill="currentColor" />
                </button>
            </div>
        </div>
    );
};
