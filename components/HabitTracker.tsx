import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Zap, Check, Plus, Trash2, X, Calendar, ChevronLeft, ChevronRight, 
  Sparkles, Flame, Target, TrendingUp, Maximize2, Shield, Activity
} from 'lucide-react';
import { Habit, UserStats } from '../types';
import { getTodayDateString } from '../utils/storage';

interface HabitTrackerProps {
  stats: UserStats;
  onUpdateHabits: (habits: Habit[]) => void;
  onToggleHabitWidget?: () => void;
}

// Elegant, refined color palette - minimalist & clear, non-harsh
const PRESET_COLORS = [
  '#10b981', // Subtle Emerald
  '#3b82f6', // Muted Sapphire
  '#8b5cf6', // Soft Violet
  '#f59e0b', // Warm Amber
  '#06b6d4', // Crisp Cyan
  '#f43f5e', // Subtle Rose
  '#64748b', // Slate Gray
  '#059669', // Forest
];

export const HabitTracker: React.FC<HabitTrackerProps> = ({ stats, onUpdateHabits, onToggleHabitWidget }) => {
  const currentDate = new Date();
  const [selectedMonth, setSelectedMonth] = useState(currentDate.getMonth());
  const [selectedYear, setSelectedYear] = useState(currentDate.getFullYear());
  const [editingHabitId, setEditingHabitId] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [newHabitName, setNewHabitName] = useState('');
  const [newHabitGoal, setNewHabitGoal] = useState(25);
  const [newHabitColor, setNewHabitColor] = useState(PRESET_COLORS[0]);

  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  const daysInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
  const currentMonthHabits = stats.habits || [];
  const todayStr = getTodayDateString();

  // Navigation handlers
  const handlePrevMonth = () => {
    if (selectedMonth === 0) {
      setSelectedMonth(11);
      setSelectedYear(selectedYear - 1);
    } else {
      setSelectedMonth(selectedMonth - 1);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonth === 11) {
      setSelectedMonth(0);
      setSelectedYear(selectedYear + 1);
    } else {
      setSelectedMonth(selectedMonth + 1);
    }
  };

  const handleResetToCurrentMonth = () => {
    setSelectedMonth(currentDate.getMonth());
    setSelectedYear(currentDate.getFullYear());
  };

  // Computations
  const dailyCompletions = useMemo(() => {
    return Array.from({ length: daysInMonth }).map((_, i) => {
      const day = i + 1;
      const dateStr = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      return currentMonthHabits.filter(h => h.records[dateStr]).length;
    });
  }, [selectedYear, selectedMonth, daysInMonth, currentMonthHabits]);

  const totalHabitsCount = currentMonthHabits.length || 1;

  // Today's progress
  const todayHabitsCompletedCount = useMemo(() => {
    return currentMonthHabits.filter(h => h.records[todayStr]).length;
  }, [currentMonthHabits, todayStr]);

  const todayCompletionPercentage = useMemo(() => {
    if (currentMonthHabits.length === 0) return 0;
    return Math.round((todayHabitsCompletedCount / currentMonthHabits.length) * 100);
  }, [todayHabitsCompletedCount, currentMonthHabits]);

  // Overall Month Average Consistency
  const monthAvgConsistency = useMemo(() => {
    if (currentMonthHabits.length === 0) return 0;
    const totalPossibleDays = daysInMonth * currentMonthHabits.length;
    let totalCompleted = 0;
    currentMonthHabits.forEach(h => {
      Object.keys(h.records).forEach(d => {
        if (d.startsWith(`${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}`) && h.records[d]) {
          totalCompleted++;
        }
      });
    });
    return Math.min(100, Math.round((totalCompleted / totalPossibleDays) * 100));
  }, [currentMonthHabits, daysInMonth, selectedYear, selectedMonth]);

  // Chart paths
  const dailyPercentages = dailyCompletions.map(c => (c / totalHabitsCount) * 100);
  const points = dailyPercentages.map((pct, i) => ({
    x: (i / (daysInMonth - 1)) * 100,
    y: 100 - pct
  }));

  const generateSmoothPath = (pts: {x: number, y: number}[]) => {
    if (pts.length === 0) return '';
    if (pts.length === 1) return `M ${pts[0].x},${pts[0].y}`;
    let d = `M ${pts[0].x},${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const current = pts[i];
      const next = pts[i + 1];
      const cp1x = current.x + (next.x - current.x) * 0.25;
      const cp1y = current.y;
      const cp2x = current.x + (next.x - current.x) * 0.75;
      const cp2y = next.y;
      d += ` C ${cp1x},${cp1y} ${cp2x},${cp2y} ${next.x},${next.y}`;
    }
    return d;
  };

  const linePath = generateSmoothPath(points);
  const areaPath = `${linePath} L 100,100 L 0,100 Z`;

  const weeks = [
    { name: 'WEEK 1', color: '#10b981', badgeBg: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20', start: 0, end: 7 },
    { name: 'WEEK 2', color: '#3b82f6', badgeBg: 'bg-blue-500/10 text-blue-300 border-blue-500/20', start: 7, end: 14 },
    { name: 'WEEK 3', color: '#8b5cf6', badgeBg: 'bg-purple-500/10 text-purple-300 border-purple-500/20', start: 14, end: 21 },
    { name: 'WEEK 4', color: '#f59e0b', badgeBg: 'bg-amber-500/10 text-amber-300 border-amber-500/20', start: 21, end: 28 },
    { name: 'WEEK 5', color: '#06b6d4', badgeBg: 'bg-cyan-500/10 text-cyan-300 border-cyan-500/20', start: 28, end: daysInMonth },
  ];

  // Actions
  const toggleDay = (habitId: string, day: number) => {
    const dateStr = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

    const newHabits = currentMonthHabits.map(h => {
      if (h.id === habitId) {
        const newRecords = { ...h.records };
        newRecords[dateStr] = !newRecords[dateStr];
        return { ...h, records: newRecords };
      }
      return h;
    });
    onUpdateHabits(newHabits);
  };

  const updateHabitColor = (habitId: string, color: string) => {
    const newHabits = currentMonthHabits.map(h =>
      h.id === habitId ? { ...h, color } : h
    );
    onUpdateHabits(newHabits);
    setEditingHabitId(null);
  };

  const handleAddHabit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!newHabitName.trim()) return;
    const newHabit: Habit = {
      id: Math.random().toString(36).substr(2, 9),
      name: newHabitName.trim(),
      goal: newHabitGoal,
      color: newHabitColor,
      records: {}
    };
    onUpdateHabits([...currentMonthHabits, newHabit]);
    setNewHabitName('');
    setIsAdding(false);
  };

  const handleDeleteHabit = (id: string) => {
    if (confirm('Are you sure you want to delete this habit?')) {
      onUpdateHabits(currentMonthHabits.filter(h => h.id !== id));
    }
  };

  return (
    <div className="w-full h-full overflow-y-auto no-scrollbar scroll-smooth px-4 md:px-6 pt-2 pb-36 space-y-6 text-white font-sans">
      
      {/* 🌿 MINIMALIST TOP CONTROLS BAR */}
      <div className="w-full shrink-0 flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-white/[0.04] border border-white/10 rounded-xl flex items-center justify-center text-emerald-400">
            <Activity size={20} />
          </div>
          <h2 className="text-lg md:text-xl font-extrabold tracking-tight text-white">
            Habit Tracker
          </h2>
        </div>

        {/* MONTH CONTROLS & ACTIONS */}
        <div className="flex flex-wrap items-center gap-2 font-sans">
          {/* MONTH SELECTOR */}
          <div className="flex items-center gap-1 bg-white/[0.03] border border-white/10 p-1 rounded-xl">
            <button
              onClick={handlePrevMonth}
              className="p-1.5 hover:bg-white/10 rounded-lg text-gray-400 hover:text-white transition-all"
              title="Previous Month"
            >
              <ChevronLeft size={14} />
            </button>
            
            <button 
              onClick={handleResetToCurrentMonth}
              className="px-2.5 py-0.5 text-xs font-semibold text-gray-200 hover:text-emerald-400 transition-colors flex items-center gap-1.5 font-mono"
            >
              <Calendar size={13} className="text-gray-400" />
              <span>{months[selectedMonth]} {selectedYear}</span>
            </button>

            <button
              onClick={handleNextMonth}
              className="p-1.5 hover:bg-white/10 rounded-lg text-gray-400 hover:text-white transition-all"
              title="Next Month"
            >
              <ChevronRight size={14} />
            </button>
          </div>

          <button
            onClick={() => setIsAdding(!isAdding)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-white text-black hover:bg-gray-200 active:scale-95 transition-all shadow-sm"
          >
            <Plus size={14} />
            <span>Add Habit</span>
          </button>

          {onToggleHabitWidget && (
            <button
              onClick={onToggleHabitWidget}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 rounded-xl text-xs font-semibold text-gray-300 hover:text-white transition-all"
              title="Pop out desktop widget"
            >
              <Maximize2 size={13} className="text-gray-400" />
              <span className="hidden sm:inline">Pop Out</span>
            </button>
          )}
        </div>
      </div>

      {/* ADD HABIT FORM DRAWER */}
      <AnimatePresence>
        {isAdding && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden shrink-0"
          >
            <form 
              onSubmit={handleAddHabit}
              className="bg-white/[0.02] border border-white/10 rounded-3xl p-6 shadow-xl backdrop-blur-2xl flex flex-col md:flex-row items-end gap-6 font-sans"
            >
              <div className="flex-1 space-y-4 w-full">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-gray-200 flex items-center gap-2">
                    <Plus size={15} className="text-emerald-400" /> Add New Habit
                  </h3>
                  <button type="button" onClick={() => setIsAdding(false)} className="text-gray-400 hover:text-white">
                    <X size={16} />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="md:col-span-2">
                    <label className="text-xs font-medium text-gray-400 block mb-1">Habit Title</label>
                    <input
                      type="text"
                      value={newHabitName}
                      onChange={(e) => setNewHabitName(e.target.value)}
                      placeholder="e.g., Read 30 mins, Exercise, Meditate..."
                      className="w-full bg-black/50 border border-white/10 px-4 py-2.5 rounded-xl text-sm outline-none focus:border-emerald-500/50 text-white placeholder:text-gray-600 font-medium"
                      autoFocus
                    />
                  </div>

                  <div>
                    <label className="text-xs font-medium text-gray-400 block mb-1">Monthly Goal (Days)</label>
                    <input
                      type="number"
                      value={newHabitGoal}
                      onChange={(e) => setNewHabitGoal(Number(e.target.value))}
                      min={1}
                      max={31}
                      className="w-full bg-black/50 border border-white/10 px-4 py-2.5 rounded-xl text-sm outline-none focus:border-emerald-500/50 text-white font-mono"
                    />
                  </div>
                </div>

                {/* COLOR PALETTE SELECTOR */}
                <div>
                  <label className="text-xs font-medium text-gray-400 block mb-2">Accent Color</label>
                  <div className="flex items-center gap-2">
                    {PRESET_COLORS.map(c => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setNewHabitColor(c)}
                        className={`w-6 h-6 rounded-xl transition-all ${
                          newHabitColor === c ? 'ring-2 ring-white scale-110' : 'opacity-60 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className="w-full md:w-auto px-6 py-3 bg-white text-black font-bold text-xs uppercase tracking-wider rounded-xl hover:bg-gray-200 transition-all shadow-md shrink-0"
              >
                Save Habit
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 🌟 MAIN HABIT TRACKER GRID TABLE */}
      <div className="w-full shrink-0 bg-white/[0.02] border border-white/10 rounded-3xl overflow-hidden shadow-xl min-h-[420px]">
        <div className="p-4 px-6 border-b border-white/10 bg-white/[0.02] flex items-center justify-between font-sans">
          <div className="flex items-center gap-3">
            <h2 className="text-xs font-bold uppercase tracking-widest text-gray-300">
              Monthly Matrix
            </h2>
          </div>
          <div className="flex items-center gap-4 text-xs font-mono text-gray-400">
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />
              <span className="text-gray-300 font-medium">Today</span>
            </span>
          </div>
        </div>

        {/* MATRIX SCROLLABLE TABLE */}
        <div className="overflow-x-auto scrollbar-none font-mono">
          <table className="w-full text-left border-collapse min-w-[1000px]">
            <thead>
              <tr className="bg-white/[0.02] border-b border-white/10">
                <th className="p-4 px-6 text-xs font-bold uppercase tracking-wider text-gray-300 border-r border-white/10 sticky left-0 bg-[#090b10] backdrop-blur-xl z-20 w-[280px]">
                  Habits
                </th>
                {[...Array(daysInMonth)].map((_, i) => {
                  const dayNum = i + 1;
                  const dateStr = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                  const isToday = dateStr === todayStr;
                  return (
                    <th 
                      key={i} 
                      className={`p-2 text-center text-[10px] border-r border-white/[0.03] min-w-[34px] w-[34px] ${
                        isToday ? 'bg-emerald-500/10 text-emerald-400 font-bold border-b-2 border-b-emerald-400' : 'text-gray-500'
                      }`}
                    >
                      {String(dayNum).padStart(2, '0')}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {currentMonthHabits.length > 0 ? (
                currentMonthHabits.map((habit) => {
                  let monthCompletedDays = 0;
                  for (let d = 1; d <= daysInMonth; d++) {
                    const dateStr = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                    if (habit.records[dateStr]) monthCompletedDays++;
                  }
                  const goalPct = Math.min(100, Math.round((monthCompletedDays / (habit.goal || 25)) * 100));

                  return (
                    <tr key={habit.id} className="group border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                      {/* STICKY HABIT TITLE COL */}
                      <td className="p-4 px-6 border-r border-white/10 sticky left-0 bg-[#07080c] group-hover:bg-[#0c0e15] z-20 transition-colors shadow-[4px_0_15px_rgba(0,0,0,0.5)]">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 flex-1 min-w-0">
                            {/* COLOR DOT & PICKER */}
                            <div className="relative shrink-0">
                              <button
                                type="button"
                                onClick={() => setEditingHabitId(editingHabitId === habit.id ? null : habit.id)}
                                className="w-3.5 h-3.5 rounded-full transition-transform hover:scale-125 cursor-pointer"
                                style={{ backgroundColor: habit.color }}
                                title="Change color"
                              />
                              {editingHabitId === habit.id && (
                                <div className="absolute left-full top-1/2 -translate-y-1/2 ml-3 z-[100] bg-[#0c0f17] border border-white/10 p-2.5 rounded-2xl grid grid-cols-4 gap-1.5 shadow-2xl min-w-[130px]">
                                  {PRESET_COLORS.map(c => (
                                    <button
                                      key={c}
                                      type="button"
                                      onClick={() => updateHabitColor(habit.id, c)}
                                      className="w-5 h-5 rounded-lg hover:scale-110 transition-transform"
                                      style={{ backgroundColor: c }}
                                    />
                                  ))}
                                </div>
                              )}
                            </div>

                            <div className="min-w-0 flex-1 font-sans">
                              <span className="text-xs font-semibold text-gray-200 block truncate">{habit.name}</span>
                              <div className="flex items-center gap-2 mt-1">
                                <div className="h-1 flex-1 bg-white/10 rounded-full overflow-hidden">
                                  <div 
                                    className="h-full rounded-full transition-all duration-500 opacity-80" 
                                    style={{ width: `${goalPct}%`, backgroundColor: habit.color }}
                                  />
                                </div>
                                <span className="text-[10px] font-mono text-gray-500">
                                  {monthCompletedDays}/{habit.goal || 25}d
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={() => (window as any).electronAPI?.toggleHabitWidget?.(habit.id)}
                              className="p-1.5 text-gray-500 hover:text-neon hover:bg-white/10 rounded-lg transition-all"
                              title="Toggle floating widget on desktop"
                            >
                              <Maximize2 size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteHabit(habit.id)}
                              className="p-1.5 text-gray-600 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-all"
                              title="Delete habit"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      </td>

                      {/* MATRIX DAY CELLS - CLEAN TRANSPARENT WITH MINIMALIST TICK */}
                      {[...Array(daysInMonth)].map((_, i) => {
                        const day = i + 1;
                        const dateStr = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                        const isCompleted = habit.records[dateStr];
                        const isToday = dateStr === todayStr;

                        return (
                          <td
                            key={i}
                            onClick={() => toggleDay(habit.id, day)}
                            className={`p-1 border-r border-white/[0.03] text-center transition-all duration-200 cursor-pointer relative group/cell ${
                              !isCompleted ? 'hover:bg-white/[0.04]' : ''
                            } ${isToday ? 'bg-emerald-500/[0.04]' : ''}`}
                          >
                            {isCompleted ? (
                              <div className="w-full h-full min-h-[36px] flex items-center justify-center bg-transparent">
                                <Check 
                                  size={15} 
                                  style={{ color: habit.color }} 
                                  strokeWidth={3} 
                                />
                              </div>
                            ) : (
                              <div className="flex flex-col items-center justify-center min-h-[36px] bg-transparent">
                                <div className={`w-1.5 h-1.5 mx-auto rounded-full group-hover/cell:scale-125 transition-all duration-200 ${
                                  isToday ? 'bg-emerald-400' : 'bg-white/10'
                                }`} />
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={daysInMonth + 1} className="p-12 text-center text-gray-400 font-medium font-sans">
                    No habits created for this month. Click <strong className="text-white">Add Habit</strong> above to create your first habit!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* METRICS OVERVIEW CARDS */}
      <div className="w-full shrink-0 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 font-sans">
        <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-5 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-gray-400 block mb-1">Today's Progress</span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono text-white">{todayHabitsCompletedCount}</span>
              <span className="text-xs text-gray-400">/ {currentMonthHabits.length} Done</span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/10 text-emerald-400 flex items-center justify-center font-mono font-bold text-xs">
            {todayCompletionPercentage}%
          </div>
        </div>

        <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-5 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-gray-400 block mb-1">Monthly Consistency</span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono text-white">{monthAvgConsistency}%</span>
              <span className="text-xs text-emerald-400">Avg Completion</span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/10 text-emerald-400 flex items-center justify-center">
            <TrendingUp size={18} />
          </div>
        </div>

        <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-5 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-gray-400 block mb-1">Active Habits</span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono text-white">{currentMonthHabits.length}</span>
              <span className="text-xs text-blue-400 font-mono">Protocols</span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/10 text-blue-400 flex items-center justify-center">
            <Target size={18} />
          </div>
        </div>

        <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-5 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-gray-400 block mb-1">Status</span>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-bold font-mono text-amber-300">{todayHabitsCompletedCount > 0 ? 'Active' : 'Pending'}</span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/10 text-amber-400 flex items-center justify-center">
            <Flame size={18} />
          </div>
        </div>
      </div>

      {/* TREND CHART & WEEKLY BREAKDOWN */}
      <div className="w-full shrink-0 grid grid-cols-1 lg:grid-cols-12 gap-8 font-sans">
        {/* COMPLETION TREND CHART */}
        <div className="lg:col-span-7 bg-white/[0.02] border border-white/10 rounded-3xl p-6 shadow-sm flex flex-col justify-between min-h-[280px]">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-gray-200 flex items-center gap-2">
                <TrendingUp size={16} className="text-emerald-400" />
                Monthly Habit Momentum Trend
              </h3>
              <p className="text-xs text-gray-400 mt-1">Daily completion percentage curve.</p>
            </div>
          </div>

          <div className="h-52 w-full relative pt-4">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full overflow-visible">
              <defs>
                <linearGradient id="habitChartGradientClean" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity="0.2" />
                  <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                </linearGradient>
              </defs>
              <line x1="0" y1="0" x2="100" y2="0" stroke="rgba(255,255,255,0.05)" strokeWidth="0.5" />
              <line x1="0" y1="25" x2="100" y2="25" stroke="rgba(255,255,255,0.05)" strokeWidth="0.5" />
              <line x1="0" y1="50" x2="100" y2="50" stroke="rgba(255,255,255,0.05)" strokeWidth="0.5" />
              <line x1="0" y1="75" x2="100" y2="75" stroke="rgba(255,255,255,0.05)" strokeWidth="0.5" />
              <line x1="0" y1="100" x2="100" y2="100" stroke="rgba(255,255,255,0.05)" strokeWidth="0.5" />

              <path d={areaPath} fill="url(#habitChartGradientClean)" />
              <path d={linePath} fill="none" stroke="#10b981" strokeWidth="2" vectorEffect="non-scaling-stroke" />
            </svg>
          </div>
        </div>

        {/* WEEKLY BREAKDOWN */}
        <div className="lg:col-span-5 bg-white/[0.02] border border-white/10 rounded-3xl p-6 shadow-sm flex flex-col justify-between min-h-[280px]">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-gray-200 flex items-center gap-2">
              <Calendar size={16} className="text-blue-400" />
              Weekly Breakdown
            </h3>
            <span className="text-[10px] font-mono text-gray-400">5 WEEKS</span>
          </div>

          <div className="space-y-3">
            {weeks.map((w) => {
              if (w.start >= daysInMonth) return null;
              const weekComps = dailyCompletions.slice(w.start, w.end).reduce((a, b) => a + b, 0);
              const weekTotal = (Math.min(w.end, daysInMonth) - w.start) * totalHabitsCount;
              const weekPct = weekTotal === 0 ? 0 : Math.round((weekComps / weekTotal) * 100);

              return (
                <div key={w.name} className="p-3 bg-black/30 border border-white/5 rounded-2xl flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <span className={`px-2.5 py-0.5 rounded-lg text-xs font-mono font-semibold border ${w.badgeBg}`}>
                      {w.name}
                    </span>
                    <span className="text-xs text-gray-400">
                      Days {w.start + 1} - {Math.min(w.end, daysInMonth)}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="w-24 h-1.5 bg-white/10 rounded-full overflow-hidden">
                      <div className="h-full rounded-full transition-all duration-500 opacity-80" style={{ width: `${weekPct}%`, backgroundColor: w.color }} />
                    </div>
                    <span className="text-xs font-mono font-bold text-gray-200 w-10 text-right">{weekPct}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
