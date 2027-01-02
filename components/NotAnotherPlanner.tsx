import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart3,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Flame,
  ListTodo,
  Plus,
  Settings2,
  Target,
  Trash2,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { Task, UserStats } from '../types';
import { getLocalDateString } from '../utils/storage';
import {
  ProtocolHistoryEntry,
  buildProtocolHistorySnapshot,
  pruneProtocolHistory,
} from '../utils/firebase';
import { getFinishedObjectives, getPendingObjectives } from '../utils/objectives';
import { format12h, formatCompact12h } from './Time12hPicker';
import { PlannerEntryModal, type PlannerEntryMode, type PlannerEntrySubmitPayload } from './PlannerEntryModal';

interface NotAnotherPlannerProps {
  stats?: UserStats;
  onToggleTask?: (id: string) => void;
  onAddTask?: (task: Omit<Task, 'id' | 'totalTimeSpent' | 'completed'>) => void;
  onStartFocus?: (item?: { id: string; title: string; meta?: string }) => void;
  onStreakChange?: (delta: 1 | -1) => void;
  onReconfigureLifeWheel?: () => void;
  isBlackText?: boolean;
}

const STREAK_DAYS_STORAGE_KEY = 'zenith_streak_days_v1';

const readStreakDaysMap = (): Record<string, boolean> => {
  try {
    return JSON.parse(localStorage.getItem(STREAK_DAYS_STORAGE_KEY) || '{}') || {};
  } catch {
    return {};
  }
};

const formatFocusDuration = (seconds: number): string => {
  const totalMins = Math.round(Math.max(0, seconds) / 60);
  if (totalMins === 0) return '0m';
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
};

type DayPart = 'MORNING' | 'AFTERNOON' | 'EVENING';

interface PlanItem {
  id: string;
  time: string;
  title: string;
  meta: string;
  period: DayPart;
  done: boolean;
  isObjective?: boolean;
  isRepeating?: boolean;
}

interface TopItem {
  id: string;
  title: string;
  done: boolean;
}

interface HabitItem {
  id: string;
  title: string;
  done: boolean;
  streak: number;
  history: boolean[];
}

interface ListItem {
  id: string;
  text: string;
  done: boolean;
}

interface LifeArea {
  id: string;
  label: string;
  score: number;
}

interface PlannerState {
  name: string;
  planDate?: string;
  protocolsDate?: string;
  top3: TopItem[];
  plan: PlanItem[];
  water: number;
  waterGoal: number;
  sleepHours: number;
  sleepHistory: number[];
  moveMins: number;
  moveGoal: number;
  moveHistory: number[];
  habits: HabitItem[];
  readingTitle: string;
  readingPages: number;
  readingGoal: number;
  theList: ListItem[];
  protocolHistory?: Record<string, ProtocolHistoryEntry>;
  oneLine: string;
  lifeWheel: LifeArea[];
  planByDate?: Record<string, PlanItem[]>;
  updatedAt?: number;
}

const STORAGE_KEY = 'zenith_not_another_planner_v2';

const DEFAULT_STATE: PlannerState = {
  name: '',
  top3: [],
  plan: [],
  water: 0,
  waterGoal: 8,
  sleepHours: 0,
  sleepHistory: [],
  moveMins: 0,
  moveGoal: 30,
  moveHistory: [],
  habits: [],
  readingTitle: '',
  readingPages: 0,
  readingGoal: 20,
  theList: [],
  oneLine: '',
  lifeWheel: [
    { id: 'body', label: 'Body', score: 5 },
    { id: 'mind', label: 'Mind', score: 5 },
    { id: 'focus', label: 'Focus', score: 5 },
    { id: 'habits', label: 'Habits', score: 5 },
    { id: 'family', label: 'Family', score: 5 },
    { id: 'growth', label: 'Growth', score: 5 },
  ],
};

const HERO_DATE_FONT: React.CSSProperties = {
  fontFamily: '"Barlow Condensed", "Bebas Neue", "Outfit", sans-serif',
  fontWeight: 900,
  letterSpacing: '-0.01em',
};

const HEADING_FONT: React.CSSProperties = {
  fontFamily: '"Bebas Neue", "Barlow Condensed", "Outfit", sans-serif',
  fontWeight: 400,
  letterSpacing: '0.07em',
};

const CONDENSED_FONT: React.CSSProperties = {
  fontFamily: '"Bebas Neue", "Barlow Condensed", "Outfit", sans-serif',
  fontWeight: 400,
  letterSpacing: '0.03em',
};

const CONTENT_FONT: React.CSSProperties = {
  fontFamily: '"Plus Jakarta Sans", "Inter", sans-serif',
};

const CARD_DARK_CLASS =
  'glass-panel rounded-[22px] border overflow-hidden hover:border-[#FF5B1F]/30 transition-colors duration-200';

const CARD_LIGHT_CLASS =
  'glass-panel rounded-[22px] border overflow-hidden hover:border-[#FF5B1F]/35 transition-colors duration-200';

const SLEEP_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

const getPlanForDate = (rawPlan: unknown, planDate: string | undefined, today: string): PlanItem[] => {
  if (!Array.isArray(rawPlan)) return [];
  if (planDate === today) return rawPlan;
  // On a new day, keep onboarding / repeating daily plan blocks and reset completion
  return rawPlan
    .filter((p: PlanItem) => p.isRepeating || String(p.id || '').startsWith('onboard-plan-'))
    .map((p: PlanItem) => ({ ...p, done: false }));
};

const shiftLocalDateStr = (dateStr: string, deltaDays: number): string => {
  const parts = dateStr.split('-').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return getLocalDateString();
  return getLocalDateString(new Date(parts[0], parts[1] - 1, parts[2] + deltaDays));
};

const formatShortDateLabel = (dateStr: string): string => {
  const parts = dateStr.split('-').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return dateStr;
  return new Date(parts[0], parts[1] - 1, parts[2]).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
};

const withTodayHistory = (nextState: PlannerState, today: string): PlannerState => {
  const snapshot = buildProtocolHistorySnapshot(nextState.plan, nextState.theList);
  const nextHistory = pruneProtocolHistory({
    ...(nextState.protocolHistory || {}),
    [today]: snapshot,
  });
  return {
    ...nextState,
    planDate: today,
    protocolsDate: today,
    protocolHistory: nextHistory,
  };
};

const loadPlannerState = (todayOverride?: string): PlannerState => {
  const today = todayOverride || getLocalDateString();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATE, planDate: today, protocolsDate: today, plan: [], protocolHistory: {} };
    const parsed = JSON.parse(raw);
    const prevPlanDate = typeof parsed?.planDate === 'string' ? parsed.planDate : undefined;
    const prevProtocolsDate = typeof parsed?.protocolsDate === 'string' ? parsed.protocolsDate : prevPlanDate;
    const rawPlan: PlanItem[] = Array.isArray(parsed?.plan) ? parsed.plan : [];
    const rawTheList: ListItem[] = Array.isArray(parsed?.theList) ? parsed.theList : [];
    const existingHistory: Record<string, ProtocolHistoryEntry> =
      parsed?.protocolHistory && typeof parsed.protocolHistory === 'object' ? { ...parsed.protocolHistory } : {};

    // Archive yesterday's completed protocols/plan snapshot before resetting checks for today
    if (prevProtocolsDate && prevProtocolsDate !== today && (rawTheList.length > 0 || rawPlan.length > 0)) {
      const archived = buildProtocolHistorySnapshot(rawPlan, rawTheList);
      const prevEntry = existingHistory[prevProtocolsDate];
      if (!prevEntry || archived.protocolsDone >= (prevEntry.protocolsDone || 0)) {
        existingHistory[prevProtocolsDate] = archived;
      }
    }

    const didProtocolsRoll = Boolean(prevProtocolsDate && prevProtocolsDate !== today);
    const didPlanRoll = Boolean(prevPlanDate && prevPlanDate !== today);
    const nextTheList: ListItem[] = didProtocolsRoll
      ? rawTheList.map((item: ListItem) => ({ ...item, done: false }))
      : rawTheList;

    const basePlan = getPlanForDate(rawPlan, prevPlanDate, today);
    const nextPlanByDate: Record<string, PlanItem[]> =
      parsed?.planByDate && typeof parsed.planByDate === 'object' ? { ...parsed.planByDate } : {};
    if (prevPlanDate && prevPlanDate !== today && rawPlan.length > 0 && !Array.isArray(nextPlanByDate[prevPlanDate])) {
      nextPlanByDate[prevPlanDate] = rawPlan;
    }
    const queuedForToday = Array.isArray(nextPlanByDate[today]) ? nextPlanByDate[today] : [];
    const seenKeys = new Set(basePlan.map((p: any) => `${String(p?.title || '').toLowerCase()}|${String(p?.time || '').toLowerCase()}`));
    const mergedPlan = [
      ...basePlan,
      ...queuedForToday.filter((p: any) => !seenKeys.has(`${String(p?.title || '').toLowerCase()}|${String(p?.time || '').toLowerCase()}`)),
    ];

    if (mergedPlan.length > 0 || nextTheList.length > 0) {
      existingHistory[today] = buildProtocolHistorySnapshot(mergedPlan, nextTheList);
    }

    const result: PlannerState = {
      ...DEFAULT_STATE,
      ...parsed,
      planDate: today,
      protocolsDate: today,
      plan: mergedPlan,
      planByDate: nextPlanByDate,
      theList: nextTheList,
      ...(didPlanRoll ? { water: 0, sleepHours: 0, moveMins: 0, readingPages: 0 } : {}),
      protocolHistory: pruneProtocolHistory(existingHistory),
      lifeWheel:
        Array.isArray(parsed?.lifeWheel) && parsed.lifeWheel.length >= 1
          ? parsed.lifeWheel.filter((a: LifeArea) => a.id !== 'work' && a.id !== 'fun' && a.id !== 'money' && a.id !== 'love')
          : DEFAULT_STATE.lifeWheel,
    };

    if (didProtocolsRoll || didPlanRoll) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(result));
      } catch {
        // ignore storage errors
      }
    }

    return result;
  } catch {
    return { ...DEFAULT_STATE, planDate: today, protocolsDate: today, plan: [], protocolHistory: {} };
  }
};

const parseQuickLine = (raw: string): Omit<PlanItem, 'id' | 'done'> => {
  const trimmed = raw.trim();
  const timeMatch = trimmed.match(/(\d{1,2}(?::\d{2})?\s*(?:am|pm))/i);
  const time = timeMatch ? timeMatch[1].toLowerCase().replace(/\s+/g, '') : '2pm';
  const hourMatch = time.match(/^(\d{1,2})/);
  const hourNum = hourMatch ? parseInt(hourMatch[1], 10) : 14;
  const isPm = time.includes('pm');
  const h24 = isPm ? (hourNum === 12 ? 12 : hourNum + 12) : hourNum === 12 ? 0 : hourNum;
  const period: DayPart = h24 < 12 ? 'MORNING' : h24 < 17 ? 'AFTERNOON' : 'EVENING';
  const title = trimmed.replace(timeMatch?.[0] || '', '').replace(/\s+/g, ' ').trim() || trimmed;
  return {
    time,
    title: title.charAt(0).toUpperCase() + title.slice(1),
    meta: /every|daily|mon|wed|fri|day/i.test(trimmed) ? 'repeats' : '',
    period,
  };
};

const EmberCheckbox: React.FC<{
  checked: boolean;
  onClick: () => void;
  label: string;
  isLight?: boolean;
}> = ({ checked, onClick, label, isLight = false }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={label}
    aria-pressed={checked}
    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-all cursor-pointer border ${
      checked
        ? 'bg-[#FF5B1F] border-[#FF5B1F] text-white shadow-[0_0_14px_rgba(255,91,31,0.45)]'
        : isLight
        ? 'bg-white/60 border-black/20 hover:border-[#FF5B1F]/70'
        : 'bg-transparent border-white/20 hover:border-[#FF5B1F]/70'
    }`}
  >
    {checked && <Check size={13} strokeWidth={3} />}
  </button>
);

const RingGauge: React.FC<{
  percent: number;
  size: number;
  stroke: number;
  isLight?: boolean;
  children: React.ReactNode;
}> = ({ percent, size, stroke, isLight = false, children }) => {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - clamped / 100);
  return (
    <div className="relative flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={isLight ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.08)'}
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          style={{ filter: 'drop-shadow(0 0 8px rgb(var(--accent-rgb) / 0.42))', transition: 'stroke-dashoffset 320ms ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
};

const getLocalDateKey = (date: Date): string => {
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const parseTimeToMinutes = (timeStr: string): number => {
  const m = (timeStr || '').toLowerCase().trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/);
  if (!m) return 0;
  let h = parseInt(m[1], 10);
  const mins = m[2] ? parseInt(m[2], 10) : 0;
  if (m[3] === 'pm' && h !== 12) h += 12;
  if (m[3] === 'am' && h === 12) h = 0;
  return h * 60 + mins;
};

const LifeWheelCard: React.FC<{
  areas: LifeArea[];
  onCycleScore: (id: string) => void;
  onReconfigure?: () => void;
  monthLabel?: string;
  isLight?: boolean;
}> = ({ areas, onCycleScore, onReconfigure, monthLabel, isLight = false }) => {
  const size = 280;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 88;
  const labelR = 116;
  const count = areas.length;
  const cardClass = isLight ? CARD_LIGHT_CLASS : CARD_DARK_CLASS;
  const gridStroke = isLight ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.11)';

  const pointAt = (index: number, radius: number) => {
    const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
    return { x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius };
  };

  const polygonFor = (radiusFn: (i: number) => number) =>
    areas
      .map((_, i) => {
        const p = pointAt(i, radiusFn(i));
        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      })
      .join(' ');

  const avg = (areas.reduce((sum, a) => sum + a.score, 0) / count).toFixed(1);
  const lowest = areas.reduce((min, a) => (a.score < min.score ? a : min), areas[0]);

  return (
    <section className={`md:col-span-6 ${cardClass} p-5 flex flex-col justify-between min-h-0`}>
      <div className="flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <span className="w-5 h-5 rounded-full bg-[#FF5B1F]/15 text-[#FF5B1F] flex items-center justify-center">
            <Target size={12} />
          </span>
          <h2
            style={HEADING_FONT}
            className={`text-[21px] leading-none uppercase ${isLight ? 'text-zinc-900' : 'text-zinc-100'}`}
          >
            Life Wheel
          </h2>
          <span
            className={`px-1.5 py-0.5 rounded-md text-[9px] font-mono uppercase tracking-[0.1em] ${
              isLight ? 'bg-black/[0.05] text-zinc-500' : 'bg-white/[0.07] text-zinc-400'
            }`}
          >
            Monthly
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className={`text-[11px] font-mono tabular-nums ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
            avg {avg}{monthLabel ? ` · ${monthLabel}` : ''}
          </span>
          {onReconfigure && (
            <button
              type="button"
              onClick={onReconfigure}
              title="Reconfigure Life Wheel"
              aria-label="Reconfigure Life Wheel"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                isLight
                  ? 'text-zinc-500 hover:text-[#FF5B1F] hover:bg-black/[0.05]'
                  : 'text-zinc-400 hover:text-[#FF8A5B] hover:bg-white/[0.07]'
              }`}
            >
              <Settings2 size={13} />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center min-h-0">
        <svg viewBox={`0 0 ${size} ${size}`} className="w-full max-w-[290px] h-auto overflow-visible">
          {/* Concentric grid */}
          {[0.25, 0.5, 0.75, 1].map((scale) =>
            count >= 3 ? (
              <polygon
                key={scale}
                points={polygonFor(() => maxR * scale)}
                fill="none"
                stroke={gridStroke}
                strokeWidth={1}
              />
            ) : (
              <circle
                key={scale}
                cx={cx}
                cy={cy}
                r={maxR * scale}
                fill="none"
                stroke={gridStroke}
                strokeWidth={1}
              />
            )
          )}

          {/* Radial spokes */}
          {areas.map((a, i) => {
            const p = pointAt(i, maxR);
            return (
              <line
                key={a.id}
                x1={cx}
                y1={cy}
                x2={p.x}
                y2={p.y}
                stroke={gridStroke}
                strokeWidth={1}
              />
            );
          })}

          {/* Filled accent polygon */}
          <polygon
            points={polygonFor((i) => (Math.max(1, Math.min(10, areas[i].score)) / 10) * maxR)}
            fill={isLight ? 'rgb(var(--accent-rgb) / 0.18)' : 'rgb(var(--accent-rgb) / 0.28)'}
            stroke="var(--accent)"
            strokeWidth={2}
            style={{ filter: isLight ? 'drop-shadow(0 0 6px rgb(var(--accent-rgb) / 0.26))' : 'drop-shadow(0 0 8px rgb(var(--accent-rgb) / 0.42))' }}
          />

          {/* Glowing core vertex dots */}
          {areas.map((a, i) => {
            const p = pointAt(i, (Math.max(1, Math.min(10, a.score)) / 10) * maxR);
            return (
              <g
                key={a.id}
                onClick={() => onCycleScore(a.id)}
                className="cursor-pointer"
              >
                <title>{`${a.label}: ${a.score}/10 (click to adjust)`}</title>
                <circle cx={p.x} cy={p.y} r={5.5} fill="var(--accent)" opacity={isLight ? 0.35 : 0.55} />
                <circle cx={p.x} cy={p.y} r={3} fill="var(--accent-on)" stroke="var(--accent)" strokeWidth={1.5} />
              </g>
            );
          })}

          {/* Axis labels */}
          {areas.map((a, i) => {
            const p = pointAt(i, labelR);
            const anchor = Math.abs(p.x - cx) < 12 ? 'middle' : p.x > cx ? 'start' : 'end';
            return (
              <text
                key={a.id}
                x={p.x}
                y={p.y}
                textAnchor={anchor}
                dominantBaseline="middle"
                onClick={() => onCycleScore(a.id)}
                className={`${
                  isLight ? 'fill-zinc-600 hover:fill-[#EA580C]' : 'fill-zinc-400 hover:fill-[#FF8A5B]'
                } text-[10px] font-semibold uppercase tracking-[0.08em] cursor-pointer transition-colors`}
              >
                {a.label}
              </text>
            );
          })}
        </svg>
      </div>

      <p className={`text-[11px] shrink-0 ${isLight ? 'text-zinc-600' : 'text-zinc-400'}`}>
        Lowest right now: <span className={`font-semibold ${isLight ? 'text-zinc-900' : 'text-white'}`}>{lowest.label}</span>. Start there.
      </p>
    </section>
  );
};

interface TelemetryMetric {
  id: string;
  label: string;
  value: string;
  icon: React.ReactNode;
  progress?: number;
  highlight?: boolean;
}

/** Minimalist pill bar for key daily telemetry in the planner header. */
const TelemetryHudDock: React.FC<{
  metrics: TelemetryMetric[];
  isLight: boolean;
}> = ({ metrics, isLight }) => (
  <div
    className={`hidden xl:flex items-center gap-1 px-2 py-1 rounded-full border backdrop-blur-xl shrink-0 transition-colors ${
      isLight
        ? 'bg-white/75 border-black/[0.08] shadow-[0_4px_16px_rgba(15,12,10,0.05)]'
        : 'bg-[#120F0D]/70 border-white/[0.09] shadow-[0_6px_20px_rgba(0,0,0,0.3)]'
    }`}
  >
    {metrics.map((metric, idx) => (
      <React.Fragment key={metric.id}>
        {idx > 0 && (
          <span className={`w-px h-3.5 ${isLight ? 'bg-black/10' : 'bg-white/10'}`} />
        )}
        <div
          className={`px-2.5 py-1 rounded-full flex items-center gap-1.5 text-[11px] transition-colors ${
            metric.highlight
              ? isLight
                ? 'bg-[#FF5B1F]/10 text-[#C2410C]'
                : 'bg-[#FF5B1F]/15 text-[#FF8A5B]'
              : isLight
              ? 'text-zinc-600'
              : 'text-zinc-400'
          }`}
        >
          <span className={metric.highlight ? 'text-[#FF5B1F]' : 'opacity-70'}>
            {metric.icon}
          </span>
          <span>{metric.label}</span>
          <span className={`font-semibold tabular-nums ${isLight ? 'text-zinc-900' : 'text-zinc-100'}`}>
            {metric.value}
          </span>
        </div>
      </React.Fragment>
    ))}
  </div>
);

export const NotAnotherPlanner: React.FC<NotAnotherPlannerProps> = ({
  stats,
  onToggleTask,
  onAddTask,
  onStartFocus,
  onStreakChange,
  onReconfigureLifeWheel,
  isBlackText = false,
}) => {
  const isLight = Boolean(isBlackText);
  const cardClass = isLight ? CARD_LIGHT_CLASS : CARD_DARK_CLASS;
  const headingClass = isLight ? 'text-zinc-900' : 'text-zinc-100';
  const headingStyle: React.CSSProperties = HEADING_FONT;
  const mutedClass = isLight ? 'text-zinc-500' : 'text-zinc-400';
  const subtleClass = isLight ? 'text-zinc-500' : 'text-zinc-500';
  const primaryTextClass = isLight ? 'text-zinc-900' : 'text-white';
  const bodyTextClass = isLight ? 'text-zinc-800' : 'text-zinc-100';
  const dividerClass = isLight ? 'border-black/[0.10]' : 'border-white/[0.12]';
  const inputClass = isLight
    ? 'bg-white/80 border border-black/[0.10] focus:border-[#FF5B1F]/60 text-zinc-900 placeholder:text-zinc-400'
    : 'bg-white/[0.04] border border-white/[0.07] focus:border-[#FF5B1F]/50 text-white placeholder:text-zinc-500';

  const [state, setState] = useState<PlannerState>(loadPlannerState);
  const [entryModalMode, setEntryModalMode] = useState<PlannerEntryMode | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [selectedPlanDate, setSelectedPlanDate] = useState<string>(() => getLocalDateString());
  const prevTodayRef = useRef<string>(getLocalDateString());
  const didMountPersistRef = useRef(false);
  const skipNextPersistEmitRef = useRef(false);

  useEffect(() => {
    if (!didMountPersistRef.current) {
      didMountPersistRef.current = true;
      return;
    }
    const fromExternal = skipNextPersistEmitRef.current;
    skipNextPersistEmitRef.current = false;
    try {
      const today = getLocalDateString();
      const payload = fromExternal
        ? { ...state, planDate: today, protocolsDate: today }
        : { ...state, planDate: today, protocolsDate: today, updatedAt: Date.now() };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage errors
    }
    if (!fromExternal) {
      window.dispatchEvent(new CustomEvent('zenith-planner-updated', { detail: { fromPlanner: true } }));
    }
  }, [state]);

  useEffect(() => {
    const syncFromStorage = (e: Event) => {
      if ((e as CustomEvent)?.detail?.fromPlanner) return;
      skipNextPersistEmitRef.current = true;
      setState(loadPlannerState());
      setStreakDaysMap(readStreakDaysMap());
    };
    window.addEventListener('zenith-planner-updated', syncFromStorage);
    return () => window.removeEventListener('zenith-planner-updated', syncFromStorage);
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      const current = new Date();
      setNow(current);
      const today = getLocalDateString(current);
      setState((prev) => {
        const prevProtocolsDate = prev.protocolsDate || prev.planDate;
        if (prev.planDate === today && prevProtocolsDate === today) return prev;
        const nextHistory = { ...(prev.protocolHistory || {}) };
        if (prevProtocolsDate && prevProtocolsDate !== today && (prev.theList.length > 0 || prev.plan.length > 0)) {
          nextHistory[prevProtocolsDate] = buildProtocolHistorySnapshot(prev.plan, prev.theList);
        }
        const didPlanRoll = Boolean(prev.planDate && prev.planDate !== today);
        const didProtocolsRoll = Boolean(prevProtocolsDate && prevProtocolsDate !== today);
        const nextPlanByDate = { ...(prev.planByDate || {}) };
        if (prev.planDate && prev.planDate !== today && prev.plan.length > 0 && !Array.isArray(nextPlanByDate[prev.planDate])) {
          nextPlanByDate[prev.planDate] = prev.plan;
        }
        const basePlan = getPlanForDate(prev.plan, prev.planDate, today);
        const queuedForToday = Array.isArray(nextPlanByDate[today]) ? nextPlanByDate[today] : [];
        const seenKeys = new Set(basePlan.map((p) => `${String(p.title || '').toLowerCase()}|${String(p.time || '').toLowerCase()}`));
        const mergedPlan = [
          ...basePlan,
          ...queuedForToday.filter((p) => !seenKeys.has(`${String(p.title || '').toLowerCase()}|${String(p.time || '').toLowerCase()}`)),
        ];
        const nextTheList = didProtocolsRoll
          ? prev.theList.map((item) => ({ ...item, done: false }))
          : prev.theList;
        if (mergedPlan.length > 0 || nextTheList.length > 0) {
          nextHistory[today] = buildProtocolHistorySnapshot(mergedPlan, nextTheList);
        }
        return {
          ...prev,
          planDate: today,
          protocolsDate: today,
          plan: mergedPlan,
          planByDate: nextPlanByDate,
          theList: nextTheList,
          ...(didPlanRoll ? { water: 0, sleepHours: 0, moveMins: 0, readingPages: 0 } : {}),
          protocolHistory: pruneProtocolHistory(nextHistory),
        };
      });
    }, 30000);
    return () => clearInterval(id);
  }, []);

  const update = (patch: Partial<PlannerState>) =>
    setState((prev) => {
      const today = getLocalDateString();
      const merged = { ...prev, ...patch };
      if ('plan' in patch || 'theList' in patch) {
        return withTodayHistory(merged, today);
      }
      return { ...merged, planDate: today, protocolsDate: today };
    });

  const dateInfo = useMemo(() => {
    const month = now.toLocaleDateString('en-US', { month: 'short' }).toUpperCase();
    const day = now.getDate();
    const weekday = now.toLocaleDateString('en-US', { weekday: 'long' });
    const monthYear = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const clock = now
      .toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
      .replace(' ', '')
      .toLowerCase();
    const shortDate = now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    const nextYear = new Date(now.getFullYear() + 1, 0, 1);
    const daysLeft = Math.max(0, Math.ceil((nextYear.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
    const yearStart = new Date(now.getFullYear(), 0, 1);
    const yearPct = Math.round(((now.getTime() - yearStart.getTime()) / (nextYear.getTime() - yearStart.getTime())) * 100);
    const h = now.getHours();
    const greeting = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
    return { month, day, weekday, monthYear, clock, shortDate, daysLeft, yearPct, greeting, nextYearNum: now.getFullYear() + 1 };
  }, [now]);

  const planDone = state.plan.filter((p) => p.done).length;
  const openListCount = state.theList.filter((i) => !i.done).length;
  const listDoneCount = state.theList.length - openListCount;
  const listPct = state.theList.length > 0 ? Math.round((listDoneCount / state.theList.length) * 100) : 0;

  const currentPlanId = useMemo(() => {
    const nowMins = now.getHours() * 60 + now.getMinutes();
    const pending = state.plan.filter((p) => !p.done);
    if (pending.length === 0) return null;
    const started = [...pending].filter((p) => parseTimeToMinutes(p.time) <= nowMins);
    if (started.length > 0) return started[started.length - 1].id;
    return pending[0].id;
  }, [state.plan, now]);

  const todayStr = getLocalDateString(now);

  useEffect(() => {
    if (todayStr !== prevTodayRef.current) {
      if (selectedPlanDate === prevTodayRef.current) {
        setSelectedPlanDate(todayStr);
      }
      prevTodayRef.current = todayStr;
    }
  }, [todayStr, selectedPlanDate]);

  const yesterdayStr = shiftLocalDateStr(todayStr, -1);
  const tomorrowStr = shiftLocalDateStr(todayStr, 1);
  const isViewingToday = selectedPlanDate === todayStr;
  const isViewingYesterday = selectedPlanDate === yesterdayStr;
  const isViewingTomorrow = selectedPlanDate === tomorrowStr;
  const isViewingFuture = selectedPlanDate > todayStr;
  const planDateShort = formatShortDateLabel(selectedPlanDate);
  const planHeaderTitle = isViewingToday
    ? "Today's Plan"
    : isViewingYesterday
    ? "Yesterday's Plan"
    : isViewingTomorrow
    ? "Tomorrow's Plan"
    : `Plan · ${planDateShort}`;
  const planDateChip = isViewingToday
    ? 'Today'
    : isViewingYesterday
    ? 'Yesterday'
    : isViewingTomorrow
    ? 'Tomorrow'
    : planDateShort;

  const displayedPlan = useMemo(() => {
    if (isViewingToday) {
      return state.plan.map((item) => ({ ...item, isPreview: false }));
    }
    const explicit = Array.isArray(state.planByDate?.[selectedPlanDate])
      ? state.planByDate![selectedPlanDate].map((item) => ({ ...item, isPreview: false }))
      : [];
    if (!isViewingFuture) {
      return [...explicit].sort((a, b) => parseTimeToMinutes(a.time) - parseTimeToMinutes(b.time));
    }
    const explicitKeys = new Set(
      explicit.map((p) => `${String(p.title || '').toLowerCase()}|${String(p.time || '').toLowerCase()}`)
    );
    const repeatingPreview = state.plan
      .filter((p) => p.isRepeating || String(p.id || '').startsWith('onboard-plan-'))
      .filter((p) => !explicitKeys.has(`${String(p.title || '').toLowerCase()}|${String(p.time || '').toLowerCase()}`))
      .map((p) => ({
        ...p,
        id: `preview:${selectedPlanDate}:${p.id}`,
        done: false,
        isPreview: true,
      }));
    return [...explicit, ...repeatingPreview].sort(
      (a, b) => parseTimeToMinutes(a.time) - parseTimeToMinutes(b.time)
    );
  }, [isViewingToday, isViewingFuture, selectedPlanDate, state.plan, state.planByDate]);

  const displayedPlanDone = displayedPlan.filter((p) => p.done).length;
  const selectedDayHistory = !isViewingToday ? state.protocolHistory?.[selectedPlanDate] : undefined;
  const validSessions = useMemo(
    () => (stats?.sessions || []).filter((s) => s.verdict !== 'INVALID'),
    [stats?.sessions]
  );
  const todayFocusHoursNum =
    validSessions
      .filter((s) => s.date === todayStr)
      .reduce((acc, s) => acc + (s.duration || 0), 0) / 3600;
  const dailyGoalHoursNum = Math.max(0.5, (stats?.dailyGoalSeconds || 3600) / 3600);
  const focusGoalPct = Math.min(100, Math.round((todayFocusHoursNum / dailyGoalHoursNum) * 100));

  const realHabits = stats?.habits || [];
  const realHabitsTotal = realHabits.length;
  const realHabitsDone = realHabits.filter((h) => Boolean(h.records?.[todayStr])).length;
  const realHabitsPct = realHabitsTotal > 0 ? Math.round((realHabitsDone / realHabitsTotal) * 100) : 0;

  // 100% real-data daily completion percentage across active pillars
  const todayPct = useMemo(() => {
    const ratios: number[] = [Math.min(1, todayFocusHoursNum / dailyGoalHoursNum)];
    if (state.plan.length > 0) ratios.push(planDone / state.plan.length);
    if (realHabitsTotal > 0) ratios.push(realHabitsDone / realHabitsTotal);
    if (state.theList.length > 0) ratios.push(listDoneCount / state.theList.length);
    return Math.round((ratios.reduce((a, b) => a + b, 0) / ratios.length) * 100);
  }, [todayFocusHoursNum, dailyGoalHoursNum, planDone, state.plan.length, realHabitsDone, realHabitsTotal, listDoneCount, state.theList.length]);

  // Monthly Live Life Wheel accumulates current calendar month (YYYY-MM, 1..today) across all 6 axes
  const liveLifeWheel = useMemo(() => {
    const filtered = state.lifeWheel.filter((a) => !['money', 'love', 'work', 'fun'].includes(a.id));
    const base = filtered.length > 0 ? filtered : [{ id: 'focus', label: 'Focus', score: 0 }];

    const monthPrefix = todayStr.slice(0, 7);
    const daysElapsedInMonth = Math.max(1, now.getDate());
    const dailyGoalSecs = Math.max(1800, stats?.dailyGoalSeconds || 3600);

    const monthFocusSecs = validSessions
      .filter((s) => String(s.date || '').startsWith(monthPrefix))
      .reduce((acc, s) => acc + (s.duration || 0), 0);
    const monthFocusRatio = Math.min(1, monthFocusSecs / (daysElapsedInMonth * dailyGoalSecs));

    let monthHabitsRatio = 0;
    if (realHabitsTotal > 0) {
      let ratioSum = 0;
      for (let d = 1; d <= daysElapsedInMonth; d++) {
        const dayKey = `${monthPrefix}-${String(d).padStart(2, '0')}`;
        const doneForDay = realHabits.filter((h) => Boolean(h.records?.[dayKey])).length;
        ratioSum += doneForDay / realHabitsTotal;
      }
      monthHabitsRatio = Math.min(1, ratioSum / daysElapsedInMonth);
    }

    const liveTodaySnap = buildProtocolHistorySnapshot(state.plan, state.theList);
    const combinedHistory: Record<string, ProtocolHistoryEntry> = {
      ...(state.protocolHistory || {}),
      [todayStr]: liveTodaySnap,
    };
    const monthEntries = Object.entries(combinedHistory)
      .filter(([dateKey]) => dateKey.startsWith(monthPrefix) && dateKey <= todayStr)
      .map(([, entry]) => entry);

    const sumMonthRatio = (
      doneKey: keyof ProtocolHistoryEntry,
      totalKey: keyof ProtocolHistoryEntry
    ): number => {
      let done = 0;
      let total = 0;
      for (const entry of monthEntries) {
        done += Number(entry[doneKey] || 0);
        total += Number(entry[totalKey] || 0);
      }
      return total > 0 ? Math.min(1, done / total) : 0;
    };

    return base.map((area) => {
      if (area.id === 'focus') {
        return { ...area, score: Math.min(10, Math.round(monthFocusRatio * 10)) };
      }
      if (area.id === 'habits') {
        return { ...area, score: realHabitsTotal > 0 ? Math.min(10, Math.round(monthHabitsRatio * 10)) : 0 };
      }
      if (area.id === 'body') {
        return { ...area, score: Math.min(10, Math.round(sumMonthRatio('body', 'bodyTotal') * 10)) };
      }
      if (area.id === 'mind') {
        return { ...area, score: Math.min(10, Math.round(sumMonthRatio('mind', 'mindTotal') * 10)) };
      }
      if (area.id === 'family') {
        return { ...area, score: Math.min(10, Math.round(sumMonthRatio('family', 'familyTotal') * 10)) };
      }
      if (area.id === 'growth') {
        return { ...area, score: Math.min(10, Math.round(sumMonthRatio('protocolsDone', 'protocolsTotal') * 10)) };
      }
      return area;
    });
  }, [
    state.lifeWheel,
    state.theList,
    state.plan,
    state.protocolHistory,
    todayStr,
    now,
    validSessions,
    stats?.dailyGoalSeconds,
    realHabits,
    realHabitsTotal,
  ]);

  const remainingFocusMins = Math.max(0, Math.round((dailyGoalHoursNum - todayFocusHoursNum) * 60));
  const remainingFocusLabel =
    remainingFocusMins === 0
      ? 'Goal reached'
      : remainingFocusMins >= 60
      ? `${Math.floor(remainingFocusMins / 60)}h ${remainingFocusMins % 60}m left`
      : `${remainingFocusMins}m left`;
  const currentStreak = stats?.streak ?? 0;

  const pendingObjs = useMemo(() => getPendingObjectives(stats?.tasks || []), [stats?.tasks]);
  const finishedObjs = useMemo(() => getFinishedObjectives(stats?.tasks || []), [stats?.tasks]);
  const totalObjs = pendingObjs.length + finishedObjs.length;

  const streakCriteria = useMemo(() => {
    const focusMet = todayFocusHoursNum >= dailyGoalHoursNum;
    const protocolsMet = listDoneCount > 2;
    const objectivesMet = totalObjs > 0 && pendingObjs.length === 0;
    const planMet = planDone > 3 || (state.plan.length > 0 && planDone === state.plan.length);
    return [
      {
        id: 'focus',
        label: 'Focus',
        detail: `${formatFocusDuration(todayFocusHoursNum * 3600)}/${formatFocusDuration(dailyGoalHoursNum * 3600)}`,
        met: focusMet,
      },
      { id: 'protocols', label: 'Protocols', detail: `${listDoneCount}/3+`, met: protocolsMet },
      { id: 'objectives', label: 'Objectives', detail: `${finishedObjs.length}/${totalObjs}`, met: objectivesMet },
      { id: 'plan', label: 'Plan', detail: `${planDone}/${state.plan.length || 4}`, met: planMet },
    ];
  }, [todayFocusHoursNum, dailyGoalHoursNum, listDoneCount, finishedObjs.length, totalObjs, pendingObjs.length, planDone, state.plan.length]);

  const streakCriteriaMetCount = streakCriteria.filter((c) => c.met).length;
  const allStreakCriteriaMet = streakCriteriaMetCount === streakCriteria.length;
  const [streakDaysMap, setStreakDaysMap] = useState<Record<string, boolean>>(() => readStreakDaysMap());

  const onStreakChangeRef = useRef(onStreakChange);
  onStreakChangeRef.current = onStreakChange;

  useEffect(() => {
    if (!onStreakChangeRef.current) return;
    const map = readStreakDaysMap();
    const alreadyAwarded = Boolean(map[todayStr]);
    if (allStreakCriteriaMet && !alreadyAwarded) {
      const nextMap = { ...map, [todayStr]: true };
      try { localStorage.setItem(STREAK_DAYS_STORAGE_KEY, JSON.stringify(nextMap)); } catch {}
      setStreakDaysMap(nextMap);
      window.dispatchEvent(new CustomEvent('zenith-planner-updated', { detail: { fromPlanner: true } }));
      onStreakChangeRef.current(1);
    } else if (!allStreakCriteriaMet && alreadyAwarded) {
      const nextMap = { ...map };
      delete nextMap[todayStr];
      try { localStorage.setItem(STREAK_DAYS_STORAGE_KEY, JSON.stringify(nextMap)); } catch {}
      setStreakDaysMap(nextMap);
      window.dispatchEvent(new CustomEvent('zenith-planner-updated', { detail: { fromPlanner: true } }));
      onStreakChangeRef.current(-1);
    }
  }, [allStreakCriteriaMet, todayStr]);

  const topObjectives = useMemo(() => {
    const weight: Record<string, number> = { high: 3, medium: 2, low: 1 };
    const existingNorm = new Set(pendingObjs.map((t) => t.title.toLowerCase().replace(/\s+/g, ' ').trim()));
    const planObjs = state.plan
      .filter((item) => !item.done && Boolean(item.isObjective) && item.title.trim().length > 0)
      .filter((item) => !existingNorm.has(item.title.toLowerCase().replace(/\s+/g, ' ').trim()))
      .map((item) => {
        const durMatch = String(item.meta || '').match(/(\d+)\s*m\b/i);
        return {
          id: `plan:${item.id}`,
          title: item.title,
          completed: false,
          priority: 'medium' as const,
          defaultDuration: durMatch ? parseInt(durMatch[1], 10) : 45,
        };
      });
    return [...pendingObjs, ...planObjs]
      .sort((a, b) => (weight[b.priority] || 2) - (weight[a.priority] || 2))
      .slice(0, 3);
  }, [pendingObjs, state.plan]);

  const weeklyFocus = useMemo(() => {
    const days: { dateKey: string; label: string; secs: number; durationLabel: string; isToday: boolean; earnedStreak: boolean }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = getLocalDateKey(d);
      const secs = validSessions
        .filter((s) => s.date === key)
        .reduce((acc, s) => acc + (s.duration || 0), 0);
      days.push({
        dateKey: key,
        label: SLEEP_LABELS[(d.getDay() + 6) % 7],
        secs,
        durationLabel: formatFocusDuration(secs),
        isToday: i === 0,
        earnedStreak: Boolean(streakDaysMap[key]) || secs >= (stats?.dailyGoalSeconds || 3600),
      });
    }
    return days;
  }, [validSessions, now, streakDaysMap, stats?.dailyGoalSeconds]);

  const peakWeeklySecs = Math.max(0, ...weeklyFocus.map((d) => d.secs));
  const weeklyAvgLabel = formatFocusDuration(
    weeklyFocus.reduce((a, d) => a + d.secs, 0) / 7
  );

  const peakFocusInsight = useMemo(() => {
    const hourBuckets = new Array<number>(24).fill(0);
    const periodBuckets = [
      { id: 'morn', label: 'Morn', secs: 0 },
      { id: 'aft', label: 'Aft', secs: 0 },
      { id: 'eve', label: 'Eve', secs: 0 },
      { id: 'night', label: 'Night', secs: 0 },
    ];
    let longestSecs = 0;

    for (const s of validSessions) {
      const dur = s.duration || 0;
      if (dur <= 0) continue;
      if (dur > longestSecs) longestSecs = dur;
      const startTs = (s.timestamp || Date.now()) - dur * 1000;
      const startHour = new Date(startTs).getHours();
      hourBuckets[startHour] += dur;
      if (startHour >= 5 && startHour < 12) periodBuckets[0].secs += dur;
      else if (startHour >= 12 && startHour < 17) periodBuckets[1].secs += dur;
      else if (startHour >= 17 && startHour < 22) periodBuckets[2].secs += dur;
      else periodBuckets[3].secs += dur;
    }

    // Best 2-hour window
    let bestStart = -1;
    let bestWindowSecs = 0;
    for (let h = 0; h < 24; h++) {
      const winSecs = hourBuckets[h] + hourBuckets[(h + 1) % 24];
      if (winSecs > bestWindowSecs) {
        bestWindowSecs = winSecs;
        bestStart = h;
      }
    }

    const fmtHour = (h: number) => {
      const hr = h % 24;
      const suffix = hr >= 12 ? 'PM' : 'AM';
      const h12 = hr % 12 || 12;
      return `${h12}${suffix}`;
    };

    const peakWindow =
      bestStart >= 0 && bestWindowSecs > 0
        ? `${fmtHour(bestStart)}–${fmtHour(bestStart + 2)}`
        : '—';

    const longestLabel = formatFocusDuration(longestSecs);

    const maxPeriodSecs = Math.max(1, ...periodBuckets.map((b) => b.secs));
    const bestPeriod =
      periodBuckets.reduce((best, cur) => (cur.secs > best.secs ? cur : best), periodBuckets[0]);

    return {
      peakWindow,
      longestLabel,
      hasData: validSessions.length > 0 && bestWindowSecs > 0,
      bestPeriodId: bestPeriod.secs > 0 ? bestPeriod.id : '',
      buckets: periodBuckets.map((b) => ({
        ...b,
        pct: b.secs > 0 ? Math.max(18, Math.round((b.secs / maxPeriodSecs) * 100)) : 8,
        durationLabel: formatFocusDuration(b.secs),
      })),
    };
  }, [validSessions]);

  const persistAndNotify = (nextState: PlannerState) => {
    const today = getLocalDateString();
    const stamped = { ...withTodayHistory(nextState, today), updatedAt: Date.now() };
    skipNextPersistEmitRef.current = true;
    setState(stamped);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stamped));
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new Event('zenith-planner-updated'));
  };

  const handleSaveEntry = (payload: PlannerEntrySubmitPayload) => {
    const title = payload.title.charAt(0).toUpperCase() + payload.title.slice(1);
    const metaParts: string[] = [];
    if (payload.isObjective) metaParts.push(`${payload.duration}m`);
    if (payload.isRepeating) metaParts.push('repeats');
    const meta = metaParts.join(' · ');

    if (payload.mode === 'plan') {
      const h24 = parseInt(payload.time24.split(':')[0], 10) || 0;
      const period: DayPart = h24 < 12 ? 'MORNING' : h24 < 17 ? 'AFTERNOON' : 'EVENING';
      const newItem: PlanItem = {
        id: `p-${Date.now()}`,
        time: formatCompact12h(payload.time24),
        title,
        meta,
        period,
        done: false,
        isRepeating: payload.isRepeating || undefined,
        isObjective: payload.isObjective || undefined,
      };
      if (isViewingToday) {
        const next = [...state.plan, newItem].sort(
          (a, b) => parseTimeToMinutes(a.time) - parseTimeToMinutes(b.time)
        );
        persistAndNotify({ ...state, plan: next });
      } else {
        const existingForDate = Array.isArray(state.planByDate?.[selectedPlanDate])
          ? state.planByDate![selectedPlanDate]
          : [];
        const nextForDate = [...existingForDate, newItem].sort(
          (a, b) => parseTimeToMinutes(a.time) - parseTimeToMinutes(b.time)
        );
        persistAndNotify({
          ...state,
          planByDate: {
            ...(state.planByDate || {}),
            [selectedPlanDate]: nextForDate,
          },
        });
      }
      return;
    }

    // Protocol mode
    const hasTrailingTime = /\(\s*\d{1,2}(?::\d{2})?\s*(?:am|pm)\s*\)\s*$/i.test(title);
    const text =
      payload.hasTime && !hasTrailingTime
        ? `${title} (${formatCompact12h(payload.time24)})`
        : title;
    persistAndNotify({
      ...state,
      theList: [...state.theList, { id: `l-${Date.now()}`, text, done: false }],
    });

    if (payload.isObjective && onAddTask) {
      const norm = title.toLowerCase().replace(/\s+/g, ' ').trim();
      const exists = (stats?.tasks || []).some(
        (t) => !t.completed && t.title.toLowerCase().replace(/\s+/g, ' ').trim() === norm
      );
      if (!exists) {
        onAddTask({
          title,
          priority: payload.priority,
          category: 'objective',
          defaultDuration: payload.duration,
          isRepeating: payload.isRepeating,
          color: '#FF5B1F',
          status: 'todo',
          subtasks: [],
          tags: [],
          scheduledTime: payload.hasTime ? format12h(payload.time24) : undefined,
          scheduledAlertEnabled: payload.hasTime || undefined,
        });
      }
    }
  };

  const greetingName = useMemo(() => {
    const clean = (v?: string) => {
      const t = (v || '').trim();
      if (!t || t.toLowerCase() === 'operator' || t.toLowerCase() === 'alex') return '';
      return t.split(/\s+/)[0];
    };
    return clean(stats?.userProfile?.name) || clean(state.name);
  }, [stats?.userProfile?.name, state.name]);

  return (
    <div
      style={CONTENT_FONT}
      className={`preserve-case-scope w-full h-full flex flex-col overflow-hidden select-none bg-transparent ${primaryTextClass}`}
    >
      <div className="w-full h-full flex flex-col px-3.5 sm:px-5 py-3 gap-3.5 min-h-0">
        {/* Top Status & Telemetry Strip */}
        <header className="flex items-center justify-between gap-4 pr-28 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-2 h-2 rounded-full bg-[#FF5B1F] shadow-[0_0_10px_#FF5B1F] shrink-0" />
            <span style={CONTENT_FONT} className={`text-[13px] tracking-[0.04em] truncate ${isLight ? 'text-zinc-800' : 'text-zinc-200'}`}>
              Execute the next hour with zero noise.
            </span>
          </div>

          <TelemetryHudDock
            isLight={isLight}
            metrics={[
              {
                id: 'plan',
                label: 'Plan',
                value: `${planDone}/${state.plan.length}`,
                icon: <ListTodo size={12} />,
                progress: state.plan.length > 0 ? planDone / state.plan.length : 0,
              },
              {
                id: 'focus',
                label: 'Focus',
                value: `${todayFocusHoursNum.toFixed(1)}h / ${dailyGoalHoursNum.toFixed(1)}h`,
                icon: <Flame size={12} />,
                progress: dailyGoalHoursNum > 0 ? todayFocusHoursNum / dailyGoalHoursNum : 0,
                highlight: todayFocusHoursNum > 0,
              },
              {
                id: 'protocols',
                label: 'Protocols',
                value: `${openListCount} active`,
                icon: <Zap size={12} />,
              },
              {
                id: 'wheel',
                label: 'Wheel',
                value: `avg ${(
                  liveLifeWheel.reduce((s, a) => s + a.score, 0) / Math.max(1, liveLifeWheel.length)
                ).toFixed(1)}`,
                icon: <Compass size={12} />,
              },
            ]}
          />

          <div className="text-right leading-tight shrink-0">
            <div className={`text-xs font-semibold tabular-nums ${primaryTextClass}`}>{dateInfo.clock}</div>
            <div className={`text-[11px] ${mutedClass}`}>{dateInfo.shortDate}</div>
          </div>
        </header>

        {/* ROW 1 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 shrink-0">
          {/* HERO DATE CARD */}
          <section
            className="glass-panel lg:col-span-5 rounded-[22px] border overflow-hidden p-5 sm:p-6 flex flex-col justify-between min-h-[210px]"
            style={{
              backgroundImage: isLight
                ? 'radial-gradient(ellipse at 18% 22%, rgb(var(--accent-rgb) / 0.16), transparent 62%)'
                : 'radial-gradient(ellipse at 18% 28%, rgb(var(--accent-rgb) / 0.28), transparent 66%)',
            }}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p style={{ ...CONTENT_FONT, letterSpacing: '0.1em' }} className={`text-sm uppercase mb-1 ${isLight ? 'text-zinc-600' : 'text-zinc-300/80'}`}>
                  {dateInfo.weekday}
                </p>
                <h1
                  style={HERO_DATE_FONT}
                  className="text-7xl xl:text-[90px] font-black leading-[0.86] tracking-tight"
                >
                  <span className={primaryTextClass}>{dateInfo.month} </span>
                  <span
                    className="text-[#FF5B1F]"
                    style={{ textShadow: isLight ? '0 0 22px rgb(var(--accent-rgb) / 0.18)' : '0 0 28px rgb(var(--accent-rgb) / 0.40)' }}
                  >
                    {dateInfo.day}
                  </span>
                </h1>
              </div>
              <RingGauge percent={todayPct} size={114} stroke={8} isLight={isLight}>
                <span style={CONDENSED_FONT} className={`text-4xl font-black leading-none tabular-nums ${primaryTextClass}`}>
                  {todayPct}
                  <span className={`text-base font-bold ${mutedClass}`}>%</span>
                </span>
                <span className={`text-[11px] mt-0.5 ${mutedClass}`}>today</span>
              </RingGauge>
            </div>

            <div className="mt-4 space-y-3">
              <p style={HEADING_FONT} className={`text-3xl sm:text-[34px] leading-none tracking-[0.03em] ${primaryTextClass}`}>
                {greetingName ? `${dateInfo.greeting}, ${greetingName}.` : `${dateInfo.greeting}.`}
              </p>
              <div className="space-y-1.5">
                <div className={`flex items-center justify-between text-[11px] ${mutedClass}`}>
                  <span>
                    {dateInfo.daysLeft} days to {dateInfo.nextYearNum}
                  </span>
                  <span>{dateInfo.monthYear}</span>
                </div>
                <div className={`h-1.5 w-full rounded-full overflow-hidden ${isLight ? 'bg-black/[0.08]' : 'bg-white/10'}`}>
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#FF9B6A] to-[#FF5B1F]"
                    style={{ width: `${Math.max(8, dateInfo.yearPct)}%` }}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* WEEKLY FOCUS */}
          <section className={`lg:col-span-4 ${cardClass} p-5 flex flex-col justify-between`}>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-[#FF5B1F]/15 text-[#FF5B1F] flex items-center justify-center shrink-0">
                  <BarChart3 size={13} />
                </span>
                <h2 style={headingStyle} className={`text-[21px] leading-none uppercase ${headingClass}`}>
                  Weekly Focus
                </h2>
              </div>
              <span className={`text-[11px] tabular-nums ${subtleClass}`}>7 day avg {weeklyAvgLabel}</span>
            </div>

            <div className="flex flex-col flex-1 pt-1 gap-1.5 min-h-[136px]">
              {/* Top duration labels aligned cleanly on a fixed row */}
              <div className="grid grid-cols-7 gap-2.5 h-4 items-end shrink-0">
                {weeklyFocus.map((day, idx) => {
                  const isPeak = peakWeeklySecs > 0 && day.secs === peakWeeklySecs;
                  return (
                    <span
                      key={idx}
                      className={`text-[10px] text-center tabular-nums whitespace-nowrap leading-none ${
                        isPeak
                          ? 'font-bold text-[#FF5B1F]'
                          : day.secs > 0
                          ? `font-semibold ${isLight ? 'text-zinc-700' : 'text-zinc-300'}`
                          : subtleClass
                      }`}
                    >
                      {day.secs > 0 ? day.durationLabel : ''}
                    </span>
                  );
                })}
              </div>

              {/* Full-height bar track: peak reaches 100% (touches top), older lower bars step clearly below */}
              <div className="relative flex-1 min-h-[96px] w-full">
                <div className="grid grid-cols-7 gap-2.5 h-full items-end">
                  {weeklyFocus.map((day, idx) => {
                    const isActiveBar = peakWeeklySecs > 0 && day.secs > 0;
                    const isPeak = isActiveBar && day.secs === peakWeeklySecs;
                    const hPct = !isActiveBar
                      ? 0
                      : isPeak
                      ? 100
                      : Math.min(88, Math.max(10, Math.round((day.secs / peakWeeklySecs) * 90)));
                    return (
                      <div
                        key={idx}
                        className="relative h-full w-full flex items-end overflow-visible"
                        title={`${day.label}: ${day.durationLabel}`}
                      >
                        <div
                          className={`w-full rounded-md transition-all duration-300 ${
                            isActiveBar
                              ? `bg-gradient-to-t from-[#FF5B1F] via-[#FF7138] to-[#FF9E6D] ${
                                  isPeak
                                    ? 'opacity-100 shadow-[0_0_16px_rgba(255,91,31,0.5)]'
                                    : 'opacity-75 shadow-none'
                                }`
                              : `${isLight ? 'bg-black/[0.08]' : 'bg-white/[0.14]'} ${
                                  day.isToday ? 'ring-1 ring-[#FF5B1F]/40' : ''
                                }`
                          }`}
                          style={{ height: isActiveBar ? `${hPct}%` : '6px' }}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Bottom weekday labels */}
              <div className="grid grid-cols-7 gap-2.5 h-4 items-center shrink-0">
                {weeklyFocus.map((day, idx) => (
                  <span
                    key={idx}
                    className={`text-[10px] text-center font-semibold leading-none ${
                      day.isToday ? 'text-[#FF5B1F]' : day.secs > 0 ? primaryTextClass : subtleClass
                    }`}
                  >
                    {day.label}
                  </span>
                ))}
              </div>
            </div>
          </section>

          {/* STREAK */}
          <section
            className={`lg:col-span-3 ${cardClass} p-5 flex flex-col justify-between relative overflow-hidden`}
            style={{
              backgroundImage: allStreakCriteriaMet
                ? 'radial-gradient(ellipse at 50% 0%, rgb(var(--accent-rgb) / 0.22), transparent 72%)'
                : undefined,
            }}
          >
            <div className="flex items-center justify-between gap-2 relative z-10">
              <div className="flex items-center gap-2">
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center transition-all ${
                    allStreakCriteriaMet || currentStreak > 0
                      ? 'bg-[#FF5B1F] text-white shadow-[0_0_14px_rgba(255,91,31,0.65)]'
                      : 'bg-[#FF5B1F]/15 text-[#FF5B1F]'
                  }`}
                >
                  <Flame size={13} />
                </span>
                <h2 style={headingStyle} className={`text-[21px] leading-none uppercase ${headingClass}`}>
                  Streak
                </h2>
              </div>
              <span
                className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full border tabular-nums ${
                  allStreakCriteriaMet
                    ? 'bg-[#FF5B1F]/15 border-[#FF5B1F]/40 text-[#FF8A5B]'
                    : isLight
                    ? 'bg-black/[0.04] border-black/10 text-zinc-600'
                    : 'bg-white/[0.05] border-white/10 text-zinc-400'
                }`}
              >
                {allStreakCriteriaMet ? 'Secured' : `${streakCriteriaMetCount}/4`}
              </span>
            </div>

            <div className="relative z-10 flex flex-col items-center justify-center text-center py-2">
              <div className="relative inline-flex items-baseline justify-center">
                {(allStreakCriteriaMet || currentStreak > 0) && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 -m-3 rounded-full bg-[#FF5B1F]/20 blur-xl pointer-events-none"
                  />
                )}
                <span
                  style={CONDENSED_FONT}
                  className={`relative text-[64px] font-black leading-none tabular-nums ${primaryTextClass}`}
                >
                  {currentStreak}
                </span>
                <span
                  style={CONDENSED_FONT}
                  className="relative text-2xl text-[#FF5B1F] ml-1.5 font-bold uppercase tracking-wide"
                >
                  {currentStreak === 1 ? 'Day' : 'Days'}
                </span>
              </div>

              {/* 4 Daily Streak Criteria Pills */}
              <div className="grid grid-cols-2 gap-1.5 w-full mt-2.5">
                {streakCriteria.map((c) => (
                  <div
                    key={c.id}
                    className={`px-2 py-1 rounded-lg border flex items-center justify-between gap-1 text-[10px] transition-colors ${
                      c.met
                        ? 'bg-[#FF5B1F]/15 border-[#FF5B1F]/40 text-[#FF8A5B]'
                        : isLight
                        ? 'bg-black/[0.03] border-black/[0.08] text-zinc-600'
                        : 'bg-white/[0.03] border-white/[0.08] text-zinc-400'
                    }`}
                  >
                    <span className="flex items-center gap-1 truncate font-medium">
                      {c.met ? (
                        <Check size={9} strokeWidth={3} className="text-[#FF5B1F] shrink-0" />
                      ) : (
                        <span className="w-1.5 h-1.5 rounded-full bg-current opacity-40 shrink-0" />
                      )}
                      {c.label}
                    </span>
                    <span className="tabular-nums opacity-85 shrink-0">{c.detail}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className={`relative z-10 pt-2 border-t flex items-center justify-between gap-1 ${dividerClass}`}>
              {weeklyFocus.map((day, idx) => (
                <div key={idx} className="flex flex-col items-center gap-1" title={`${day.label}: ${day.durationLabel}`}>
                  <span
                    className={`w-4 h-4 rounded-full flex items-center justify-center border transition-all ${
                      day.earnedStreak
                        ? 'bg-gradient-to-br from-[#FF8A5B] to-[#FF5B1F] border-[#FF5B1F] text-white shadow-[0_0_8px_rgba(255,91,31,0.55)]'
                        : isLight
                        ? 'bg-black/[0.04] border-black/[0.10]'
                        : 'bg-white/[0.05] border-white/[0.10]'
                    } ${day.isToday ? 'ring-2 ring-[#FF5B1F]/40' : ''}`}
                  >
                    {day.earnedStreak && <Check size={9} strokeWidth={3} />}
                  </span>
                  <span className={`text-[9px] font-semibold ${day.isToday ? 'text-[#FF5B1F]' : subtleClass}`}>
                    {day.label}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* ROW 2: FILLS ENTIRE REMAINING SCREEN */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch flex-1 min-h-0">
          {/* PLAN CARD (TODAY / YESTERDAY / TOMORROW) */}
          <section className={`lg:col-span-4 ${cardClass} p-5 flex flex-col min-h-0`}>
            <div className="flex items-center justify-between gap-2 mb-3 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-5 h-5 rounded-full bg-[#FF5B1F]/15 text-[#FF5B1F] flex items-center justify-center shrink-0">
                  <Clock size={12} />
                </span>
                <h2 style={headingStyle} className={`text-[21px] leading-none uppercase truncate ${headingClass}`}>
                  {planHeaderTitle}
                </h2>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <div
                  className={`flex items-center rounded-full border px-0.5 py-0.5 ${
                    isLight ? 'bg-black/[0.03] border-black/[0.08]' : 'bg-white/[0.04] border-white/[0.08]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedPlanDate((d) => shiftLocalDateStr(d, -1))}
                    title="Previous day"
                    aria-label="Previous day"
                    className={`p-1 rounded-full transition-colors cursor-pointer ${
                      isLight
                        ? 'text-zinc-600 hover:text-zinc-900 hover:bg-black/[0.05]'
                        : 'text-zinc-400 hover:text-white hover:bg-white/[0.08]'
                    }`}
                  >
                    <ChevronLeft size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPlanDate(todayStr)}
                    disabled={isViewingToday}
                    title={isViewingToday ? 'Viewing today' : 'Jump back to Today'}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold transition-colors ${
                      isViewingToday
                        ? `${subtleClass} cursor-default`
                        : 'text-[#FF5B1F] hover:bg-[#FF5B1F]/12 cursor-pointer'
                    }`}
                  >
                    {planDateChip}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPlanDate((d) => shiftLocalDateStr(d, 1))}
                    title="Next day"
                    aria-label="Next day"
                    className={`p-1 rounded-full transition-colors cursor-pointer ${
                      isLight
                        ? 'text-zinc-600 hover:text-zinc-900 hover:bg-black/[0.05]'
                        : 'text-zinc-400 hover:text-white hover:bg-white/[0.08]'
                    }`}
                  >
                    <ChevronRight size={12} />
                  </button>
                </div>
                <span className={`text-[11px] tabular-nums pl-0.5 ${subtleClass}`}>
                  {displayedPlanDone} of {displayedPlan.length}
                </span>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto no-scrollbar space-y-4 min-h-0">
              {displayedPlan.length === 0 ? (
                <div className={`h-full min-h-[180px] flex flex-col items-center justify-center text-center px-4 gap-2 ${subtleClass}`}>
                  <Clock size={22} className="opacity-40" />
                  {isViewingToday ? (
                    <p className="text-xs leading-relaxed">
                      No blocks scheduled yet.<br />
                      Speak or type your day in <strong className={headingClass}>Clear Your Head</strong> and click <strong className="text-[#FF5B1F]">Sort it</strong>.
                    </p>
                  ) : (
                    <>
                      <p className="text-xs leading-relaxed">
                        {isViewingFuture
                          ? `Nothing planned for ${planDateChip.toLowerCase()} yet.`
                          : `Nothing was planned for ${planDateChip.toLowerCase()}.`}
                      </p>
                      {!isViewingFuture && selectedDayHistory && selectedDayHistory.protocolsTotal > 0 && (
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-mono border ${
                            isLight
                              ? 'bg-black/[0.03] border-black/[0.08] text-zinc-600'
                              : 'bg-white/[0.04] border-white/[0.08] text-zinc-400'
                          }`}
                        >
                          {selectedDayHistory.protocolsDone}/{selectedDayHistory.protocolsTotal} protocols completed
                        </span>
                      )}
                    </>
                  )}
                </div>
              ) : (
              (['MORNING', 'AFTERNOON', 'EVENING'] as DayPart[]).map((period) => {
                const items = displayedPlan.filter((p) => p.period === period);
                if (items.length === 0) return null;
                return (
                  <div key={period} className="space-y-0.5">
                    <div className={`text-[10px] font-bold tracking-[0.14em] mb-1.5 ${subtleClass}`}>
                      {period}
                    </div>
                    {items.map((item, idx) => {
                      const isPreview = Boolean(item.isPreview);
                      const isCurrent = isViewingToday && !item.done && item.id === currentPlanId;
                      const isLastInPeriod = idx === items.length - 1;
                      const matchesObjective =
                        Boolean(item.isObjective) ||
                        /\b(deep\s*work|focus|study|java|python|react|c\+\+|javascript|typescript|coding|code|project|dsa|algorithm|design|build|practice|sprint|research)\b/i.test(item.title) ||
                        (stats?.tasks || []).some((t) => !t.completed && (item.title.toLowerCase().includes(t.title.toLowerCase()) || t.title.toLowerCase().includes(item.title.toLowerCase())));
                      return (
                        <div
                          key={item.id}
                          className={`group flex items-stretch gap-3 px-2 -mx-2 rounded-xl transition-colors ${
                            isPreview ? 'opacity-60' : ''
                          } ${
                            isLight ? 'hover:bg-black/[0.03]' : 'hover:bg-white/[0.03]'
                          }`}
                        >
                          {/* Time */}
                          <span className={`w-12 text-[11px] font-mono shrink-0 tabular-nums text-right pt-2 ${subtleClass}`}>
                            {item.time}
                          </span>

                          {/* Dot + Connecting Vertical Line */}
                          <div className="flex flex-col items-center shrink-0 w-4 pt-2.5">
                            <span
                              className={`w-2.5 h-2.5 rounded-full shrink-0 transition-all ${
                                item.done
                                  ? 'bg-zinc-400/75'
                                  : isPreview
                                  ? isLight
                                    ? 'bg-zinc-300 border border-zinc-400'
                                    : 'bg-zinc-700 border border-zinc-500'
                                  : isCurrent
                                  ? 'bg-[#FF5B1F] ring-4 ring-[#FF5B1F]/25 shadow-[0_0_12px_rgba(255,91,31,0.65)]'
                                  : isLight
                                  ? 'bg-white border-2 border-[#FF5B1F]'
                                  : 'bg-[#120F0D] border-2 border-[#FF5B1F]'
                              }`}
                            />
                            {!isLastInPeriod && (
                              <span
                                className={`w-px flex-1 mt-1.5 min-h-[20px] ${
                                  isLight ? 'bg-black/[0.12]' : 'bg-white/[0.12]'
                                }`}
                              />
                            )}
                          </div>

                          {/* Task Info */}
                          <div className="flex-1 min-w-0 py-1.5 pb-3.5">
                            <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                              <span
                                className={`text-sm font-medium truncate ${
                                  item.done ? `${subtleClass} line-through` : bodyTextClass
                                }`}
                              >
                                {item.title}
                              </span>
                              {isPreview && (
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-mono uppercase tracking-wider shrink-0 ${
                                    isLight ? 'bg-black/[0.06] text-zinc-500' : 'bg-white/[0.08] text-zinc-400'
                                  }`}
                                >
                                  daily
                                </span>
                              )}
                              {matchesObjective && !item.done && !isPreview && (
                                <span className="text-[10px] font-mono font-semibold text-[#FF8A5B] shrink-0">
                                  [OBJ]
                                </span>
                              )}
                            </div>
                            {item.meta && <div className={`text-[10px] mt-0.5 ${subtleClass}`}>{item.meta}</div>}
                          </div>

                          {/* Focus Button (for today objectives) + Delete + Status/Checkbox */}
                          <div className="pt-1.5 flex items-center gap-1.5 shrink-0">
                            {isViewingToday && matchesObjective && !item.done && (
                              <button
                                type="button"
                                onClick={() => onStartFocus?.({ id: item.id, title: item.title, meta: item.meta })}
                                className="px-2 py-1 rounded-lg bg-[#FF5B1F]/15 hover:bg-[#FF5B1F] text-[#FF8A5B] hover:text-white border border-[#FF5B1F]/35 text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer shrink-0"
                                title={`Start focus session for ${item.title}`}
                              >
                                Focus
                              </button>
                            )}
                            {!isPreview && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (isViewingToday) {
                                      update({ plan: state.plan.filter((p) => p.id !== item.id) });
                                    } else {
                                      const existing = Array.isArray(state.planByDate?.[selectedPlanDate])
                                        ? state.planByDate![selectedPlanDate]
                                        : [];
                                      persistAndNotify({
                                        ...state,
                                        planByDate: {
                                          ...(state.planByDate || {}),
                                          [selectedPlanDate]: existing.filter((p) => p.id !== item.id),
                                        },
                                      });
                                    }
                                  }}
                                  aria-label={`Delete ${item.title}`}
                                  className="opacity-0 group-hover:opacity-100 p-1 rounded-lg text-zinc-500 hover:text-rose-500 transition-all cursor-pointer"
                                >
                                  <Trash2 size={12} />
                                </button>
                                {matchesObjective ? (
                                  item.done ? (
                                    <span
                                      title="Completed via focus session"
                                      aria-label={`${item.title} completed`}
                                      className="w-[18px] h-[18px] rounded-full bg-[#FF5B1F] text-white flex items-center justify-center shrink-0 pointer-events-none"
                                    >
                                      <Check size={10} strokeWidth={3} />
                                    </span>
                                  ) : null
                                ) : (
                                  <EmberCheckbox
                                    checked={item.done}
                                    isLight={isLight}
                                    label={`Toggle ${item.title}`}
                                    onClick={() => {
                                      if (isViewingToday) {
                                        update({
                                          plan: state.plan.map((p) => (p.id === item.id ? { ...p, done: !p.done } : p)),
                                        });
                                      } else {
                                        const existing = Array.isArray(state.planByDate?.[selectedPlanDate])
                                          ? state.planByDate![selectedPlanDate]
                                          : [];
                                        persistAndNotify({
                                          ...state,
                                          planByDate: {
                                            ...(state.planByDate || {}),
                                            [selectedPlanDate]: existing.map((p) =>
                                              p.id === item.id ? { ...p, done: !p.done } : p
                                            ),
                                          },
                                        });
                                      }
                                    }}
                                  />
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })
              )}
            </div>

            <button
              type="button"
              onClick={() => setEntryModalMode('plan')}
              className={`mt-4 shrink-0 w-full rounded-xl border border-dashed px-3.5 py-2.5 text-xs font-medium flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                isLight
                  ? 'border-black/15 bg-black/[0.02] hover:bg-[#FF5B1F]/10 hover:border-[#FF5B1F]/40 text-zinc-600 hover:text-[#E0480D]'
                  : 'border-white/15 bg-white/[0.02] hover:bg-[#FF5B1F]/10 hover:border-[#FF5B1F]/40 text-zinc-400 hover:text-[#FF8A5B]'
              }`}
            >
              <Plus size={14} />
              <span>
                Add to {isViewingToday ? "Today's Plan" : isViewingTomorrow ? "Tomorrow's Plan" : isViewingYesterday ? "Yesterday's Plan" : `${planDateChip} Plan`}
              </span>
            </button>
          </section>

          {/* RIGHT 8 COLS */}
          <div className="lg:col-span-8 flex flex-col gap-4 min-h-0">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 shrink-0 min-h-[210px]">
              {/* PEAK FOCUS INSIGHT */}
              <section className={`md:col-span-5 ${cardClass} p-5 flex flex-col justify-between`}>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#FF5B1F]/15 text-[#FF5B1F] flex items-center justify-center">
                      <TrendingUp size={12} />
                    </span>
                    <h2 style={headingStyle} className={`text-[21px] leading-none uppercase ${headingClass}`}>
                      Peak Focus Insight
                    </h2>
                  </div>
                  <span className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                    peakFocusInsight.hasData
                      ? 'bg-[#FF5B1F]/15 border-[#FF5B1F]/35 text-[#FF8A5B]'
                      : isLight
                      ? 'bg-black/[0.04] border-black/10 text-zinc-500'
                      : 'bg-white/[0.05] border-white/10 text-zinc-500'
                  }`}>
                    {peakFocusInsight.hasData ? 'Live' : 'Building'}
                  </span>
                </div>

                {/* Primary Peak Window */}
                <div className="flex items-baseline justify-between gap-3 py-1">
                  <div>
                    <div className={`text-[10px] uppercase tracking-wider ${subtleClass}`}>
                      Best Focus Window
                    </div>
                    <div style={CONDENSED_FONT} className={`text-[38px] leading-none font-black tabular-nums mt-0.5 ${primaryTextClass}`}>
                      {peakFocusInsight.peakWindow}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className={`text-[10px] uppercase tracking-wider ${subtleClass}`}>Longest</div>
                    <div className="text-sm font-bold tabular-nums text-[#FF8A5B]">
                      {peakFocusInsight.longestLabel}
                    </div>
                  </div>
                </div>

                {/* 4-Block Time Distribution */}
                <div className={`pt-2.5 mt-1 border-t grid grid-cols-4 gap-2 ${dividerClass}`}>
                  {peakFocusInsight.buckets.map((b) => {
                    const isPeak = b.id === peakFocusInsight.bestPeriodId;
                    return (
                      <div key={b.id} className="flex flex-col gap-1" title={`${b.label}: ${b.durationLabel}`}>
                        <div className={`h-1.5 w-full rounded-full overflow-hidden ${isLight ? 'bg-black/[0.07]' : 'bg-white/[0.08]'}`}>
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              b.secs > 0
                                ? isPeak
                                  ? 'bg-gradient-to-r from-[#FF5B1F] to-[#FF9E6D] shadow-[0_0_8px_rgba(255,91,31,0.55)]'
                                  : 'bg-[#FF5B1F]/70'
                                : 'bg-transparent'
                            }`}
                            style={{ width: `${b.secs > 0 ? b.pct : 0}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[9px] tabular-nums whitespace-nowrap gap-1">
                          <span className={isPeak ? 'text-[#FF8A5B] font-semibold' : subtleClass}>{b.label}</span>
                          <span className={b.secs > 0 ? (isLight ? 'text-zinc-700' : 'text-zinc-300') : subtleClass}>{b.durationLabel}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* TOP 3 OBJECTIVES */}
              <section className={`md:col-span-3 ${cardClass} p-5 flex flex-col justify-between`}>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-5 h-5 rounded-full bg-[#FF5B1F]/15 text-[#FF5B1F] flex items-center justify-center shrink-0">
                      <Target size={12} />
                    </span>
                    <h2 style={headingStyle} className={`text-[21px] leading-none uppercase truncate ${headingClass}`}>
                      Top 3 Objectives
                    </h2>
                  </div>
                  <span className={`text-[10px] tabular-nums shrink-0 ${subtleClass}`}>
                    {topObjectives.length}/3
                  </span>
                </div>

                {topObjectives.length > 0 ? (
                  <div className="flex-1 flex flex-col justify-center">
                    {topObjectives.map((obj) => (
                      <div
                        key={obj.id}
                        className={`flex items-center gap-2.5 py-2 border-b border-dashed last:border-b-0 ${dividerClass}`}
                      >
                        <EmberCheckbox
                          checked={Boolean(obj.completed)}
                          isLight={isLight}
                          label={`Complete ${obj.title}`}
                          onClick={() => {
                            if (obj.id.startsWith('plan:')) {
                              const planId = obj.id.slice(5);
                              persistAndNotify({
                                ...state,
                                plan: state.plan.map((p) => (p.id === planId ? { ...p, done: true } : p)),
                              });
                              return;
                            }
                            onToggleTask?.(obj.id);
                          }}
                        />
                        <div className="min-w-0 flex-1">
                          <span className={`text-sm font-medium truncate block ${bodyTextClass}`}>
                            {obj.title}
                          </span>
                        </div>
                        <span
                          className={`text-[9px] font-mono px-1.5 py-0.5 rounded-full shrink-0 border ${
                            obj.priority === 'high'
                              ? 'bg-rose-500/10 border-rose-500/25 text-rose-500'
                              : obj.priority === 'medium'
                              ? 'bg-[#FF5B1F]/10 border-[#FF5B1F]/25 text-[#FF5B1F]'
                              : isLight
                              ? 'bg-black/[0.04] border-black/[0.08] text-zinc-500'
                              : 'bg-white/[0.05] border-white/10 text-zinc-400'
                          }`}
                        >
                          {obj.defaultDuration || 45}m
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className={`flex-1 flex items-center justify-center text-[11px] text-center ${subtleClass}`}>
                    All objectives complete.
                  </div>
                )}

                <div className={`pt-2 mt-1 border-t flex items-center justify-between text-[10px] ${dividerClass} ${subtleClass}`}>
                  <span>{topObjectives.length === 0 ? 'Clear' : 'Priority queue'}</span>
                  <span className="font-mono tabular-nums">
                    {topObjectives.reduce((sum, o) => sum + (o.defaultDuration || 45), 0)}m total
                  </span>
                </div>
              </section>

              {/* TODAY'S FOCUS */}
              <section className={`md:col-span-4 ${cardClass} p-5 flex flex-col justify-between`}>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#FF5B1F]/15 text-[#FF5B1F] flex items-center justify-center">
                      <Clock size={12} />
                    </span>
                    <h2 style={headingStyle} className={`text-[21px] leading-none uppercase ${headingClass}`}>
                      Today&apos;s Focus
                    </h2>
                  </div>
                  <span className={`text-[10px] ${subtleClass}`}>goal {dailyGoalHoursNum.toFixed(1)}h</span>
                </div>

                <div className="flex items-center gap-4 my-auto">
                  <RingGauge percent={focusGoalPct} size={96} stroke={7} isLight={isLight}>
                    <span style={CONDENSED_FONT} className={`text-3xl font-black leading-none tabular-nums ${primaryTextClass}`}>
                      {todayFocusHoursNum.toFixed(1)}
                    </span>
                    <span className={`text-[10px] ${mutedClass}`}>hrs</span>
                  </RingGauge>
                  <div className="flex-1 space-y-2">
                    <button
                      type="button"
                      onClick={() => onStartFocus?.()}
                      className="w-full py-2.5 rounded-full bg-[#FF5B1F] hover:bg-[#ff6e38] text-white text-xs font-bold shadow-[0_0_14px_rgba(255,91,31,0.35)] cursor-pointer transition-all"
                    >
                      Start Focus
                    </button>
                    <div className={`text-center text-[11px] tabular-nums ${mutedClass}`}>
                      {focusGoalPct}% of daily goal
                    </div>
                  </div>
                </div>

                <div className={`pt-2 mt-2 border-t flex items-center justify-between text-[10px] ${dividerClass} ${subtleClass}`}>
                  <span>Remaining</span>
                  <span className={`font-mono font-semibold tabular-nums ${remainingFocusMins === 0 ? 'text-[#FF5B1F]' : headingClass}`}>
                    {remainingFocusLabel}
                  </span>
                </div>
              </section>
            </div>

            {/* PROTOCOLS / LIFE WHEEL */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 flex-1 min-h-0">
              <section className={`md:col-span-6 ${cardClass} p-5 flex flex-col min-h-0`}>
                <div className="flex items-center justify-between mb-3 shrink-0">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#FF5B1F]/15 text-[#FF5B1F] flex items-center justify-center">
                      <ListTodo size={12} />
                    </span>
                    <h2 style={headingStyle} className={`text-[21px] leading-none uppercase ${headingClass}`}>Protocols</h2>
                  </div>
                  <span className={`text-[11px] tabular-nums ${subtleClass}`}>
                    {openListCount} active
                  </span>
                </div>

                <div className="flex-1 overflow-y-auto no-scrollbar min-h-0 pr-0.5">
                  {state.theList.length === 0 ? (
                    <div className={`h-full min-h-[90px] flex items-center justify-center text-center text-xs ${subtleClass}`}>
                      No protocols locked in yet. Add one below or brain dump in Clear Your Head.
                    </div>
                  ) : (
                  state.theList.map((item) => (
                    <div
                      key={item.id}
                      className={`flex items-center justify-between gap-3 py-2.5 px-2 -mx-2 rounded-lg transition-colors group border-b border-dashed last:border-b-0 ${dividerClass} ${
                        isLight ? 'hover:bg-black/[0.03]' : 'hover:bg-white/[0.035]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <EmberCheckbox
                          checked={item.done}
                          isLight={isLight}
                          label={`Toggle ${item.text}`}
                          onClick={() =>
                            update({
                              theList: state.theList.map((l) =>
                                l.id === item.id ? { ...l, done: !l.done } : l
                              ),
                            })
                          }
                        />
                        <span
                          className={`text-sm truncate ${
                            item.done ? `${subtleClass} line-through` : bodyTextClass
                          }`}
                        >
                          {item.text}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => update({ theList: state.theList.filter((l) => l.id !== item.id) })}
                        aria-label={`Delete ${item.text}`}
                        className="opacity-0 group-hover:opacity-100 p-1 rounded-lg text-zinc-500 hover:text-rose-500 transition-all cursor-pointer shrink-0"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))
                  )}
                </div>

                <div className={`mt-3 pt-2.5 border-t space-y-2 shrink-0 ${dividerClass}`}>
                  <div className="flex items-center justify-between text-[10px]">
                    <span className={subtleClass}>
                      {listDoneCount} of {state.theList.length} completed
                    </span>
                    <span className="font-mono font-semibold text-[#FF5B1F] tabular-nums">{listPct}%</span>
                  </div>
                  <div className={`h-1.5 w-full rounded-full overflow-hidden ${isLight ? 'bg-black/[0.07]' : 'bg-white/[0.08]'}`}>
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#FF9B6A] to-[#FF5B1F] transition-all duration-300"
                      style={{ width: `${listPct}%` }}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setEntryModalMode('protocol')}
                  className={`mt-3 shrink-0 w-full rounded-xl border border-dashed px-3.5 py-2.5 text-xs font-medium flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    isLight
                      ? 'border-black/15 bg-black/[0.02] hover:bg-[#FF5B1F]/10 hover:border-[#FF5B1F]/40 text-zinc-600 hover:text-[#E0480D]'
                      : 'border-white/15 bg-white/[0.02] hover:bg-[#FF5B1F]/10 hover:border-[#FF5B1F]/40 text-zinc-400 hover:text-[#FF8A5B]'
                  }`}
                >
                  <Plus size={14} />
                  <span>Add Protocol</span>
                </button>
              </section>

              <LifeWheelCard
                areas={liveLifeWheel}
                isLight={isLight}
                monthLabel={dateInfo.month.charAt(0) + dateInfo.month.slice(1).toLowerCase()}
                onReconfigure={onReconfigureLifeWheel}
                onCycleScore={(id) => {
                  // Auto-calculated live axes ignore manual override
                  if (id === 'focus' || id === 'work' || (id === 'habits' && realHabitsTotal > 0)) return;
                  update({
                    lifeWheel: liveLifeWheel.map((area) =>
                      area.id === id ? { ...area, score: area.score >= 10 ? 1 : area.score + 1 } : area
                    ),
                  });
                }}
              />
            </div>
          </div>
        </div>
      </div>

      <PlannerEntryModal
        isOpen={entryModalMode !== null}
        mode={entryModalMode || 'plan'}
        targetDateLabel={entryModalMode === 'plan' && !isViewingToday ? planDateChip : undefined}
        isLight={isLight}
        onClose={() => setEntryModalMode(null)}
        onSubmit={handleSaveEntry}
      />
    </div>
  );
};
