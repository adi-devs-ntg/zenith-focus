
import { UserStats, FocusSession, Task, User, SessionVerdict, Habit } from '../types';
import { saveUserStatsToCloud } from './firebase';
const STORAGE_KEY = 'fgx_cognitive_engine_v3';

export const INITIAL_STATS: UserStats = {
  onboardingComplete: false,
  totalFocusSeconds: 0,
  streak: 0,
  trustScore: 75,
  fcr: 0,
  rankLevel: 'Stable',
  // New XP System Defaults
  xp: 0,
  rank: 'Stable' as any,
  isRanked: true,
  consecutiveFailures: 0,
  lastRankChangeTotalSeconds: 0, // Fix linter error
  xpGainLocked: false,
  distractionStrikes: 0,
  lastEvaluationDate: null,
  currentGoalMinutes: 60, // 1 hour default
  lastProcessedDate: null,
  lastStreakUpdateDate: null, // 🔴 Init Strict Streak Variable
  seasonStartDate: null,

  baselineDailyGoal: 1 * 60 * 60, // 1 hour baseline
  growthRate: 0.01,
  lastGrowthDate: null,
  accumulatedGrowth: 0,
  awarenessInterval: 10,
  lastActiveDate: null,
  dailyGoalSeconds: 1 * 60 * 60, // 1 hour
  dreamGoalSeconds: 7 * 60 * 60,
  sessions: [],
  tasks: [],
  habits: [
    { id: 'h1', name: 'Running', goal: 16, color: '#ef4444', records: {} },
    { id: 'h2', name: 'Meditation', goal: 25, color: '#8b5cf6', records: {} },
    { id: 'h3', name: 'Taking a Bath', goal: 5, color: '#06b6d4', records: {} },
    { id: 'h4', name: 'Eating wealthy', goal: 25, color: '#f59e0b', records: {} },
    { id: 'h5', name: 'Drink 2L of water', goal: 25, color: '#3b82f6', records: {} },
    { id: 'h6', name: 'Reading Books', goal: 10, color: '#ec4899', records: {} },
    { id: 'h7', name: 'Stretching', goal: 28, color: '#a3e635', records: {} }
  ],
  journalEntries: [],
  userProfile: null,
  showGoalWidget: false,
  showObjectiveWidget: false,
  showHabitWidget: false,
  scheduledItems: []
};

export const getStats = async (): Promise<UserStats> => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      const today = getTodayDateString();
      const rawTasks: Task[] = (parsed.tasks || INITIAL_STATS.tasks).filter((t: any) => t.title !== 'Primary Directive');
      const rawScheduled = parsed.scheduledItems || [];
      const isNewDay = Boolean(parsed.lastActiveDate && parsed.lastActiveDate !== today);

      // Daily objectives disappear on a new day unless marked repetitive
      const tasks = isNewDay
        ? rawTasks
            .filter(t => t.isRepeating)
            .map(t => ({ ...t, completed: false, totalTimeSpent: 0, completedAt: undefined }))
        : rawTasks;
      const scheduledItems = isNewDay
        ? rawScheduled.filter((s: any) => s.isRepeating).map((s: any) => ({ ...s, completed: false }))
        : rawScheduled;

      return {
        ...INITIAL_STATS,
        ...parsed,
        lastActiveDate: today,
        sessions: parsed.sessions || INITIAL_STATS.sessions,
        tasks,
        habits: parsed.habits || INITIAL_STATS.habits,
        journalEntries: parsed.journalEntries || INITIAL_STATS.journalEntries,
        scheduledItems,
        xp: parsed.xp ?? INITIAL_STATS.xp // Ensure xp is not undefined
      };
    }
    return INITIAL_STATS;
  } catch (e) {
    console.error("Error loading stats:", e);
    return INITIAL_STATS;
  }
};

// Internal throttling for LocalStorage writes to prevent UI lag
let saveTimeout: NodeJS.Timeout | null = null;
let pendingStats: UserStats | null = null;

export const saveStats = async (stats: UserStats) => {
  pendingStats = stats;
  
  if (saveTimeout) return;

  saveTimeout = setTimeout(() => {
    try {
      if (pendingStats) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(pendingStats));
        const uid = pendingStats.userProfile?.id;
        if (uid && uid !== 'local-operator') {
          saveUserStatsToCloud(uid, pendingStats);
        }
      }
    } catch (e) {
      console.error('Debounced save failed', e);
    } finally {
      saveTimeout = null;
    }
  }, 1000); // Wait 1 second before writing to disk
};

export const calculateVerdict = (presenceRatio: number, durationSeconds: number, goalSeconds: number, trustScore: number): SessionVerdict => {
  const strictnessThreshold = 0.7 + (1 - trustScore / 100) * 0.25;
  
  // Stopwatch specific logic: goalSeconds is 0
  if (goalSeconds === 0) {
    if (durationSeconds < 600) return 'INVALID'; // Minimum 10 minutes required
  } else if (durationSeconds < goalSeconds * 0.9) {
    return 'INVALID';
  }

  if (presenceRatio < strictnessThreshold) return 'PARTIAL';
  return 'VERIFIED';
};

export const mockLogin = (): User => {
  return {
    id: 'mock-vanguard-user',
    name: 'Vanguard Operator',
    email: 'operator@zenith.ai',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=vanguard'
  };
};

export const getTodayDateString = () => new Date().toISOString().split('T')[0];
