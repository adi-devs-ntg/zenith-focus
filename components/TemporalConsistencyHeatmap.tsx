import React, { useState, useEffect } from 'react';
import { UserStats } from '../types';
import { getGlassStyles } from '../utils/glass';

interface TemporalConsistencyHeatmapProps {
    stats: UserStats;
    isBlackText?: boolean;
    glassLevel?: number;
}

export const TemporalConsistencyHeatmap: React.FC<TemporalConsistencyHeatmapProps> = ({ stats, isBlackText = false, glassLevel = 1 }) => {
    const { subtleBadgeStyle } = getGlassStyles(glassLevel, isBlackText);
    const [zoomFactor, setZoomFactor] = useState<number>(() => {
        if (typeof window !== 'undefined' && (window as any).electronAPI?.getZoomFactor) {
            return (window as any).electronAPI.getZoomFactor();
        }
        return 1;
    });

    useEffect(() => {
        const updateZoom = () => {
            if ((window as any).electronAPI?.getZoomFactor) {
                setZoomFactor((window as any).electronAPI.getZoomFactor());
            }
        };
        updateZoom();
        window.addEventListener('resize', updateZoom);
        window.addEventListener('keydown', updateZoom);
        window.addEventListener('keyup', updateZoom);
        return () => {
            window.removeEventListener('resize', updateZoom);
            window.removeEventListener('keydown', updateZoom);
            window.removeEventListener('keyup', updateZoom);
        };
    }, []);

    const is69Zoom = Math.round(zoomFactor * 100) === 69;

    // Helper to get dates for the current calendar month
    const getCurrentMonthDays = () => {
        const result = [];
        const today = new Date();
        const year = today.getFullYear();
        const month = today.getMonth();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        
        for (let i = 1; i <= daysInMonth; i++) {
            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
            result.push(dateStr);
        }
        return result;
    };

    // Get today's local date string
    const getTodayString = () => {
        const today = new Date();
        const year = today.getFullYear();
        const month = String(today.getMonth() + 1).padStart(2, '0');
        const day = String(today.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    };

    // Process data for Temporal Consistency Heatmap (Current Month)
    const monthDays = getCurrentMonthDays();
    const todayStr = getTodayString();
    
    const heatmapData = monthDays.map(date => {
        const totalDuration = stats.sessions
            .filter(s => s.date === date)
            .reduce((acc, s) => acc + s.duration, 0);

        const focusLevel = totalDuration === 0 ? 0 :
            totalDuration < (stats.dailyGoalSeconds / 2) ? 1 :
                totalDuration < stats.dailyGoalSeconds ? 2 : 3;

        return {
            level: focusLevel,
            date: date,
            isToday: date === todayStr
        };
    });

    return (
        <div className="w-full h-full flex flex-col justify-between animate-fadeIn font-content select-none transition-all bg-transparent border-0 p-0">
            <div className="flex justify-between items-center mb-2">
                <span className={`font-heading text-[17px] leading-none uppercase ${isBlackText ? 'text-slate-900' : 'text-zinc-100'}`}>
                    Activity Rhythm
                </span>
                <span
                    style={subtleBadgeStyle}
                    className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                        isBlackText ? 'text-orange-700' : 'text-[#FF8A5B]'
                    }`}
                >
                    Current Month
                </span>
            </div>

            <div className={`grid grid-cols-7 justify-between my-auto ${is69Zoom ? 'gap-x-4 gap-y-3.5' : 'gap-x-3 gap-y-2.5'}`}>
                {heatmapData.map((data, i) => (
                    <div
                        key={i}
                        className={`${is69Zoom ? 'w-8 h-8' : 'w-7 h-7'} rounded-full flex items-center justify-center transition-all duration-300 relative ${data.level === 0
                            ? (glassLevel === 1 
                                ? (isBlackText ? 'bg-transparent border border-black/10' : 'bg-transparent border border-white/10')
                                : (isBlackText ? 'bg-black/[0.04] border border-black/10' : 'bg-white/[0.04] border border-white/10'))
                            : data.level === 3 
                                ? (isBlackText ? 'border border-orange-500/40 bg-orange-500/15' : 'border border-[#FF5B1F]/50 bg-[#FF5B1F]/15')
                                : isBlackText ? 'bg-orange-500/10 border border-orange-500/20' : 'bg-[#FF5B1F]/[0.08] border border-[#FF5B1F]/25'
                            } ${data.isToday ? (isBlackText ? 'ring-1 ring-orange-500/50 scale-105' : 'ring-1 ring-[#FF5B1F]/65 scale-105') : ''}`}
                    >
                        {/* Core emitter */}
                        <div className={`${is69Zoom ? 'w-3 h-3' : 'w-2.5 h-2.5'} rounded-full transition-all duration-300 ${data.level === 0 ? (isBlackText ? 'bg-black/20' : 'bg-zinc-700/60') :
                            data.level === 1 ? (isBlackText ? 'bg-orange-400/50' : 'bg-[#FF5B1F]/40') :
                                data.level === 2 ? (isBlackText ? 'bg-orange-500/75' : 'bg-[#FF7A45]/75') :
                                    (isBlackText ? 'bg-orange-600' : 'bg-[#FF5B1F] shadow-[0_0_8px_rgba(255,91,31,0.55)]')
                            }`} />
                    </div>
                ))}
            </div>

            <div className={`flex justify-between mt-4 text-[10px] font-medium items-center pt-2.5 border-t ${
                isBlackText ? 'border-black/10 text-slate-600' : 'border-white/10 text-zinc-400'
            }`}>
                <span>Low Focus</span>
                <div className="flex gap-1.5 items-center">
                    <div className={`w-2 h-2 rounded-full ${isBlackText ? 'bg-black/15' : 'bg-zinc-700'}`}></div>
                    <div className={`w-2 h-2 rounded-full ${isBlackText ? 'bg-orange-400/50' : 'bg-[#FF5B1F]/40'}`}></div>
                    <div className={`w-2 h-2 rounded-full ${isBlackText ? 'bg-orange-500/75' : 'bg-[#FF7A45]/75'}`}></div>
                    <div className={`w-2 h-2 rounded-full ${isBlackText ? 'bg-orange-600' : 'bg-[#FF5B1F]'}`}></div>
                </div>
                <span>High Focus</span>
            </div>
        </div>
    );
};
