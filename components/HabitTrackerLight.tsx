import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Plus, Trash2, X, Calendar, ChevronLeft, ChevronRight, 
  TrendingUp, Maximize2, Activity, Check, Flame
} from 'lucide-react';
import { Habit, UserStats } from '../types';
import { getTodayDateString } from '../utils/storage';

export interface HabitTrackerProps {
  stats: UserStats;
  onUpdateHabits: (habits: Habit[]) => void;
  onToggleHabitWidget?: () => void;
  isBlackText?: boolean;
}

const PRESET_COLORS = [
  '#059669', // Emerald
  '#2563eb', // Royal Blue
  '#7c3aed', // Violet
  '#d97706', // Amber
  '#0891b2', // Cyan
  '#e11d48', // Rose
  '#475569', // Slate
  '#0d9488', // Teal
];

export const HabitTrackerLight: React.FC<HabitTrackerProps> = ({ stats, onUpdateHabits, onToggleHabitWidget }) => {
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

  const dailyCompletions = useMemo(() => {
    return Array.from({ length: daysInMonth }).map((_, i) => {
      const day = i + 1;
      const dateStr = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      return currentMonthHabits.filter(h => h.records[dateStr]).length;
    });
  }, [selectedYear, selectedMonth, daysInMonth, currentMonthHabits]);

  const totalHabitsCount = currentMonthHabits.length || 1;

  const todayHabitsCompletedCount = useMemo(() => {
    return currentMonthHabits.filter(h => h.records[todayStr]).length;
  }, [currentMonthHabits, todayStr]);

  const todayCompletionPercentage = useMemo(() => {
    if (currentMonthHabits.length === 0) return 0;
    return Math.round((todayHabitsCompletedCount / currentMonthHabits.length) * 100);
  }, [todayHabitsCompletedCount, currentMonthHabits]);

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
    { name: 'WEEK 1', color: '#059669', badgeBg: 'bg-emerald-500/15 text-emerald-800 border-emerald-400/30', start: 0, end: 7 },
    { name: 'WEEK 2', color: '#2563eb', badgeBg: 'bg-blue-500/15 text-blue-800 border-blue-400/30', start: 7, end: 14 },
    { name: 'WEEK 3', color: '#7c3aed', badgeBg: 'bg-purple-500/15 text-purple-800 border-purple-400/30', start: 14, end: 21 },
    { name: 'WEEK 4', color: '#d97706', badgeBg: 'bg-amber-500/15 text-amber-800 border-amber-400/30', start: 21, end: 28 },
    { name: 'WEEK 5', color: '#0891b2', badgeBg: 'bg-cyan-500/15 text-cyan-800 border-cyan-400/30', start: 28, end: daysInMonth },
  ];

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
    <div className="w-full h-full overflow-y-auto no-scrollbar scroll-smooth px-4 md:px-6 pt-2 pb-36 space-y-6 text-slate-900 font-sans bg-transparent">
      
      {/* ☀️ LIGHT FROSTED GLASS TOP CONTROLS BAR */}
      <header className="w-full shrink-0 flex flex-wrap items-center justify-between gap-4 p-3.5 px-6 bg-white/40 border border-white/60 rounded-3xl backdrop-blur-2xl shadow-xl shadow-black/[0.04]">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-2xl bg-white/60 border border-white/80 text-emerald-700 flex items-center justify-center shadow-xs">
            <Activity size={18} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base md:text-lg font-bold tracking-tight text-slate-900">
                Habit Matrix
              </h2>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/60 border border-white/80 text-slate-600 font-normal">
                Light Glass
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-600 mt-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>Active habit consistency tracker</span>
            </div>
          </div>
        </div>

        {/* MONTH CONTROLS & ACTIONS */}
        <div className="flex flex-wrap items-center gap-2 font-sans">
          <div className="flex items-center gap-1 bg-white/50 border border-white/70 p-1 rounded-2xl backdrop-blur-md shadow-xs">
            <button
              onClick={handlePrevMonth}
              className="p-1.5 hover:bg-white/80 rounded-xl text-slate-700 hover:text-slate-900 transition-all cursor-pointer"
              title="Previous Month"
            >
              <ChevronLeft size={14} />
            </button>
            
            <button 
              onClick={handleResetToCurrentMonth}
              className="px-3 py-1 text-xs font-semibold text-slate-800 hover:text-emerald-700 transition-colors flex items-center gap-1.5 font-mono cursor-pointer"
            >
              <Calendar size={13} className="text-slate-500" />
              <span>{months[selectedMonth]} {selectedYear}</span>
            </button>

            <button
              onClick={handleNextMonth}
              className="p-1.5 hover:bg-white/80 rounded-xl text-slate-700 hover:text-slate-900 transition-all cursor-pointer"
              title="Next Month"
            >
              <ChevronRight size={14} />
            </button>
          </div>

          <button
            onClick={() => setIsAdding(!isAdding)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-2xl text-xs font-bold bg-slate-900 text-white hover:bg-slate-800 active:scale-95 transition-all shadow-md cursor-pointer"
          >
            <Plus size={14} />
            <span>Add Habit</span>
          </button>

          {onToggleHabitWidget && (
            <button
              onClick={onToggleHabitWidget}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-white/50 hover:bg-white/80 border border-white/70 rounded-2xl text-xs font-medium text-slate-700 hover:text-slate-900 shadow-xs transition-all cursor-pointer backdrop-blur-md"
              title="Pop out desktop widget"
            >
              <Maximize2 size={13} className="text-slate-500" />
              <span className="hidden sm:inline">Pop Out</span>
            </button>
          )}
        </div>
      </header>

      {/* ADD HABIT FORM DRAWER - LIGHT FROSTED GLASS */}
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
              className="bg-white/55 backdrop-blur-2xl border border-white/70 rounded-3xl p-6 shadow-2xl shadow-black/[0.05] flex flex-col md:flex-row items-end gap-6 font-sans"
            >
              <div className="flex-1 space-y-4 w-full">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                    <Plus size={15} className="text-emerald-700" /> Add New Habit
                  </h3>
                  <button type="button" onClick={() => setIsAdding(false)} className="text-slate-500 hover:text-slate-800 cursor-pointer">
                    <X size={16} />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="md:col-span-2">
                    <label className="text-xs font-medium text-slate-700 block mb-1">Habit Title</label>
                    <input
                      type="text"
                      value={newHabitName}
                      onChange={(e) => setNewHabitName(e.target.value)}
                      placeholder="e.g., Read 30 mins, Exercise, Meditate..."
                      className="w-full bg-white/60 border border-slate-300/80 backdrop-blur-md px-4 py-2.5 rounded-2xl text-sm outline-none focus:border-emerald-600 focus:bg-white text-slate-900 placeholder:text-slate-400 font-medium transition-all"
                      autoFocus
                    />
                  </div>

                  <div>
                    <label className="text-xs font-medium text-slate-700 block mb-1">Monthly Goal (Days)</label>
                    <input
                      type="number"
                      value={newHabitGoal}
                      onChange={(e) => setNewHabitGoal(Number(e.target.value))}
                      min={1}
                      max={31}
                      className="w-full bg-white/60 border border-slate-300/80 backdrop-blur-md px-4 py-2.5 rounded-2xl text-sm outline-none focus:border-emerald-600 focus:bg-white text-slate-900 font-mono transition-all"
                    />
                  </div>
                </div>

                {/* COLOR PALETTE SELECTOR */}
                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-2">Accent Color</label>
                  <div className="flex items-center gap-2">
                    {PRESET_COLORS.map(c => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setNewHabitColor(c)}
                        className={`w-6 h-6 rounded-xl transition-all cursor-pointer ${
                          newHabitColor === c ? 'ring-2 ring-slate-900 ring-offset-2 scale-110 shadow-md' : 'opacity-70 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className="w-full md:w-auto px-6 py-3 bg-slate-900 text-white font-bold text-xs uppercase tracking-wider rounded-2xl hover:bg-slate-800 transition-all shadow-md shrink-0 cursor-pointer"
              >
                Save Habit
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 🌟 MAIN LIGHT FROSTED GLASS MATRIX CARD */}
      <div className="w-full shrink-0 bg-white/35 backdrop-blur-2xl border border-white/60 rounded-3xl overflow-hidden shadow-2xl shadow-black/[0.04] min-h-[420px]">
        <div className="p-4 px-6 border-b border-black/[0.06] bg-white/30 flex items-center justify-between font-sans">
          <div className="flex items-center gap-3">
            <h2 className="text-xs font-bold uppercase tracking-widest text-slate-800">
              Monthly Matrix
            </h2>
          </div>
          <div className="flex items-center gap-4 text-xs font-mono text-slate-600">
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-600 inline-block shadow-sm" />
              <span className="text-slate-800 font-semibold">Today</span>
            </span>
          </div>
        </div>

        {/* MATRIX SCROLLABLE TABLE */}
        <div className="overflow-x-auto scrollbar-none font-mono">
          <table className="w-full text-left border-collapse min-w-[1350px]">
            <thead>
              <tr className="border-b border-black/[0.06] bg-white/30">
                <th className="p-4 px-6 text-xs font-bold uppercase tracking-wider text-slate-800 border-r border-black/[0.06] sticky left-0 bg-white/75 backdrop-blur-2xl z-30 w-[280px] min-w-[280px] max-w-[280px] shadow-[4px_0_16px_rgba(0,0,0,0.05)]">
                  Habits
                </th>
                {[...Array(daysInMonth)].map((_, i) => {
                  const dayNum = i + 1;
                  const dateStr = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                  const isToday = dateStr === todayStr;
                  return (
                    <th 
                      key={i} 
                      className={`p-2 text-center text-[10px] border-r border-black/[0.04] min-w-[34px] w-[34px] ${
                        isToday ? 'bg-emerald-500/15 text-emerald-800 font-bold border-b-2 border-b-emerald-600' : 'text-slate-500'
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

                  return (
                    <tr key={habit.id} className="group border-b border-black/[0.04] hover:bg-white/30 transition-colors">
                      {/* STICKY HABIT TITLE COL - FROSTED GLASS */}
                      <td className="p-4 px-6 border-r border-black/[0.06] sticky left-0 bg-white/75 group-hover:bg-white/85 backdrop-blur-2xl z-30 w-[280px] min-w-[280px] max-w-[280px] transition-colors shadow-[4px_0_16px_rgba(0,0,0,0.05)]">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 flex-1 min-w-0">
                            {/* COLOR DOT & PICKER */}
                            <div className="relative shrink-0">
                              <button
                                type="button"
                                onClick={() => setEditingHabitId(editingHabitId === habit.id ? null : habit.id)}
                                className="w-3.5 h-3.5 rounded-full transition-transform hover:scale-125 cursor-pointer shadow-sm"
                                style={{ backgroundColor: habit.color }}
                                title="Change color"
                              />
                              {editingHabitId === habit.id && (
                                <div className="absolute left-full top-1/2 -translate-y-1/2 ml-3 z-[100] bg-white/90 backdrop-blur-2xl border border-white/80 p-2.5 rounded-2xl grid grid-cols-4 gap-1.5 shadow-2xl min-w-[130px]">
                                  {PRESET_COLORS.map(c => (
                                    <button
                                      key={c}
                                      type="button"
                                      onClick={() => updateHabitColor(habit.id, c)}
                                      className="w-5 h-5 rounded-lg hover:scale-110 transition-transform cursor-pointer shadow-xs"
                                      style={{ backgroundColor: c }}
                                    />
                                  ))}
                                </div>
                              )}
                            </div>

                            <div className="min-w-0 flex-1 font-sans">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-slate-900 truncate">{habit.name}</span>
                                <span className="text-[10px] font-mono text-slate-600 shrink-0 px-2 py-0.5 rounded-md bg-white/60 border border-white/80">
                                  {monthCompletedDays}/{habit.goal || 25}d
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={() => (window as any).electronAPI?.toggleHabitWidget?.(habit.id)}
                              className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-white/60 rounded-xl transition-all cursor-pointer"
                              title="Toggle floating widget on desktop"
                            >
                              <Maximize2 size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteHabit(habit.id)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50/80 rounded-xl transition-all cursor-pointer"
                              title="Delete habit"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      </td>

                      {/* MATRIX DAY CELLS */}
                      {[...Array(daysInMonth)].map((_, i) => {
                        const day = i + 1;
                        const dateStr = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                        const isCompleted = habit.records[dateStr];
                        const isToday = dateStr === todayStr;

                        return (
                          <td
                            key={i}
                            onClick={() => toggleDay(habit.id, day)}
                            className={`p-1 border-r border-black/[0.04] text-center cursor-pointer relative group/cell hover:bg-white/40 transition-colors ${
                              isToday ? 'bg-emerald-500/[0.08]' : ''
                            }`}
                          >
                            {isCompleted ? (
                              <div className="w-full h-full min-h-[36px] flex items-center justify-center bg-transparent">
                                <Check 
                                  size={16} 
                                  style={{ color: habit.color }} 
                                  strokeWidth={3} 
                                />
                              </div>
                            ) : (
                              <div className="flex flex-col items-center justify-center min-h-[36px] bg-transparent">
                                <div className={`w-1.5 h-1.5 mx-auto rounded-full group-hover/cell:scale-125 transition-transform duration-150 ${
                                  isToday ? 'bg-emerald-600 shadow-sm' : 'bg-black/15 group-hover/cell:bg-black/30'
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
                  <td colSpan={daysInMonth + 1} className="p-12 text-center text-slate-600 font-medium font-sans">
                    No habits created for this month. Click <strong className="text-slate-900">Add Habit</strong> above to create your first habit!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* METRICS OVERVIEW CARDS - LIGHT FROSTED GLASS */}
      <div className="w-full shrink-0 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 font-sans">
        <div className="bg-white/35 backdrop-blur-2xl border border-white/60 rounded-3xl p-5 shadow-xl shadow-black/[0.03] hover:border-white/90 transition-all flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-600 block mb-1">Today's Progress</span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono text-slate-900">{todayHabitsCompletedCount}</span>
              <span className="text-xs text-slate-600">/ {currentMonthHabits.length} Done</span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-white/60 border border-white/80 text-emerald-700 flex items-center justify-center font-mono font-bold text-xs shadow-xs">
            {todayCompletionPercentage}%
          </div>
        </div>

        <div className="bg-white/35 backdrop-blur-2xl border border-white/60 rounded-3xl p-5 shadow-xl shadow-black/[0.03] hover:border-white/90 transition-all flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-600 block mb-1">Monthly Consistency</span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono text-slate-900">{monthAvgConsistency}%</span>
              <span className="text-xs text-emerald-700 font-medium">Avg Completion</span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-white/60 border border-white/80 text-emerald-700 flex items-center justify-center shadow-xs">
            <TrendingUp size={18} />
          </div>
        </div>

        <div className="bg-white/35 backdrop-blur-2xl border border-white/60 rounded-3xl p-5 shadow-xl shadow-black/[0.03] hover:border-white/90 transition-all flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-600 block mb-1">Active Habits</span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono text-slate-900">{currentMonthHabits.length}</span>
              <span className="text-xs text-slate-600">Tracked</span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-white/60 border border-white/80 text-blue-700 flex items-center justify-center font-mono font-bold text-xs shadow-xs">
            {totalHabitsCount}
          </div>
        </div>

        <div className="bg-white/35 backdrop-blur-2xl border border-white/60 rounded-3xl p-5 shadow-xl shadow-black/[0.03] hover:border-white/90 transition-all flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-600 block mb-1">Status</span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono text-slate-900">
                {monthAvgConsistency >= 80 ? 'Master' : monthAvgConsistency >= 50 ? 'Steady' : 'Building'}
              </span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-white/60 border border-white/80 text-amber-700 flex items-center justify-center shadow-xs">
            <Flame size={18} />
          </div>
        </div>
      </div>

      {/* TREND CHART & WEEKLY BREAKDOWN - LIGHT FROSTED GLASS */}
      <div className="w-full shrink-0 grid grid-cols-1 lg:grid-cols-12 gap-8 font-sans">
        {/* COMPLETION TREND CHART */}
        <div className="lg:col-span-7 bg-white/35 backdrop-blur-2xl border border-white/60 rounded-3xl p-6 shadow-xl shadow-black/[0.03] flex flex-col justify-between min-h-[280px]">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                <TrendingUp size={16} className="text-emerald-700" />
                Monthly Habit Momentum Trend
              </h3>
              <p className="text-xs text-slate-600 mt-1">Daily completion percentage curve.</p>
            </div>
          </div>

          <div className="h-52 w-full relative pt-4">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full overflow-visible">
              <defs>
                <linearGradient id="habitChartGradientCleanLight" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#059669" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#059669" stopOpacity="0.0" />
                </linearGradient>
              </defs>
              <line x1="0" y1="0" x2="100" y2="0" stroke="rgba(0,0,0,0.06)" strokeWidth="0.5" />
              <line x1="0" y1="25" x2="100" y2="25" stroke="rgba(0,0,0,0.06)" strokeWidth="0.5" />
              <line x1="0" y1="50" x2="100" y2="50" stroke="rgba(0,0,0,0.06)" strokeWidth="0.5" />
              <line x1="0" y1="75" x2="100" y2="75" stroke="rgba(0,0,0,0.06)" strokeWidth="0.5" />
              <line x1="0" y1="100" x2="100" y2="100" stroke="rgba(0,0,0,0.06)" strokeWidth="0.5" />

              <path d={areaPath} fill="url(#habitChartGradientCleanLight)" />
              <path d={linePath} fill="none" stroke="#059669" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
            </svg>
          </div>
        </div>

        {/* WEEKLY BREAKDOWN */}
        <div className="lg:col-span-5 bg-white/35 backdrop-blur-2xl border border-white/60 rounded-3xl p-6 shadow-xl shadow-black/[0.03] flex flex-col justify-between min-h-[280px]">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
              <Calendar size={16} className="text-blue-700" />
              Weekly Breakdown
            </h3>
            <span className="text-[10px] font-mono text-slate-600">5 WEEKS</span>
          </div>

          <div className="space-y-3">
            {weeks.map((w) => {
              if (w.start >= daysInMonth) return null;
              const weekComps = dailyCompletions.slice(w.start, w.end).reduce((a, b) => a + b, 0);
              const weekTotal = (Math.min(w.end, daysInMonth) - w.start) * totalHabitsCount;
              const weekPct = weekTotal === 0 ? 0 : Math.round((weekComps / weekTotal) * 100);

              return (
                <div key={w.name} className="p-3.5 bg-white/40 backdrop-blur-md border border-black/[0.05] rounded-2xl flex items-center justify-between gap-4 hover:border-black/10 transition-all">
                  <div className="flex items-center gap-3">
                    <span className={`px-2.5 py-0.5 rounded-lg text-xs font-mono font-semibold border ${w.badgeBg}`}>
                      {w.name}
                    </span>
                    <span className="text-xs text-slate-600">
                      Days {w.start + 1} - {Math.min(w.end, daysInMonth)}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="w-24 h-1.5 bg-black/10 rounded-full overflow-hidden">
                      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${weekPct}%`, backgroundColor: w.color }} />
                    </div>
                    <span className="text-xs font-mono font-bold text-slate-800 w-10 text-right">{weekPct}%</span>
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
