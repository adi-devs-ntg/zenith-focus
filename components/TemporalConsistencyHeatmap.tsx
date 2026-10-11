import React, { useState, useEffect } from 'react';
import { UserStats } from '../types';

interface TemporalConsistencyHeatmapProps {
    stats: UserStats;
}

export const TemporalConsistencyHeatmap: React.FC<TemporalConsistencyHeatmapProps> = ({ stats }) => {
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

    const getIntensityColor = (level: number) => {
        switch (level) {
            case 1: return 'bg-neon opacity-30';
            case 2: return 'bg-neon opacity-60';
            case 3: return 'bg-white opacity-100 shadow-[0_0_15px_rgba(255,255,255,0.4)]';
            default: return 'bg-[#0a0a0a]';
        }
    };

    return (
        <div className="w-full shrink-0 animate-fadeIn px-2">
            <div className="flex justify-between items-start mb-4">
                <span className="text-sm font-black italic tracking-[0.2em] text-gray-400 uppercase leading-none">CONSISTENCY</span>
            </div>

            <div className={`grid grid-cols-7 justify-between ${is69Zoom ? 'gap-x-5 gap-y-7' : 'gap-x-4 gap-y-6'}`}>
                {heatmapData.map((data, i) => (
                    <div
                        key={i}
                        className={`${is69Zoom ? 'w-9 h-9' : 'w-7 h-7'} rounded-full flex items-center justify-center transition-all duration-700 relative ${data.level === 0
                            ? 'bg-[#111] shadow-[inset_0_0_5px_rgba(0,0,0,0.8)]'
                            : data.level === 3 ? 'border-2 border-[#3b82f6] bg-[#1a1a1a] shadow-[0_0_10px_rgba(59,130,246,0.3)]' : 'bg-[#1a1a1a] shadow-[0_0_15px_rgba(163,230,53,0.15)]' // Base lit state
                            } ${data.isToday ? 'ring-1 ring-neon/60 ring-offset-4 ring-offset-[#050505] scale-110' : ''}`}
                    >
                        {/* Today Marker */}
                        {data.isToday && (
                            <div className="absolute -top-6 text-[8px] font-black text-neon animate-pulse tracking-tighter">NOW</div>
                        )}

                        {/* Core emitter */}
                        <div className={`${is69Zoom ? 'w-3 h-3' : 'w-2.5 h-2.5'} rounded-full transition-all duration-500 ${data.level === 0 ? 'bg-[#222]' :
                            data.level === 1 ? 'bg-white/40 shadow-[0_0_5px_white]' :
                                data.level === 2 ? 'bg-white/70 shadow-[0_0_10px_white]' :
                                    'bg-gray-300'
                            }`} />
                    </div>
                ))}
            </div>

            <div className="flex justify-between mt-6 text-xs font-bold text-gray-400 uppercase tracking-widest font-mono items-center">
                <span>LESS FOCUSED</span>
                <div className="flex gap-2 items-center">
                    <div className="w-3 h-3 bg-[#222] rounded-full"></div>
                    <div className="w-3 h-3 bg-white/40 rounded-full"></div>
                    <div className="w-3 h-3 border border-[#3b82f6] bg-[#1a1a1a] rounded-full flex items-center justify-center">
                        <div className="w-1.5 h-1.5 bg-gray-300 rounded-full"></div>
                    </div>
                </div>
                <span>HIGH DISCIPLINE</span>
            </div>
        </div>
    );
};
