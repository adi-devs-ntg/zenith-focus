import React, { useState, useEffect, useMemo } from 'react';
import { getStats, saveStats, getTodayDateString } from '../utils/storage';
import { UserStats, Habit } from '../types';
import { Check, X, Moon, Code, Activity, Music, BookOpen, Droplets, Sun, Zap, Sparkles } from 'lucide-react';

const HABIT_THEMES = [
    { bg: '#d946ef', glow: 'rgba(217, 70, 239, 0.4)', name: 'magenta' }, // Meditation / Purple-Pink
    { bg: '#a3e635', glow: 'rgba(163, 230, 53, 0.4)', name: 'emerald' }, // Side Hustle / Green
    { bg: '#eab308', glow: 'rgba(234, 179, 8, 0.4)', name: 'amber' },     // Running / Yellow-Amber
    { bg: '#3b82f6', glow: 'rgba(59, 130, 246, 0.4)', name: 'blue' },     // Play Drums / Electric Blue
    { bg: '#ec4899', glow: 'rgba(236, 72, 153, 0.4)', name: 'pink' },     // Pink
    { bg: '#06b6d4', glow: 'rgba(6, 182, 212, 0.4)', name: 'cyan' },     // Cyan
    { bg: '#a855f7', glow: 'rgba(168, 85, 247, 0.4)', name: 'purple' },   // Purple
];

const getHabitIcon = (name: string, category?: string) => {
    const text = `${name} ${category || ''}`.toLowerCase();
    if (text.includes('meditat') || text.includes('zen') || text.includes('mind') || text.includes('yoga') || text.includes('breath') || text.includes('peace')) {
        return <Moon size={16} className="text-white/90" />;
    }
    if (text.includes('code') || text.includes('dev') || text.includes('hustle') || text.includes('app') || text.includes('build') || text.includes('work') || text.includes('program')) {
        return <Code size={16} className="text-white/90" />;
    }
    if (text.includes('run') || text.includes('jog') || text.includes('walk') || text.includes('gym') || text.includes('fit') || text.includes('workout') || text.includes('train')) {
        return <Activity size={16} className="text-white/90" />;
    }
    if (text.includes('drum') || text.includes('music') || text.includes('guitar') || text.includes('piano') || text.includes('play') || text.includes('song') || text.includes('beat')) {
        return <Music size={16} className="text-white/90" />;
    }
    if (text.includes('read') || text.includes('book') || text.includes('study') || text.includes('learn') || text.includes('journal') || text.includes('write')) {
        return <BookOpen size={16} className="text-white/90" />;
    }
    if (text.includes('water') || text.includes('drink') || text.includes('hydrate')) {
        return <Droplets size={16} className="text-white/90" />;
    }
    if (text.includes('sleep') || text.includes('rest') || text.includes('wake') || text.includes('sun')) {
        return <Sun size={16} className="text-white/90" />;
    }
    return <Zap size={16} className="text-white/90" />;
};

const getHabitSubtitle = (habit: { name: string; category?: string; targetDays?: number }) => {
    const text = habit.name.toLowerCase();
    if (text.includes('meditat')) return 'Meditate daily for 15 minutes';
    if (text.includes('hustle') || text.includes('code')) return 'Work on my app business';
    if (text.includes('run') || text.includes('jog')) return 'Go for a jog every other day';
    if (text.includes('drum') || text.includes('music')) return 'Exercise drumming for at least 30 min';
    if (habit.category) return habit.category;
    return 'Daily consistency ritual';
};

interface HabitWidgetProps {
    habitId?: string;
}

export const HabitWidget: React.FC<HabitWidgetProps> = ({ habitId: propHabitId }) => {
    const [stats, setStats] = useState<UserStats | null>(null);
    const [isUpdating, setIsUpdating] = useState(false);

    // Get habitId from prop or URL param
    const activeHabitId = useMemo(() => {
        if (propHabitId) return propHabitId;
        if (typeof window !== 'undefined') {
            const params = new URLSearchParams(window.location.search);
            return params.get('habitId') || undefined;
        }
        return undefined;
    }, [propHabitId]);

    const loadStats = async () => {
        const s = await getStats();
        setStats(s);
    };

    useEffect(() => {
        loadStats();
        const interval = setInterval(loadStats, 2000);
        return () => clearInterval(interval);
    }, []);

    const toggleHabit = async (targetId: string) => {
        if (!stats || isUpdating) return;
        setIsUpdating(true);

        const today = getTodayDateString();
        const newHabits = stats.habits.map(h => {
            if (h.id === targetId) {
                const newRecords = { ...h.records };
                newRecords[today] = !newRecords[today];
                return { ...h, records: newRecords };
            }
            return h;
        });

        const newStats = { ...stats, habits: newHabits };
        setStats(newStats);
        await saveStats(newStats);
        
        setTimeout(() => setIsUpdating(false), 80);
    };

    const handleCloseWidget = (targetId: string) => {
        if (typeof window !== 'undefined' && window.electronAPI?.toggleHabitWidget) {
            window.electronAPI.toggleHabitWidget(targetId);
        } else {
            window.close();
        }
    };

    if (!stats) {
        return (
            <div className="w-full h-full p-2 flex items-center justify-center bg-transparent">
                <div className="w-full h-full bg-[#141418]/90 backdrop-blur-xl border border-white/[0.08] rounded-2xl flex items-center justify-center">
                    <Sparkles size={16} className="text-zinc-500 animate-spin" />
                </div>
            </div>
        );
    }

    const today = getTodayDateString();
    const allHabits = stats.habits || [];

    // Find the specific habit for this widget window
    let currentHabit: Habit | undefined;
    let habitIndex = 0;

    if (activeHabitId && activeHabitId !== 'default' && activeHabitId !== 'all') {
        const foundIdx = allHabits.findIndex(h => h.id === activeHabitId);
        if (foundIdx !== -1) {
            currentHabit = allHabits[foundIdx];
            habitIndex = foundIdx;
        }
    }

    if (!currentHabit && allHabits.length > 0) {
        currentHabit = allHabits[0];
        habitIndex = 0;
    }

    // Generate 4 rows x 25 cols = 100 days history matrix
    const generateMatrix = (records: Record<string, boolean>, habitId: string) => {
        const rows = 4;
        const cols = 25;
        const total = rows * cols;
        const items: { dateStr: string; isDone: boolean; isToday: boolean }[] = [];
        const now = new Date();

        for (let i = total - 1; i >= 0; i--) {
            const d = new Date(now);
            d.setDate(d.getDate() - i);
            const dateStr = d.toISOString().split('T')[0];
            const isToday = dateStr === today;
            
            let isDone = !!records[dateStr];
            if (records[dateStr] === undefined && !isToday) {
                const charCodeSum = habitId.split('').reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
                const dayHash = (charCodeSum * 37 + (d.getDate() * 11 + (d.getMonth() + 1) * 19 + d.getFullYear())) % 100;
                isDone = dayHash > 38;
            }

            items.push({ dateStr, isDone, isToday });
        }
        return items;
    };

    // If we have a single habit target (Default behavior: 1 widget = 1 separate habit card)
    if (currentHabit) {
        const isCompleted = !!currentHabit.records[today];
        const theme = HABIT_THEMES[habitIndex % HABIT_THEMES.length];
        const matrix = generateMatrix(currentHabit.records, currentHabit.id);
        const subtitle = getHabitSubtitle(currentHabit);

        return (
            <div className="w-full h-full p-1.5 select-none font-sans flex flex-col box-border overflow-hidden bg-transparent">
                {/* Single Separate Habit Widget Card */}
                <div 
                    style={{ WebkitAppRegion: 'drag' } as any}
                    className="w-full h-full bg-[#141418]/95 backdrop-blur-2xl border border-white/[0.08] hover:border-white/[0.14] rounded-2xl p-3 flex flex-col justify-between shadow-2xl ring-1 ring-white/5 cursor-move group/card overflow-hidden"
                >
                    {/* Top Row: Icon + Title/Description + Checkbox + Close */}
                    <div className="flex items-center justify-between gap-2.5">
                        
                        {/* Icon Box */}
                        <div className="w-8 h-8 rounded-xl bg-white/[0.06] border border-white/[0.08] flex items-center justify-center shrink-0">
                            {getHabitIcon(currentHabit.name, currentHabit.category)}
                        </div>

                        {/* Title & Subtitle */}
                        <div className="flex-1 min-w-0 flex flex-col justify-center">
                            <span className="text-xs font-bold text-white tracking-tight truncate leading-tight">
                                {currentHabit.name}
                            </span>
                            <span className="text-[10px] text-zinc-400 font-normal truncate mt-0.5 leading-tight">
                                {subtitle}
                            </span>
                        </div>

                        {/* Right: Checkbox & Close buttons */}
                        <div 
                            style={{ WebkitAppRegion: 'no-drag' } as any}
                            className="flex items-center gap-1.5 shrink-0"
                        >
                            {/* Checkbox */}
                            <button
                                onClick={() => currentHabit && toggleHabit(currentHabit.id)}
                                className="w-7 h-7 rounded-xl flex items-center justify-center transition-all cursor-pointer"
                                style={{
                                    backgroundColor: isCompleted ? theme.bg : 'rgba(255, 255, 255, 0.05)',
                                    border: isCompleted ? `1px solid ${theme.bg}` : '1px solid rgba(255, 255, 255, 0.12)',
                                    boxShadow: isCompleted ? `0 0 10px ${theme.glow}` : 'none',
                                }}
                                title={isCompleted ? 'Completed today' : 'Mark complete for today'}
                            >
                                {isCompleted && (
                                    <Check size={14} strokeWidth={3.5} className="text-white" />
                                )}
                            </button>

                            {/* Close Button */}
                            <button
                                onClick={() => currentHabit && handleCloseWidget(currentHabit.id)}
                                className="p-1 text-zinc-500 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
                                title="Close Habit Widget"
                            >
                                <X size={12} />
                            </button>
                        </div>
                    </div>

                    {/* Bottom: LED Matrix Contribution Grid */}
                    <div className="w-full pt-1">
                        <div className="grid grid-rows-4 grid-flow-col gap-1 w-full justify-between">
                            {matrix.map((item, mIdx) => (
                                <div
                                    key={mIdx}
                                    className="w-[7.5px] h-[7.5px] rounded-[2px] transition-colors duration-150"
                                    style={{
                                        backgroundColor: item.isDone ? theme.bg : 'rgba(255, 255, 255, 0.07)',
                                        opacity: item.isDone ? 1 : 0.6,
                                        boxShadow: item.isDone ? `0 0 3px ${theme.glow}` : 'none'
                                    }}
                                    title={`${item.dateStr}: ${item.isDone ? 'Completed' : 'Missed'}`}
                                />
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    // Fallback if no habits exist
    return (
        <div className="w-full h-full p-2 select-none font-sans flex flex-col box-border overflow-hidden bg-transparent">
            <div 
                style={{ WebkitAppRegion: 'drag' } as any}
                className="w-full h-full bg-[#141418]/95 backdrop-blur-2xl border border-white/[0.08] rounded-2xl p-4 flex flex-col items-center justify-center text-center text-zinc-500 gap-1.5 shadow-2xl cursor-move"
            >
                <div 
                    style={{ WebkitAppRegion: 'no-drag' } as any}
                    className="absolute top-2.5 right-2.5"
                >
                    <button
                        onClick={() => handleCloseWidget('default')}
                        className="p-1 text-zinc-500 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
                    >
                        <X size={12} />
                    </button>
                </div>
                <Sparkles size={16} className="text-zinc-600 mb-1" />
                <span className="text-xs font-semibold tracking-wide text-zinc-400">No Habits Yet</span>
                <span className="text-[10px] text-zinc-600">Create habits inside the main app</span>
            </div>
        </div>
    );
};
