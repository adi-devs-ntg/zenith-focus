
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
  scheduledItems: [],
  shortContentBlockerEnabled: true,
  shortsFreeStreak: 0,
  shortsFreeLastDate: ''
};

export const SHORT_CONTENT_BLOCKER_KEY = 'zenith_short_content_blocker_v1';

export const readShortContentBlockerEnabled = (): boolean => {
  if (typeof localStorage === 'undefined') return true;
  try {
    return localStorage.getItem(SHORT_CONTENT_BLOCKER_KEY) !== 'false';
  } catch {
    return true;
  }
};

export const writeShortContentBlockerEnabled = (enabled: boolean): void => {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(SHORT_CONTENT_BLOCKER_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore storage errors
  }
};

const getYesterdayLocalDateString = (): string => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

/** Auto-increments the separate No Shorts & Reels daily streak when protection is ON. */
export const applyShortsFreeDailyRollover = (stats: UserStats): UserStats => {
  const enabled = stats.shortContentBlockerEnabled !== false && readShortContentBlockerEnabled();
  if (!enabled) return stats;
  const today = getLocalDateString();
  if (stats.shortsFreeLastDate === today) return stats;
  const yesterday = getYesterdayLocalDateString();
  const nextStreak =
    stats.shortsFreeLastDate === yesterday
      ? (stats.shortsFreeStreak || 0) + 1
      : 1;
  return {
    ...stats,
    shortContentBlockerEnabled: true,
    shortsFreeStreak: nextStreak,
    shortsFreeLastDate: today,
  };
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
            .map(({ completedAt: _dropped, ...t }) => ({ ...t, completed: false, totalTimeSpent: 0 }))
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
let saveTimeout: ReturnType<typeof setTimeout> | null = null;
let pendingStats: UserStats | null = null;
let pendingSkipCloud = false;

const writeStatsNow = (skipCloud = false) => {
  if (!pendingStats) return;
  const snapshot = pendingStats;
  pendingStats = null;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    const uid = snapshot.userProfile?.id;
    if (!skipCloud && uid && uid !== 'local-operator') {
      saveUserStatsToCloud(uid, snapshot);
    }
  } catch (e) {
    console.error('Save failed', e);
  }
};

export const flushPendingSave = () => {
  if (saveTimeout) {
    clearTimeout(saveTimeout);
    saveTimeout = null;
  }
  if (pendingStats) {
    writeStatsNow(pendingSkipCloud);
    pendingSkipCloud = false;
  }
};

export const saveStats = async (stats: UserStats, options?: { skipCloud?: boolean }) => {
  pendingStats = stats;
  pendingSkipCloud = Boolean(options?.skipCloud) && (!saveTimeout || pendingSkipCloud);

  if (saveTimeout) return;

  saveTimeout = setTimeout(() => {
    saveTimeout = null;
    const skip = pendingSkipCloud;
    pendingSkipCloud = false;
    writeStatsNow(skip);
  }, 1000); // Wait 1 second before writing to disk
};

const sessionKey = (s: FocusSession): string =>
  s.id || `${s.date}|${s.timestamp || ''}|${s.duration}|${s.type || ''}`;

const mergeById = <T extends { id: string }>(cloudItems: T[] = [], localItems: T[] = []): T[] => {
  const map = new Map<string, T>();
  for (const item of cloudItems) {
    if (item && item.id) map.set(item.id, item);
  }
  for (const item of localItems) {
    if (item && item.id) map.set(item.id, item);
  }
  return Array.from(map.values());
};

/** Non-destructively merges local and cloud UserStats so sessions and habits are never wiped. */
export const mergeUserStats = (
  local: UserStats,
  cloud: Partial<UserStats> | null | undefined
): { merged: UserStats; localHasMore: boolean } => {
  if (!cloud) {
    const hasRealLocal =
      (local.sessions?.length || 0) > 0 ||
      (local.totalFocusSeconds || 0) > 0 ||
      Boolean(local.onboardingComplete);
    return { merged: local, localHasMore: hasRealLocal };
  }

  // Sessions: union by id (fallback date|timestamp|duration|mode)
  const localSessions = Array.isArray(local.sessions) ? local.sessions : [];
  const cloudSessions = Array.isArray(cloud.sessions) ? cloud.sessions : [];
  const sessionMap = new Map<string, FocusSession>();
  for (const s of cloudSessions) if (s) sessionMap.set(sessionKey(s), s);
  let localAddedSession = false;
  for (const s of localSessions) {
    if (!s) continue;
    const k = sessionKey(s);
    if (!sessionMap.has(k)) localAddedSession = true;
    sessionMap.set(k, s);
  }
  const sessions = Array.from(sessionMap.values()).sort(
    (a, b) => (a.timestamp || 0) - (b.timestamp || 0)
  );

  // Habits: union by id and preserve every checked date record from both devices
  const localHabits = Array.isArray(local.habits) ? local.habits : [];
  const cloudHabits = Array.isArray(cloud.habits) ? cloud.habits : [];
  const habitMap = new Map<string, Habit>();
  for (const h of cloudHabits) {
    if (h && h.id) habitMap.set(h.id, { ...h, records: { ...(h.records || {}) } });
  }
  let localAddedHabitData = false;
  for (const h of localHabits) {
    if (!h || !h.id) continue;
    const existing = habitMap.get(h.id);
    if (!existing) {
      if (Object.keys(h.records || {}).length > 0) localAddedHabitData = true;
      habitMap.set(h.id, { ...h, records: { ...(h.records || {}) } });
    } else {
      const mergedRecords: Record<string, boolean> = { ...(existing.records || {}) };
      for (const [date, done] of Object.entries(h.records || {})) {
        if (done && !mergedRecords[date]) {
          mergedRecords[date] = true;
          localAddedHabitData = true;
        }
      }
      habitMap.set(h.id, { ...existing, ...h, records: mergedRecords });
    }
  }
  const habits = Array.from(habitMap.values());

  // Tasks: union by id, keeping completed / higher time spent
  const localTasks = Array.isArray(local.tasks) ? local.tasks : [];
  const cloudTasks = Array.isArray(cloud.tasks) ? cloud.tasks : [];
  const taskMap = new Map<string, Task>();
  for (const t of cloudTasks) if (t && t.id) taskMap.set(t.id, t);
  let localAddedTask = false;
  for (const t of localTasks) {
    if (!t || !t.id) continue;
    const prev = taskMap.get(t.id);
    if (!prev) {
      taskMap.set(t.id, t);
      localAddedTask = true;
    } else {
      const pickLocal =
        (t.completed && !prev.completed) ||
        (t.totalTimeSpent || 0) > (prev.totalTimeSpent || 0);
      taskMap.set(t.id, pickLocal ? t : prev);
      if (pickLocal) localAddedTask = true;
    }
  }
  const tasks = Array.from(taskMap.values());

  const journalEntries = mergeById(
    Array.isArray(cloud.journalEntries) ? cloud.journalEntries : [],
    Array.isArray(local.journalEntries) ? local.journalEntries : []
  );
  const scheduledItems = mergeById(
    Array.isArray(cloud.scheduledItems) ? cloud.scheduledItems : [],
    Array.isArray(local.scheduledItems) ? local.scheduledItems : []
  );

  const totalFocusSeconds = Math.max(local.totalFocusSeconds || 0, cloud.totalFocusSeconds || 0);
  const xp = Math.max(local.xp || 0, cloud.xp || 0);
  const streak = Math.max(local.streak || 0, cloud.streak || 0);
  const onboardingComplete = Boolean(local.onboardingComplete || cloud.onboardingComplete);
  const shortContentBlockerEnabled =
    typeof local.shortContentBlockerEnabled === 'boolean'
      ? local.shortContentBlockerEnabled
      : typeof cloud.shortContentBlockerEnabled === 'boolean'
      ? cloud.shortContentBlockerEnabled
      : true;
  const shortsFreeStreak = shortContentBlockerEnabled
    ? Math.max(local.shortsFreeStreak || 0, cloud.shortsFreeStreak || 0)
    : 0;
  const shortsFreeLastDate = shortContentBlockerEnabled
    ? ((local.shortsFreeLastDate || '') >= (cloud.shortsFreeLastDate || '')
        ? local.shortsFreeLastDate || ''
        : cloud.shortsFreeLastDate || '')
    : '';

  const localHasMore =
    localAddedSession ||
    localAddedHabitData ||
    localAddedTask ||
    (local.totalFocusSeconds || 0) > (cloud.totalFocusSeconds || 0) ||
    (local.xp || 0) > (cloud.xp || 0) ||
    (local.streak || 0) > (cloud.streak || 0) ||
    journalEntries.length > (cloud.journalEntries?.length || 0) ||
    scheduledItems.length > (cloud.scheduledItems?.length || 0) ||
    (Boolean(local.onboardingComplete) && !cloud.onboardingComplete);

  const merged: UserStats = {
    ...INITIAL_STATS,
    ...cloud,
    ...local,
    sessions,
    habits,
    tasks,
    journalEntries,
    scheduledItems,
    totalFocusSeconds,
    xp,
    streak,
    onboardingComplete,
    shortContentBlockerEnabled,
    shortsFreeStreak,
    shortsFreeLastDate,
    dailyGoalSeconds: cloud.dailyGoalSeconds || local.dailyGoalSeconds || INITIAL_STATS.dailyGoalSeconds,
    currentGoalMinutes: cloud.currentGoalMinutes || local.currentGoalMinutes || INITIAL_STATS.currentGoalMinutes,
    dreamGoalSeconds: cloud.dreamGoalSeconds || local.dreamGoalSeconds || INITIAL_STATS.dreamGoalSeconds,
    trustScore: typeof cloud.trustScore === 'number' ? Math.max(local.trustScore || 0, cloud.trustScore) : local.trustScore,
    userProfile: local.userProfile || cloud.userProfile || null,
  };

  return { merged, localHasMore };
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

// Local calendar date (YYYY-MM-DD) used exclusively for the shared 45m rest pool
// so daily reset aligns with local midnight without altering UTC-based streaks/XP/logs.
export const getLocalDateString = (d: Date = new Date()): string => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const SHARED_POOL_STORAGE_KEY = 'zenith_shared_distraction_pool_v1';

export interface SharedDistractionPool {
  date: string;
  usedMinutes: number;
  usedSeconds: number;
}

export const readSharedDistractionPool = (): SharedDistractionPool => {
  const today = getLocalDateString();
  try {
    const raw = localStorage.getItem(SHARED_POOL_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && parsed.date === today) {
      const usedSeconds =
        typeof parsed.usedSeconds === 'number'
          ? Math.max(0, parsed.usedSeconds)
          : typeof parsed.usedMinutes === 'number'
            ? Math.max(0, parsed.usedMinutes * 60)
            : 0;
      return { date: today, usedSeconds, usedMinutes: usedSeconds / 60 };
    }
  } catch {
    // ignore storage errors
  }
  return { date: today, usedMinutes: 0, usedSeconds: 0 };
};

export const addSharedDistractionUsageSeconds = (seconds: number, maxMinutes: number): number => {
  const current = readSharedDistractionPool();
  const maxSeconds = Math.max(0, maxMinutes * 60);
  const delta = Math.max(0, seconds);
  const nextUsedSeconds = Math.min(maxSeconds, Math.max(0, current.usedSeconds + delta));
  try {
    localStorage.setItem(
      SHARED_POOL_STORAGE_KEY,
      JSON.stringify({
        date: current.date,
        usedSeconds: nextUsedSeconds,
        usedMinutes: nextUsedSeconds / 60
      })
    );
  } catch {
    // ignore storage errors
  }
  return nextUsedSeconds;
};

export const mergeSharedDistractionPool = (
  cloudPool: { date?: string; usedSeconds?: number } | null | undefined,
  maxMinutes: number
): { date: string; usedSeconds: number; localWasAhead: boolean } => {
  const local = readSharedDistractionPool();
  const maxSeconds = Math.max(0, maxMinutes * 60);
  if (!cloudPool || cloudPool.date !== local.date || typeof cloudPool.usedSeconds !== 'number') {
    return { date: local.date, usedSeconds: local.usedSeconds, localWasAhead: local.usedSeconds > 0 };
  }
  const cloudSeconds = Math.min(maxSeconds, Math.max(0, cloudPool.usedSeconds));
  const mergedSeconds = Math.max(local.usedSeconds, cloudSeconds);
  if (mergedSeconds > local.usedSeconds) {
    try {
      localStorage.setItem(
        SHARED_POOL_STORAGE_KEY,
        JSON.stringify({
          date: local.date,
          usedSeconds: mergedSeconds,
          usedMinutes: mergedSeconds / 60
        })
      );
    } catch {
      // ignore storage errors
    }
  }
  return {
    date: local.date,
    usedSeconds: mergedSeconds,
    localWasAhead: local.usedSeconds > cloudSeconds
  };
};

export const addSharedDistractionUsage = (minutes: number, maxMinutes: number): number =>
  addSharedDistractionUsageSeconds(minutes * 60, maxMinutes) / 60;
