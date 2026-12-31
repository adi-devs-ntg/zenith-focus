import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, Zap, Flame, X, Target, Timer, SlidersHorizontal, ArrowRight } from 'lucide-react';
import { Task, ScheduledItem } from '../types';
import { retrieveRelevantArcQuotes } from '../utils/arcQuoteLibrary';
import { getExcludedObjectiveTitles, getPendingObjectives } from '../utils/objectives';

interface IdleSessionModalProps {
  isOpen: boolean;
  idleMinutes?: number;
  pendingTasks?: Task[];
  scheduledItems?: ScheduledItem[];
  isBlackText?: boolean;
  onStartSession: (durationMinutes: number, taskId?: string, taskTitle?: string) => void;
  onDismiss: () => void;
  onOpenCustomTimer: () => void;
}

const PRIORITY_WEIGHT: Record<string, number> = { high: 3, medium: 2, low: 1 };

interface SessionPreset {
  mins: number;
  title: string;
  desc: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  recommended?: boolean;
}

const SESSION_PRESETS: SessionPreset[] = [
  {
    mins: 25,
    title: 'Sprint',
    desc: 'Pomodoro',
    icon: Timer,
  },
  {
    mins: 45,
    title: 'Deep Work',
    desc: 'Deep Focus',
    icon: Zap,
    recommended: true,
  },
  {
    mins: 60,
    title: 'Grind',
    desc: 'Long Grind',
    icon: Flame,
  },
];

const IDLE_PROMPTS: { headline: string; subtitle: string }[] = [
  { headline: 'Momentum starts with one minute.', subtitle: 'Lock into a block and let focus carry the rest.' },
  { headline: 'Your future self is watching this pause.', subtitle: 'Turn idle time into real progress right now.' },
  { headline: 'Small starts beat perfect plans.', subtitle: 'Pick a timer and get your hands moving.' },
  { headline: 'Silence the drift. Claim this hour.', subtitle: 'One focused sprint can change the whole day.' },
  { headline: 'You are closer than you think.', subtitle: 'Start the next block and build unstoppable rhythm.' },
  { headline: 'Action cures hesitation.', subtitle: 'Choose a focus window and begin.' },
  { headline: 'Great days are built in focused blocks.', subtitle: 'Step back in and make the next stretch count.' },
  { headline: 'Don’t wait to feel ready.', subtitle: 'Press start — clarity shows up once you begin.' },
];

const LAST_PROMPT_KEY = 'zenith_last_idle_prompt_idx';

const pickNextIdlePrompt = () => {
  let prevIdx = -1;
  try {
    prevIdx = Number(localStorage.getItem(LAST_PROMPT_KEY));
  } catch {
    // ignore storage errors
  }
  const candidates = IDLE_PROMPTS.map((_, idx) => idx).filter(idx => idx !== prevIdx);
  const nextIdx = candidates[Math.floor(Math.random() * candidates.length)];
  try {
    localStorage.setItem(LAST_PROMPT_KEY, String(nextIdx));
  } catch {
    // ignore storage errors
  }
  return IDLE_PROMPTS[nextIdx];
};

const DEFAULT_QUOTE =
  'Stop negotiating with hesitation. Pick an execution block and prove your discipline right now.';

export const IdleSessionModal: React.FC<IdleSessionModalProps> = ({
  isOpen,
  idleMinutes = 5,
  pendingTasks = [],
  scheduledItems = [],
  isBlackText = false,
  onStartSession,
  onDismiss,
  onOpenCustomTimer,
}) => {
  const [selectedMins, setSelectedMins] = useState<number>(60);
  const [selectedTask, setSelectedTask] = useState<{ id: string; title: string; duration: number } | null>(null);
  const [quote, setQuote] = useState<string>(DEFAULT_QUOTE);
  const [idlePrompt, setIdlePrompt] = useState(() => IDLE_PROMPTS[0]);

  const stripDuration = (raw: string) =>
    (raw || '')
      .toLowerCase()
      .replace(/\b(\d+\s*(?:h|hr|hrs|hour|hours|m|min|mins|minute|minutes)|session|block|sprint)\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim();

  const excludedList = getExcludedObjectiveTitles(pendingTasks).map(stripDuration).filter(Boolean);
  const excludedTitles = new Set(excludedList);
  const isExcludedScheduleItem = (title: string): boolean => {
    const norm = (title || '').trim().toLowerCase();
    const base = stripDuration(title);
    return excludedTitles.has(norm) || excludedTitles.has(base);
  };
  const missedObjective = (Array.isArray(scheduledItems) ? scheduledItems : [])
    .filter(item => {
      if (!item || item.completed) return false;
      if (String(item.id || '').startsWith('onboard-')) return false;
      if (item.category && !['focus', 'work', 'study', 'urgent'].includes(item.category)) return false;
      if (/family|fun|meditat|workout|deep focus:/i.test(item.title || '')) return false;
      if (isExcludedScheduleItem(item.title || '')) return false;
      const targetMs = new Date(item.targetDateTime).getTime();
      return !Number.isNaN(targetMs) && targetMs < Date.now();
    })
    .sort((a, b) => new Date(b.targetDateTime).getTime() - new Date(a.targetDateTime).getTime())[0] || null;

  const handleLaunch = useCallback(() => {
    if (selectedTask) {
      onStartSession(selectedTask.duration, selectedTask.id, selectedTask.title);
    } else {
      onStartSession(selectedMins);
    }
  }, [selectedTask, selectedMins, onStartSession]);

  useEffect(() => {
    // Only promote mainWindow when rendered in-app; external floating popup manages its own always-on-top window
    const shouldManageMainTop =
      typeof window !== 'undefined' &&
      Boolean(window.electronAPI?.setAlwaysOnTop) &&
      !window.electronAPI?.showFloatingPopup;

    if (isOpen) {
      if (shouldManageMainTop) {
        window.electronAPI?.setAlwaysOnTop?.(true);
      }
      setIdlePrompt(pickNextIdlePrompt());
      try {
        const quotes = retrieveRelevantArcQuotes('idle procrastination delay excuses action discipline', [], 5);
        if (quotes && quotes.length > 0) {
          const randomQ = quotes[Math.floor(Math.random() * quotes.length)].quote;
          setQuote(randomQ);
        }
      } catch {
        // Fallback to default quote
      }
    }
    return () => {
      if (shouldManageMainTop) {
        window.electronAPI?.setAlwaysOnTop?.(false);
      }
    };
  }, [isOpen]);

  // Keyboard shortcut listener for Enter and Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onDismiss();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleLaunch();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleLaunch, onDismiss]);

  const validPendingTasks = getPendingObjectives(pendingTasks)
    .sort((a, b) => (PRIORITY_WEIGHT[b.priority] || 2) - (PRIORITY_WEIGHT[a.priority] || 2));

  const selectedPreset = SESSION_PRESETS.find(p => p.mins === selectedMins);
  const primaryLabel = selectedTask
    ? `Start ${selectedTask.duration}m Task`
    : `Start ${selectedMins}m ${selectedPreset?.title || 'Session'}`;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-[100000] popup-backdrop flex items-center justify-center p-4"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="standby-modal-title"
            initial={{ scale: 0.98, opacity: 1, y: 6 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.96, opacity: 0, y: 6 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="popup-card preserve-case-scope w-full max-h-[90vh] flex flex-col rounded-3xl p-6 sm:p-7 relative font-sans select-none overflow-hidden"
            style={{ maxWidth: 'min(92vw, calc(32.5rem * var(--popup-scale, 1)))' }}
          >
            <div className="absolute top-0 left-0 right-0 h-[2px] bg-[#FF5B1F]" />
            {/* Header */}
            <div className="flex items-start justify-between gap-4 mb-5 shrink-0">
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <span className={`w-1.5 h-1.5 rounded-full ${isBlackText ? 'bg-slate-700' : 'bg-zinc-400'}`} />
                  <span className={`text-[11px] font-mono uppercase tracking-wider font-medium tabular-nums ${
                    isBlackText ? 'text-zinc-600' : 'text-zinc-400'
                  }`}>
                    Standby · {idleMinutes}m idle
                  </span>
                </div>
                <h2
                  id="standby-modal-title"
                  className={`text-lg font-bold tracking-tight ${isBlackText ? 'text-slate-900' : 'text-white'}`}
                >
                  {missedObjective ? `You missed "${missedObjective.title}"` : idlePrompt.headline}
                </h2>
                <p className={`text-xs mt-1 leading-relaxed ${isBlackText ? 'text-zinc-600' : 'text-zinc-400'}`}>
                  {missedObjective
                    ? `Scheduled for ${missedObjective.timeFormatted}. Focus on it right now to get back on track.`
                    : idlePrompt.subtitle}
                </p>
              </div>

              <button
                type="button"
                onClick={onDismiss}
                aria-label="Dismiss and snooze"
                className={`w-8 h-8 flex items-center justify-center rounded-lg transition-colors cursor-pointer shrink-0 ${
                  isBlackText
                    ? 'text-zinc-500 hover:text-slate-900 hover:bg-black/[0.06]'
                    : 'text-zinc-500 hover:text-white hover:bg-white/[0.06]'
                }`}
                title="Dismiss / Snooze (Esc)"
              >
                <X size={16} />
              </button>
            </div>

            {/* Preset Session Cards */}
            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-0.5">
            <div className="grid grid-cols-3 gap-2.5 mb-5">
              {SESSION_PRESETS.map((preset) => {
                const Icon = preset.icon;
                const isSelected = !selectedTask && selectedMins === preset.mins;

                const cardClasses = isBlackText
                  ? isSelected
                    ? 'border-slate-900/50 bg-black/[0.06]'
                    : 'border-black/10 bg-black/[0.03] hover:border-black/20 hover:bg-black/[0.05]'
                  : isSelected
                    ? 'border-white/50 bg-white/[0.08]'
                    : 'border-white/[0.08] bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.04]';

                return (
                  <button
                    key={preset.mins}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setSelectedMins(preset.mins);
                      setSelectedTask(null);
                    }}
                    onDoubleClick={handleLaunch}
                    className={`w-full p-3.5 rounded-xl border text-left transition-colors cursor-pointer flex flex-col justify-between min-w-0 ${cardClasses}`}
                  >
                    <div className="w-full flex items-center justify-between gap-2 mb-3">
                      <div className={`font-mono tabular-nums leading-none ${isBlackText ? 'text-slate-900' : 'text-white'}`}>
                        <span className="text-xl font-bold tracking-tight">{preset.mins}</span>
                        <span className="text-xs font-medium text-zinc-500 ml-1">m</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {preset.recommended && (
                          <span className={`text-[9px] font-mono uppercase tracking-wider font-semibold ${
                            isBlackText ? 'text-slate-700' : 'text-zinc-300'
                          }`}>
                            Optimal
                          </span>
                        )}
                        <Icon
                          size={14}
                          className={
                            isSelected
                              ? isBlackText ? 'text-slate-900 shrink-0' : 'text-white shrink-0'
                              : 'text-zinc-500 shrink-0'
                          }
                        />
                      </div>
                    </div>

                    <div className="min-w-0 w-full">
                      <div className={`text-xs font-semibold whitespace-nowrap ${isBlackText ? 'text-slate-900' : 'text-white'}`}>
                        {preset.title}
                      </div>
                      <p className={`text-[11px] mt-0.5 leading-snug ${isBlackText ? 'text-zinc-600' : 'text-zinc-400'}`}>
                        {preset.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Target Pending Objectives (if available) */}
            {validPendingTasks.length > 0 && (
              <div className="mb-5">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500 font-semibold">
                    Or Target Active Stream
                  </span>
                  <div className={`flex-1 h-px ${isBlackText ? 'bg-black/10' : 'bg-white/[0.08]'}`} />
                </div>

                <div className="space-y-1.5 max-h-[160px] overflow-y-auto custom-scrollbar pr-1">
                  {validPendingTasks.map(task => {
                    const isTaskSelected = selectedTask?.id === task.id;
                    const dur = task.defaultDuration || 45;

                    const taskClasses = isBlackText
                      ? isTaskSelected
                        ? 'border-slate-900/50 bg-black/[0.06]'
                        : 'border-black/10 bg-black/[0.025] hover:bg-black/[0.05] hover:border-black/20'
                      : isTaskSelected
                        ? 'border-white/50 bg-white/[0.08]'
                        : 'border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.04] hover:border-white/15';

                    return (
                      <button
                        key={task.id}
                        type="button"
                        aria-pressed={isTaskSelected}
                        onClick={() => {
                          setSelectedTask({ id: task.id, title: task.title, duration: dur });
                          setSelectedMins(dur);
                        }}
                        onDoubleClick={() => onStartSession(dur, task.id, task.title)}
                        className={`w-full p-2.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between group min-w-0 ${taskClasses}`}
                      >
                        <div className="flex items-center gap-2.5 truncate min-w-0 pr-2">
                          <Target
                            size={13}
                            className={
                              isTaskSelected
                                ? isBlackText ? 'text-slate-900 shrink-0' : 'text-white shrink-0'
                                : 'text-zinc-500 shrink-0'
                            }
                          />
                          <span className={`text-xs font-medium truncate ${isBlackText ? 'text-slate-900' : 'text-zinc-200'}`}>
                            {task.title}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className={`text-[10px] font-mono px-2 py-0.5 rounded border tabular-nums ${
                            isBlackText
                              ? 'text-zinc-600 bg-black/[0.04] border-black/10'
                              : 'text-zinc-400 bg-white/[0.04] border-white/[0.08]'
                          }`}>
                            {dur}m
                          </span>
                          <ArrowRight size={12} className={`transition-colors ${
                            isBlackText ? 'text-zinc-400 group-hover:text-slate-900' : 'text-zinc-500 group-hover:text-white'
                          }`} />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Editorial Quote */}
            <div className={`border-l-2 pl-3 py-0.5 mb-5 text-[11px] leading-relaxed ${
              isBlackText ? 'border-black/15 text-zinc-600' : 'border-zinc-700 text-zinc-400'
            }`}>
              <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500 mr-1.5">
                Zeincy:
              </span>
              <span className={`italic ${isBlackText ? 'text-zinc-700' : 'text-zinc-300'}`}>"{quote}"</span>
            </div>

            </div>

            {/* Action Row */}
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0 pt-1">
              <button
                type="button"
                onClick={handleLaunch}
                className="flex-1 min-w-[190px] h-10 px-4 bg-[#FF5B1F] hover:bg-[#FF7138] text-white rounded-xl font-bold text-xs tracking-wider uppercase transition-all flex items-center justify-center gap-2 cursor-pointer shadow-[0_0_20px_rgba(255,91,31,0.38)] active:scale-[0.99] whitespace-nowrap"
              >
                <Play size={12} className="fill-current shrink-0" />
                <span>{primaryLabel}</span>
              </button>

              <button
                type="button"
                onClick={onOpenCustomTimer}
                className={`h-10 px-3.5 rounded-xl font-medium text-xs transition-colors border flex items-center justify-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap ${
                  isBlackText
                    ? 'bg-black/[0.05] hover:bg-black/[0.09] text-slate-800 border-black/10'
                    : 'bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 hover:text-white border-white/10'
                }`}
                title="Configure custom duration"
              >
                <SlidersHorizontal size={13} />
                <span>Custom</span>
              </button>

              <button
                type="button"
                onClick={onDismiss}
                className={`h-10 px-3.5 rounded-xl font-medium text-xs transition-colors border cursor-pointer shrink-0 whitespace-nowrap ${
                  isBlackText
                    ? 'bg-black/[0.05] hover:bg-black/[0.09] text-zinc-600 hover:text-slate-900 border-black/10'
                    : 'bg-white/[0.04] hover:bg-white/[0.08] text-zinc-400 hover:text-zinc-200 border-white/10'
                }`}
              >
                Snooze (5m)
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
