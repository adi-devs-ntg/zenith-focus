import React, { useState, useEffect } from 'react';
import { getStats, saveStats, getTodayDateString } from '../utils/storage';
import { UserStats } from '../types';
import { Check, GripHorizontal, Flame } from 'lucide-react';

export const HabitWidget: React.FC = () => {
    const [stats, setStats] = useState<UserStats | null>(null);
    const [isUpdating, setIsUpdating] = useState(false);

    const loadStats = async () => {
        const s = await getStats();
        setStats(s);
    };

    useEffect(() => {
        loadStats();
        const interval = setInterval(loadStats, 5000);
        return () => clearInterval(interval);
    }, []);

    const toggleHabit = async (habitId: string) => {
        if (!stats || isUpdating) return;
        setIsUpdating(true);

        const today = getTodayDateString();
        const newHabits = stats.habits.map(h => {
            if (h.id === habitId) {
                const newRecords = { ...h.records };
                newRecords[today] = !newRecords[today];
                return { ...h, records: newRecords };
            }
            return h;
        });

        const newStats = { ...stats, habits: newHabits };
        setStats(newStats);
        await saveStats(newStats);
        
        setTimeout(() => setIsUpdating(false), 200);
    };

    if (!stats) return null;

    const today = getTodayDateString();
    const activeHabits = stats.habits || [];
    
    // Formatting the date
    const dateObj = new Date();
    const currentDay = dateObj.getDate().toString().padStart(2, '0');
    const currentMonth = dateObj.toLocaleString('default', { month: 'short' }).toUpperCase();
    const dateDisplay = `${currentDay} ${currentMonth}`;

    // Calculate strict streak
    const getStreak = (records: Record<string, boolean>) => {
        let streak = 0;
        const tzoffset = (new Date()).getTimezoneOffset() * 60000;
        let d = new Date(Date.now() - tzoffset);
        d.setUTCHours(0, 0, 0, 0);
        
        const tStr = d.toISOString().split('T')[0];
        if (!records[tStr]) {
            d.setUTCDate(d.getUTCDate() - 1);
            const yStr = d.toISOString().split('T')[0];
            if (!records[yStr]) return 0;
        }

        while (true) {
            const dateStr = d.toISOString().split('T')[0];
            if (records[dateStr]) {
                streak++;
                d.setUTCDate(d.getUTCDate() - 1);
            } else {
                break;
            }
        }
        return streak;
    };

    return (
        <div className="w-screen h-screen p-2 select-none font-mono flex flex-col box-border overflow-hidden bg-transparent">
            {/* Glassmorphism Card */}
            <div className="w-full h-full bg-black/60 backdrop-blur-3xl border border-white/10 rounded-2xl flex flex-col overflow-hidden drag-region group relative shadow-md">
                
                {/* Background Noise Detail */}
                <div className="absolute inset-0 opacity-[0.03] pointer-events-none bg-[url('https://grainy-gradients.vercel.app/noise.svg')]" />
                <div className="absolute -top-16 -right-16 w-32 h-32 bg-white/5 rounded-full blur-[50px] pointer-events-none group-hover:bg-white/10 transition-colors duration-700" />
                
                {/* Minimal Header */}
                <div className="flex items-center justify-between px-4 py-3.5 border-b border-white/10 bg-white/[0.02] relative z-10 shrink-0">
                    <div className="flex items-center gap-3">
                        <GripHorizontal size={14} className="text-gray-500 opacity-50 group-hover:opacity-100 transition-opacity" />
                        <span className="text-[13px] font-black uppercase tracking-[0.2em] text-white">
                            Habits
                        </span>
                    </div>
                    {/* Marked Top Right Date Region */}
                    <div className="border border-white/10 bg-white/[0.05] rounded-full px-2.5 py-1 no-drag font-mono">
                        <span className="text-[11px] font-bold tracking-widest text-gray-400">
                            {dateDisplay}
                        </span>
                    </div>
                </div>

                {/* Habit List */}
                <div className="flex flex-col p-3 gap-2.5 overflow-y-auto relative z-10 h-full no-drag custom-scrollbar">
                    {activeHabits.length > 0 ? (
                        activeHabits.map((habit) => {
                            const isCompleted = habit.records[today];
                            const currentStreak = getStreak(habit.records);
                            
                            return (
                                <div 
                                    key={habit.id} 
                                    className="flex items-center justify-between p-3.5 rounded-xl bg-white/[0.03] border border-white/5 hover:bg-white/[0.06] hover:border-white/10 transition-all group/item object-contain"
                                >
                                    {/* Left side: Dot + Name */}
                                    <div className="flex items-center gap-3 overflow-hidden">
                                        <div 
                                            className="w-3.5 h-3.5 rounded-full shrink-0"
                                            style={{ backgroundColor: habit.color, boxShadow: `0 0 10px ${habit.color}30` }}
                                        />
                                        <span className="text-[14px] font-bold text-gray-200 uppercase tracking-wide truncate max-w-[140px] group-hover/item:text-white transition-colors">
                                            {habit.name}
                                        </span>
                                    </div>

                                    {/* Right side: Streak & Checkbox */}
                                    <div className="flex items-center gap-3 shrink-0">
                                        <div className="flex items-center gap-1 opacity-70 group-hover/item:opacity-100 transition-opacity min-w-[28px] justify-end hidden sm:flex">
                                            <Flame size={12} className={currentStreak > 0 ? "text-orange-500" : "text-gray-600"} />
                                            <span className={`text-[12px] font-black tracking-widest ${currentStreak > 0 ? "text-orange-400" : "text-gray-600"}`}>
                                                {currentStreak}
                                            </span>
                                        </div>

                                        <div 
                                            onClick={() => toggleHabit(habit.id)}
                                            className={`w-9 h-9 flex justify-center items-center rounded-lg border cursor-pointer no-drag transition-all shrink-0 ${isCompleted ? 'bg-white/10 border-white/20' : 'bg-black/40 border-white/10 hover:border-white/30'}`}
                                            title={`Mark ${habit.name} for today`}
                                        >
                                            {isCompleted ? (
                                                <Check 
                                                    size={18} 
                                                    style={{ color: habit.color, filter: `drop-shadow(0 0 4px ${habit.color}80)` }} 
                                                    strokeWidth={4} 
                                                />
                                            ) : (
                                                <div className="w-2.5 h-2.5 bg-white/10 rounded-full group-hover/item:bg-white/30 transition-colors" />
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })
                    ) : (
                        <div className="flex flex-1 items-center justify-center">
                            <span className="text-[14px] text-gray-600 font-bold uppercase tracking-widest">
                                No Active Habits
                            </span>
                        </div>
                    )}
                </div>
            </div>
            
            <style dangerouslySetInnerHTML={{__html: `
                .custom-scrollbar::-webkit-scrollbar {
                    width: 6px;
                }
                .custom-scrollbar::-webkit-scrollbar-track {
                    background: transparent;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb {
                    background-color: rgba(255, 255, 255, 0.1);
                    border-radius: 10px;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb:hover {
                    background-color: rgba(255, 255, 255, 0.2);
                }
            `}} />
        </div>
    );
};

