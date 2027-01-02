import React, { useState, useMemo, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus,
  Trash2,
  X,
  Calendar,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  Maximize2,
  Flame,
  Pencil,
  RotateCcw,
} from 'lucide-react';
import { Habit, UserStats } from '../types';
import { getTodayDateString } from '../utils/storage';
import { SectionHeader } from './SectionHeader';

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
  '#ea580c', // Ember
  '#0891b2', // Cyan
  '#e11d48', // Rose
  '#d97706', // Amber
  '#0d9488', // Teal
];

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

interface ThemeTokens {
  rootText: string;
  glassCard: string;
  tableOuter: string;
  stickyHead: string;
  stickyCell: string;
  stickyCellHover: string;
  stickyCellActiveRow: string;
  borderOuter: string;
  borderInner: string;
  headRowBg: string;
  headText: string;
  headingText: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accentText: string;
  accentPill: string;
  neutralPill: string;
  rowHoverBg: string;
  colCrosshairBg: string;
  todayColBg: string;
  todayColHover: string;
  todayHeadBg: string;
  dotIdle: string;
  controlPill: string;
  arrowHover: string;
  popOutBtn: string;
  inputField: string;
  popoverBg: string;
  trackBg: string;
  rowCardIdle: string;
  rowCardBest: string;
  gridLine: string;
  avgLineStroke: string;
  tooltipBg: string;
  deleteHover: string;
  actionHover: string;
}

const LIGHT_TOKENS: ThemeTokens = {
  rootText: 'text-zinc-900',
  glassCard: 'glass-panel border',
  tableOuter: 'glass-panel border',
  stickyHead: 'bg-white/80 backdrop-blur-md',
  stickyCell: 'bg-white/75 backdrop-blur-md',
  stickyCellHover: 'group-hover:bg-white/92',
  stickyCellActiveRow: 'bg-white/90 backdrop-blur-md',
  borderOuter: 'border-black/[0.10]',
  borderInner: 'border-black/[0.06]',
  headRowBg: 'bg-white/35',
  headText: 'text-zinc-600',
  headingText: 'text-zinc-950',
  textPrimary: 'text-zinc-900',
  textSecondary: 'text-zinc-600',
  textMuted: 'text-zinc-500',
  accentText: 'text-[var(--accent-text)]',
  accentPill: 'bg-[rgb(var(--accent-rgb)/0.12)] border border-[rgb(var(--accent-rgb)/0.28)] text-[var(--accent-text)]',
  neutralPill: 'bg-zinc-900/[0.06] border border-zinc-900/10 text-zinc-700',
  rowHoverBg: 'hover:bg-white/45',
  colCrosshairBg: 'bg-zinc-900/[0.035]',
  todayColBg: 'bg-[#FF5B1F]/[0.06]',
  todayColHover: 'hover:bg-[#FF5B1F]/[0.11]',
  todayHeadBg: 'bg-[#FF5B1F]/12 text-[#C2410C] font-bold border-b-2 border-b-[#FF5B1F]',
  dotIdle: 'bg-zinc-900/20 group-hover/cell:bg-zinc-900/55',
  controlPill:
    'bg-white/65 border border-black/[0.08] backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_4px_14px_rgba(15,12,10,0.05)]',
  arrowHover: 'text-zinc-600 hover:text-zinc-950 hover:bg-white/90',
  popOutBtn:
    'bg-white/65 hover:bg-white/90 border border-black/[0.08] hover:border-[#FF5B1F]/40 text-zinc-800 hover:text-zinc-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_4px_14px_rgba(15,12,10,0.05)] hover:shadow-[0_6px_18px_rgb(var(--accent-rgb)/0.14)]',
  inputField:
    'bg-white/75 border border-zinc-300/80 focus:border-[#FF5B1F] focus:bg-white text-zinc-900 placeholder:text-zinc-400',
  popoverBg: 'bg-white/95 backdrop-blur-xl border border-zinc-200 shadow-2xl',
  trackBg: 'bg-zinc-900/[0.08]',
  rowCardIdle: 'bg-white/45 border border-black/[0.06] hover:border-black/[0.14]',
  rowCardBest: 'bg-[#FF5B1F]/[0.08] border border-[#FF5B1F]/30 shadow-[0_4px_16px_rgba(255,91,31,0.08)]',
  gridLine: 'rgba(24,24,27,0.10)',
  avgLineStroke: 'rgb(var(--accent-rgb) / 0.48)',
  tooltipBg:
    'bg-white/92 text-zinc-900 border border-black/[0.10] shadow-[0_10px_28px_rgba(15,12,10,0.12)]',
  deleteHover: 'hover:text-rose-600 hover:bg-rose-500/10',
  actionHover: 'hover:text-zinc-900 hover:bg-black/[0.06]',
};

const DARK_TOKENS: ThemeTokens = {
  rootText: 'text-white',
  glassCard: 'glass-panel border',
  tableOuter: 'glass-panel border',
  stickyHead: 'bg-[#0e0e10]/90',
  stickyCell: 'bg-[#0e0e10]/90',
  stickyCellHover: 'group-hover:bg-[#17171a]/95',
  stickyCellActiveRow: 'bg-[#17171a]/95',
  borderOuter: 'border-white/[0.12]',
  borderInner: 'border-white/[0.07]',
  headRowBg: 'bg-white/[0.02]',
  headText: 'text-zinc-400',
  headingText: 'text-white',
  textPrimary: 'text-zinc-100',
  textSecondary: 'text-zinc-400',
  textMuted: 'text-zinc-500',
  accentText: 'text-[var(--accent-text)]',
  accentPill: 'bg-[rgb(var(--accent-rgb)/0.15)] border border-[rgb(var(--accent-rgb)/0.32)] text-[var(--accent-text)]',
  neutralPill: 'bg-white/[0.05] border border-white/[0.10] text-zinc-300',
  rowHoverBg: 'hover:bg-white/[0.03]',
  colCrosshairBg: 'bg-white/[0.03]',
  todayColBg: 'bg-[#FF5B1F]/[0.07]',
  todayColHover: 'hover:bg-[#FF5B1F]/[0.13]',
  todayHeadBg: 'bg-[#FF5B1F]/15 text-[#FF8A5B] font-bold border-b-2 border-b-[#FF5B1F]',
  dotIdle: 'bg-white/20 group-hover/cell:bg-white/60',
  controlPill:
    'bg-white/[0.05] border border-white/[0.10] backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]',
  arrowHover: 'text-zinc-400 hover:text-white hover:bg-white/10',
  popOutBtn:
    'bg-white/[0.05] hover:bg-white/[0.10] border border-white/[0.12] hover:border-[#FF5B1F]/45 text-zinc-200 hover:text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] hover:shadow-[0_6px_20px_rgb(var(--accent-rgb)/0.18)]',
  inputField:
    'bg-white/[0.05] border border-white/12 focus:border-[#FF5B1F]/65 focus:bg-white/[0.09] text-white placeholder:text-zinc-500',
  popoverBg: 'bg-[#171311]/95 backdrop-blur-2xl border border-white/15 shadow-2xl',
  trackBg: 'bg-white/[0.09]',
  rowCardIdle: 'bg-black/25 border border-white/[0.07] hover:border-white/[0.16]',
  rowCardBest: 'bg-[#FF5B1F]/[0.09] border border-[#FF5B1F]/35 shadow-[0_0_18px_rgba(255,91,31,0.12)]',
  gridLine: 'rgba(255,255,255,0.09)',
  avgLineStroke: 'rgb(var(--accent-rgb) / 0.52)',
  tooltipBg:
    'bg-[#171311]/92 text-zinc-100 border border-white/[0.14] shadow-[0_12px_32px_rgba(0,0,0,0.48)]',
  deleteHover: 'hover:text-rose-400 hover:bg-rose-500/12',
  actionHover: 'hover:text-white hover:bg-white/10',
};

const AnimatedCheckTick: React.FC<{ color: string; isLight: boolean }> = ({ color, isLight }) => (
  <motion.svg
    viewBox="0 0 24 24"
    fill="none"
    className="w-[18px] h-[18px] overflow-visible"
    initial={{ scale: 0.72 }}
    animate={{ scale: [0.72, 1.18, 1] }}
    transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
    style={{ filter: isLight ? 'none' : `drop-shadow(0 0 6px ${color}66)` }}
    aria-hidden="true"
  >
    <motion.path
      d="M4.5 12.5L9.5 17.5L19.5 6.5"
      stroke={color}
      strokeWidth={3.1}
      strokeLinecap="round"
      strokeLinejoin="round"
      initial={{ pathLength: 0, opacity: 0.4 }}
      animate={{ pathLength: 1, opacity: 1 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
    />
  </motion.svg>
);

const generateSmoothPath = (pts: { x: number; y: number }[]) => {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x},${pts[0].y}`;
  let d = `M ${pts[0].x},${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const current = pts[i];
    const next = pts[i + 1];
    const cp1x = current.x + (next.x - current.x) * 0.28;
    const cp1y = current.y;
    const cp2x = current.x + (next.x - current.x) * 0.72;
    const cp2y = next.y;
    d += ` C ${cp1x},${cp1y} ${cp2x},${cp2y} ${next.x},${next.y}`;
  }
  return d;
};

const HabitTrackerComponent: React.FC<HabitTrackerProps> = ({
  stats,
  onUpdateHabits,
  onToggleHabitWidget,
  isBlackText,
}) => {
  const isLight =
    isBlackText !== undefined
      ? isBlackText
      : typeof window !== 'undefined' &&
        (localStorage.getItem('zenith_text_color_mode') === 'black' ||
          document.body.classList.contains('black-text-mode') ||
          document.querySelector('.black-text-mode') !== null);

  const t = isLight ? LIGHT_TOKENS : DARK_TOKENS;

  const currentDate = new Date();
  const [selectedMonth, setSelectedMonth] = useState(currentDate.getMonth());
  const [selectedYear, setSelectedYear] = useState(currentDate.getFullYear());
  const [colorPickerId, setColorPickerId] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingHabitId, setEditingHabitId] = useState<string | null>(null);
  const [habitNameInput, setHabitNameInput] = useState('');
  const [habitGoalInput, setHabitGoalInput] = useState(25);
  const [habitColorInput, setHabitColorInput] = useState(PRESET_COLORS[0]);
  const [hoveredCell, setHoveredCell] = useState<{ habitId: string; day: number } | null>(null);
  const [hoveredChartDay, setHoveredChartDay] = useState<number | null>(null);
  const [hoveredWeek, setHoveredWeek] = useState<string | null>(null);
  const [deletedUndo, setDeletedUndo] = useState<{ habit: Habit; index: number } | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current !== null) window.clearTimeout(undoTimerRef.current);
    };
  }, []);

  const daysInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
  const habits = stats.habits || [];
  const todayStr = getTodayDateString();
  const monthPrefix = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}`;

  const isSelectedCurrentMonth =
    selectedYear === currentDate.getFullYear() && selectedMonth === currentDate.getMonth();
  const todayDayNum = currentDate.getDate();

  const handlePrevMonth = () => {
    if (selectedMonth === 0) {
      setSelectedMonth(11);
      setSelectedYear((y) => y - 1);
    } else {
      setSelectedMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonth === 11) {
      setSelectedMonth(0);
      setSelectedYear((y) => y + 1);
    } else {
      setSelectedMonth((m) => m + 1);
    }
  };

  const handleResetToCurrentMonth = () => {
    setSelectedMonth(currentDate.getMonth());
    setSelectedYear(currentDate.getFullYear());
  };

  const dailyCompletions = useMemo(() => {
    return Array.from({ length: daysInMonth }, (_, i) => {
      const dateStr = `${monthPrefix}-${String(i + 1).padStart(2, '0')}`;
      return habits.filter((h) => h.records?.[dateStr]).length;
    });
  }, [daysInMonth, monthPrefix, habits]);

  const totalHabitsCount = habits.length || 1;
  const dailyPercentages = useMemo(
    () => dailyCompletions.map((c) => (habits.length > 0 ? (c / totalHabitsCount) * 100 : 0)),
    [dailyCompletions, habits.length, totalHabitsCount]
  );

  const todayHabitsCompletedCount = useMemo(
    () => habits.filter((h) => h.records?.[todayStr]).length,
    [habits, todayStr]
  );

  const todayCompletionPercentage =
    habits.length === 0 ? 0 : Math.round((todayHabitsCompletedCount / habits.length) * 100);

  const monthAvgConsistency = useMemo(() => {
    if (habits.length === 0) return 0;
    const totalPossible = daysInMonth * habits.length;
    const totalDone = dailyCompletions.reduce((sum, c) => sum + c, 0);
    return Math.min(100, Math.round((totalDone / totalPossible) * 100));
  }, [habits.length, daysInMonth, dailyCompletions]);

  const peakDayPct = useMemo(() => Math.round(Math.max(0, ...dailyPercentages)), [dailyPercentages]);
  const activeDaysCount = useMemo(() => dailyCompletions.filter((c) => c > 0).length, [dailyCompletions]);

  // Keep vertical padding inside viewBox so 0% and 100% strokes never clip
  const CHART_TOP = 6;
  const CHART_BOTTOM = 94;
  const toY = (pct: number) =>
    CHART_BOTTOM - (Math.min(100, Math.max(0, pct)) / 100) * (CHART_BOTTOM - CHART_TOP);

  const points = useMemo(
    () =>
      dailyPercentages.map((pct, i) => ({
        x: daysInMonth > 1 ? (i / (daysInMonth - 1)) * 100 : 50,
        y: toY(pct),
      })),
    [dailyPercentages, daysInMonth]
  );

  const linePath = useMemo(() => generateSmoothPath(points), [points]);
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x},${CHART_BOTTOM} L ${points[0].x},${CHART_BOTTOM} Z`
      : '';

  const avgY = toY(monthAvgConsistency);
  const todayX = daysInMonth > 1 ? ((todayDayNum - 1) / (daysInMonth - 1)) * 100 : 50;
  const activeChartIdx =
    hoveredChartDay !== null
      ? hoveredChartDay
      : isSelectedCurrentMonth && todayDayNum <= daysInMonth
        ? todayDayNum - 1
        : null;

  const axisDays = useMemo(() => {
    const candidates = [1, 5, 10, 15, 20, 25, daysInMonth];
    return Array.from(new Set(candidates.filter((d) => d <= daysInMonth))).sort((a, b) => a - b);
  }, [daysInMonth]);

  const weeksData = useMemo(() => {
    const raw = [
      { name: 'Week 1', start: 0, end: 7 },
      { name: 'Week 2', start: 7, end: 14 },
      { name: 'Week 3', start: 14, end: 21 },
      { name: 'Week 4', start: 21, end: 28 },
      { name: 'Week 5', start: 28, end: daysInMonth },
    ]
      .filter((w) => w.start < daysInMonth)
      .map((w) => {
        const endDay = Math.min(w.end, daysInMonth);
        const dayCount = Math.max(1, endDay - w.start);
        const slice = dailyCompletions.slice(w.start, endDay);
        const dayDots = slice.map((c, idx) => ({
          day: w.start + idx + 1,
          done: c,
          ratio: habits.length > 0 ? c / totalHabitsCount : 0,
        }));
        const done = slice.reduce((a, b) => a + b, 0);
        const total = dayCount * totalHabitsCount;
        const pct = habits.length === 0 || total === 0 ? 0 : Math.round((done / total) * 100);
        const avgPerDay = (done / dayCount).toFixed(1).replace(/\.0$/, '');
        const avgPctPerDay = Math.round(pct);
        const isCurrentWeek =
          isSelectedCurrentMonth && todayDayNum > w.start && todayDayNum <= endDay;
        return { ...w, endDay, dayDots, done, total, pct, avgPerDay, avgPctPerDay, isCurrentWeek };
      });

    const maxPct = Math.max(0, ...raw.map((w) => w.pct));
    const bestWeekName = maxPct > 0 ? raw.find((w) => w.pct === maxPct)?.name ?? null : null;
    return { rows: raw, bestWeekName };
  }, [daysInMonth, dailyCompletions, totalHabitsCount, habits.length, isSelectedCurrentMonth, todayDayNum]);

  const toggleDay = (habitId: string, day: number) => {
    const dateStr = `${monthPrefix}-${String(day).padStart(2, '0')}`;
    const updated = habits.map((h) => {
      if (h.id !== habitId) return h;
      const nextRecords = { ...(h.records || {}) };
      nextRecords[dateStr] = !nextRecords[dateStr];
      return { ...h, records: nextRecords };
    });
    onUpdateHabits(updated);
  };

  const updateHabitColor = (habitId: string, color: string) => {
    onUpdateHabits(habits.map((h) => (h.id === habitId ? { ...h, color } : h)));
    setColorPickerId(null);
  };

  const openAddDrawer = () => {
    if (isFormOpen && !editingHabitId) {
      setIsFormOpen(false);
      return;
    }
    setEditingHabitId(null);
    setHabitNameInput('');
    setHabitGoalInput(25);
    setHabitColorInput(PRESET_COLORS[habits.length % PRESET_COLORS.length]);
    setIsFormOpen(true);
  };

  const openEditDrawer = (habit: Habit) => {
    setEditingHabitId(habit.id);
    setHabitNameInput(habit.name);
    setHabitGoalInput(habit.goal || 25);
    setHabitColorInput(habit.color || PRESET_COLORS[0]);
    setIsFormOpen(true);
  };

  const closeFormDrawer = () => {
    setIsFormOpen(false);
    setEditingHabitId(null);
  };

  const handleSubmitHabit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanName = habitNameInput.trim();
    if (!cleanName) return;
    const safeGoal = Math.max(1, Math.min(31, Number(habitGoalInput) || 25));

    if (editingHabitId) {
      onUpdateHabits(
        habits.map((h) =>
          h.id === editingHabitId
            ? { ...h, name: cleanName, goal: safeGoal, color: habitColorInput }
            : h
        )
      );
    } else {
      const newHabit: Habit = {
        id: Math.random().toString(36).slice(2, 11),
        name: cleanName,
        goal: safeGoal,
        color: habitColorInput,
        records: {},
      };
      onUpdateHabits([...habits, newHabit]);
    }
    closeFormDrawer();
  };

  const handleDeleteHabit = (habit: Habit) => {
    const idx = habits.findIndex((h) => h.id === habit.id);
    if (idx === -1) return;
    onUpdateHabits(habits.filter((h) => h.id !== habit.id));
    if (editingHabitId === habit.id) closeFormDrawer();
    setDeletedUndo({ habit, index: idx });
    if (undoTimerRef.current !== null) window.clearTimeout(undoTimerRef.current);
    undoTimerRef.current = window.setTimeout(() => setDeletedUndo(null), 5000);
  };

  const handleUndoDelete = () => {
    if (!deletedUndo) return;
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    const next = [...habits];
    next.splice(Math.min(deletedUndo.index, next.length), 0, deletedUndo.habit);
    onUpdateHabits(next);
    setDeletedUndo(null);
  };

  const gradientId = isLight ? 'habitMomentumGradLight' : 'habitMomentumGradDark';

  return (
    <div
      className={`preserve-case-scope w-full h-full overflow-y-auto no-scrollbar scroll-smooth px-3.5 sm:px-5 pt-3 pb-24 space-y-5 font-sans bg-transparent ${t.rootText}`}
    >
      {/* UNIFIED SECTION HEADER */}
      <SectionHeader
        title="Habit Matrix"
        badge="Tracker"
        subtitle="Active habit consistency tracker"
        isLight={isLight}
        actions={
          <div className="flex flex-wrap items-center gap-2.5 font-sans preserve-case-scope">
            {/* Month Switcher Pill */}
            <div className={`flex items-center h-10 gap-0.5 px-1.5 rounded-full ${t.controlPill}`}>
              <motion.button
                type="button"
                whileHover={{ scale: 1.08 }}
                whileTap={{ scale: 0.9 }}
                transition={{ type: 'spring', stiffness: 450, damping: 24 }}
                onClick={handlePrevMonth}
                className={`w-7 h-7 flex items-center justify-center rounded-full transition-colors cursor-pointer ${t.arrowHover}`}
                title="Previous Month"
                aria-label="Previous Month"
              >
                <ChevronLeft size={14} />
              </motion.button>

              <button
                type="button"
                onClick={handleResetToCurrentMonth}
                className={`px-2.5 h-7 min-w-[126px] text-[12px] font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap overflow-hidden ${t.textPrimary} hover:text-[#FF5B1F]`}
                title="Jump to current month"
              >
                <Calendar size={13} className="text-[#FF5B1F] shrink-0" />
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={`${selectedYear}-${selectedMonth}`}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="normal-case tracking-[-0.01em]"
                  >
                    {MONTHS[selectedMonth]} {selectedYear}
                  </motion.span>
                </AnimatePresence>
              </button>

              <motion.button
                type="button"
                whileHover={{ scale: 1.08 }}
                whileTap={{ scale: 0.9 }}
                transition={{ type: 'spring', stiffness: 450, damping: 24 }}
                onClick={handleNextMonth}
                className={`w-7 h-7 flex items-center justify-center rounded-full transition-colors cursor-pointer ${t.arrowHover}`}
                title="Next Month"
                aria-label="Next Month"
              >
                <ChevronRight size={14} />
              </motion.button>
            </div>

            {/* Hero Add Habit CTA */}
            <motion.button
              type="button"
              onClick={openAddDrawer}
              whileHover={{ y: -1, scale: 1.02 }}
              whileTap={{ scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 420, damping: 22 }}
              className={`group relative h-10 px-4 rounded-full text-[12px] font-bold tracking-[0.01em] text-white flex items-center gap-2 overflow-hidden cursor-pointer whitespace-nowrap transition-shadow ${
                isFormOpen && !editingHabitId
                  ? isLight
                    ? 'bg-zinc-900 shadow-[0_6px_18px_rgba(15,12,10,0.22)]'
                    : 'bg-zinc-800 border border-white/15 shadow-[0_6px_18px_rgba(0,0,0,0.4)]'
                  : 'bg-gradient-to-b from-[#FF6E38] to-[#FF5B1F] shadow-[inset_0_1px_0_rgba(255,255,255,0.32),0_6px_20px_rgba(255,91,31,0.36)] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.38),0_10px_26px_rgba(255,91,31,0.48)]'
              }`}
              aria-expanded={isFormOpen && !editingHabitId}
            >
              {!(isFormOpen && !editingHabitId) && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 ease-out bg-gradient-to-r from-transparent via-white/25 to-transparent"
                />
              )}
              <motion.span
                animate={{ rotate: isFormOpen && !editingHabitId ? 45 : 0 }}
                transition={{ type: 'spring', stiffness: 460, damping: 22 }}
                className="relative z-10 flex items-center justify-center"
              >
                <Plus size={15} strokeWidth={2.5} />
              </motion.span>
              <span className="relative z-10">
                {isFormOpen && !editingHabitId ? 'Close' : 'Add Habit'}
              </span>
            </motion.button>

            {/* Pop Out Widget Button */}
            {onToggleHabitWidget && (
              <motion.button
                type="button"
                onClick={onToggleHabitWidget}
                whileHover={{ y: -1, scale: 1.02 }}
                whileTap={{ scale: 0.95 }}
                transition={{ type: 'spring', stiffness: 420, damping: 22 }}
                className={`group relative h-10 px-4 rounded-full text-[12px] font-semibold flex items-center gap-2 backdrop-blur-xl transition-all cursor-pointer whitespace-nowrap ${t.popOutBtn}`}
                title="Pop out desktop widget"
              >
                <Maximize2
                  size={13}
                  className={`transition-transform duration-200 group-hover:translate-x-[1px] group-hover:-translate-y-[1px] group-hover:scale-110 group-hover:text-[#FF5B1F] ${t.textSecondary}`}
                />
                <span className="hidden sm:inline">Pop Out</span>
              </motion.button>
            )}
          </div>
        }
      />

      {/* ADD / EDIT HABIT DRAWER */}
      <AnimatePresence>
        {isFormOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden shrink-0"
          >
            <form
              onSubmit={handleSubmitHabit}
              className={`${t.glassCard} rounded-3xl p-6 flex flex-col md:flex-row items-end gap-6 font-sans`}
            >
              <div className="flex-1 space-y-4 w-full">
                <div className="flex items-center justify-between">
                  <h3 className={`text-xs font-bold uppercase tracking-wider flex items-center gap-2 ${t.textPrimary}`}>
                    {editingHabitId ? (
                      <>
                        <Pencil size={14} className="text-[#FF5B1F]" /> Edit Habit
                      </>
                    ) : (
                      <>
                        <Plus size={15} className="text-[#FF5B1F]" /> Add New Habit
                      </>
                    )}
                  </h3>
                  <button
                    type="button"
                    onClick={closeFormDrawer}
                    className={`p-1 rounded-lg transition-colors cursor-pointer ${t.textSecondary} ${t.actionHover}`}
                    aria-label="Close form"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="md:col-span-2">
                    <label className={`text-xs font-medium block mb-1 ${t.textSecondary}`}>
                      Habit Title
                    </label>
                    <input
                      type="text"
                      value={habitNameInput}
                      onChange={(e) => setHabitNameInput(e.target.value)}
                      placeholder="e.g., Read 30 mins, Exercise, Meditate..."
                      className={`w-full backdrop-blur-md px-4 py-2.5 rounded-2xl text-sm outline-none font-medium transition-all ${t.inputField}`}
                      autoFocus
                    />
                  </div>

                  <div>
                    <label className={`text-xs font-medium block mb-1 ${t.textSecondary}`}>
                      Monthly Goal (Days)
                    </label>
                    <input
                      type="number"
                      value={habitGoalInput}
                      onChange={(e) => setHabitGoalInput(Number(e.target.value))}
                      min={1}
                      max={31}
                      className={`w-full backdrop-blur-md px-4 py-2.5 rounded-2xl text-sm outline-none font-mono tabular-nums transition-all ${t.inputField}`}
                    />
                  </div>
                </div>

                <div>
                  <label className={`text-xs font-medium block mb-2 ${t.textSecondary}`}>
                    Tick Color
                  </label>
                  <div className="flex items-center gap-2">
                    {PRESET_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setHabitColorInput(c)}
                        className={`w-6 h-6 rounded-full transition-all cursor-pointer ${
                          habitColorInput === c
                            ? isLight
                              ? 'ring-2 ring-zinc-900 ring-offset-2 scale-110 shadow-md'
                              : 'ring-2 ring-white scale-110 shadow-lg'
                            : 'opacity-70 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: c }}
                        aria-label={`Select color ${c}`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className="w-full md:w-auto px-6 py-3 bg-[#FF5B1F] hover:bg-[#FF7138] active:scale-[0.98] text-white font-bold text-xs uppercase tracking-wider rounded-2xl transition-all shadow-[0_6px_18px_rgba(255,91,31,0.32)] shrink-0 cursor-pointer"
              >
                {editingHabitId ? 'Update Habit' : 'Save Habit'}
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MONTH HEADING (outside border) + SINGLE GLASS BORDERED MATRIX */}
      <section className="w-full shrink-0 preserve-case-scope font-sans space-y-3">
        <div className="flex items-end justify-between gap-4 px-0.5">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${selectedYear}-${selectedMonth}-title`}
              role="heading"
              aria-level={2}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className={`text-[28px] sm:text-[32px] font-bold tracking-[-0.03em] leading-none normal-case select-none ${t.headingText}`}
              style={{ fontFamily: '"Plus Jakarta Sans", "Inter", system-ui, sans-serif' }}
            >
              {MONTHS[selectedMonth]} {selectedYear}
            </motion.div>
          </AnimatePresence>
          <div className={`flex items-center gap-2 text-[11px] font-medium pb-0.5 ${t.textSecondary}`}>
            <span className="w-2 h-2 rounded-full bg-[#FF5B1F] inline-block shadow-[0_0_8px_rgba(255,91,31,0.7)]" />
            <span>Today</span>
          </div>
        </div>

        <div
          className={`w-full overflow-x-auto scrollbar-none rounded-2xl ${t.tableOuter}`}
          onMouseLeave={() => setHoveredCell(null)}
        >
          <table className="w-full text-left border-collapse min-w-[1250px] bg-transparent">
            <thead>
              <tr className={`border-b ${t.borderOuter} ${t.headRowBg}`}>
                <th
                  className={`py-3 px-4 text-[11px] font-semibold uppercase tracking-[0.16em] border-r sticky left-0 z-30 w-[260px] min-w-[260px] max-w-[260px] ${t.headText} ${t.borderOuter} ${t.stickyHead}`}
                >
                  HABIT
                </th>
                {Array.from({ length: daysInMonth }, (_, i) => {
                  const dayNum = i + 1;
                  const dateStr = `${monthPrefix}-${String(dayNum).padStart(2, '0')}`;
                  const isToday = dateStr === todayStr;
                  const isColHovered = hoveredCell?.day === dayNum;
                  return (
                    <th
                      key={dayNum}
                      className={`py-3 px-1 text-center text-[11px] font-medium tabular-nums border-r last:border-r-0 min-w-[32px] w-[32px] transition-colors ${t.borderInner} ${
                        isToday
                          ? t.todayHeadBg
                          : isColHovered
                            ? `${t.colCrosshairBg} ${t.accentText} font-semibold`
                            : t.headText
                      }`}
                    >
                      {dayNum}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {habits.length > 0 ? (
                habits.map((habit) => {
                  let monthCompletedDays = 0;
                  for (let d = 1; d <= daysInMonth; d++) {
                    if (habit.records?.[`${monthPrefix}-${String(d).padStart(2, '0')}`]) {
                      monthCompletedDays++;
                    }
                  }
                  const isRowHovered = hoveredCell?.habitId === habit.id;

                  return (
                    <tr
                      key={habit.id}
                      className={`group border-b last:border-b-0 transition-colors ${t.borderInner} ${
                        isRowHovered ? t.colCrosshairBg : t.rowHoverBg
                      }`}
                    >
                      {/* STICKY HABIT TITLE COL */}
                      <td
                        className={`py-3 px-4 border-r sticky left-0 z-30 w-[260px] min-w-[260px] max-w-[260px] transition-colors ${t.borderOuter} ${
                          isRowHovered ? t.stickyCellActiveRow : `${t.stickyCell} ${t.stickyCellHover}`
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 flex-1 min-w-0">
                            {/* Color dot & popover picker */}
                            <div className="relative shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setColorPickerId(colorPickerId === habit.id ? null : habit.id)
                                }
                                className="w-2.5 h-2.5 rounded-full transition-transform hover:scale-125 cursor-pointer block"
                                style={{ backgroundColor: habit.color }}
                                title="Change color"
                                aria-label={`Change color for ${habit.name}`}
                              />
                              {colorPickerId === habit.id && (
                                <div
                                  className={`absolute left-full top-1/2 -translate-y-1/2 ml-3 z-[100] p-2.5 rounded-2xl grid grid-cols-4 gap-1.5 min-w-[132px] ${t.popoverBg}`}
                                >
                                  {PRESET_COLORS.map((c) => (
                                    <button
                                      key={c}
                                      type="button"
                                      onClick={() => updateHabitColor(habit.id, c)}
                                      className="w-5 h-5 rounded-full hover:scale-110 transition-transform cursor-pointer"
                                      style={{ backgroundColor: c }}
                                      aria-label={`Set color ${c}`}
                                    />
                                  ))}
                                </div>
                              )}
                            </div>

                            <div className="min-w-0 flex-1 flex items-center justify-between gap-2">
                              <span
                                className={`text-sm font-semibold truncate normal-case ${t.textPrimary}`}
                              >
                                {habit.name}
                              </span>
                              <span
                                className={`text-xs font-mono shrink-0 tabular-nums ${t.textSecondary}`}
                              >
                                {monthCompletedDays}/{habit.goal || 25}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditDrawer(habit)}
                              className={`p-1 rounded-lg transition-all cursor-pointer ${t.textMuted} ${t.actionHover}`}
                              title="Edit habit"
                              aria-label={`Edit ${habit.name}`}
                            >
                              <Pencil size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                (window as any).electronAPI?.toggleHabitWidget?.(habit.id)
                              }
                              className={`p-1 rounded-lg transition-all cursor-pointer ${t.textMuted} ${t.actionHover}`}
                              title="Toggle floating widget on desktop"
                              aria-label={`Pop out ${habit.name}`}
                            >
                              <Maximize2 size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteHabit(habit)}
                              className={`p-1 rounded-lg transition-all cursor-pointer ${t.textMuted} ${t.deleteHover}`}
                              title="Delete habit"
                              aria-label={`Delete ${habit.name}`}
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>
                      </td>

                      {/* BORDERLESS COLORED TICK CELLS */}
                      {Array.from({ length: daysInMonth }, (_, i) => {
                        const day = i + 1;
                        const dateStr = `${monthPrefix}-${String(day).padStart(2, '0')}`;
                        const isCompleted = Boolean(habit.records?.[dateStr]);
                        const isToday = dateStr === todayStr;
                        const isColHovered = hoveredCell?.day === day;
                        const cellTitle = `${habit.name} · ${SHORT_MONTHS[selectedMonth]} ${day} · ${isCompleted ? 'Done' : 'Not done'}`;

                        return (
                          <td
                            key={day}
                            onClick={() => toggleDay(habit.id, day)}
                            onMouseEnter={() => setHoveredCell({ habitId: habit.id, day })}
                            title={cellTitle}
                            className={`p-0 border-r last:border-r-0 text-center cursor-pointer relative group/cell transition-colors ${t.borderInner} ${
                              isToday
                                ? `${t.todayColBg} ${t.todayColHover}`
                                : isColHovered
                                  ? t.colCrosshairBg
                                  : isLight
                                    ? 'hover:bg-white/55'
                                    : 'hover:bg-white/[0.04]'
                            }`}
                          >
                            <motion.div
                              whileTap={{ scale: 0.78 }}
                              transition={{ type: 'spring', stiffness: 520, damping: 20 }}
                              className="w-full h-[44px] flex items-center justify-center"
                            >
                              {isCompleted ? (
                                <AnimatedCheckTick
                                  key={`${habit.id}-${dateStr}-on`}
                                  color={habit.color}
                                  isLight={isLight}
                                />
                              ) : isToday ? (
                                <span className="w-2 h-2 rounded-full bg-[#FF5B1F]/40 ring-2 ring-[#FF5B1F]/25 transition-all duration-150 group-hover/cell:bg-[#FF5B1F] group-hover/cell:scale-125" />
                              ) : (
                                <span
                                  className={`w-1.5 h-1.5 rounded-full transition-all duration-150 group-hover/cell:scale-125 ${t.dotIdle}`}
                                />
                              )}
                            </motion.div>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td
                    colSpan={daysInMonth + 1}
                    className={`p-12 text-center font-medium font-sans ${t.textSecondary}`}
                  >
                    No habits created for this month. Click{' '}
                    <strong className={t.textPrimary}>Add Habit</strong> above to create your first
                    habit.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* ANALYTICS ROW — MOMENTUM TREND & WEEKLY BREAKDOWN */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="w-full shrink-0 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch font-sans"
      >
        {/* MONTHLY HABIT MOMENTUM TREND */}
        <div className={`lg:col-span-7 ${t.glassCard} rounded-3xl p-6 flex flex-col justify-between h-full min-h-[320px]`}>
          <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
            <div>
              <h3 className={`text-sm font-bold uppercase tracking-wider flex items-center gap-2 ${t.headingText}`}>
                <span
                  className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
                  style={{ backgroundColor: 'rgb(var(--accent-rgb) / 0.15)', color: 'var(--accent-text)' }}
                >
                  <TrendingUp size={13} />
                </span>
                Monthly Habit Momentum Trend
              </h3>
              <p className={`text-xs mt-1 tabular-nums ${t.textSecondary}`}>
                {activeChartIdx !== null
                  ? `Day ${activeChartIdx + 1} · ${Math.round(dailyPercentages[activeChartIdx])}% · ${dailyCompletions[activeChartIdx]}/${habits.length} done`
                  : 'Hover any day to inspect completion.'}
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] font-mono font-semibold uppercase tracking-wide tabular-nums">
              <span className={`px-2.5 py-1 rounded-full ${t.accentPill}`}>
                Peak {peakDayPct}%
              </span>
              <span className={`px-2.5 py-1 rounded-full ${t.neutralPill}`}>
                Avg {monthAvgConsistency}%
              </span>
              <span className={`px-2.5 py-1 rounded-full ${t.neutralPill}`}>
                Active {activeDaysCount}d
              </span>
            </div>
          </div>

          <div className="flex gap-3 items-stretch w-full mt-auto">
            {/* Y-Axis Labels */}
            <div className={`flex flex-col justify-between h-48 text-[10px] font-mono py-1 select-none shrink-0 tabular-nums ${t.textMuted}`}>
              <span>100%</span>
              <span>50%</span>
              <span>0%</span>
            </div>

            <div className="flex-1 min-w-0 flex flex-col pr-1">
              <div
                className="relative h-48 w-full cursor-crosshair"
                onMouseLeave={() => setHoveredChartDay(null)}
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const relX = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
                  setHoveredChartDay(Math.round(relX * Math.max(0, daysInMonth - 1)));
                }}
              >
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="absolute inset-0 w-full h-full block overflow-visible"
                >
                  <defs>
                    <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--accent)" stopOpacity={isLight ? '0.28' : '0.40'} />
                      <stop offset="65%" stopColor="var(--accent)" stopOpacity={isLight ? '0.07' : '0.10'} />
                      <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
                    </linearGradient>
                  </defs>

                  {/* Dashed 100% / 50% / 0% gridlines */}
                  <line x1="0" y1={CHART_TOP} x2="100" y2={CHART_TOP} stroke={t.gridLine} strokeWidth="1" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
                  <line x1="0" y1="50" x2="100" y2="50" stroke={t.gridLine} strokeWidth="1" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
                  <line x1="0" y1={CHART_BOTTOM} x2="100" y2={CHART_BOTTOM} stroke={t.gridLine} strokeWidth="1" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />

                  {/* Subtle dashed monthly average reference line */}
                  {monthAvgConsistency > 0 && (
                    <line
                      x1="0"
                      y1={avgY}
                      x2="100"
                      y2={avgY}
                      stroke={t.avgLineStroke}
                      strokeWidth="1.2"
                      strokeDasharray="4 4"
                      vectorEffect="non-scaling-stroke"
                    />
                  )}

                  {/* Today vertical marker */}
                  {isSelectedCurrentMonth && (
                    <line
                      x1={todayX}
                      y1={CHART_TOP}
                      x2={todayX}
                      y2={CHART_BOTTOM}
                      stroke="rgb(var(--accent-rgb) / 0.38)"
                      strokeWidth="1"
                      strokeDasharray="2 3"
                      vectorEffect="non-scaling-stroke"
                    />
                  )}

                  {/* Hover crosshair */}
                  {hoveredChartDay !== null && points[hoveredChartDay] && (
                    <line
                      x1={points[hoveredChartDay].x}
                      y1={CHART_TOP}
                      x2={points[hoveredChartDay].x}
                      y2={CHART_BOTTOM}
                      stroke="rgb(var(--accent-rgb) / 0.65)"
                      strokeWidth="1.2"
                      vectorEffect="non-scaling-stroke"
                    />
                  )}

                  {areaPath && (
                    <motion.path
                      d={areaPath}
                      fill={`url(#${gradientId})`}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.45 }}
                    />
                  )}
                  {linePath && (
                    <path
                      d={linePath}
                      fill="none"
                      stroke="var(--accent)"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                      style={{
                        filter: isLight ? 'none' : 'drop-shadow(0 0 6px rgb(var(--accent-rgb) / 0.45))',
                      }}
                    />
                  )}
                </svg>

                {/* Monthly average label */}
                {monthAvgConsistency > 0 && (
                  <span
                    className={`pointer-events-none absolute right-0 -translate-y-full -mt-1 px-1.5 py-0.5 rounded text-[9px] font-mono font-semibold tabular-nums ${t.accentText} ${
                      isLight ? 'bg-white/80' : 'bg-[#120F0D]/80'
                    }`}
                    style={{ top: `${avgY}%` }}
                  >
                    avg {monthAvgConsistency}%
                  </span>
                )}

                {/* Subtle empty-state overlay when no habit completions exist for this month */}
                {activeDaysCount === 0 && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <span className={`px-3 py-1.5 rounded-full text-[11px] font-medium backdrop-blur-md ${t.neutralPill}`}>
                      Complete a habit today to start your momentum curve
                    </span>
                  </div>
                )}

                {/* Active glowing dot on hovered day or today */}
                {points.map((pt, i) => {
                  const isActivePt = activeChartIdx === i;
                  if (dailyPercentages[i] <= 0 && !isActivePt) return null;
                  return (
                    <span
                      key={i}
                      className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 bg-white transition-all duration-150 ${
                        isActivePt
                          ? 'w-3.5 h-3.5 z-20'
                          : 'w-2 h-2 z-10 opacity-85'
                      }`}
                      style={{
                        left: `${pt.x}%`,
                        top: `${pt.y}%`,
                        borderColor: 'var(--accent)',
                        boxShadow: isActivePt
                          ? '0 0 0 5px rgb(var(--accent-rgb) / 0.22), 0 0 12px var(--accent-glow)'
                          : undefined,
                      }}
                    />
                  );
                })}

                {/* Floating glass tooltip */}
                {hoveredChartDay !== null && points[hoveredChartDay] && (
                  <div
                    className={`pointer-events-none absolute z-30 -top-2 -translate-y-full px-2.5 py-1.5 rounded-xl backdrop-blur-xl text-[10px] font-mono font-semibold whitespace-nowrap tabular-nums ${t.tooltipBg} ${
                      points[hoveredChartDay].x > 74
                        ? '-translate-x-full'
                        : points[hoveredChartDay].x < 26
                          ? 'translate-x-0'
                          : '-translate-x-1/2'
                    }`}
                    style={{ left: `${points[hoveredChartDay].x}%` }}
                  >
                    Day {hoveredChartDay + 1} · {Math.round(dailyPercentages[hoveredChartDay])}% ·{' '}
                    {dailyCompletions[hoveredChartDay]}/{habits.length} done
                  </div>
                )}
              </div>

              {/* X-axis day numbers */}
              <div className={`relative h-5 mt-2 text-[10px] font-mono select-none tabular-nums ${t.textMuted}`}>
                {axisDays.map((day, idx) => {
                  const leftPct = daysInMonth > 1 ? ((day - 1) / (daysInMonth - 1)) * 100 : 50;
                  const alignClass =
                    idx === 0
                      ? 'translate-x-0'
                      : idx === axisDays.length - 1
                        ? '-translate-x-full'
                        : '-translate-x-1/2';
                  return (
                    <span
                      key={day}
                      className={`absolute top-0 ${alignClass}`}
                      style={{ left: `${leftPct}%` }}
                    >
                      {day}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* WEEKLY BREAKDOWN */}
        <div className={`lg:col-span-5 ${t.glassCard} rounded-3xl p-6 flex flex-col justify-between h-full min-h-[320px]`}>
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className={`text-sm font-bold uppercase tracking-wider flex items-center gap-2 ${t.headingText}`}>
              <span
                className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'rgb(var(--accent-rgb) / 0.15)', color: 'var(--accent-text)' }}
              >
                <Calendar size={13} />
              </span>
              Weekly Breakdown
            </h3>
            <span className={`text-[10px] font-mono uppercase tabular-nums ${t.textSecondary}`}>
              {weeksData.rows.length} weeks
            </span>
          </div>

          <div className="flex flex-col gap-2.5 flex-1 justify-center">
            {weeksData.rows.map((w, idx) => {
              const isBest = weeksData.bestWeekName === w.name;
              const isHovered = hoveredWeek === w.name;
              return (
                <motion.div
                  key={w.name}
                  onMouseEnter={() => setHoveredWeek(w.name)}
                  onMouseLeave={() => setHoveredWeek(null)}
                  whileHover={{ x: 3 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                  className={`px-3.5 py-3 rounded-2xl transition-colors flex flex-col gap-2 ${
                    isBest ? t.rowCardBest : t.rowCardIdle
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`text-xs font-bold tracking-tight shrink-0 ${
                          isBest ? t.accentText : t.textPrimary
                        }`}
                      >
                        {w.name}
                      </span>
                      <span className={`text-[11px] font-mono truncate tabular-nums ${t.textSecondary}`}>
                        {isHovered
                          ? `avg ${w.avgPerDay}/day · ${w.avgPctPerDay}%`
                          : `Days ${w.start + 1}–${w.endDay}`}
                      </span>
                      {isBest && (
                        <span
                          className="px-1.5 py-0.5 rounded-md text-[9px] font-mono font-bold uppercase tracking-wider shrink-0"
                          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-on)' }}
                        >
                          Best
                        </span>
                      )}
                      {w.isCurrentWeek && !isBest && (
                        <span className={`px-1.5 py-0.5 rounded-md text-[9px] font-mono font-semibold uppercase tracking-wider shrink-0 ${t.accentPill}`}>
                          Now
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0 tabular-nums font-mono">
                      {/* Compact 7-dot mini daily strip */}
                      <div className="hidden sm:flex items-center gap-1" aria-hidden="true">
                        {w.dayDots.map((d) => (
                          <span
                            key={d.day}
                            title={`Day ${d.day}: ${d.done}/${habits.length}`}
                            className="w-1.5 h-1.5 rounded-full transition-colors"
                            style={{
                              backgroundColor: d.done > 0 ? 'var(--accent)' : undefined,
                              opacity: d.done > 0 ? (d.ratio >= 0.75 ? 1 : 0.52) : undefined,
                            }}
                          >
                            {d.done === 0 && (
                              <span
                                className={`block w-full h-full rounded-full ${
                                  isLight ? 'bg-zinc-900/15' : 'bg-white/15'
                                }`}
                              />
                            )}
                          </span>
                        ))}
                      </div>
                      <span className={`text-[11px] ${t.textMuted}`}>
                        {w.done}/{w.total}
                      </span>
                      <span className={`text-xs font-bold w-9 text-right ${t.headingText}`}>
                        {w.pct}%
                      </span>
                    </div>
                  </div>

                  {/* Thicker rounded animated progress track */}
                  <div className={`w-full h-2.5 rounded-full overflow-hidden ${t.trackBg}`}>
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${w.pct}%` }}
                      transition={{
                        type: 'spring',
                        stiffness: 180,
                        damping: 24,
                        delay: idx * 0.05,
                      }}
                      className="h-full rounded-full"
                      style={{
                        backgroundImage: 'linear-gradient(90deg, var(--accent), var(--accent-soft))',
                        boxShadow:
                          w.pct > 0 && !isLight ? '0 0 10px var(--accent-glow)' : 'none',
                      }}
                    />
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </motion.div>

      {/* UNIFIED 4 KPI CARDS (BELOW ANALYTICS) */}
      <div className="w-full shrink-0 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 font-sans">
        <div className={`${t.glassCard} rounded-3xl p-5 flex items-center justify-between transition-colors`}>
          <div>
            <span className={`text-xs font-medium block mb-1 ${t.textSecondary}`}>
              Today's Progress
            </span>
            <div className="flex items-baseline gap-2">
              <span className={`text-2xl font-bold font-mono tabular-nums ${t.headingText}`}>
                {todayHabitsCompletedCount}
              </span>
              <span className={`text-xs ${t.textSecondary}`}>/ {habits.length} Done</span>
            </div>
          </div>
          <div className={`w-11 h-11 rounded-2xl flex items-center justify-center font-mono font-bold text-xs tabular-nums ${t.accentPill}`}>
            {todayCompletionPercentage}%
          </div>
        </div>

        <div className={`${t.glassCard} rounded-3xl p-5 flex items-center justify-between transition-colors`}>
          <div>
            <span className={`text-xs font-medium block mb-1 ${t.textSecondary}`}>
              Monthly Consistency
            </span>
            <div className="flex items-baseline gap-2">
              <span className={`text-2xl font-bold font-mono tabular-nums ${t.headingText}`}>
                {monthAvgConsistency}%
              </span>
              <span className={`text-xs font-medium ${t.accentText}`}>Avg</span>
            </div>
          </div>
          <div className={`w-11 h-11 rounded-2xl flex items-center justify-center ${t.accentPill}`}>
            <TrendingUp size={18} style={{ color: 'var(--accent-text)' }} />
          </div>
        </div>

        <div className={`${t.glassCard} rounded-3xl p-5 flex items-center justify-between transition-colors`}>
          <div>
            <span className={`text-xs font-medium block mb-1 ${t.textSecondary}`}>
              Active Habits
            </span>
            <div className="flex items-baseline gap-2">
              <span className={`text-2xl font-bold font-mono tabular-nums ${t.headingText}`}>
                {habits.length}
              </span>
              <span className={`text-xs ${t.textSecondary}`}>Tracked</span>
            </div>
          </div>
          <div className={`w-11 h-11 rounded-2xl flex items-center justify-center font-mono font-bold text-xs tabular-nums ${t.neutralPill}`}>
            {habits.length}
          </div>
        </div>

        <div className={`${t.glassCard} rounded-3xl p-5 flex items-center justify-between transition-colors`}>
          <div>
            <span className={`text-xs font-medium block mb-1 ${t.textSecondary}`}>Status</span>
            <div className="flex items-baseline gap-2">
              <span className={`text-2xl font-bold font-mono ${t.headingText}`}>
                {monthAvgConsistency >= 80
                  ? 'Master'
                  : monthAvgConsistency >= 50
                    ? 'Steady'
                    : 'Building'}
              </span>
            </div>
          </div>
          <div className={`w-11 h-11 rounded-2xl flex items-center justify-center ${t.accentPill}`}>
            <Flame size={18} style={{ color: 'var(--accent-text)' }} />
          </div>
        </div>
      </div>

      {/* UNDO DELETE TOAST */}
      <AnimatePresence>
        {deletedUndo && (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-[120] px-4 py-2.5 rounded-full flex items-center gap-3 font-sans text-xs font-semibold backdrop-blur-xl ${t.tooltipBg}`}
          >
            <span>Deleted "{deletedUndo.habit.name}"</span>
            <button
              type="button"
              onClick={handleUndoDelete}
              className="px-2.5 py-1 rounded-full bg-[#FF5B1F] hover:bg-[#FF7138] text-white font-bold flex items-center gap-1 cursor-pointer transition-colors"
            >
              <RotateCcw size={12} />
              Undo
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export const HabitTracker = React.memo(HabitTrackerComponent);
export default HabitTracker;
