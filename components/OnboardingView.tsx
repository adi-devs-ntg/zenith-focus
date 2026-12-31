import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Habit, ScheduledItem, UserStats } from '../types';
import { GROWTH_RATES, calculateProjection, formatGoalDuration } from '../utils/growth';
import { getTodayDateString } from '../utils/storage';
import { speakZeincy, stopZeincySpeech } from '../utils/gemini';
import { Time12hPicker } from './Time12hPicker';
import {
  ArrowLeft,
  ArrowRight,
  Brain,
  Check,
  Clock,
  Dumbbell,
  Flame,
  Plus,
  Sparkles,
  Trash2,
  TrendingUp,
  User as UserIcon,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

interface OnboardingViewProps {
  currentStats: UserStats;
  onComplete: (stats: Partial<UserStats>) => void;
  isLight?: boolean;
  isReconfigure?: boolean;
  onCancel?: () => void;
}

type ScreenId =
  | 'welcome'
  | 'focus-intro'
  | 'focus'
  | 'body-mind-intro'
  | 'body-mind'
  | 'protocols-intro'
  | 'protocols'
  | 'habits-intro'
  | 'habits'
  | 'family';

interface ScreenDef {
  id: ScreenId;
  chapter: number; // 0 = welcome, 1..5 = Life Wheel chapters
  isIntro?: boolean;
}

interface IntroContent {
  eyebrow: string;
  title: string;
  description: string;
  wheelLabel: string;
  highlights: string[];
  icon: React.ReactNode;
}

const PLANNER_STORAGE_KEY = 'zenith_not_another_planner_v2';
const NARRATOR_STORAGE_KEY = 'zenith_onboarding_narrator';

const NARRATION_SCRIPTS: Record<ScreenId, string> = {
  welcome:
    "Welcome to Zenith Focus! In five quick steps, we'll build your personal Life Wheel and daily growth system. Enter your name if you'd like a personal greeting.",
  'focus-intro':
    'Deep Focus comes first. This is your distraction-free study or work time, starting comfortable today and growing gently over thirty and sixty days.',
  focus:
    'Pick your best time for Deep Focus, set a realistic daily starting goal, and choose the growth pace that feels right for you.',
  'body-mind-intro':
    'Strong focus runs on steady energy. Simple workout and meditation anchors keep your body strong and your mind clear before deep work begins.',
  'body-mind':
    'Choose whether you want a daily workout and meditation anchor, and pick the times that fit your day. You can skip either one anytime.',
  'protocols-intro':
    'Daily Protocols turn big goals into simple daily checkboxes. These small non-negotiable actions directly power the Growth side of your Life Wheel.',
  protocols:
    'Type your own daily protocols or tap any quick suggestion below to build your daily checklist.',
  'habits-intro':
    'Daily Habits build long-term consistency across weeks and months, turning small actions into who you are.',
  habits:
    'Pick or add the daily habits you want to track every month inside your Habits tab.',
  family:
    'Last step: protect daily Family Time for the people who matter most, then hit Launch to bring your Life Wheel to life!',
};

const RECONFIGURE_NARRATION_SCRIPTS: Partial<Record<ScreenId, string>> = {
  welcome:
    "Let's update your Life Wheel. Adjust your focus goal, routines, protocols, or habits — your progress stays safe.",
  'focus-intro': 'Update your Deep Focus schedule and growth goal.',
  'body-mind-intro': 'Adjust your Workout and Meditation anchors.',
  'protocols-intro': 'Edit your Daily Protocols.',
  'habits-intro': 'Update your Daily Habits.',
  family:
    'Last step: update your daily Family Time, then save your changes to refresh your Life Wheel. All your progress stays safe.',
};

const QUICK_PROTOCOLS = [
  'Read 20 pages',
  'Drink 4L water',
  'Plan top 3 tasks',
  'No phone first hour',
  'Zero social media till 12pm',
  'Deep work 90 min',
  'Review daily goals',
  'No sugar today',
  'Clean desk before sleep',
  'Write 3 daily wins',
];
const QUICK_HABITS = [
  'Walk 30 min',
  'Journal 10 min',
  'Sleep by 11pm',
  'Stretch 15 min',
  'Meditate 10 min',
  'Cold shower',
  'Wake up by 6am',
  'Practice coding 1h',
  'No screens 30m before bed',
  '10,000 steps',
];

const SCREENS: ScreenDef[] = [
  { id: 'welcome', chapter: 0, isIntro: true },
  { id: 'focus-intro', chapter: 1, isIntro: true },
  { id: 'focus', chapter: 1 },
  { id: 'body-mind-intro', chapter: 2, isIntro: true },
  { id: 'body-mind', chapter: 2 },
  { id: 'protocols-intro', chapter: 3, isIntro: true },
  { id: 'protocols', chapter: 3 },
  { id: 'habits-intro', chapter: 4, isIntro: true },
  { id: 'habits', chapter: 4 },
  { id: 'family', chapter: 5 },
];

const WELCOME_STEPS = [
  { num: '01', label: 'Deep Focus', detail: 'Daily study or work session & goal' },
  { num: '02', label: 'Body & Mind', detail: 'Workout & meditation anchors' },
  { num: '03', label: 'Daily Protocols', detail: 'Actions that let you grow daily' },
  { num: '04', label: 'Daily Habits', detail: 'Small wins tracked for consistency' },
  { num: '05', label: 'Family', detail: 'Protected time for who matters' },
];

const INTRO_CONTENT: Record<Exclude<ScreenId, 'welcome' | 'focus' | 'body-mind' | 'protocols' | 'habits' | 'family'>, IntroContent> = {
  'focus-intro': {
    eyebrow: '01 / Focus',
    title: 'Why Deep Focus comes first',
    description:
      'Deep Focus is for your study or work sessions — distraction-free time where real progress happens. Start with a comfortable daily target and Zenith grows it gently over 30 and 60 days.',
    wheelLabel: 'Powers FOCUS on your Life Wheel',
    highlights: [
      'Used for dedicated study or work sessions every day',
      'Blocks distractions so you finish meaningful work faster',
      'Earns XP, builds your streak, and lifts your Focus score',
    ],
    icon: <Flame size={22} className="text-[#FF5B1F]" />,
  },
  'body-mind-intro': {
    eyebrow: '02 / Body & Mind',
    title: 'Fuel your focus with energy',
    description:
      'You cannot sustain deep work when your body is drained or your mind is noisy. Simple workout and meditation anchors keep your energy steady before work begins.',
    wheelLabel: 'Powers BODY & MIND on your Life Wheel',
    highlights: [
      'Workout keeps physical energy high all day',
      'Meditation clears mental clutter before deep work',
      'Skip either one anytime — only active areas shape your wheel',
    ],
    icon: <Dumbbell size={22} className="text-[#FF5B1F]" />,
  },
  'protocols-intro': {
    eyebrow: '03 / Growth',
    title: 'Why you need Daily Protocols',
    description:
      'Protocols are simple, non-negotiable daily actions — like reading a book or drinking 4L of water. They remove guesswork, protect momentum, and directly drive the Growth side of your Life Wheel.',
    wheelLabel: 'Powers GROWTH on your Life Wheel',
    highlights: [
      'These protocols let you grow a little every single day',
      'Turns vague goals into clear daily checkboxes',
      'Checking them off keeps your daily streak alive',
    ],
    icon: <TrendingUp size={22} className="text-[#FF5B1F]" />,
  },
  'habits-intro': {
    eyebrow: '04 / Habits',
    title: 'Turn actions into identity',
    description:
      'While protocols guide today’s checklist, daily habits track your long-term consistency across weeks and months — showing how reliably you show up for yourself.',
    wheelLabel: 'Powers HABITS on your Life Wheel',
    highlights: [
      'Syncs straight to your Habits tab for monthly tracking',
      'Small repeatable habits compound into real life change',
      'Shows your strongest and weakest routines at a glance',
    ],
    icon: <Sparkles size={22} className="text-[#FF5B1F]" />,
  },
};

const PREVIEW_AXES = [
  { id: 'focus', label: 'FOCUS', score: 8 },
  { id: 'mind', label: 'MIND', score: 7 },
  { id: 'body', label: 'BODY', score: 7 },
  { id: 'growth', label: 'GROWTH', score: 8 },
  { id: 'habits', label: 'HABITS', score: 7 },
  { id: 'family', label: 'FAMILY', score: 8 },
];

const RATE_LABELS: Record<(typeof GROWTH_RATES)[number], string> = {
  0.01: 'Gentle',
  0.015: 'Steady',
  0.02: 'Bold',
};

const formatMinutesAndHours = (mins: number): string =>
  mins >= 60 ? `${formatGoalDuration(mins)} (${mins}m)` : `${mins}m`;

const formatTo12h = (hhmm: string): { label12: string; period: 'MORNING' | 'AFTERNOON' | 'EVENING'; mins: number } => {
  const [hRaw, mRaw] = (hhmm || '09:00').split(':').map((v) => parseInt(v, 10));
  const h = Number.isFinite(hRaw) ? hRaw : 9;
  const m = Number.isFinite(mRaw) ? mRaw : 0;
  const period: 'MORNING' | 'AFTERNOON' | 'EVENING' =
    h < 12 ? 'MORNING' : h < 17 ? 'AFTERNOON' : 'EVENING';
  const suffix = h >= 12 ? 'pm' : 'am';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const label12 = m === 0 ? `${h12}${suffix}` : `${h12}:${String(m).padStart(2, '0')}${suffix}`;
  return { label12, period, mins: h * 60 + m };
};

const getCleanInitialName = (raw?: string): string => {
  const t = (raw || '').trim();
  if (!t || t.toLowerCase() === 'operator' || t.toLowerCase() === 'alex') return '';
  return t;
};

const parse12hTo24h = (raw?: string): string | null => {
  const clean = (raw || '').trim().toLowerCase();
  if (!clean) return null;
  const m12 = clean.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/);
  if (m12) {
    let h = parseInt(m12[1], 10);
    const m = m12[2] ? parseInt(m12[2], 10) : 0;
    if (m12[3] === 'pm' && h < 12) h += 12;
    if (m12[3] === 'am' && h === 12) h = 0;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  const m24 = clean.match(/^(\d{1,2}):(\d{2})$/);
  if (m24) return `${m24[1].padStart(2, '0')}:${m24[2]}`;
  return null;
};

const ROUTINE_TITLES = new Set([
  'daily meditation',
  'workout session',
  'deep focus session',
  'family time',
]);

const isRoutineProtocolText = (text: string): boolean => {
  const base = text.replace(/\s*\(\s*\d{1,2}(?::\d{2})?\s*(?:am|pm)\s*\)\s*$/i, '').trim().toLowerCase();
  return base === 'daily meditation' || base === 'workout session' || base === 'family time';
};

const readStoredOnboardingDefaults = () => {
  try {
    const raw = localStorage.getItem(PLANNER_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

interface IntroCardProps {
  content: IntroContent;
  isLight: boolean;
}

const IntroCard: React.FC<IntroCardProps> = ({ content, isLight }) => (
  <div className="space-y-5">
    <div>
      <span className={`text-[10px] font-mono uppercase tracking-[0.2em] ${isLight ? 'text-[#C2410C]' : 'text-[#FF8A5B]'}`}>
        {content.eyebrow}
      </span>
      <h1 className={`text-2xl sm:text-3xl font-black tracking-tight mt-1 flex items-center gap-2.5 ${isLight ? 'text-zinc-900' : 'text-white'}`}>
        {content.icon} {content.title}
      </h1>
    </div>

    <div className={`p-5 rounded-2xl border space-y-4 ${isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#1a1613] border-white/10'}`}>
      <p className={`text-sm leading-relaxed ${isLight ? 'text-zinc-700' : 'text-zinc-300'}`}>
        {content.description}
      </p>

      <div className={`space-y-2.5 pt-2 border-t ${isLight ? 'border-zinc-200' : 'border-white/10'}`}>
        {content.highlights.map((item, idx) => (
          <motion.div
            key={item}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 + idx * 0.08, duration: 0.25 }}
            className={`flex items-start gap-2.5 text-xs ${isLight ? 'text-zinc-700' : 'text-zinc-300'}`}
          >
            <span className={`mt-0.5 w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${isLight ? 'bg-orange-100 text-[#C2410C]' : 'bg-[#FF5B1F]/15 text-[#FF8A5B]'}`}>
              <Check size={10} strokeWidth={3} />
            </span>
            <span>{item}</span>
          </motion.div>
        ))}
      </div>

      <div className="pt-2">
        <span className={`inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider px-3 py-1 rounded-full border ${
          isLight ? 'bg-orange-50 border-orange-200 text-[#C2410C]' : 'bg-[#FF5B1F]/12 border-[#FF5B1F]/30 text-[#FF8A5B]'
        }`}>
          {content.wheelLabel}
        </span>
      </div>
    </div>
  </div>
);

interface ItemPickerSectionProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  inputPlaceholder: string;
  inputValue: string;
  onInputChange: (val: string) => void;
  suggestions: string[];
  items: string[];
  onAdd: (raw: string, clear?: boolean) => void;
  onRemove: (item: string) => void;
  emptyLabel: string;
  isLight: boolean;
}

const ItemPickerSection: React.FC<ItemPickerSectionProps> = ({
  eyebrow,
  title,
  subtitle,
  icon,
  inputPlaceholder,
  inputValue,
  onInputChange,
  suggestions,
  items,
  onAdd,
  onRemove,
  emptyLabel,
  isLight,
}) => {
  const isAdded = (label: string) => items.some((x) => x.toLowerCase() === label.toLowerCase());
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const id = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 220);
    return () => window.clearTimeout(id);
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <span className={`text-[10px] font-mono uppercase tracking-[0.2em] ${isLight ? 'text-[#C2410C]' : 'text-[#FF8A5B]'}`}>
          {eyebrow}
        </span>
        <h1 className={`text-2xl sm:text-3xl font-black tracking-tight mt-1 flex items-center gap-2 ${isLight ? 'text-zinc-900' : 'text-white'}`}>
          {icon} {title}
        </h1>
        <p className={`text-xs mt-1.5 ${isLight ? 'text-zinc-600' : 'text-zinc-400'}`}>{subtitle}</p>
      </div>

      <div className={`p-5 rounded-2xl border space-y-4 ${isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#1a1613] border-white/10'}`}>
        {/* Custom input */}
        <div
          className="flex gap-2 relative z-10 pointer-events-auto"
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
        >
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={(e) => onInputChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                e.stopPropagation();
                onAdd(inputValue, true);
              } else if (e.key !== 'Escape') {
                e.stopPropagation();
              }
            }}
            placeholder={inputPlaceholder}
            style={{
              WebkitAppRegion: 'no-drag',
              userSelect: 'text',
              WebkitUserSelect: 'text',
            } as React.CSSProperties}
            className={`flex-1 relative z-10 pointer-events-auto select-text border rounded-xl px-3.5 py-2.5 text-sm outline-none ${
              isLight
                ? 'bg-white border-zinc-300 text-zinc-900 placeholder:text-zinc-400 focus:border-[#FF5B1F]'
                : 'bg-black/35 border-white/10 focus:border-[#FF5B1F]/60 text-white placeholder:text-zinc-500'
            }`}
          />
          <button
            type="button"
            onClick={() => onAdd(inputValue, true)}
            style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
            className="px-4 py-2.5 rounded-xl bg-[#FF5B1F] hover:bg-[#FF7138] text-white text-xs font-bold cursor-pointer transition-colors relative z-10 pointer-events-auto"
            aria-label={`Add ${title}`}
          >
            <Plus size={15} />
          </button>
        </div>

        {/* Clean 2-column quick suggestions grid */}
        <div className="space-y-2">
          <div className={`text-[10px] font-mono uppercase tracking-wider ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
            Quick suggestions — tap to toggle
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[210px] overflow-y-auto no-scrollbar pr-0.5">
            {suggestions.map((suggestion) => {
              const selected = isAdded(suggestion);
              return (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => (selected ? onRemove(suggestion) : onAdd(suggestion))}
                  className={`text-left text-xs px-3 py-2 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                    selected
                      ? isLight
                        ? 'bg-orange-50 border-[#FF5B1F]/55 text-zinc-900 font-semibold'
                        : 'bg-[#FF5B1F]/15 border-[#FF5B1F]/45 text-white font-semibold'
                      : isLight
                      ? 'bg-white border-zinc-200 text-zinc-700 hover:border-zinc-300'
                      : 'bg-[#221d19] border-white/10 text-zinc-300 hover:border-white/25'
                  }`}
                >
                  <span className="truncate">{suggestion}</span>
                  <span
                    className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                      selected
                        ? 'bg-[#FF5B1F] text-white'
                        : isLight
                        ? 'bg-zinc-200 text-zinc-600'
                        : 'bg-white/10 text-zinc-400'
                    }`}
                  >
                    {selected ? <Check size={10} strokeWidth={3} /> : <Plus size={10} />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Separated list of added items */}
        <div className={`pt-3 border-t space-y-2 ${isLight ? 'border-zinc-200' : 'border-white/10'}`}>
          <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider">
            <span className={isLight ? 'text-zinc-500' : 'text-zinc-400'}>Your list</span>
            <span className={isLight ? 'text-[#C2410C] font-semibold' : 'text-[#FF8A5B]'}>{items.length} added</span>
          </div>
          {items.length === 0 ? (
            <div className={`text-xs py-1 ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>{emptyLabel}</div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {items.map((item) => (
                <span
                  key={item}
                  className={`text-xs px-3 py-1.5 rounded-full border flex items-center gap-2 ${
                    isLight
                      ? 'bg-orange-50 border-orange-200 text-zinc-900 font-medium'
                      : 'bg-[#FF5B1F]/15 border-[#FF5B1F]/35 text-white'
                  }`}
                >
                  {item}
                  <button
                    type="button"
                    onClick={() => onRemove(item)}
                    className="text-zinc-400 hover:text-red-500 cursor-pointer"
                    aria-label={`Remove ${item}`}
                  >
                    <Trash2 size={12} />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const OnboardingView: React.FC<OnboardingViewProps> = ({
  currentStats,
  onComplete,
  isLight = false,
  isReconfigure = false,
  onCancel,
}) => {
  const [screenIndex, setScreenIndex] = useState(0);
  const currentScreen = SCREENS[screenIndex];
  const chapter = currentScreen.chapter;

  // Built-in card Narrator (default ON, persisted in localStorage)
  const [narratorOn, setNarratorOn] = useState<boolean>(() => {
    try {
      return localStorage.getItem(NARRATOR_STORAGE_KEY) !== 'false';
    } catch {
      return true;
    }
  });
  const hasMountedNarratorRef = useRef(false);

  useEffect(() => {
    if (!narratorOn) {
      stopZeincySpeech();
      hasMountedNarratorRef.current = true;
      return;
    }
    const script =
      (isReconfigure && RECONFIGURE_NARRATION_SCRIPTS[currentScreen.id]) ||
      NARRATION_SCRIPTS[currentScreen.id];
    if (!script) return;
    stopZeincySpeech();
    const delayMs = hasMountedNarratorRef.current ? 200 : 350;
    hasMountedNarratorRef.current = true;
    const timer = window.setTimeout(() => {
      speakZeincy(script, undefined, undefined, { ignoreMute: true });
    }, delayMs);
    return () => {
      window.clearTimeout(timer);
    };
  }, [currentScreen.id, narratorOn, isReconfigure]);

  useEffect(() => {
    return () => {
      stopZeincySpeech();
    };
  }, []);

  const toggleNarrator = () => {
    setNarratorOn((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(NARRATOR_STORAGE_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      if (!next) {
        stopZeincySpeech();
      }
      return next;
    });
  };

  const existingPlanner = useMemo(() => (isReconfigure ? readStoredOnboardingDefaults() : null), [isReconfigure]);
  const existingPlanArr: any[] = Array.isArray(existingPlanner?.plan) ? existingPlanner.plan : [];
  const findRoutineTime = (title: string, fallback: string): { found: boolean; time: string } => {
    const match = existingPlanArr.find((p) => String(p?.title || '').trim().toLowerCase() === title.toLowerCase());
    if (!match) return { found: false, time: fallback };
    return { found: true, time: parse12hTo24h(match.time) || fallback };
  };
  const existingAxesSet = useMemo(() => {
    const arr = Array.isArray(existingPlanner?.lifeWheel) ? existingPlanner.lifeWheel : [];
    return new Set(arr.map((a: any) => String(a?.id || '').toLowerCase()));
  }, [existingPlanner]);

  useEffect(() => {
    if (!isReconfigure || !onCancel) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopZeincySpeech();
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isReconfigure, onCancel]);

  // User display name (for personal dashboard greeting)
  const [displayName, setDisplayName] = useState<string>(() =>
    getCleanInitialName(currentStats.userProfile?.name) || getCleanInitialName(existingPlanner?.name)
  );

  // Step 1: Focus (Deep focus time + starting daily goal + daily growth rate)
  const [focusTime, setFocusTime] = useState<string>(() =>
    isReconfigure ? findRoutineTime('Deep Focus Session', '09:00').time : '09:00'
  );
  const [baseline, setBaseline] = useState<number>(() => {
    if (isReconfigure && currentStats.dailyGoalSeconds && currentStats.dailyGoalSeconds > 0) {
      return Math.max(15, Math.round(currentStats.dailyGoalSeconds / 60));
    }
    return 75;
  });
  const [growthRate, setGrowthRate] = useState<(typeof GROWTH_RATES)[number]>(
    GROWTH_RATES.includes(currentStats.growthRate) ? currentStats.growthRate : 0.01
  );

  const goalMilestones = useMemo(
    () =>
      [
        { label: 'Today', day: 1, barPct: 28 },
        { label: 'Day 2', day: 2, barPct: 42 },
        { label: 'Day 30', day: 30, barPct: 72 },
        { label: 'Day 60', day: 60, barPct: 100 },
      ].map((m) => {
        const raw = calculateProjection(baseline, growthRate, m.day);
        const capped = raw > 720;
        const mins = Math.min(720, raw);
        const delta = mins - baseline;
        return {
          ...m,
          value: capped ? `${formatGoalDuration(720)}+` : formatGoalDuration(mins),
          sub:
            m.day === 1
              ? 'Start'
              : capped
              ? '12h+ cap'
              : delta > 0
              ? `+${formatGoalDuration(delta)}`
              : '< +1m',
        };
      }),
    [baseline, growthRate]
  );

  // Step 2: Body (Workout) & Mind (Meditation)
  const [wantsWorkout, setWantsWorkout] = useState<boolean>(() =>
    isReconfigure && existingAxesSet.size > 0
      ? existingAxesSet.has('body') || findRoutineTime('Workout Session', '07:00').found
      : true
  );
  const [workoutTime, setWorkoutTime] = useState<string>(() =>
    isReconfigure ? findRoutineTime('Workout Session', '07:00').time : '07:00'
  );
  const [wantsMeditate, setWantsMeditate] = useState<boolean>(() =>
    isReconfigure && existingAxesSet.size > 0
      ? existingAxesSet.has('mind') || findRoutineTime('Daily Meditation', '06:30').found
      : true
  );
  const [meditateTime, setMeditateTime] = useState<string>(() =>
    isReconfigure ? findRoutineTime('Daily Meditation', '06:30').time : '06:30'
  );

  // Step 3: Daily Protocols (Growth) + Step 4: Habits (linked to Habits section)
  const [protocolInput, setProtocolInput] = useState<string>('');
  const [protocolsList, setProtocolsList] = useState<string[]>(() => {
    if (isReconfigure && Array.isArray(existingPlanner?.theList)) {
      const existing = existingPlanner.theList
        .map((t: any) => String(t?.text || '').trim())
        .filter((text: string) => text.length > 0 && !isRoutineProtocolText(text));
      if (existing.length > 0) return existing;
    }
    return ['Read 20 pages', 'Drink 4L water'];
  });
  const [habitInput, setHabitInput] = useState<string>('');
  const [habitsList, setHabitsList] = useState<string[]>(() => {
    if (isReconfigure && Array.isArray(currentStats.habits) && currentStats.habits.length > 0) {
      return currentStats.habits.map((h) => h.name);
    }
    return ['Walk 30 min', 'Journal 10 min'];
  });

  // Step 5: Family
  const [hasFamily, setHasFamily] = useState<boolean>(() =>
    isReconfigure && existingAxesSet.size > 0
      ? existingAxesSet.has('family') || findRoutineTime('Family Time', '20:00').found
      : true
  );
  const [familyTime, setFamilyTime] = useState<string>(() =>
    isReconfigure ? findRoutineTime('Family Time', '20:00').time : '20:00'
  );

  const addItem = (
    raw: string,
    list: string[],
    setList: React.Dispatch<React.SetStateAction<string[]>>,
    clear?: () => void
  ) => {
    const clean = raw.trim();
    if (!clean) return;
    if (list.some((item) => item.toLowerCase() === clean.toLowerCase())) return;
    setList((prev) => [...prev, clean]);
    clear?.();
  };

  const removeItem = (target: string, setList: React.Dispatch<React.SetStateAction<string[]>>) => {
    setList((prev) => prev.filter((item) => item.toLowerCase() !== target.toLowerCase()));
  };

  // Build Life Wheel axes dynamically — welcome previews the full wheel, then each chapter builds it live
  const activeAxes = useMemo(() => {
    if (currentScreen.id === 'welcome') return PREVIEW_AXES;

    const focusScore = baseline >= 90 ? 8 : baseline >= 45 ? 7 : 6;
    const growthScore = Math.min(9, 5 + protocolsList.length * 2);
    const habitsScore = Math.min(9, 5 + habitsList.length * 2);

    const axes: { id: string; label: string; score: number }[] = [
      { id: 'focus', label: 'FOCUS', score: focusScore },
    ];
    if (chapter >= 2 && wantsMeditate) axes.push({ id: 'mind', label: 'MIND', score: 7 });
    if (chapter >= 2 && wantsWorkout) axes.push({ id: 'body', label: 'BODY', score: 7 });
    if (chapter >= 3 && protocolsList.length > 0) axes.push({ id: 'growth', label: 'GROWTH', score: growthScore });
    if (chapter >= 4 && habitsList.length > 0) axes.push({ id: 'habits', label: 'HABITS', score: habitsScore });
    if (chapter >= 5 && hasFamily) axes.push({ id: 'family', label: 'FAMILY', score: 8 });
    return axes;
  }, [currentScreen.id, chapter, baseline, wantsWorkout, wantsMeditate, protocolsList.length, habitsList.length, hasFamily]);

  const wheelAvg = useMemo(() => {
    if (activeAxes.length === 0) return '0.0';
    return (activeAxes.reduce((s, a) => s + a.score, 0) / activeAxes.length).toFixed(1);
  }, [activeAxes]);

  // Large SVG radar geometry
  const size = 340;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 112;
  const n = Math.max(1, activeAxes.length);
  const pointAt = (i: number, ratio: number) => {
    const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
    return {
      x: cx + Math.cos(angle) * radius * ratio,
      y: cy + Math.sin(angle) * radius * ratio,
    };
  };

  const activePoints = activeAxes.map((a, i) => ({
    ...a,
    index: i,
    pt: pointAt(i, a.score / 10),
  }));

  const polygonPoints = activePoints.map((p) => `${p.pt.x.toFixed(1)},${p.pt.y.toFixed(1)}`).join(' ');

  const handleFinish = () => {
    stopZeincySpeech();
    const today = getTodayDateString();
    const nowTs = Date.now();
    const finalName = displayName.trim();

    const routineSpecs = [
      { enabled: wantsMeditate, time: meditateTime, title: 'Daily Meditation', meta: 'mind • daily' },
      { enabled: wantsWorkout, time: workoutTime, title: 'Workout Session', meta: 'body • daily' },
      { enabled: true, time: focusTime, title: 'Deep Focus Session', meta: 'focus • daily' },
      { enabled: hasFamily, time: familyTime, title: 'Family Time', meta: 'family • daily' },
    ];

    const newPlanBlocks = routineSpecs
      .filter((r) => r.enabled)
      .map((r) => ({ ...r, parsed: formatTo12h(r.time) }))
      .sort((a, b) => a.parsed.mins - b.parsed.mins)
      .map((r, idx) => ({
        id: `onboard-plan-${nowTs}-${idx}`,
        time: r.parsed.label12,
        title: r.title,
        meta: r.meta,
        period: r.parsed.period,
        done: false,
        isRepeating: true,
      }));

    // Only Deep Focus goes into scheduledItems (Idle Popup only reminds about Focus Objectives)
    const focusParsed = formatTo12h(focusTime);
    const focusScheduleItem: ScheduledItem = {
      id: `onboard-focus-${nowTs}`,
      title: 'Deep Focus Session',
      targetDateTime: `${today}T${focusTime}:00`,
      timeFormatted: focusParsed.label12.toUpperCase(),
      dateFormatted: today,
      description: `Daily focus goal (${formatMinutesAndHours(baseline)})`,
      category: 'focus',
      priority: 'high',
      durationMinutes: Math.min(120, baseline),
      completed: false,
      createdAt: nowTs,
      isRepeating: true,
    };

    // Habits -> directly linked to Habits section (userStats.habits)
    const existingHabits = currentStats.habits || [];
    const existingHabitKeys = new Set(existingHabits.map((h) => h.name.toLowerCase()));
    const addedHabits: Habit[] = habitsList
      .filter((name) => !existingHabitKeys.has(name.toLowerCase()))
      .map((name, idx) => ({
        id: `onboard-habit-${nowTs}-${idx}`,
        name,
        goal: 25,
        color: '#FF5B1F',
        records: {},
      }));

    // Protocols (Growth) + mandatory Workout/Meditation/Family if enabled -> dashboard Protocols list
    const protocolItemsToAdd = [
      ...(wantsMeditate ? [`Daily Meditation (${formatTo12h(meditateTime).label12})`] : []),
      ...(wantsWorkout ? [`Workout Session (${formatTo12h(workoutTime).label12})`] : []),
      ...protocolsList,
      ...(hasFamily ? [`Family Time (${formatTo12h(familyTime).label12})`] : []),
    ];

    try {
      const raw = localStorage.getItem(PLANNER_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      const existingPlan = parsed?.planDate === today && Array.isArray(parsed?.plan) ? parsed.plan : [];
      // Non-destructive reconfigure: preserve all user-created plan blocks, cleanly replace previous onboarding/routine entries
      const nonRoutinePlan = existingPlan.filter(
        (p: any) =>
          !String(p?.id || '').startsWith('onboard-plan-') &&
          !ROUTINE_TITLES.has(String(p?.title || '').trim().toLowerCase())
      );
      const mergedPlan = [...nonRoutinePlan, ...newPlanBlocks].sort(
        (a: any, b: any) => formatTo12h(parse12hTo24h(a.time) || '09:00').mins - formatTo12h(parse12hTo24h(b.time) || '09:00').mins
      );

      const existingProtocols = Array.isArray(parsed?.theList) ? parsed.theList : [];
      // Preserve completion state on kept custom protocols, replace previous routine protocol entries cleanly
      const doneByText = new Map<string, boolean>(
        existingProtocols.map((t: any) => [String(t?.text || '').toLowerCase(), Boolean(t?.done)])
      );
      const customKept = existingProtocols.filter(
        (t: any) =>
          !String(t?.id || '').startsWith('onboard-proto-') &&
          !isRoutineProtocolText(String(t?.text || ''))
      );
      const customKeptKeys = new Set(customKept.map((t: any) => String(t?.text || '').toLowerCase()));
      const seenAdded = new Set<string>();
      const addedProtocols = protocolItemsToAdd
        .filter((name) => {
          const key = name.toLowerCase();
          if (customKeptKeys.has(key) || seenAdded.has(key)) return false;
          seenAdded.add(key);
          return true;
        })
        .map((name, idx) => ({
          id: `onboard-proto-${nowTs}-${idx}`,
          text: name,
          done: doneByText.get(name.toLowerCase()) || false,
        }));

      const nextPlannerState = {
        ...parsed,
        name: finalName || getCleanInitialName(parsed?.name) || '',
        planDate: today,
        plan: mergedPlan,
        theList: [...customKept, ...addedProtocols],
        lifeWheel: activeAxes.map((a) => ({
          id: a.id,
          label: a.label.charAt(0) + a.label.slice(1).toLowerCase(),
          score: 0,
        })),
      };
      localStorage.setItem(PLANNER_STORAGE_KEY, JSON.stringify(nextPlannerState));
      window.dispatchEvent(new Event('zenith-planner-updated'));
    } catch {
      // ignore storage errors
    }

    // Replace any previous onboarding scheduledItems so old ones never linger
    const preservedScheduled = (currentStats.scheduledItems || []).filter(
      (item) => !String(item.id || '').startsWith('onboard-')
    );

    const updatedProfile =
      finalName && currentStats.userProfile
        ? { ...currentStats.userProfile, name: finalName }
        : finalName
        ? { id: 'local-operator', name: finalName, email: 'operator@zenith.local', avatar: '' }
        : currentStats.userProfile;

    onComplete({
      onboardingComplete: true,
      userProfile: updatedProfile,
      baselineDailyGoal: baseline * 60,
      dailyGoalSeconds: baseline * 60,
      dreamGoalSeconds: Math.max(baseline * 2, (currentStats.dreamGoalSeconds || 7200) / 60) * 60,
      growthRate,
      lastGrowthDate: today,
      habits: [...existingHabits, ...addedHabits],
      scheduledItems: [...preservedScheduled, focusScheduleItem],
    });
  };

  const isLastScreen = screenIndex === SCREENS.length - 1;
  const primaryLabel =
    currentScreen.id === 'welcome'
      ? 'Start Setup'
      : currentScreen.isIntro
      ? 'Set It Up'
      : isLastScreen
      ? isReconfigure
        ? 'Save Life Wheel'
        : 'Launch Zenith'
      : 'Next';

  const wheelStatusText =
    currentScreen.id === 'welcome'
      ? 'Preview • 6 life areas'
      : `${activeAxes.length} active • avg ${wheelAvg}`;

  // Theme-safe surface helpers (never use bg-black/40 or bg-white/[0.03] in light mode!)
  const eyebrowClass = isLight ? 'text-[#C2410C]' : 'text-[#FF8A5B]';
  const headingClass = isLight ? 'text-zinc-900' : 'text-white';
  const bodyClass = isLight ? 'text-zinc-600' : 'text-zinc-400';
  const panelClass = isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#1a1613] border-white/10';
  const innerCardClass = isLight ? 'bg-white border-zinc-200' : 'bg-[#120F0D] border-white/10';
  const dividerClass = isLight ? 'border-zinc-200' : 'border-white/10';
  const accentTextClass = isLight ? 'text-[#C2410C]' : 'text-[#FF8A5B]';

  return (
    <div
      style={{ WebkitAppRegion: 'no-drag', userSelect: 'text', WebkitUserSelect: 'text' } as React.CSSProperties}
      className={`fixed inset-0 z-[9990] flex items-center justify-center p-4 pt-14 sm:p-6 sm:pt-14 overflow-y-auto animate-fadeIn font-sans preserve-case-scope transition-colors select-text ${
        isLight ? 'bg-[#FAF7F5] text-zinc-900' : 'bg-[#050505] text-white'
      }`}
    >
      {/* Top-left Narrator ON/OFF toggle (positioned clear of WindowControls drag strip) */}
      <button
        type="button"
        onClick={toggleNarrator}
        aria-pressed={narratorOn}
        aria-label={narratorOn ? 'Mute onboarding narrator' : 'Enable onboarding narrator'}
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
        className={`fixed top-10 left-5 z-[9995] px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer backdrop-blur-md ${
          narratorOn
            ? isLight
              ? 'bg-orange-50/90 border-[#FF5B1F]/40 text-[#C2410C] hover:bg-orange-100'
              : 'bg-[#FF5B1F]/15 border-[#FF5B1F]/40 text-[#FF8A5B] hover:bg-[#FF5B1F]/25'
            : isLight
            ? 'bg-white/90 border-zinc-200 text-zinc-500 hover:bg-zinc-100'
            : 'bg-[#1a1613]/90 border-white/10 text-zinc-400 hover:bg-[#241e1a]'
        }`}
      >
        {narratorOn ? <Volume2 size={14} /> : <VolumeX size={14} />}
        <span>{narratorOn ? 'Narrator' : 'Muted'}</span>
      </button>

      <div className="max-w-5xl w-full my-auto">
        {/* 5-Chapter Progress Bar (half-filled on intro cards, full on setup cards) */}
        <div className="flex items-center gap-3 mb-5">
          <div className="flex items-center gap-2 flex-1">
            {[1, 2, 3, 4, 5].map((s) => {
              const fillWidth =
                chapter > s ? '100%' : chapter === s ? (currentScreen.isIntro ? '50%' : '100%') : '0%';
              return (
                <div
                  key={s}
                  className={`h-1 flex-1 rounded-full overflow-hidden ${isLight ? 'bg-zinc-200' : 'bg-[#1a1a1a]'}`}
                >
                  <div
                    className="h-full rounded-full bg-[#FF5B1F] shadow-[0_0_12px_rgba(255,91,31,0.55)] transition-all duration-500"
                    style={{ width: fillWidth }}
                  />
                </div>
              );
            })}
          </div>
          {isReconfigure && onCancel && (
            <button
              type="button"
              onClick={() => {
                stopZeincySpeech();
                onCancel();
              }}
              aria-label="Cancel reconfigure"
              className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors ${
                isLight
                  ? 'bg-white hover:bg-zinc-100 border-zinc-200 text-zinc-600'
                  : 'bg-[#1a1613] hover:bg-[#241e1a] border-white/10 text-zinc-300'
              }`}
            >
              <X size={13} />
              <span>Cancel</span>
            </button>
          )}
        </div>

        <div
          className={`rounded-3xl p-6 sm:p-8 border grid grid-cols-1 lg:grid-cols-12 gap-8 items-center ${
            isLight
              ? 'bg-white border-zinc-200 shadow-[0_24px_60px_rgba(0,0,0,0.08)]'
              : 'bg-[#120F0D] border-white/10 shadow-2xl'
          }`}
        >
          {/* LEFT: ANIMATED WELCOME, INTRO & SETUP CARDS */}
          <div className="lg:col-span-6 flex flex-col justify-between min-h-[430px]">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentScreen.id}
                className="pointer-events-auto relative z-10"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
              >
                {currentScreen.id === 'welcome' && (
                  <div className="space-y-4">
                    <div>
                      <span className={`text-[10px] font-mono uppercase tracking-[0.2em] ${eyebrowClass}`}>
                        {isReconfigure ? 'Reconfigure Life Wheel' : 'Welcome to Zenith Focus'}
                      </span>
                      <h1 className={`text-2xl sm:text-3xl font-black tracking-tight mt-1 ${headingClass}`}>
                        {isReconfigure ? 'Update your daily growth system' : 'Build your daily growth system'}
                      </h1>
                      <p className={`text-xs sm:text-sm mt-1.5 leading-relaxed ${bodyClass}`}>
                        {isReconfigure
                          ? 'Adjust your focus goal, routines, protocols, or habits — your progress stays safe.'
                          : 'In 5 quick steps, we’ll explain how each part of the app helps you grow and build your personal Life Wheel.'}
                      </p>
                    </div>

                    {/* Personal name field for dashboard greeting */}
                    <div className={`p-3 rounded-xl border flex items-center gap-2.5 ${panelClass}`}>
                      <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${isLight ? 'bg-orange-100 text-[#C2410C]' : 'bg-[#FF5B1F]/15 text-[#FF8A5B]'}`}>
                        <UserIcon size={14} />
                      </span>
                      <input
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key !== 'Escape') e.stopPropagation();
                        }}
                        placeholder="What should we call you? (for greetings)"
                        style={{
                          WebkitAppRegion: 'no-drag',
                          userSelect: 'text',
                          WebkitUserSelect: 'text',
                        } as React.CSSProperties}
                        className={`flex-1 bg-transparent text-xs font-medium outline-none select-text pointer-events-auto relative z-10 ${
                          isLight ? 'text-zinc-900 placeholder:text-zinc-400' : 'text-white placeholder:text-zinc-500'
                        }`}
                      />
                    </div>

                    <div className="space-y-2">
                      {WELCOME_STEPS.map((item, idx) => (
                        <motion.div
                          key={item.num}
                          initial={{ opacity: 0, x: -12 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.1 + idx * 0.08, duration: 0.25 }}
                          className={`px-4 py-2.5 rounded-xl border flex items-center gap-3 ${panelClass}`}
                        >
                          <span className={`text-[11px] font-mono font-bold shrink-0 ${accentTextClass}`}>
                            {item.num}
                          </span>
                          <div className="min-w-0">
                            <div className={`text-xs font-bold ${headingClass}`}>{item.label}</div>
                            <div className={`text-[11px] truncate ${bodyClass}`}>{item.detail}</div>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  </div>
                )}

                {currentScreen.id in INTRO_CONTENT && (
                  <IntroCard content={INTRO_CONTENT[currentScreen.id as keyof typeof INTRO_CONTENT]} isLight={isLight} />
                )}

                {currentScreen.id === 'focus' && (
                  <div className="space-y-4">
                    <div>
                      <span className={`text-[10px] font-mono uppercase tracking-[0.2em] ${eyebrowClass}`}>01 / Focus</span>
                      <h1 className={`text-2xl sm:text-3xl font-black tracking-tight mt-1 flex items-center gap-2.5 ${headingClass}`}>
                        <Flame size={22} className="text-[#FF5B1F]" /> Your Deep Focus
                      </h1>
                      <p className={`text-xs mt-1.5 leading-relaxed ${bodyClass}`}>
                        Schedule your daily <span className={`font-semibold ${headingClass}`}>study or work session</span>, choose how long you start today, and watch it grow over 60 days.
                      </p>
                    </div>

                    <div className={`p-4 rounded-2xl border space-y-3 ${panelClass}`}>
                      <div className="min-w-0">
                        <div className={`text-sm font-bold flex items-center gap-2 ${headingClass}`}>
                          <span className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${isLight ? 'bg-orange-100 text-[#C2410C]' : 'bg-[#FF5B1F]/15 text-[#FF5B1F]'}`}>
                            <Clock size={14} />
                          </span>
                          Best study or work time
                        </div>
                        <div className={`text-xs mt-0.5 pl-8 ${bodyClass}`}>
                          When are you sharpest to study or work?
                        </div>
                      </div>
                      <div className="pl-0 sm:pl-8">
                        <Time12hPicker value={focusTime} onChange={setFocusTime} compact isLight={isLight} />
                      </div>
                    </div>

                    <div className={`p-4 sm:p-5 rounded-2xl border space-y-4 ${panelClass}`}>
                      {/* Header + prominent duration pill */}
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <div className={`text-sm font-bold ${headingClass}`}>Starting daily goal</div>
                          <div className={`text-[11px] mt-0.5 ${bodyClass}`}>From today, how many minutes to start?</div>
                        </div>
                        <div className={`px-3 py-1.5 rounded-xl border text-right shrink-0 ${
                          isLight ? 'bg-orange-50 border-orange-200' : 'bg-[#FF5B1F]/15 border-[#FF5B1F]/35'
                        }`}>
                          <div className={`text-sm font-mono font-black leading-none tabular-nums ${headingClass}`}>
                            {formatGoalDuration(baseline)}
                          </div>
                          {baseline >= 60 && (
                            <div className={`text-[10px] font-mono leading-tight mt-0.5 tabular-nums ${accentTextClass}`}>
                              {baseline} min
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Slider + clean balanced tick marks */}
                      <div className="space-y-1.5">
                        <input
                          type="range"
                          min="15"
                          max="480"
                          step="15"
                          value={baseline}
                          onChange={(e) => setBaseline(parseInt(e.target.value, 10))}
                          className={`w-full accent-[#FF5B1F] h-1.5 rounded-lg cursor-pointer ${isLight ? 'bg-zinc-200' : 'bg-zinc-800'}`}
                        />
                        <div className={`flex justify-between text-[11px] font-mono font-medium tabular-nums ${isLight ? 'text-zinc-600' : 'text-zinc-300'}`}>
                          <span>15m</span>
                          <span>2h</span>
                          <span>4h</span>
                          <span>6h</span>
                          <span>8h</span>
                        </div>
                      </div>

                      {/* Segmented daily growth pace control */}
                      <div className={`space-y-2 pt-3 border-t ${dividerClass}`}>
                        <div className="flex items-center justify-between">
                          <span className={`text-[10px] font-mono uppercase tracking-[0.16em] ${bodyClass}`}>
                            Daily growth pace
                          </span>
                          <span className={`text-[10px] font-mono ${accentTextClass}`}>
                            Automatic each day
                          </span>
                        </div>
                        <div className={`grid grid-cols-3 gap-1.5 p-1 rounded-xl border ${innerCardClass}`}>
                          {GROWTH_RATES.map((r) => {
                            const active = growthRate === r;
                            return (
                              <button
                                key={r}
                                type="button"
                                onClick={() => setGrowthRate(r)}
                                className={`py-2 px-2 rounded-lg text-center transition-all cursor-pointer ${
                                  active
                                    ? 'bg-[#FF5B1F] text-white shadow-[0_0_16px_rgba(255,91,31,0.35)]'
                                    : isLight
                                    ? 'text-zinc-600 hover:bg-zinc-100'
                                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
                                }`}
                              >
                                <div className="text-xs font-mono font-bold tabular-nums leading-none">
                                  +{(r * 100).toFixed(1)}%
                                </div>
                                <div className={`text-[9px] uppercase tracking-wider mt-1 ${active ? 'text-white/90' : isLight ? 'text-zinc-500' : 'text-zinc-500'}`}>
                                  {RATE_LABELS[r]}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* 4-stage visual growth roadmap: Today -> Day 2 -> Day 30 -> Day 60 */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                        {goalMilestones.map((m, idx) => {
                          const isEnd = idx === goalMilestones.length - 1;
                          return (
                            <div
                              key={m.label}
                              className={`p-3 rounded-xl border flex flex-col gap-1.5 transition-all ${
                                isEnd
                                  ? isLight
                                    ? 'bg-orange-50 border-orange-300'
                                    : 'bg-[#FF5B1F]/15 border-[#FF5B1F]/45'
                                  : innerCardClass
                              }`}
                            >
                              <span
                                className={`text-[10px] font-mono uppercase tracking-wider font-semibold leading-none whitespace-nowrap ${
                                  isEnd ? accentTextClass : isLight ? 'text-zinc-600' : 'text-zinc-300'
                                }`}
                              >
                                {m.label}
                              </span>
                              <div
                                className={`text-[15px] font-mono font-bold tabular-nums leading-tight whitespace-nowrap ${
                                  isEnd ? accentTextClass : headingClass
                                }`}
                              >
                                {m.value}
                              </div>
                              <span
                                className={`text-[10px] font-mono tabular-nums leading-none whitespace-nowrap ${
                                  isEnd ? accentTextClass : bodyClass
                                }`}
                              >
                                {m.sub}
                              </span>
                              <div className={`h-1 w-full rounded-full overflow-hidden mt-0.5 ${isLight ? 'bg-zinc-200' : 'bg-white/[0.08]'}`}>
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-[#FF5B1F] to-[#FF9E6D] transition-all duration-300"
                                  style={{
                                    width: `${m.barPct}%`,
                                    opacity: 0.5 + idx * 0.16,
                                  }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {currentScreen.id === 'body-mind' && (
                  <div className="space-y-5">
                    <div>
                      <span className={`text-[10px] font-mono uppercase tracking-[0.2em] ${eyebrowClass}`}>02 / Body &amp; Mind</span>
                      <h1 className={`text-2xl sm:text-3xl font-black tracking-tight mt-1 ${headingClass}`}>Body &amp; Mind</h1>
                      <p className={`text-xs mt-1.5 ${bodyClass}`}>
                        Anchor your physical energy and mental clarity on your daily plan.
                      </p>
                    </div>

                    <div className={`p-4 rounded-2xl border space-y-3 ${panelClass}`}>
                      <div className="flex items-center justify-between">
                        <span className={`text-sm font-semibold flex items-center gap-2 ${headingClass}`}>
                          <Dumbbell size={16} className="text-[#FF5B1F]" /> Daily workout?
                        </span>
                        <div className="flex gap-1.5">
                          {[true, false].map((val) => (
                            <button
                              key={String(val)}
                              type="button"
                              onClick={() => setWantsWorkout(val)}
                              className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                                wantsWorkout === val
                                  ? 'bg-[#FF5B1F] text-white'
                                  : isLight
                                  ? 'bg-zinc-200 text-zinc-700'
                                  : 'bg-[#221d19] text-zinc-400'
                              }`}
                            >
                              {val ? 'Yes' : 'Skip'}
                            </button>
                          ))}
                        </div>
                      </div>
                      {wantsWorkout && (
                        <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t ${dividerClass}`}>
                          <span className={`text-xs ${bodyClass}`}>Workout time</span>
                          <Time12hPicker value={workoutTime} onChange={setWorkoutTime} compact isLight={isLight} />
                        </div>
                      )}
                    </div>

                    <div className={`p-4 rounded-2xl border space-y-3 ${panelClass}`}>
                      <div className="flex items-center justify-between">
                        <span className={`text-sm font-semibold flex items-center gap-2 ${headingClass}`}>
                          <Brain size={16} className="text-[#FF5B1F]" /> Daily meditation?
                        </span>
                        <div className="flex gap-1.5">
                          {[true, false].map((val) => (
                            <button
                              key={String(val)}
                              type="button"
                              onClick={() => setWantsMeditate(val)}
                              className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                                wantsMeditate === val
                                  ? 'bg-[#FF5B1F] text-white'
                                  : isLight
                                  ? 'bg-zinc-200 text-zinc-700'
                                  : 'bg-[#221d19] text-zinc-400'
                              }`}
                            >
                              {val ? 'Yes' : 'Skip'}
                            </button>
                          ))}
                        </div>
                      </div>
                      {wantsMeditate && (
                        <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t ${dividerClass}`}>
                          <span className={`text-xs ${bodyClass}`}>Meditation time</span>
                          <Time12hPicker value={meditateTime} onChange={setMeditateTime} compact isLight={isLight} />
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {currentScreen.id === 'protocols' && (
                  <ItemPickerSection
                    eyebrow="03 / Growth"
                    title="Daily Protocols"
                    subtitle="These protocols let you grow — simple daily actions checked off on your dashboard."
                    icon={<TrendingUp size={20} className="text-[#FF5B1F]" />}
                    inputPlaceholder="e.g., Read 20 pages, Drink 4L water..."
                    inputValue={protocolInput}
                    onInputChange={setProtocolInput}
                    suggestions={QUICK_PROTOCOLS}
                    items={protocolsList}
                    onAdd={(raw, clear) =>
                      addItem(raw, protocolsList, setProtocolsList, clear ? () => setProtocolInput('') : undefined)
                    }
                    onRemove={(item) => removeItem(item, setProtocolsList)}
                    emptyLabel="Pick a suggestion above or add your own daily growth protocol."
                    isLight={isLight}
                  />
                )}

                {currentScreen.id === 'habits' && (
                  <ItemPickerSection
                    eyebrow="04 / Habits"
                    title="Daily Habits"
                    subtitle="Long-term habits synced directly to your Habits tab for monthly tracking."
                    icon={<Sparkles size={20} className="text-[#FF5B1F]" />}
                    inputPlaceholder="e.g., Walk 30 min, Sleep by 11pm..."
                    inputValue={habitInput}
                    onInputChange={setHabitInput}
                    suggestions={QUICK_HABITS}
                    items={habitsList}
                    onAdd={(raw, clear) =>
                      addItem(raw, habitsList, setHabitsList, clear ? () => setHabitInput('') : undefined)
                    }
                    onRemove={(item) => removeItem(item, setHabitsList)}
                    emptyLabel="Pick a suggestion above or add a habit you want to track every month."
                    isLight={isLight}
                  />
                )}

                {currentScreen.id === 'family' && (
                  <div className="space-y-6">
                    <div>
                      <span className={`text-[10px] font-mono uppercase tracking-[0.2em] ${eyebrowClass}`}>05 / Family</span>
                      <h1 className={`text-2xl sm:text-3xl font-black tracking-tight mt-1 ${headingClass}`}>Show up for who matters.</h1>
                    </div>

                    <div className={`p-5 rounded-2xl border space-y-4 ${panelClass}`}>
                      <div className="flex items-center justify-between">
                        <span className={`text-sm font-semibold flex items-center gap-2 ${headingClass}`}>
                          <Users size={18} className="text-[#FF5B1F]" /> Daily family time?
                        </span>
                        <div className="flex gap-1.5">
                          {[true, false].map((val) => (
                            <button
                              key={String(val)}
                              type="button"
                              onClick={() => setHasFamily(val)}
                              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                                hasFamily === val
                                  ? 'bg-[#FF5B1F] text-white'
                                  : isLight
                                  ? 'bg-zinc-200 text-zinc-700'
                                  : 'bg-[#221d19] text-zinc-400'
                              }`}
                            >
                              {val ? 'Yes' : 'Skip'}
                            </button>
                          ))}
                        </div>
                      </div>
                      {hasFamily && (
                        <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-3 border-t ${dividerClass}`}>
                          <span className={`text-xs ${bodyClass}`}>Adds to Family wheel &amp; Protocols</span>
                          <Time12hPicker value={familyTime} onChange={setFamilyTime} compact isLight={isLight} />
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>

            {/* Footer Controls */}
            <div className="pt-6 flex items-center justify-between gap-3">
              {screenIndex > 0 ? (
                <button
                  type="button"
                  onClick={() => setScreenIndex((i) => Math.max(0, i - 1))}
                  className={`px-4 py-2.5 rounded-xl border text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer ${
                    isLight
                      ? 'bg-zinc-100 hover:bg-zinc-200 border-zinc-200 text-zinc-700'
                      : 'bg-[#1a1613] hover:bg-[#241e1a] border-white/10 text-zinc-300'
                  }`}
                >
                  <ArrowLeft size={14} /> Back
                </button>
              ) : (
                <div />
              )}

              <button
                type="button"
                onClick={() => (isLastScreen ? handleFinish() : setScreenIndex((i) => i + 1))}
                className="px-6 py-3 rounded-xl bg-[#FF5B1F] hover:bg-[#FF7138] text-white text-xs font-bold uppercase tracking-[0.16em] flex items-center gap-2 shadow-[0_0_20px_rgba(255,91,31,0.35)] cursor-pointer"
              >
                {primaryLabel} {isLastScreen ? <Check size={14} /> : <ArrowRight size={14} />}
              </button>
            </div>
          </div>

          {/* RIGHT: LARGE LIVE PROGRESSIVE LIFE WHEEL */}
          <div
            className={`lg:col-span-6 flex flex-col items-center justify-center p-6 rounded-2xl border ${
              isLight
                ? 'bg-orange-50/55 border-orange-200/70'
                : 'bg-[#0b0908] border-white/[0.08]'
            }`}
          >
            <div className="w-full flex items-center justify-between mb-2">
              <span className={`text-xs font-mono uppercase tracking-[0.18em] ${isLight ? 'text-zinc-700' : 'text-zinc-300'}`}>
                Life Wheel
              </span>
              <span className={`text-xs font-mono font-bold ${accentTextClass}`}>{wheelStatusText}</span>
            </div>

            <svg viewBox={`0 0 ${size} ${size}`} className="w-72 h-72 sm:w-80 sm:h-80 overflow-visible">
              {/* Reference rings: circles when < 3 axes, polygon when >= 3 axes */}
              {[0.25, 0.5, 0.75, 1].map((r) =>
                activeAxes.length >= 3 ? (
                  <polygon
                    key={r}
                    points={activeAxes
                      .map((_, i) => {
                        const p = pointAt(i, r);
                        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
                      })
                      .join(' ')}
                    fill="none"
                    stroke={isLight ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.08)'}
                    strokeWidth="1"
                  />
                ) : (
                  <circle
                    key={r}
                    cx={cx}
                    cy={cy}
                    r={radius * r}
                    fill="none"
                    stroke={isLight ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.08)'}
                    strokeWidth="1"
                  />
                )
              )}

              {/* Axis spokes & labels (only active axes) */}
              {activeAxes.map((a, i) => {
                const outer = pointAt(i, 1);
                const labelPt = pointAt(i, 1.22);
                return (
                  <g key={a.id}>
                    <line
                      x1={cx}
                      y1={cy}
                      x2={outer.x}
                      y2={outer.y}
                      stroke={isLight ? 'rgb(var(--accent-rgb) / 0.35)' : 'rgb(var(--accent-rgb) / 0.28)'}
                      strokeWidth="1"
                      className="transition-all duration-300"
                    />
                    <text
                      x={labelPt.x}
                      y={labelPt.y}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill="var(--accent-text)"
                      className="text-[11px] font-mono font-bold tracking-wider transition-all duration-300"
                    >
                      {a.label}
                    </text>
                  </g>
                );
              })}

              {/* Center dot */}
              <circle cx={cx} cy={cy} r={2.5} fill={isLight ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.25)'} />

              {/* Single point (Step 1: Focus only) -> draw line from center to Focus */}
              {activePoints.length === 1 && (
                <line
                  x1={cx}
                  y1={cy}
                  x2={activePoints[0].pt.x}
                  y2={activePoints[0].pt.y}
                  stroke="var(--accent)"
                  strokeWidth="2.5"
                  className="transition-all duration-500 ease-out"
                />
              )}

              {/* Two points -> draw connecting line */}
              {activePoints.length === 2 && (
                <line
                  x1={activePoints[0].pt.x}
                  y1={activePoints[0].pt.y}
                  x2={activePoints[1].pt.x}
                  y2={activePoints[1].pt.y}
                  stroke="var(--accent)"
                  strokeWidth="2.5"
                  className="transition-all duration-500 ease-out"
                />
              )}

              {/* Three or more points -> filled animated polygon */}
              {activePoints.length >= 3 && (
                <polygon
                  points={polygonPoints}
                  fill={isLight ? 'rgb(var(--accent-rgb) / 0.18)' : 'rgb(var(--accent-rgb) / 0.24)'}
                  stroke="var(--accent)"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                  className="transition-all duration-500 ease-out"
                />
              )}

              {/* Active point dots */}
              {activePoints.map((p) => (
                <g key={p.id}>
                  <circle
                    cx={p.pt.x}
                    cy={p.pt.y}
                    r={7}
                    fill="rgb(var(--accent-rgb) / 0.22)"
                    className="transition-all duration-500 ease-out"
                  />
                  <circle
                    cx={p.pt.x}
                    cy={p.pt.y}
                    r={4}
                    fill="var(--accent-text)"
                    className="transition-all duration-500 ease-out"
                  />
                </g>
              ))}
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
};
