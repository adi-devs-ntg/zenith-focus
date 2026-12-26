import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Plus, Trash2, X, Calendar, ChevronLeft, ChevronRight, 
  TrendingUp, Maximize2, Activity, Check
} from 'lucide-react';
import { Habit, UserStats } from '../types';
import { getTodayDateString } from '../utils/storage';
import { SectionHeader } from './SectionHeader';

const DASH_CARD_CLASS =
  'rounded-[22px] border border-white/[0.1] hover:border-[#FF5B1F]/30 bg-[#120F0D]/55 backdrop-blur-xl transition-colors duration-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_16px_44px_rgba(0,0,0,0.38)]';

export interface HabitTrackerProps {
  stats: UserStats;
  onUpdateHabits: (habits: Habit[]) => void;
  onToggleHabitWidget?: () => void;
  isBlackText?: boolean;
}

const PRESET_COLORS = [
  '#a3e635', // Subtle Emerald
  '#3b82f6', // Muted Sapphire
  '#8b5cf6', // Soft Violet
  '#f59e0b', // Warm Amber
  '#06b6d4', // Crisp Cyan
  '#f43f5e', // Subtle Rose
  '#64748b', // Slate Gray
  '#059669', // Forest
];

export const HabitTrackerDark: React.FC<HabitTrackerProps> = ({ stats, onUpdateHabits, onToggleHabitWidget }) => {
  const currentDate = new Date();
  const [selectedMonth, setSelectedMonth] = useState(currentDate.getMonth());
  const [selectedYear, setSelectedYear] = useState(currentDate.getFullYear());
  const [editingHabitId, setEditingHabitId] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [newHabitName, setNewHabitName] = useState('');
  const [newHabitGoal, setNewHabitGoal] = useState(25);
  const [newHabitColor, setNewHabitColor] = useState(PRESET_COLORS[0]);
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);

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

  const peakDayPct = useMemo(
    () => Math.round(Math.max(0, ...dailyPercentages)),
    [dailyPercentages]
  );

  const activeDaysCount = useMemo(
    () => dailyCompletions.filter(c => c > 0).length,
    [dailyCompletions]
  );

  const isSelectedCurrentMonth =
    selectedYear === currentDate.getFullYear() && selectedMonth === currentDate.getMonth();
  const todayDayNum = currentDate.getDate();
  const todayX =
    daysInMonth > 1 ? ((todayDayNum - 1) / (daysInMonth - 1)) * 100 : 0;

  const weeks = [
    { name: 'Week 1', color: '#FF5B1F', badgeBg: 'bg-[#FF5B1F]/15 text-[#FF8A5B] border-[#FF5B1F]/30', start: 0, end: 7 },
    { name: 'Week 2', color: '#FF7A45', badgeBg: 'bg-[#FF7A45]/15 text-[#FF9B6A] border-[#FF7A45]/30', start: 7, end: 14 },
    { name: 'Week 3', color: '#FB923C', badgeBg: 'bg-orange-400/15 text-orange-300 border-orange-400/30', start: 14, end: 21 },
    { name: 'Week 4', color: '#F59E0B', badgeBg: 'bg-amber-500/15 text-amber-300 border-amber-500/30', start: 21, end: 28 },
    { name: 'Week 5', color: '#FF9B6A', badgeBg: 'bg-[#FF9B6A]/15 text-orange-200 border-[#FF9B6A]/30', start: 28, end: daysInMonth },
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
    <div className="preserve-case-scope w-full h-full overflow-y-auto no-scrollbar scroll-smooth px-3.5 sm:px-5 pt-3 pb-24 space-y-5 text-white font-sans bg-transparent">
      
      {/* UNIFIED SECTION HEADER */}
      <SectionHeader
        title="Habit Matrix"
        badge="Tracker"
        subtitle="Active habit consistency tracker"
        icon={<Activity size={18} />}
        actions={
          <div className="flex flex-wrap items-center gap-2 font-sans">
            <div className="flex items-center gap-1 bg-white/[0.04] border border-white/10 p-1 rounded-2xl backdrop-blur-md">
              <button
                onClick={handlePrevMonth}
                className="p-1.5 hover:bg-white/10 rounded-xl text-zinc-400 hover:text-white transition-all cursor-pointer"
                title="Previous Month"
              >
                <ChevronLeft size={14} />
              </button>
              
              <button 
                onClick={handleResetToCurrentMonth}
                className="px-3 py-1 text-xs font-semibold text-zinc-200 hover:text-[#FF8A5B] transition-colors flex items-center gap-1.5 font-mono cursor-pointer"
              >
                <Calendar size={13} className="text-[#FF5B1F]" />
                <span>{months[selectedMonth]} {selectedYear}</span>
              </button>

              <button
                onClick={handleNextMonth}
                className="p-1.5 hover:bg-white/10 rounded-xl text-zinc-400 hover:text-white transition-all cursor-pointer"
                title="Next Month"
              >
                <ChevronRight size={14} />
              </button>
            </div>

            <button
              onClick={() => setIsAdding(!isAdding)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-[#FF5B1F] text-white hover:bg-[#FF7138] active:scale-95 transition-all shadow-[0_0_16px_rgba(255,91,31,0.35)] cursor-pointer"
            >
              <Plus size={14} />
              <span>Add Habit</span>
            </button>

            {onToggleHabitWidget && (
              <button
                onClick={onToggleHabitWidget}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 rounded-2xl text-xs font-medium text-zinc-300 hover:text-white transition-all cursor-pointer backdrop-blur-md"
                title="Pop out desktop widget"
              >
                <Maximize2 size={13} className="text-zinc-400" />
                <span className="hidden sm:inline">Pop Out</span>
              </button>
            )}
          </div>
        }
      />

      {/* ADD HABIT FORM DRAWER - FROSTED GLASS */}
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
              className="bg-black/40 backdrop-blur-2xl border border-white/[0.08] rounded-3xl p-6 shadow-2xl shadow-black/40 flex flex-col md:flex-row items-end gap-6 font-sans"
            >
              <div className="flex-1 space-y-4 w-full">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-200 flex items-center gap-2">
                    <Plus size={15} className="text-[#a3e635]" /> Add New Habit
                  </h3>
                  <button type="button" onClick={() => setIsAdding(false)} className="text-zinc-400 hover:text-white cursor-pointer">
                    <X size={16} />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="md:col-span-2">
                    <label className="text-xs font-medium text-zinc-400 block mb-1">Habit Title</label>
                    <input
                      type="text"
                      value={newHabitName}
                      onChange={(e) => setNewHabitName(e.target.value)}
                      placeholder="e.g., Read 30 mins, Exercise, Meditate..."
                      className="w-full bg-white/[0.04] border border-white/10 backdrop-blur-md px-4 py-2.5 rounded-2xl text-sm outline-none focus:border-[#a3e635]/50 focus:bg-white/[0.08] text-white placeholder:text-zinc-500 font-medium transition-all"
                      autoFocus
                    />
                  </div>

                  <div>
                    <label className="text-xs font-medium text-zinc-400 block mb-1">Monthly Goal (Days)</label>
                    <input
                      type="number"
                      value={newHabitGoal}
                      onChange={(e) => setNewHabitGoal(Number(e.target.value))}
                      min={1}
                      max={31}
                      className="w-full bg-white/[0.04] border border-white/10 backdrop-blur-md px-4 py-2.5 rounded-2xl text-sm outline-none focus:border-[#a3e635]/50 focus:bg-white/[0.08] text-white font-mono transition-all"
                    />
                  </div>
                </div>

                {/* COLOR PALETTE SELECTOR */}
                <div>
                  <label className="text-xs font-medium text-zinc-400 block mb-2">Accent Color</label>
                  <div className="flex items-center gap-2">
                    {PRESET_COLORS.map(c => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setNewHabitColor(c)}
                        className={`w-6 h-6 rounded-xl transition-all cursor-pointer ${
                          newHabitColor === c ? 'ring-2 ring-white scale-110 shadow-lg' : 'opacity-60 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className="w-full md:w-auto px-6 py-3 bg-white text-black font-bold text-xs uppercase tracking-wider rounded-2xl hover:bg-zinc-200 transition-all shadow-md shrink-0 cursor-pointer"
              >
                Save Habit
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MAIN MATRIX CARD */}
      <div className={`w-full shrink-0 ${DASH_CARD_CLASS} overflow-hidden min-h-[420px]`}>
        <div className="p-4 px-6 border-b border-white/[0.06] bg-white/[0.02] flex items-center justify-between font-sans">
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-[#FF5B1F]/15 text-[#FF5B1F] flex items-center justify-center">
              <Activity size={12} />
            </span>
            <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-zinc-200">
              Monthly Matrix
            </h2>
          </div>
          <div className="flex items-center gap-4 text-xs font-mono text-zinc-400">
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#FF5B1F] inline-block shadow-[0_0_8px_#FF5B1F]" />
              <span className="text-zinc-300 font-medium">Today</span>
            </span>
          </div>
        </div>

        {/* MATRIX SCROLLABLE TABLE */}
        <div className="overflow-x-auto scrollbar-none font-mono">
          <table className="w-full text-left border-collapse min-w-[1350px]">
            <thead>
              <tr className="border-b border-white/[0.06] bg-white/[0.02]">
                <th className="p-4 px-6 text-xs font-bold uppercase tracking-wider text-zinc-100 border-r border-white/[0.08] sticky left-0 bg-white/[0.03] backdrop-blur-2xl z-30 w-[280px] min-w-[280px] max-w-[280px] shadow-[4px_0_16px_rgba(0,0,0,0.2)]">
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
                        isToday ? 'bg-[#FF5B1F]/15 text-[#FF8A5B] font-bold border-b-2 border-b-[#FF5B1F]' : 'text-zinc-500'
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
                    <tr key={habit.id} className="group border-b border-white/[0.04] hover:bg-white/[0.03] transition-colors">
                      {/* STICKY HABIT TITLE COL - LUXURY FROSTED GLASS */}
                      <td className="p-4 px-6 border-r border-white/[0.08] sticky left-0 bg-[#1B1512]/70 group-hover:bg-[#241B17]/80 backdrop-blur-2xl z-30 w-[280px] min-w-[280px] max-w-[280px] transition-colors shadow-[4px_0_16px_rgba(0,0,0,0.18)]">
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
                                <div className="absolute left-full top-1/2 -translate-y-1/2 ml-3 z-[100] bg-black/90 backdrop-blur-2xl border border-white/15 p-2.5 rounded-2xl grid grid-cols-4 gap-1.5 shadow-2xl min-w-[130px]">
                                  {PRESET_COLORS.map(c => (
                                    <button
                                      key={c}
                                      type="button"
                                      onClick={() => updateHabitColor(habit.id, c)}
                                      className="w-5 h-5 rounded-lg hover:scale-110 transition-transform cursor-pointer"
                                      style={{ backgroundColor: c }}
                                    />
                                  ))}
                                </div>
                              )}
                            </div>

                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold uppercase tracking-[0.06em] text-zinc-100 truncate">
                                  {habit.name}
                                </span>
                                <span className="text-[10px] font-mono text-zinc-300 shrink-0 px-2 py-0.5 rounded-md bg-white/[0.08] border border-white/15">
                                  {monthCompletedDays}/{habit.goal || 25}d
                                </span>
                              </div>
                              <div className="h-[2px] w-full rounded-full bg-white/[0.07] overflow-hidden">
                                <motion.div
                                  initial={{ width: 0 }}
                                  animate={{
                                    width: `${Math.min(100, Math.round((monthCompletedDays / Math.max(1, habit.goal || 25)) * 100))}%`,
                                  }}
                                  transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                                  className="h-full rounded-full"
                                  style={{
                                    backgroundColor: habit.color,
                                    boxShadow: monthCompletedDays > 0 ? `0 0 8px ${habit.color}` : 'none',
                                  }}
                                />
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={() => (window as any).electronAPI?.toggleHabitWidget?.(habit.id)}
                              className="p-1.5 text-zinc-400 hover:text-white hover:bg-white/10 rounded-xl transition-all cursor-pointer"
                              title="Toggle floating widget on desktop"
                            >
                              <Maximize2 size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteHabit(habit.id)}
                              className="p-1.5 text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-xl transition-all cursor-pointer"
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
                            className={`p-1 border-r border-white/[0.03] text-center cursor-pointer relative group/cell hover:bg-white/[0.04] transition-colors ${
                              isToday ? 'bg-[#FF5B1F]/[0.09]' : ''
                            }`}
                          >
                            {isCompleted ? (
                              <motion.div
                                key={`${habit.id}-${day}-done`}
                                initial={{ scale: 0, rotate: -20 }}
                                animate={{ scale: 1, rotate: 0 }}
                                whileTap={{ scale: 0.78 }}
                                transition={{ type: 'spring', stiffness: 460, damping: 22 }}
                                className="w-full h-full min-h-[36px] flex items-center justify-center bg-transparent"
                              >
                                <Check 
                                  size={16} 
                                  style={{ color: habit.color, filter: `drop-shadow(0 0 7px ${habit.color}95)` }} 
                                  strokeWidth={3} 
                                />
                              </motion.div>
                            ) : (
                              <motion.div
                                whileTap={{ scale: 0.8 }}
                                className="flex flex-col items-center justify-center min-h-[36px] bg-transparent"
                              >
                                <div className={`w-1.5 h-1.5 mx-auto rounded-full group-hover/cell:scale-150 transition-transform duration-150 ${
                                  isToday ? 'bg-[#FF5B1F] shadow-[0_0_10px_#FF5B1F] animate-pulse' : 'bg-white/20 group-hover/cell:bg-white/50'
                                }`} />
                              </motion.div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={daysInMonth + 1} className="p-12 text-center text-zinc-400 font-medium font-sans">
                    No habits created for this month. Click <strong className="text-white">Add Habit</strong> above to create your first habit!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* TREND CHART & WEEKLY BREAKDOWN */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="w-full shrink-0 grid grid-cols-1 lg:grid-cols-12 gap-5"
      >
        {/* COMPLETION TREND CHART */}
        <div className={`lg:col-span-7 ${DASH_CARD_CLASS} p-6 flex flex-col justify-between min-h-[280px] overflow-hidden`}>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="font-heading text-[20px] leading-none text-zinc-100 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#FF5B1F]/15 text-[#FF5B1F] flex items-center justify-center">
                  <TrendingUp size={13} />
                </span>
                Monthly Habit Momentum Trend
              </h3>
              <p className="text-xs text-zinc-400 mt-1">
                {hoveredDay !== null
                  ? `Day ${hoveredDay + 1} · ${Math.round(dailyPercentages[hoveredDay])}% (${dailyCompletions[hoveredDay]}/${currentMonthHabits.length} completed)`
                  : 'Hover any point to inspect daily completion.'}
              </p>
            </div>
            <div className="flex items-center gap-2 text-[10px] font-mono">
              <span className="px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-zinc-300">
                Peak <strong className="text-[#FF8A5B] ml-0.5">{peakDayPct}%</strong>
              </span>
              <span className="px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-zinc-300">
                Active <strong className="text-white ml-0.5">{activeDaysCount}d</strong>
              </span>
              <span className="px-2.5 py-1 rounded-full bg-[#FF5B1F]/15 border border-[#FF5B1F]/30 text-[#FF8A5B]">
                Today {todayCompletionPercentage}%
              </span>
            </div>
          </div>

          <div className="flex gap-3 items-stretch w-full">
            <div className="flex flex-col justify-between h-44 text-[9px] font-mono text-zinc-500 py-0.5 select-none shrink-0">
              <span>100%</span>
              <span>50%</span>
              <span>0%</span>
            </div>

            <div className="flex-1 min-w-0 flex flex-col">
              <div className="relative h-44 w-full" onMouseLeave={() => setHoveredDay(null)}>
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="absolute inset-0 w-full h-full block overflow-hidden"
                >
                  <defs>
                    <linearGradient id="habitChartGradientCleanDark" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#FF5B1F" stopOpacity="0.45" />
                      <stop offset="65%" stopColor="#FF5B1F" stopOpacity="0.10" />
                      <stop offset="100%" stopColor="#FF5B1F" stopOpacity="0.0" />
                    </linearGradient>
                  </defs>
                  <line x1="0" y1="0" x2="100" y2="0" stroke="rgba(255,255,255,0.06)" strokeWidth="0.5" strokeDasharray="2 2" />
                  <line x1="0" y1="25" x2="100" y2="25" stroke="rgba(255,255,255,0.05)" strokeWidth="0.5" strokeDasharray="2 2" />
                  <line x1="0" y1="50" x2="100" y2="50" stroke="rgba(255,255,255,0.07)" strokeWidth="0.5" strokeDasharray="2 2" />
                  <line x1="0" y1="75" x2="100" y2="75" stroke="rgba(255,255,255,0.05)" strokeWidth="0.5" strokeDasharray="2 2" />
                  <line x1="0" y1="100" x2="100" y2="100" stroke="rgba(255,255,255,0.10)" strokeWidth="0.6" />

                  {isSelectedCurrentMonth && (
                    <line
                      x1={todayX}
                      y1="0"
                      x2={todayX}
                      y2="100"
                      stroke="rgba(255,91,31,0.45)"
                      strokeWidth="0.7"
                      strokeDasharray="2 2"
                    />
                  )}

                  {hoveredDay !== null && (
                    <line
                      x1={points[hoveredDay].x}
                      y1="0"
                      x2={points[hoveredDay].x}
                      y2="100"
                      stroke="rgba(255,255,255,0.28)"
                      strokeWidth="0.6"
                    />
                  )}

                  <motion.path
                    d={areaPath}
                    fill="url(#habitChartGradientCleanDark)"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.45 }}
                  />
                  <path
                    d={linePath}
                    fill="none"
                    stroke="#FF5B1F"
                    strokeWidth="2.4"
                    vectorEffect="non-scaling-stroke"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{ filter: 'drop-shadow(0 0 6px rgba(255,91,31,0.55))' }}
                  />
                </svg>

                {/* Crisp interactive circular dots */}
                {points.map((pt, i) =>
                  dailyPercentages[i] > 0 ? (
                    <motion.span
                      key={i}
                      initial={{ scale: 0 }}
                      animate={{ scale: hoveredDay === i ? 1.5 : 1 }}
                      transition={{ type: 'spring', stiffness: 420, damping: 20, delay: Math.min(0.4, i * 0.015) }}
                      onMouseEnter={() => setHoveredDay(i)}
                      title={`Day ${i + 1}: ${Math.round(dailyPercentages[i])}% (${dailyCompletions[i]}/${currentMonthHabits.length})`}
                      className="absolute w-2.5 h-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white border-2 border-[#FF5B1F] shadow-[0_0_10px_rgba(255,91,31,0.8)] cursor-pointer"
                      style={{ left: `${pt.x}%`, top: `${pt.y}%` }}
                    />
                  ) : null
                )}
              </div>

              <div className="flex items-center justify-between text-[9px] font-mono text-zinc-500 pt-2">
                <span>01</span>
                <span>08</span>
                <span>15</span>
                <span>22</span>
                <span>{String(daysInMonth).padStart(2, '0')}</span>
              </div>
            </div>
          </div>
        </div>

        {/* WEEKLY BREAKDOWN */}
        <div className={`lg:col-span-5 ${DASH_CARD_CLASS} p-6 flex flex-col justify-between min-h-[280px]`}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-heading text-[20px] leading-none text-zinc-100 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-[#FF5B1F]/15 text-[#FF5B1F] flex items-center justify-center">
                <Calendar size={13} />
              </span>
              Weekly Breakdown
            </h3>
            <span className="text-[10px] font-mono text-zinc-400">
              {weeks.filter(w => w.start < daysInMonth).length} WEEKS
            </span>
          </div>

          <div className="space-y-2.5">
            {weeks.map((w, idx) => {
              if (w.start >= daysInMonth) return null;
              const endDay = Math.min(w.end, daysInMonth);
              const weekComps = dailyCompletions.slice(w.start, w.end).reduce((a, b) => a + b, 0);
              const weekTotal = (endDay - w.start) * totalHabitsCount;
              const weekPct = weekTotal === 0 ? 0 : Math.round((weekComps / weekTotal) * 100);
              const isCurrentWeek =
                isSelectedCurrentMonth && todayDayNum > w.start && todayDayNum <= endDay;

              return (
                <motion.div
                  key={w.name}
                  whileHover={{ x: 4 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 28 }}
                  className={`p-3 backdrop-blur-md border rounded-2xl flex items-center justify-between gap-3 transition-colors ${
                    isCurrentWeek
                      ? 'bg-[#FF5B1F]/[0.08] border-[#FF5B1F]/40 shadow-[0_0_16px_rgba(255,91,31,0.12)]'
                      : 'bg-black/30 border-white/[0.06] hover:border-white/15'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`px-2 py-0.5 rounded-lg text-[10px] font-mono font-semibold border shrink-0 ${w.badgeBg}`}>
                      {w.name}
                    </span>
                    <span className="text-xs text-zinc-400 truncate">
                      Days {w.start + 1}–{endDay}
                    </span>
                    {isCurrentWeek && (
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-[#FF5B1F] text-white animate-pulse">
                        NOW
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="text-[10px] font-mono text-zinc-500 hidden sm:inline tabular-nums">
                      {weekComps}/{weekTotal}
                    </span>
                    <div className="w-24 h-1.5 bg-white/10 rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${weekPct}%` }}
                        transition={{ duration: 0.65, delay: idx * 0.06, ease: [0.16, 1, 0.3, 1] }}
                        className="h-full rounded-full"
                        style={{
                          backgroundColor: w.color,
                          boxShadow: weekPct > 0 ? `0 0 8px ${w.color}` : 'none',
                        }}
                      />
                    </div>
                    <span className="text-xs font-mono font-bold text-zinc-100 w-9 text-right tabular-nums">
                      {weekPct}%
                    </span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </motion.div>
    </div>
  );
};
