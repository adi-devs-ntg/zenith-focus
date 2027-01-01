
export enum TimerMode {
  POMODORO = 'POMODORO',
  TIMER = 'TIMER',
  STOPWATCH = 'STOPWATCH'
}

export enum PomodoroState {
  WORK = 'WORK',
  BREAK = 'BREAK'
}

export enum Rank {
  STABLE = 'Stable',
  DRIFTER = 'Drifter',
  SEEKER = 'Seeker',
  BUILDER = 'Builder',
  MONK = 'Monk',
  SHADOW = 'Shadow',
  VANGUARD = 'Vanguard'
}

export type SessionVerdict = 'VERIFIED' | 'PARTIAL' | 'INVALID';

export interface BlockedApp {
  id: string;
  name: string;
  icon: string;
  tier: 'HARD' | 'SOFT';
  limit: number; // Daily limit in minutes
  used: number; // Daily used in minutes
  weekStartDate: number; // Timestamp of when the limit was set/reset
  isLocked: boolean; // True if locked
}

export interface FocusSession {
  id: string;
  timestamp: number;
  duration: number; // seconds
  date: string; // YYYY-MM-DD
  taskId?: string;
  verdict: SessionVerdict;
  integrityScore: number;
  plannedDuration?: number;
  recoveryEvents: number;
  tabViolations?: number; // Added
  fss?: number; // Focus Session Score
  sessionRank?: string; // e.g. 'S', 'A', 'B'
  isEarlyExit?: boolean;
  cvMode?: 'OFF' | 'ON_PASS' | 'ON_FAIL';
  type?: 'WORK' | 'BREAK'; // Added to distinguish session types
}

export interface User {
  id: string;
  name: string;
  email: string;
  avatar: string;
}

export interface Task {
  id: string;
  title: string;
  isRepeating: boolean;
  priority: 'low' | 'medium' | 'high';
  defaultDuration?: number; // Pre-selected focus duration
  totalTimeSpent: number;
  completed: boolean;
  completedAt?: number;
  color: string;

  // Kanban Fields
  status: 'todo' | 'in-progress' | 'done';
  subtasks: { id: string; title: string; completed: boolean }[];
  tags: string[];
  category?: 'objective' | 'mission'; // null/undefined -> Default/Legacy behavior
  scheduledTime?: string; // e.g. "14:30" or "02:30 PM"
  scheduledDate?: string; // e.g. "2026-10-11"
  scheduledAlertEnabled?: boolean;
}

export interface Habit {
  id: string;
  name: string;
  goal: number; // monthly goal
  color: string;
  category?: string;
  records: Record<string, boolean>; // date string -> completed
}

export interface JournalEntry {
  id: string;
  date: string; // YYYY-MM-DD
  timestamp: number;
  feeling: string;
  mood: string; // Emoji
  gratitude: string[]; // 3 items
  notes: string;
  tags: string[];
}

export interface UserStats {
  onboardingComplete: boolean;
  totalFocusSeconds: number;
  streak: number;
  trustScore: number; // 0-100
  fcr: number; // Focus Consistency Rating (0-100)
  rankLevel: 'Vanguard' | 'Alpha' | 'Stable' | 'Volatile' | 'Unstable'; // Deprecated but kept for compatibility

  // New Ranking System
  xp: number; // 0 - 1100
  rank: Rank;
  isRanked: boolean; // New field to track if user has unlocked ranking
  consecutiveFailures: number;
  xpGainLocked: boolean;
  distractionStrikes: number;
  lastEvaluationDate: string | null; // YYYY-MM-DD
  currentGoalMinutes: number; // For goal locking
  lastProcessedDate: string | null; // YYYY-MM-DD
  lastStreakUpdateDate: string | null; // 🔴 REQUIRED STATE VARIABLE: Tracks last streak evaluation
  seasonStartDate: string | null; // YYYY-MM-DD
  lastRankChangeTotalSeconds: number; // Snapshot of totalFocusSeconds when rank changed

  // Growth System
  baselineDailyGoal: number; // The user's starting point (in seconds)
  growthRate: 0.01 | 0.015 | 0.02; // 1%, 1.5%, 2%
  lastGrowthDate: string | null; // YYYY-MM-DD
  accumulatedGrowth: number; // Total seconds added

  awarenessInterval: number; // minutes: 5, 10, 15
  lastActiveDate: string | null;
  dailyGoalSeconds: number; // Current required daily focus (calculated)
  dreamGoalSeconds: number; // Long term target
  sessions: FocusSession[];
  tasks: Task[];
  habits: Habit[];
  journalEntries: JournalEntry[];
  userProfile: User | null;

  // Widget Settings
  showGoalWidget: boolean;
  showObjectiveWidget: boolean;
  showHabitWidget: boolean;
  scheduledItems?: ScheduledItem[];

  // Shorts & Reels Blocker + separate daily streak
  shortContentBlockerEnabled?: boolean;
  shortsFreeStreak?: number;
  shortsFreeLastDate?: string;
}

export interface ScheduledItem {
  id: string;
  title: string;
  targetDateTime: string; // ISO 8601 string (e.g., '2026-10-11T14:30:00')
  timeFormatted: string; // e.g., '14:30' or '2:30 PM'
  dateFormatted: string; // e.g., '2026-10-11'
  description?: string;
  category?: 'focus' | 'work' | 'study' | 'habit' | 'break' | 'urgent';
  priority?: 'low' | 'medium' | 'high';
  durationMinutes?: number;
  completed?: boolean;
  alerted?: boolean;
  createdAt: number;
  isRepeating?: boolean; // Repeat daily
}


