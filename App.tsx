import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'framer-motion';
import { TimerMode, PomodoroState, UserStats, JournalEntry, SessionVerdict, Task, User, Habit, FocusSession, BlockedApp, Rank } from './types';
import { DEFAULT_WORK_TIME, DEFAULT_BREAK_TIME, DEFAULT_TIMER_TIME, MODE_LABELS, BLOCKED_APPS, BLOCKED_PROCESSES, BLOCKED_TITLES, SHARED_DISTRACTION_LIMIT_MINUTES } from './constants';
import { Sidebar as SidebarComponent } from './components/Sidebar';
import { WatchDog } from './components/WatchDog';
import { StudyPortal } from './components/StudyPortal';
import { DisciplineLevel } from './components/DisciplineLevel';
import { DashboardObjectives, type PlannedObjectiveItem } from './components/DashboardObjectives';
import { TemporalConsistencyHeatmap } from './components/TemporalConsistencyHeatmap';
import { FocusGoal } from './components/FocusGoal';
import { WindowControls } from './components/WindowControls';
import { UpdateBanner } from './components/UpdateBanner';
import { SplashIntro } from './components/SplashIntro';
import { ScheduledItem } from './types';
import { getStats, saveStats, flushPendingSave, mergeUserStats, INITIAL_STATS, calculateVerdict, readSharedDistractionPool, addSharedDistractionUsageSeconds, mergeSharedDistractionPool, getLocalDateString, readShortContentBlockerEnabled, writeShortContentBlockerEnabled, applyShortsFreeDailyRollover } from './utils/storage';
import {
  loadUserStatsResult,
  signOutFirebase,
  loadGuardianSyncFromCloud,
  saveGuardianSyncToCloud,
  loadPlannerSyncFromCloud,
  savePlannerSyncToCloud,
  mergePlannerSyncData,
  PlannerCloudState,
} from './utils/firebase';
import { decode, decodeAudioData, createBlob, playAlarmSound, playFallbackBeep } from './utils/audio';
import { processDailyUpdates, calculateSessionXP, determineRank, MAX_XP } from './utils/xp';
import { getTodayDateString } from './utils/storage';
import { calculateFSS, calculateSessionRank, calculateFCR, getUserRankLevel } from './utils/ranking';
import { useGuardian } from './hooks/useGuardian';
import { useBackgroundMonitor } from './hooks/useBackgroundMonitor';
import { useAppUpdater } from './hooks/useAppUpdater';
import type { ModeConfirmOptions } from './components/ModeSelectionModal';
import { PopupShell, POPUP_BADGE_CLASSES, POPUP_PRIMARY_BTN_CLASSES } from './components/PopupShell';
import { getGeminiApiKey, speakZeincy, getYouTubeUsualOverrides, mergeYouTubeUsualOverrides } from './utils/gemini';
import {
  ACCENT_THEME_STORAGE_KEY,
  AccentThemeId,
  GLASS_LEVEL_STORAGE_KEY,
  LITE_MODE_STORAGE_KEY,
  applyAccentTheme,
  applyGlassVariables,
  getAccentTheme,
  getEffectiveLiteMode,
  getSavedGlassLevel,
  setAccentTheme as persistAccentTheme,
  setLiteModeOverride,
} from './utils/theme';
import {
  getExcludedObjectiveTitles,
  getPendingObjectives,
  isObjectiveTask,
  normalizeObjectiveText,
  recordForgottenObjectiveTitle
} from './utils/objectives';
import minimalBg from './public/minimal-bg.png';
// Memoized heavy components to prevent interaction lag
const Sidebar = React.memo(SidebarComponent);

// Lazy Loaded Components & Views (keeps initial bundle & memory footprint minimal on 2GB RAM)
const LoginView = React.lazy(() => import('./components/LoginView').then(m => ({ default: m.LoginView })));
const OnboardingView = React.lazy(() => import('./components/OnboardingView').then(m => ({ default: m.OnboardingView })));
const CustomTimerModal = React.lazy(() => import('./components/CustomTimerModal').then(m => ({ default: m.CustomTimerModal })));
const TaskView = React.lazy(() => import('./components/TaskView').then(m => ({ default: m.TaskView })));
const HabitTracker = React.lazy(() => import('./components/HabitTracker').then(m => ({ default: m.HabitTracker })));
const TacticalGrid = React.lazy(() => import('./components/TacticalGrid').then(m => ({ default: m.TacticalGrid })));
const Scheduler = React.lazy(() => import('./components/Scheduler').then(m => ({ default: m.Scheduler })));
const ScheduleAlertModal = React.lazy(() => import('./components/ScheduleAlertModal').then(m => ({ default: m.ScheduleAlertModal })));
const IdleSessionModal = React.lazy(() => import('./components/IdleSessionModal').then(m => ({ default: m.IdleSessionModal })));
const SettingsView = React.lazy(() => import('./components/SettingsView').then(m => ({ default: m.SettingsView })));
const BlockingOverlay = React.lazy(() => import('./components/BlockingOverlay').then(m => ({ default: m.BlockingOverlay })));
const InitiateObjectiveModal = React.lazy(() => import('./components/InitiateObjectiveModal').then(m => ({ default: m.InitiateObjectiveModal })));
const ModeSelectionModal = React.lazy(() => import('./components/ModeSelectionModal').then(m => ({ default: m.ModeSelectionModal })));
const ZeincyAssistant = React.lazy(() => import('./components/ZeincyAssistant').then(m => ({ default: m.ZeincyAssistant })));
const FocusCore = React.lazy(() => import('./components/FocusCore').then(m => ({ default: m.FocusCore })));
const VisionGuard = React.lazy(() => import('./components/VisionGuard').then(m => ({ default: m.VisionGuard })));
const StatsView = React.lazy(() => import('./components/StatsView').then(m => ({ default: m.StatsView })));
const JournalView = React.memo(React.lazy(() => import('./components/JournalView').then(m => ({ default: m.JournalView }))));
const WidgetView = React.lazy(() => import('./components/WidgetView').then(m => ({ default: m.WidgetView })));
const ObjectiveWidget = React.lazy(() => import('./components/ObjectiveWidget'));
const HabitWidget = React.lazy(() => import('./components/HabitWidget').then(m => ({ default: m.HabitWidget })));
const BackgroundAlert = React.lazy(() => import('./components/BackgroundAlert').then(m => ({ default: m.BackgroundAlert })));
import { FloatingPopupView } from './components/FloatingPopupView';
const MiniTimerWidget = React.lazy(() => import('./components/MiniTimerWidget').then(m => ({ default: m.MiniTimerWidget })));
const NotAnotherPlanner = React.lazy(() => import('./components/NotAnotherPlanner').then(m => ({ default: m.NotAnotherPlanner })));

import { Settings2, ShieldCheck, Zap, ShieldAlert, Activity, Skull, Mic2, ShieldX, Radio, Volume2, Loader2, MessageSquareText, Terminal, Waves, Layout, SendHorizontal, Timer, Target, Plus, Eye, Power, TrendingUp, Maximize2, Minimize2, CalendarDays, Clock } from 'lucide-react';
import { DraggableWidgetButton } from './components/DraggableWidgetButton';
import { getGlassStyles } from './utils/glass';
// import { GoogleGenAI, Type, FunctionDeclaration, Modality, LiveServerMessage } from "@google/genai";
// import { Modality } from "@google/genai";
// Temporary fix for crash:
// const GoogleGenAI: any = null;
// const Type: any = { OBJECT: 'OBJECT', STRING: 'STRING', NUMBER: 'NUMBER' };
// const FunctionDeclaration: any = null;
// const LiveServerMessage: any = null;

const PLANNER_STORAGE_KEY = 'zenith_not_another_planner_v2';
const STREAK_DAYS_STORAGE_KEY = 'zenith_streak_days_v1';

const readLocalPlannerState = (): Partial<PlannerCloudState> | null => {
  try {
    const raw = localStorage.getItem(PLANNER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Partial<PlannerCloudState>) : null;
  } catch {
    return null;
  }
};

const readLocalStreakDays = (): Record<string, boolean> => {
  try {
    const raw = localStorage.getItem(STREAK_DAYS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, boolean>) : {};
  } catch {
    return {};
  }
};

const parsePlanDurationMinutes = (meta?: string, fallback = 45): number => {
  const clean = String(meta || '').trim().toLowerCase();
  if (!clean) return fallback;
  const hm = clean.match(/(\d+)\s*h(?:r|rs|ours?)?\s*(\d+)\s*m/);
  if (hm) return Math.max(1, Math.min(240, parseInt(hm[1], 10) * 60 + parseInt(hm[2], 10)));
  const hOnly = clean.match(/(\d+(?:\.\d+)?)\s*h(?:r|rs|ours?)?\b/);
  if (hOnly) return Math.max(1, Math.min(240, Math.round(parseFloat(hOnly[1]) * 60)));
  const mOnly = clean.match(/(\d+)\s*(?:m|min|mins|minutes?)\b/);
  if (mOnly) return Math.max(1, Math.min(240, parseInt(mOnly[1], 10)));
  return fallback;
};

const readTodayPlannedObjectives = (): PlannedObjectiveItem[] => {
  try {
    const raw = localStorage.getItem(PLANNER_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed?.plan)) return [];
    const today = getTodayDateString();
    const localToday = getLocalDateString();
    const basePlan = parsed.planDate === localToday || parsed.planDate === today
      ? (Array.isArray(parsed.plan) ? parsed.plan : [])
      : (Array.isArray(parsed.plan) ? parsed.plan : [])
          .filter((item: any) => item && (item.isRepeating || String(item.id || '').startsWith('onboard-plan-')))
          .map((item: any) => ({ ...item, done: false }));
    const queuedForToday = Array.isArray(parsed?.planByDate?.[localToday]) ? parsed.planByDate[localToday] : [];
    const todayPlan = [...basePlan, ...queuedForToday];

    return todayPlan
      .filter((item: any) => {
        if (!item || item.done) return false;
        const title = String(item.title || '').trim();
        if (!title) return false;
        return Boolean(item.isObjective) || /deep\s*focus/i.test(title);
      })
      .map((item: any) => ({
        id: String(item.id || item.title),
        title: String(item.title).trim(),
        time: item.time ? String(item.time) : undefined,
        meta: item.meta ? String(item.meta) : undefined,
        durationMinutes: parsePlanDurationMinutes(item.meta, 45),
      }));
  } catch {
    return [];
  }
};

const MainApp: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isHydratingCloud, setIsHydratingCloud] = useState(false);
  const [isReconfiguringLifeWheel, setIsReconfiguringLifeWheel] = useState(false);
  const [cloudSyncWarning, setCloudSyncWarning] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('planner');
  useEffect(() => {
    if (activeTab === 'safe-viewer' || activeTab === 'popup-lab') {
      setActiveTab('planner');
    }
  }, [activeTab]);
  const [mode, setMode] = useState<TimerMode>(TimerMode.POMODORO);
  const [pomodoroState, setPomodoroState] = useState<PomodoroState>(PomodoroState.WORK);
  const [timeLeft, setTimeLeft] = useState(DEFAULT_WORK_TIME);
  const [sessionStartTimeLeft, setSessionStartTimeLeft] = useState(DEFAULT_WORK_TIME);
  const [isActive, setIsActive] = useState(false);
  const [userStats, setUserStats] = useState<UserStats>(INITIAL_STATS);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [autoSessionTitle, setAutoSessionTitle] = useState<string | null>(null);
  const activePlanBlockRef = useRef<{ id?: string; title: string } | null>(null);
  const [plannedObjectives, setPlannedObjectives] = useState<PlannedObjectiveItem[]>(() => readTodayPlannedObjectives());

  useEffect(() => {
    const syncPlannedObjectives = () => setPlannedObjectives(readTodayPlannedObjectives());
    window.addEventListener('zenith-planner-updated', syncPlannedObjectives);
    window.addEventListener('focus', syncPlannedObjectives);
    return () => {
      window.removeEventListener('zenith-planner-updated', syncPlannedObjectives);
      window.removeEventListener('focus', syncPlannedObjectives);
    };
  }, []);

  // App Wallpaper & Background States
  const [customBackground, setCustomBackground] = useState<string | null>(() => {
    return localStorage.getItem('zenith_custom_background');
  });
  const [bgOpacity, setBgOpacity] = useState<number>(() => {
    const saved = localStorage.getItem('zenith_bg_opacity');
    return saved ? parseFloat(saved) : 0.4;
  });
  const [bgScope, setBgScope] = useState<'minimal' | 'all'>(() => {
    return (localStorage.getItem('zenith_bg_scope') as 'minimal' | 'all') || 'all';
  });

  // Sidebar & Widget Glassmorphism (1 to 10 Points Scale) & Text Contrast Mode
  const [isSidebarGlass, setIsSidebarGlass] = useState<boolean>(() => {
    return localStorage.getItem('zenith_sidebar_glass') !== 'false';
  });
  const [glassLevel, setGlassLevel] = useState<number>(() => getSavedGlassLevel());
  const isWidgetGlass = glassLevel > 1;

  const [accentTheme, setAccentThemeState] = useState<AccentThemeId>(() => getAccentTheme());
  const [shortContentBlockerEnabled, setShortContentBlockerEnabledState] = useState<boolean>(() => readShortContentBlockerEnabled());
  const [liteModeInfo, setLiteModeInfo] = useState(() => getEffectiveLiteMode());
  const isLiteMode = liteModeInfo.isLite;

  const handleSetShortContentBlockerEnabled = (enabled: boolean) => {
    writeShortContentBlockerEnabled(enabled);
    setShortContentBlockerEnabledState(enabled);
    setUserStats((prev) => {
      const next: UserStats = enabled
        ? applyShortsFreeDailyRollover({ ...prev, shortContentBlockerEnabled: true })
        : {
            ...prev,
            shortContentBlockerEnabled: false,
            shortsFreeStreak: 0,
            shortsFreeLastDate: '',
          };
      saveStats(next);
      return next;
    });
  };

  const handleAccentThemeChange = (theme: AccentThemeId) => {
    const saved = persistAccentTheme(theme);
    setAccentThemeState(saved);
  };

  const handleToggleLiteMode = () => {
    const next = !liteModeInfo.isLite;
    setLiteModeOverride(next);
    setLiteModeInfo(getEffectiveLiteMode());
  };

  const handleGlassLevelChange = (level: number) => {
    const clamped = Math.max(1, Math.min(10, Math.round(level)));
    setGlassLevel(clamped);
    localStorage.setItem(GLASS_LEVEL_STORAGE_KEY, clamped.toString());
    localStorage.setItem('zenith_widget_glass', (clamped > 1).toString());
  };

  const [textColorMode, setTextColorMode] = useState<'white' | 'black'>(() => {
    return (localStorage.getItem('zenith_text_color_mode') as 'white' | 'black') || 'white';
  });
  const isBlackText = textColorMode === 'black';
  const [showSplash, setShowSplash] = useState(true);
  const [splashExiting, setSplashExiting] = useState(false);

  // Focus Timer Display Size & Font Style State
  const [timerSize, setTimerSize] = useState<'normal' | 'large' | 'xl' | 'huge'>(() => {
    return (localStorage.getItem('zenith_timer_size') as 'normal' | 'large' | 'xl' | 'huge') || 'normal';
  });

  const handleTimerSizeChange = (size: 'normal' | 'large' | 'xl' | 'huge') => {
    setTimerSize(size);
    localStorage.setItem('zenith_timer_size', size);
  };

  const [timerFont, setTimerFont] = useState<'architectural' | 'geometric' | 'editorial' | 'mono' | 'classic'>(() => {
    return (localStorage.getItem('zenith_timer_font') as 'architectural' | 'geometric' | 'editorial' | 'mono' | 'classic') || 'architectural';
  });

  const handleTimerFontChange = (font: 'architectural' | 'geometric' | 'editorial' | 'mono' | 'classic') => {
    setTimerFont(font);
    localStorage.setItem('zenith_timer_font', font);
  };

  const handleToggleSidebarGlass = () => {
    setIsSidebarGlass(prev => {
      const next = !prev;
      localStorage.setItem('zenith_sidebar_glass', next.toString());
      return next;
    });
  };

  const handleToggleWidgetGlass = () => {
    handleGlassLevelChange(glassLevel > 1 ? 1 : 6);
  };

  const handleSetTextColorMode = (mode: 'white' | 'black') => {
    setTextColorMode(mode);
    localStorage.setItem('zenith_text_color_mode', mode);
  };

  // Sync Electron titleBarOverlay theme and document root class with text color mode
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('black-text-mode', isBlackText);
    }
    if ((window as any).electronAPI?.updateTitlebarTheme) {
      (window as any).electronAPI.updateTitlebarTheme(isBlackText);
    }
  }, [isBlackText]);

  // NOTE: backgroundDistractionAlert state removed as we use separate window now.

  // Accountability & Feedback States
  const [showCommitmentViolation, setShowCommitmentViolation] = useState(false);
  const [showVerdictCard, setShowVerdictCard] = useState<null | { verdict: SessionVerdict; xp: number; trust: number; violations: number }>(null);
  const [awarenessMessage, setAwarenessMessage] = useState<string | null>(null);
  const [presenceSeconds, setPresenceSeconds] = useState(0);
  const [sessionSecondsElapsed, setSessionSecondsElapsed] = useState(0);
  const [tabViolations, setTabViolations] = useState(0);
  const [lastThreat, setLastThreat] = useState<string | null>(null);
  const [activeThreat, setActiveThreat] = useState<string | null>(null);

  // Guardian Protocol Config (shared 45m daily distraction pool tracked in exact active seconds)
  const [sharedPoolUsedSeconds, setSharedPoolUsedSeconds] = useState<number>(() => readSharedDistractionPool().usedSeconds);
  const [blockedApps, setBlockedApps] = useState<BlockedApp[]>(() => {
    try {
      const saved = localStorage.getItem('blockedApps');
      const parsed = saved ? JSON.parse(saved) : null;
      if (!Array.isArray(parsed)) return BLOCKED_APPS;
      // Migrate legacy 2m / 30m default SOFT limits to the shared 45m daily pool limit
      const migrated = parsed.map((app: BlockedApp) =>
        app.tier === 'SOFT' && (app.limit === 2 || app.limit === 30)
          ? { ...app, limit: SHARED_DISTRACTION_LIMIT_MINUTES }
          : app
      );
      if (migrated.some((app: BlockedApp, i: number) => app.limit !== parsed[i].limit)) {
        localStorage.setItem('blockedApps', JSON.stringify(migrated));
      }
      return migrated;
    } catch (e) {
      console.error("Failed to parse blockedApps", e);
      return BLOCKED_APPS;
    }
  });

  const updateBlockedApps = (newList: BlockedApp[]) => {
    setBlockedApps(newList);
    localStorage.setItem('blockedApps', JSON.stringify(newList));
  };

  // JARVIS Live State
  const [isJarvisConnected, setIsJarvisConnected] = useState(false);
  const [isJarvisConnecting, setIsJarvisConnecting] = useState(false);
  const [isJarvisSpeaking, setIsJarvisSpeaking] = useState(false);
  const [micActivity, setMicActivity] = useState(0);
  const [convHistory, setConvHistory] = useState<{ role: 'user' | 'jarvis', text: string, timestamp: number }[]>([]);
  const [currentTurn, setCurrentTurn] = useState({ user: '', jarvis: '' });
  const [jarvisTextInput, setJarvisTextInput] = useState('');

  const [textSize, setTextSize] = useState<'normal' | 'large' | 'xl'>(() => {
    return (localStorage.getItem('zenith_text_size') as 'normal' | 'large' | 'xl') || 'large';
  });

  const [isVisionEnabled, setIsVisionEnabled] = useState(true);
  const [isUserPresent, setIsUserPresent] = useState(true);
  const [customDuration, setCustomDuration] = useState(DEFAULT_TIMER_TIME);
  const [isTimerModalOpen, setIsTimerModalOpen] = useState(false);
  const [isMinimalView, setIsMinimalView] = useState(false);

  // Floating Draggable Widgets State (persisted across restarts)
  const [openWidgets, setOpenWidgets] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('zenith_open_widgets_v1');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      objectives: true,
      consistency: true,
      discipline: true,
      surveillance: true,
      focusGoal: true,
    };
  });
  useEffect(() => {
    try {
      localStorage.setItem('zenith_open_widgets_v1', JSON.stringify(openWidgets));
    } catch {}
  }, [openWidgets]);
  const toggleWidgetOpen = (id: string) => {
    setOpenWidgets(prev => ({ ...prev, [id]: !prev[id] }));
  };
  const closeWidget = (id: string) => {
    setOpenWidgets(prev => ({ ...prev, [id]: false }));
  };
  const homeContainerRef = useRef<HTMLDivElement>(null);
  const updater = useAppUpdater();

  const timerRef = useRef<number | null>(null);
  const activeWorkIntervalRef = useRef<number>(DEFAULT_WORK_TIME);
  const activeBreakIntervalRef = useRef<number>(DEFAULT_BREAK_TIME);
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const micStreamRef = useRef<MediaStream | null>(null);
  const lastPresenceNudgeRef = useRef<number>(0);
  const terminalEndRef = useRef<HTMLDivElement>(null);

  const [pauseStartTime, setPauseStartTime] = useState<number | null>(null);
  const lastPenaltyMinuteRef = useRef(0);
  const alarmLoopRef = useRef<number | null>(null);

  // Custom Timer Persistence
  const savedSessionRef = useRef<{
    timeLeft: number;
    sessionStartTimeLeft: number;
    mode: TimerMode;
  } | null>(null);

  // Break Limits
  const [dailyBreakCount, setDailyBreakCount] = useState(0);
  const [isPauseChoiceOpen, setIsPauseChoiceOpen] = useState(false);
  const [isGoalWidgetOpen, setIsGoalWidgetOpen] = useState(false);
  const [isObjectiveWidgetOpen, setIsObjectiveWidgetOpen] = useState(false);
  const [isHabitWidgetOpen, setIsHabitWidgetOpen] = useState(false);

  const handleToggleGoalWidget = useCallback(() => {
    if ((window as any).electronAPI?.toggleWidget) {
      (window as any).electronAPI.toggleWidget();
      setIsGoalWidgetOpen(prev => !prev);
    }
  }, []);

  const handleToggleObjectiveWidget = useCallback(() => {
    if ((window as any).electronAPI?.toggleObjectiveWidget) {
      (window as any).electronAPI.toggleObjectiveWidget();
      setIsObjectiveWidgetOpen(prev => !prev);
    }
  }, []);

  const handleToggleHabitWidget = useCallback((habitId?: string) => {
    if ((window as any).electronAPI?.toggleHabitWidget) {
      if (habitId) {
        (window as any).electronAPI.toggleHabitWidget(habitId);
      } else {
        const activeHabits = userStats.habits || [];
        if (activeHabits.length > 0) {
          activeHabits.forEach(h => {
            (window as any).electronAPI.toggleHabitWidget(h.id);
          });
        } else {
          (window as any).electronAPI.toggleHabitWidget('default');
        }
      }
      setIsHabitWidgetOpen(prev => !prev);
    }
  }, [userStats.habits]);

  // Single Active Objective Logic
  const [isInitiateModalOpen, setIsInitiateModalOpen] = useState(false);
  const [isModeSelectionOpen, setIsModeSelectionOpen] = useState(false);
  const [isModeLocked, setIsModeLocked] = useState(false);
  const [objectiveTargetSeconds, setObjectiveTargetSeconds] = useState(0);
  const [accumulatedSeconds, setAccumulatedSeconds] = useState(0);
  const [pendingSelectionTaskId, setPendingSelectionTaskId] = useState<string | null>(null);
  const [pendingSelectionTitle, setPendingSelectionTitle] = useState<string>('');
  const [pendingSelectionDuration, setPendingSelectionDuration] = useState<number>(45);

  // Precision AI Schedule Alert System & Idle Watchdog
  const [activeScheduleAlert, setActiveScheduleAlert] = useState<ScheduledItem | null>(null);
  const [isIdleAlertOpen, setIsIdleAlertOpen] = useState(false);
  const [idleAlertSeq, setIdleAlertSeq] = useState(0);
  const pendingIdleReminderRef = useRef(false);
  const alertedIdsRef = useRef<Set<string>>(new Set());

  // Request browser notification permission on mount for background notification support
  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
  }, []);

  // Precision Real-time Schedule Tracker (checks every second for exact time match on scheduledItems + Today's Plan)
  useEffect(() => {
    const parsePlanTimeToMs = (timeStr: string, todayStr: string): number | null => {
      const clean = (timeStr || '').trim().toLowerCase();
      if (!clean) return null;
      const m12 = clean.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/);
      let h = 0;
      let m = 0;
      if (m12) {
        h = parseInt(m12[1], 10);
        m = m12[2] ? parseInt(m12[2], 10) : 0;
        if (m12[3] === 'pm' && h < 12) h += 12;
        if (m12[3] === 'am' && h === 12) h = 0;
      } else {
        const m24 = clean.match(/^(\d{1,2}):(\d{2})$/);
        if (!m24) return null;
        h = parseInt(m24[1], 10);
        m = parseInt(m24[2], 10);
      }
      if (h < 0 || h > 23 || m < 0 || m > 59) return null;
      const ts = new Date(`${todayStr}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`).getTime();
      return Number.isNaN(ts) ? null : ts;
    };

    const fireScheduleAlert = (item: ScheduledItem) => {
      setActiveScheduleAlert(item);

      try {
        playFallbackBeep();
        if (audioContextRef.current) {
          playAlarmSound(audioContextRef.current);
        }
      } catch (e) {
        console.warn('[Schedule Alert] Audio play warning:', e);
      }

      speakZeincy(`Attention. Target time ${item.timeFormatted} reached for: ${item.title}. Let's execute now.`);

      if (typeof window !== 'undefined' && (window as any).electronAPI?.triggerScheduleAlert) {
        (window as any).electronAPI.triggerScheduleAlert({
          title: item.title,
          description: item.description || `Target scheduled time: ${item.timeFormatted}`,
          time: item.timeFormatted
        });
      } else if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        try {
          new Notification(`🎯 SCHEDULE ALERT: ${item.title}`, {
            body: item.description || `Target scheduled time: ${item.timeFormatted}. Time to execute!`,
            icon: '/favicon.ico'
          });
        } catch (e) {}
      }
    };

    const checkScheduleInterval = setInterval(() => {
      const nowMs = Date.now();
      const todayStr = getTodayDateString();
      const items = userStats.scheduledItems || [];

      let hasUpdates = false;
      const updatedList = items.map(item => {
        if (item.completed || item.alerted || alertedIdsRef.current.has(item.id)) {
          return item;
        }

        const targetMs = new Date(item.targetDateTime).getTime();
        if (!Number.isNaN(targetMs) && nowMs >= targetMs && (nowMs - targetMs) < 180000) {
          alertedIdsRef.current.add(item.id);
          hasUpdates = true;
          fireScheduleAlert(item);
          return { ...item, alerted: true };
        }
        return item;
      });

      if (hasUpdates) {
        setUserStats(prev => {
          const next = { ...prev, scheduledItems: updatedList };
          saveStats(next);
          return next;
        });
      }

      // Also check Today's Plan timestamps from NotAnotherPlanner (exact local date + time)
      try {
        const rawPlanner = localStorage.getItem('zenith_not_another_planner_v2');
        if (rawPlanner) {
          const parsedPlanner = JSON.parse(rawPlanner);
          const todayLocal = getLocalDateString();
          const basePlan =
            parsedPlanner && (parsedPlanner.planDate === todayLocal || parsedPlanner.planDate === todayStr) && Array.isArray(parsedPlanner.plan)
              ? parsedPlanner.plan
              : [];
          const queuedPlan = Array.isArray(parsedPlanner?.planByDate?.[todayLocal])
            ? parsedPlanner.planByDate[todayLocal]
            : [];
          const todayPlanBlocks = [...basePlan, ...queuedPlan];
          for (const block of todayPlanBlocks) {
            if (!block) continue;
            const alertKey = `plan:${todayLocal}:${block.id}`;
            if (block.done || block.alerted || alertedIdsRef.current.has(alertKey)) continue;
            const targetMs = parsePlanTimeToMs(block.time, todayLocal);
            if (targetMs !== null && nowMs >= targetMs && (nowMs - targetMs) < 180000) {
              alertedIdsRef.current.add(alertKey);
              fireScheduleAlert({
                id: alertKey,
                title: block.title,
                targetDateTime: new Date(targetMs).toISOString(),
                timeFormatted: String(block.time || '').toUpperCase(),
                dateFormatted: todayLocal,
                description: block.meta ? `Today's Plan (${block.meta})` : "Today's Plan block",
                category: 'focus',
                durationMinutes: 45,
                createdAt: nowMs,
              });
              break;
            }
          }
        }
      } catch {
        // ignore planner parse errors
      }
    }, 1000);

    return () => clearInterval(checkScheduleInterval);
  }, [userStats.scheduledItems]);

  useEffect(() => {
    // Load break count
    const saved = localStorage.getItem(`breaks_${getTodayDateString()}`);
    if (saved) setDailyBreakCount(parseInt(saved));
  }, []);

  const handleTakeBreak = () => {
    if (dailyBreakCount >= 3) {
      speakAsJarvis("Negative. Daily break allowance exhausted.");
      return;
    }

    // Save current session state before break
    savedSessionRef.current = {
      timeLeft,
      sessionStartTimeLeft,
      mode
    };

    const newCount = dailyBreakCount + 1;
    setDailyBreakCount(newCount);
    localStorage.setItem(`breaks_${getTodayDateString()}`, newCount.toString());

    setIsPauseChoiceOpen(false);
    setPomodoroState(PomodoroState.BREAK);
    setTimeLeft(DEFAULT_BREAK_TIME);
    setSessionStartTimeLeft(DEFAULT_BREAK_TIME); // For ratio
    // Note: Do we auto-start? 
    // Implementation plan said "Switches to Break Mode". 
    // Usually user clicks 'Start' on break, but let's see. 
    // User flow: "Pause -> Take Break -> (Break Interface)".
    // Let's set Active=false so they can start it manually or maybe auto-start?
    // "Just pause... and we have just 5 breaks". 
    // Let's keep it inactive so they can breathe before hitting "INITIATE" on break.
    // Auto-start the break
    setIsActive(true);
    speakAsJarvis(`Break protocols authorized. Charges remaining: ${3 - newCount}.`);
  };

  const handleJustPause = () => {
    setIsPauseChoiceOpen(false);
    setIsActive(false);
    setPauseStartTime(Date.now());
    lastPenaltyMinuteRef.current = 0;

    // Resume Audio Context immediately on user interaction
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    if (audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume();
    }

    speakAsJarvis("Holding pattern engaged.");
  };

  // Pause Penalty Monitor Removed

  // Stop Alarm when Paused Ends
  useEffect(() => {
    if (!pauseStartTime && alarmLoopRef.current) {
      clearInterval(alarmLoopRef.current);
      alarmLoopRef.current = null;
    }
  }, [pauseStartTime]);

  // Guardian Protocol Integration
  const todaySessions = userStats.sessions.filter(s => s.date === new Date().toISOString().split('T')[0] && s.verdict !== 'INVALID');
  const todaySeconds = todaySessions.reduce((acc, s) => acc + s.duration, 0);
  const dailyGoalMet = todaySeconds >= userStats.dailyGoalSeconds;

  // Daily Reset Logic
  useEffect(() => {
    setSharedPoolUsedSeconds(readSharedDistractionPool().usedSeconds);
    setBlockedApps(prev => {
      const now = Date.now();
      const newList = prev.map(app => {
        // Initialize if new fields missing
        const weekStart = app.weekStartDate || now;
        const isLocked = app.isLocked ?? true;

        const savedDate = new Date(weekStart).toLocaleDateString();
        const todayDate = new Date(now).toLocaleDateString();

        // Check for Daily Reset
        if (savedDate !== todayDate) {
          return {
            ...app,
            used: 0,
            weekStartDate: now,
            isLocked: true
          };
        }
        return { ...app, weekStartDate: weekStart, isLocked: isLocked };
      });

      // Only update if changed visually or logically? 
      // We'll trust React to batch updates or just do it once.
      if (JSON.stringify(newList) !== JSON.stringify(prev)) {
        localStorage.setItem('blockedApps', JSON.stringify(newList));
        return newList;
      }
      return prev;
    });
  }, []);

  const poolSyncTimerRef = useRef<number | null>(null);
  const plannerSyncTimerRef = useRef<number | null>(null);
  const plannerCloudReadyRef = useRef<string | null>(null);
  const plannerCloudLoadingRef = useRef<string | null>(null);
  const currentUserIdRef = useRef<string | undefined>(currentUser?.id);
  useEffect(() => {
    currentUserIdRef.current = currentUser?.id;
  }, [currentUser?.id]);

  const syncPlannerFromCloud = useCallback(async (uid: string) => {
    if (!uid || uid === 'local-operator') return;
    if (plannerCloudLoadingRef.current === uid) return;
    plannerCloudLoadingRef.current = uid;
    try {
      const cloud = await loadPlannerSyncFromCloud(uid);
      if (cloud === null) {
        // Cloud read failed — do NOT mark ready to push so defaults never overwrite cloud
        return;
      }
      const localState = readLocalPlannerState();
      const localStreak = readLocalStreakDays();
      const merged = mergePlannerSyncData(
        localState,
        cloud.plannerState,
        localStreak,
        cloud.plannerStreakDays
      );

      if (merged.shouldHydrateState && merged.mergedState) {
        try {
          localStorage.setItem(PLANNER_STORAGE_KEY, JSON.stringify(merged.mergedState));
        } catch {
          // ignore storage errors
        }
      }
      if (merged.shouldHydrateStreak) {
        try {
          localStorage.setItem(STREAK_DAYS_STORAGE_KEY, JSON.stringify(merged.mergedStreakDays));
        } catch {
          // ignore storage errors
        }
      }
      if (merged.shouldHydrateState || merged.shouldHydrateStreak) {
        window.dispatchEvent(new CustomEvent('zenith-planner-updated', { detail: { fromCloud: true } }));
      }

      plannerCloudReadyRef.current = uid;

      if (merged.shouldPushState || merged.shouldPushStreak) {
        await savePlannerSyncToCloud(uid, {
          ...(merged.shouldPushState && merged.mergedState ? { plannerState: merged.mergedState } : {}),
          ...(merged.shouldPushStreak ? { plannerStreakDays: merged.mergedStreakDays } : {}),
        });
      }
    } finally {
      if (plannerCloudLoadingRef.current === uid) {
        plannerCloudLoadingRef.current = null;
      }
    }
  }, []);

  // Pull & merge Planner + Streak dots on authenticated mount, and debounce pushes on changes
  useEffect(() => {
    const uid = currentUser?.id;
    if (!uid || uid === 'local-operator') return;
    let cancelled = false;

    const pushPlannerSnapshot = () => {
      if (plannerCloudReadyRef.current !== uid) return;
      const localState = readLocalPlannerState();
      const localStreak = readLocalStreakDays();
      const payload: { plannerState?: PlannerCloudState; plannerStreakDays?: Record<string, boolean> } = {};
      if (localState) {
        const stamped: PlannerCloudState = {
          ...localState,
          updatedAt: Date.now(),
        };
        try {
          localStorage.setItem(PLANNER_STORAGE_KEY, JSON.stringify(stamped));
        } catch {
          // ignore storage errors
        }
        payload.plannerState = stamped;
      }
      payload.plannerStreakDays = localStreak;
      savePlannerSyncToCloud(uid, payload);
    };

    if (plannerCloudReadyRef.current !== uid) {
      syncPlannerFromCloud(uid).catch(() => {
        if (!cancelled) console.warn('[PlannerSync] Initial cloud sync failed');
      });
    }

    const handlePlannerUpdated = (e: Event) => {
      if ((e as CustomEvent)?.detail?.fromCloud) return;
      if (plannerCloudReadyRef.current !== uid) return;
      if (plannerSyncTimerRef.current !== null) {
        window.clearTimeout(plannerSyncTimerRef.current);
      }
      plannerSyncTimerRef.current = window.setTimeout(() => {
        plannerSyncTimerRef.current = null;
        pushPlannerSnapshot();
      }, 1500);
    };

    const flushPendingPlannerSync = () => {
      if (plannerSyncTimerRef.current !== null) {
        window.clearTimeout(plannerSyncTimerRef.current);
        plannerSyncTimerRef.current = null;
        pushPlannerSnapshot();
      }
    };

    window.addEventListener('zenith-planner-updated', handlePlannerUpdated);
    window.addEventListener('beforeunload', flushPendingPlannerSync);
    return () => {
      cancelled = true;
      window.removeEventListener('zenith-planner-updated', handlePlannerUpdated);
      window.removeEventListener('beforeunload', flushPendingPlannerSync);
      if (plannerSyncTimerRef.current !== null) {
        window.clearTimeout(plannerSyncTimerRef.current);
        plannerSyncTimerRef.current = null;
      }
    };
  }, [currentUser?.id, syncPlannerFromCloud]);

  // Pull & merge shared 45m pool and "Mark as Usual" overrides on authenticated mount/login
  useEffect(() => {
    const uid = currentUser?.id;
    if (!uid || uid === 'local-operator') return;
    let cancelled = false;

    loadGuardianSyncFromCloud(uid).then((cloud) => {
      if (cancelled) return;
      const poolMerge = mergeSharedDistractionPool(cloud?.sharedDistractionPool, SHARED_DISTRACTION_LIMIT_MINUTES);
      setSharedPoolUsedSeconds(poolMerge.usedSeconds);

      const overrideMerge = mergeYouTubeUsualOverrides(cloud?.ytUsualOverrides);

      if (poolMerge.localWasAhead || overrideMerge.localWasAhead) {
        saveGuardianSyncToCloud(uid, {
          sharedDistractionPool: {
            date: poolMerge.date,
            usedSeconds: poolMerge.usedSeconds,
            updatedAt: Date.now(),
          },
          ytUsualOverrides: overrideMerge.merged,
        });
      }
    });

    const handleOverridesChanged = () => {
      saveGuardianSyncToCloud(uid, {
        ytUsualOverrides: getYouTubeUsualOverrides(),
      });
    };
    const flushPendingPoolSync = () => {
      if (poolSyncTimerRef.current !== null) {
        window.clearTimeout(poolSyncTimerRef.current);
        poolSyncTimerRef.current = null;
      }
      const local = readSharedDistractionPool();
      saveGuardianSyncToCloud(uid, {
        sharedDistractionPool: {
          date: local.date,
          usedSeconds: local.usedSeconds,
          updatedAt: Date.now(),
        },
      });
    };

    window.addEventListener('zenith-yt-overrides-changed', handleOverridesChanged);
    window.addEventListener('beforeunload', flushPendingPoolSync);
    return () => {
      cancelled = true;
      window.removeEventListener('zenith-yt-overrides-changed', handleOverridesChanged);
      window.removeEventListener('beforeunload', flushPendingPoolSync);
      if (poolSyncTimerRef.current !== null) {
        window.clearTimeout(poolSyncTimerRef.current);
        poolSyncTimerRef.current = null;
      }
    };
  }, [currentUser?.id]);

  const handleUsageCommitSeconds = useCallback((appName: string, seconds: number) => {
    if (seconds <= 0) return;
    // Commit only actual active distraction seconds to the shared 45-minute daily pool
    const nextSharedSeconds = addSharedDistractionUsageSeconds(seconds, SHARED_DISTRACTION_LIMIT_MINUTES);
    setSharedPoolUsedSeconds(nextSharedSeconds);

    // Debounced cloud sync of the shared pool under users/{uid}
    const uid = currentUserIdRef.current;
    if (uid && uid !== 'local-operator') {
      if (poolSyncTimerRef.current !== null) {
        window.clearTimeout(poolSyncTimerRef.current);
      }
      poolSyncTimerRef.current = window.setTimeout(() => {
        poolSyncTimerRef.current = null;
        saveGuardianSyncToCloud(uid, {
          sharedDistractionPool: {
            date: getLocalDateString(),
            usedSeconds: nextSharedSeconds,
            updatedAt: Date.now(),
          },
        });
      }, 1500);
    }

    // Also record per-app usage (in minutes) for Settings breakdown visibility
    const addedMinutes = seconds / 60;
    setBlockedApps(prev => {
      const newList = prev.map(app => {
        if (appName.toLowerCase().includes(app.name.toLowerCase()) || app.name.toLowerCase().includes(appName.toLowerCase())) {
          const newUsage = Math.round(((app.used || 0) + addedMinutes) * 100) / 100;
          console.log(`[Guardian] Shared pool: ${(nextSharedSeconds / 60).toFixed(1)}/${SHARED_DISTRACTION_LIMIT_MINUTES}m (${app.name}: +${seconds}s)`);
          return { ...app, used: newUsage };
        }
        return app;
      });
      localStorage.setItem('blockedApps', JSON.stringify(newList));
      return newList;
    });
  }, []);

  const activeObjectiveTitle = useMemo(() => {
    const activeTask = activeTaskId ? userStats.tasks.find(t => t.id === activeTaskId && !t.completed) : null;
    if (activeTask?.title) return activeTask.title;
    if (autoSessionTitle) return autoSessionTitle;
    const pending = getPendingObjectives(userStats.tasks || []);
    return pending[0]?.title || '';
  }, [activeTaskId, autoSessionTitle, userStats.tasks]);

  const isFocusSessionActive =
    isActive && !(mode === TimerMode.POMODORO && pomodoroState === PomodoroState.BREAK);

  const { blockingState, setBlockingState, handleIgnore, acknowledgeYouTube, grantAccess, temporaryAllowList, activeWindow, hasCompletedAllObjectives, activeEmergencyGrant, isProductiveYouTube, youtubeConfirmation, isRestLockedByPomodoro, unlockRestAfterPomodoro, handleSpeechLockedComplete } = useGuardian(
    isActive,
    dailyGoalMet,
    blockedApps,
    userStats,
    (name) => {
      console.log('Guardian intervention for', name);
      setTabViolations(prev => prev + 1);
      setActiveThreat(name);
      handleViolation();
    },
    handleUsageCommitSeconds,
    activeObjectiveTitle,
    sharedPoolUsedSeconds,
    isFocusSessionActive,
    () => setActiveTab('home'),
    shortContentBlockerEnabled
  );

  const [showYoutubeConfirmToast, setShowYoutubeConfirmToast] = useState(false);

  useEffect(() => {
    if (!youtubeConfirmation) return;
    setShowYoutubeConfirmToast(true);
    const timer = setTimeout(() => setShowYoutubeConfirmToast(false), 4500);
    return () => clearTimeout(timer);
  }, [youtubeConfirmation?.timestamp]);

  // Active Usage Tracking
  useEffect(() => {
    if (!activeWindow) return;

    const interval = setInterval(() => {
      const title = activeWindow.title?.toLowerCase() || '';
      const processName = activeWindow.owner?.name?.toLowerCase() || '';

      setBlockedApps(prev => {
        const newList = prev.map(app => {
          const isYouTubeApp = app.name.toLowerCase().includes('youtube');
          if (isYouTubeApp && isProductiveYouTube) {
            return app;
          }
          // If app is active AND matching a blocked app
          if (title.includes(app.name.toLowerCase()) || processName.includes(app.name.toLowerCase())) {
            // Check every 5 seconds for higher precision
            const newUsage = (app.used || 0) + (5 / 60);

            // If limit reached, it will be blocked by useGuardian on next tick
            return { ...app, used: newUsage };
          }
          return app;
        });
        // Debounce save?
        localStorage.setItem('blockedApps', JSON.stringify(newList));
        return newList;
      });
    }, 5000); // Check every 5 seconds

    return () => clearInterval(interval);
  }, [activeWindow, isProductiveYouTube]);

  // Background Monitor Hook
  const currentDailyFocus = userStats.sessions
    .filter(s => s.date === getTodayDateString() && s.verdict !== 'INVALID')
    .reduce((acc, s) => acc + s.duration, 0);

  const isDailyGoalMet = currentDailyFocus >= userStats.dailyGoalSeconds;

  // Background Monitor Hook - Disabled popping up full-screen alert window on web browsing
  // Guardian system already protects active focus sessions directly.
  useBackgroundMonitor({
    isActive: isActive,
    dailyGoalSeconds: userStats.dailyGoalSeconds,
    totalFocusSeconds: currentDailyFocus,
    isDailyGoalMet: isDailyGoalMet,
    temporaryAllowList: temporaryAllowList,
    onDistractionDetected: (appName, remaining) => {
      // Disabled popup card: do not show full-screen intrusive alert when casually browsing
      console.log(`[BackgroundMonitor] Distraction detected (${appName}), suppressed intrusive alert popup.`);
    }
  });

  // Listen for Break Trigger from Alert Window
  useEffect(() => {
    if ((window as any).electronAPI?.onTriggerBreak) {
      (window as any).electronAPI.onTriggerBreak((appName: string) => {
        if (appName) {
          // Grant 5 minutes exception for this specific app
          grantAccess(appName, 5);
          // Do not pause session or take global break
        } else {
          // Fallback or legacy behavior (Global Break?)
          handleTakeBreak();
        }
      });
    }

    // New Listener for Silent Extension
    if ((window as any).electronAPI?.onSessionExtended) {
      (window as any).electronAPI.onSessionExtended((appName: string) => {
        if (appName) {
          grantAccess(appName, 5);
          speakAsJarvis(`Extension granted for ${appName}. 300 seconds added.`);
        }
      });
    }
  }, [dailyBreakCount, grantAccess, handleTakeBreak]); // Dependency on dailyBreakCount to ensure handleTakeBreak has latest state

  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [convHistory, currentTurn]);

  useEffect(() => {
    if (window.electronAPI?.setZoomFactor) {
      const saved = parseFloat(localStorage.getItem('zenith_zoom_factor') || '0.69');
      window.electronAPI.setZoomFactor(Number.isFinite(saved) && saved > 0 ? saved : 0.69);
    }
  }, []);

  useEffect(() => {
    // Keep root font size constant so components relying on rem don't resize
    document.documentElement.style.fontSize = '16px';
    
    // Add specific text size class to body for custom CSS text scaling
    document.body.classList.remove('text-size-normal', 'text-size-large', 'text-size-xl');
    document.body.classList.add(`text-size-${textSize}`);
    
    localStorage.setItem('zenith_text_size', textSize);
  }, [textSize]);

  const savePartialFocusRef = useRef<() => void>(() => {});
  const sessionSavedRef = useRef(false);

  // Surface Firestore sync errors instead of failing silently (quiet when offline), and flush pending writes on exit
  useEffect(() => {
    const onSyncError = (e: Event) => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      const detail = (e as CustomEvent<string>).detail || 'Cloud sync failed.';
      if (/offline|timed out/i.test(detail)) return;
      setCloudSyncWarning(`Cloud sync issue: ${detail}`);
    };
    const onSyncOk = () => setCloudSyncWarning(null);
    const onOnlineRetry = () => {
      const uid = currentUserIdRef.current;
      if (!uid || uid === 'local-operator') return;
      setCloudSyncWarning(null);
      loadUserStatsResult(uid).then((cloudRes) => {
        if (cloudRes.ok) {
          setUserStats(prev => {
            const { merged, localHasMore } = mergeUserStats(prev, cloudRes.data);
            saveStats(merged, { skipCloud: !localHasMore });
            return merged;
          });
        }
      });
      syncPlannerFromCloud(uid).catch(() => {});
      loadGuardianSyncFromCloud(uid).then((cloud) => {
        if (!cloud) return;
        const poolMerge = mergeSharedDistractionPool(cloud.sharedDistractionPool, SHARED_DISTRACTION_LIMIT_MINUTES);
        setSharedPoolUsedSeconds(poolMerge.usedSeconds);
        const overrideMerge = mergeYouTubeUsualOverrides(cloud.ytUsualOverrides);
        if (poolMerge.localWasAhead || overrideMerge.localWasAhead) {
          saveGuardianSyncToCloud(uid, {
            sharedDistractionPool: {
              date: poolMerge.date,
              usedSeconds: poolMerge.usedSeconds,
              updatedAt: Date.now(),
            },
            ytUsualOverrides: overrideMerge.merged,
          });
        }
      }).catch(() => {});
    };
    const onUnload = () => {
      savePartialFocusRef.current();
      flushPendingSave();
    };
    window.addEventListener('zenith-cloud-sync-error', onSyncError);
    window.addEventListener('zenith-cloud-sync-ok', onSyncOk);
    window.addEventListener('online', onOnlineRetry);
    window.addEventListener('beforeunload', onUnload);
    window.addEventListener('pagehide', onUnload);
    return () => {
      window.removeEventListener('zenith-cloud-sync-error', onSyncError);
      window.removeEventListener('zenith-cloud-sync-ok', onSyncOk);
      window.removeEventListener('online', onOnlineRetry);
      window.removeEventListener('beforeunload', onUnload);
      window.removeEventListener('pagehide', onUnload);
    };
  }, [syncPlannerFromCloud]);

  useEffect(() => {
    const loadData = async () => {
      let stats = await getStats();

      // Run Daily XP & Ranking Update + No Shorts & Reels daily streak rollover
      let updatedStats = processDailyUpdates(stats);
      updatedStats = applyShortsFreeDailyRollover(updatedStats);
      if (
        updatedStats.lastProcessedDate !== stats.lastProcessedDate ||
        updatedStats.shortsFreeLastDate !== stats.shortsFreeLastDate ||
        updatedStats.shortsFreeStreak !== stats.shortsFreeStreak
      ) {
        saveStats(updatedStats);
        stats = updatedStats;
      }
      if (typeof stats.shortContentBlockerEnabled === 'boolean') {
        writeShortContentBlockerEnabled(stats.shortContentBlockerEnabled);
        setShortContentBlockerEnabledState(stats.shortContentBlockerEnabled);
      }

      // Initial Sort: High > Medium > Low
      if (stats.tasks && stats.tasks.length > 0) {
        // Cleaning Protocol: Purge tasks completed > 7 days ago
        const sevenDaysAgo = Date.now() - (7 * 24 * 60 * 60 * 1000);
        const activeTasks = stats.tasks.filter(t => !t.completed || (t.completedAt && t.completedAt > sevenDaysAgo));

        // Sort by Priority
        const priorityOrder = { high: 3, medium: 2, low: 1 };
        activeTasks.sort((a, b) => {
          return (priorityOrder[b.priority] || 0) - (priorityOrder[a.priority] || 0);
        });

        stats.tasks = activeTasks;
        saveStats(stats, { skipCloud: true });
      }

      if (stats.userProfile) setCurrentUser(stats.userProfile);
      setUserStats(stats);

      // Render local data immediately on frame 1; defer cloud sync & startup speech until after splash animation
      const uid = stats.userProfile?.id;
      const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
      if (uid && uid !== 'local-operator' && isOnline) {
        setTimeout(() => {
          loadUserStatsResult(uid).then((cloudRes) => {
            if (cloudRes.ok) {
              setUserStats(prev => {
                const { merged, localHasMore } = mergeUserStats(prev, cloudRes.data);
                saveStats(merged, { skipCloud: !localHasMore });
                return merged;
              });
            }
          }).catch(() => {});
        }, 1850);
      }

      // Play human startup greeting once per app launch session (after splash completes)
      const hasGreetedThisSession = sessionStorage.getItem('zenith_startup_greeted') === 'true';
      const isVoiceOn = localStorage.getItem('zenith_zeincy_voice_enabled') !== 'false';
      if (!hasGreetedThisSession && isVoiceOn && stats.onboardingComplete) {
        sessionStorage.setItem('zenith_startup_greeted', 'true');
        setTimeout(() => {
          const now = new Date();
          const hour = now.getHours();
          const timeGreeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
          const timeFormatted = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          const pending = getPendingObjectives(stats.tasks || []);

          let greeting = `${timeGreeting}! The current time is ${timeFormatted}.`;
          if (pending.length > 0) {
            const firstTask = pending[0].title;
            greeting += ` You have ${pending.length} objective${pending.length > 1 ? 's' : ''} pending. Focus on ${firstTask} first.`;
          } else {
            greeting += ` All objectives are clear. Ready to begin your day?`;
          }
          speakZeincy(greeting);
        }, 1900);
      }
    };
    loadData();
  }, []);

  // Midnight Watchdog: Check for day changes while app is running
  // We use a ref to track current userStats without re-triggering the interval constantly
  const userStatsRef = useRef(userStats);
  useEffect(() => {
    userStatsRef.current = userStats;
  }, [userStats]);

  useEffect(() => {
    const interval = setInterval(() => {
      const today = getTodayDateString();
      const currentStats = userStatsRef.current;

      // Check if we have processed for today (also catches No Shorts streak day rollover)
      if (
        (currentStats.lastProcessedDate && currentStats.lastProcessedDate !== today) ||
        (currentStats.shortContentBlockerEnabled !== false && currentStats.shortsFreeLastDate !== today)
      ) {
        console.log(`[Midnight Watchdog] New Day Detected: ${today}. Processing updates...`);

        // Run Daily Logic + No Shorts & Reels daily streak rollover
        const updatedStats = applyShortsFreeDailyRollover(processDailyUpdates(currentStats));

        // Update State & Storage
        setUserStats(updatedStats);
        saveStats(updatedStats);

        // Notify User & Jarvis
        speakAsJarvis("Standard daily reset complete. Protocols re-initialized.");
        setAwarenessMessage("NEW DAY: Streak Updated");
        setTimeout(() => setAwarenessMessage(null), 5000);
      }
    }, 60000); // Check every minute

    return () => clearInterval(interval);
  }, []);

  const blockingStateRef = useRef(blockingState);
  useEffect(() => { blockingStateRef.current = blockingState; }, [blockingState]);

  const hasActiveRestRef = useRef<boolean>(false);

  const fireIdleReminderNowRef = useRef<() => void>(() => {});

  // Idle Focus Nudge Watchdog: Fires every 5 minutes when !isActive (including during Rest, strictly isolated from Rest timer/overlay)
  const isActiveRef = useRef(isActive);
  useEffect(() => {
    isActiveRef.current = isActive;
    if (isActive) {
      pendingIdleReminderRef.current = false;
      // Whenever a session becomes active, refresh the idle marker and clear any open idle nudge
      localStorage.setItem('zenith_last_active_session_time', Date.now().toString());
      setIsIdleAlertOpen(false);
    }
  }, [isActive]);

  useEffect(() => {
    // Flush any deferred 5-minute idle reminder the moment a blocking card clears
    if (!blockingState && pendingIdleReminderRef.current && !isActiveRef.current) {
      fireIdleReminderNowRef.current();
    }
  }, [blockingState]);

  useEffect(() => {
    // Reset idle start time on app launch so it always waits 5 minutes before nudging
    localStorage.setItem('zenith_last_active_session_time', Date.now().toString());

    const fireIdleReminder = () => {
      const now = Date.now();
      pendingIdleReminderRef.current = false;
      // Reset timestamp for next 5 minute interval
      localStorage.setItem('zenith_last_active_session_time', now.toString());

      const isVoiceOn = localStorage.getItem('zenith_zeincy_voice_enabled') !== 'false';
      console.log(`[Idle Watchdog] 5 minutes idle threshold reached. Triggering idle pop-up modal.`);

      // 1. Open/re-fire Interactive Pop-up Modal (monotonic seq ensures React re-runs effect even if already open)
      setIsIdleAlertOpen(true);
      setIdleAlertSeq(s => s + 1);

      // 2. Play Audio Alert Beep
      try {
        playFallbackBeep();
      } catch (e) {}

      // 3. Delay IPC trigger-idle-alert slightly so React creates/shows floatingPopupWindow FIRST
      window.setTimeout(() => {
        if (typeof window !== 'undefined' && (window as any).electronAPI?.triggerIdleAlert) {
          (window as any).electronAPI.triggerIdleAlert({
            title: '⏳ IDLE PROTOCOL: 5 MINUTES IN STANDBY',
            description: "You've been sitting idle for 5 minutes without an active focus session. Choose a focus session now.",
            idleMinutes: 5,
            keepNonIntrusive: hasActiveRestRef.current
          });
        } else if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
          try {
            new Notification('⏳ IDLE PROTOCOL: 5 MINUTES IN STANDBY', {
              body: "You've been sitting idle for 5 minutes without an active focus session. Choose a focus session now.",
              icon: '/favicon.ico'
            });
          } catch (e) {}
        }
      }, 120);

        const currentTasks = userStatsRef.current?.tasks || [];
        const currentScheduled = userStatsRef.current?.scheduledItems || [];
        const priorityWeight: Record<string, number> = { high: 3, medium: 2, low: 1 };
        const pending = getPendingObjectives(currentTasks)
          .sort((a, b) => (priorityWeight[b.priority] || 2) - (priorityWeight[a.priority] || 2));
        const firstTaskName = pending[0]?.title || 'your pending objective';

        const stripSuffix = (raw: string) =>
          normalizeObjectiveText(raw)
            .replace(/\b(\d+\s*(?:h|hr|hrs|hour|hours|m|min|mins|minute|minutes)|session|block|sprint)\b/gi, '')
            .replace(/\s+/g, ' ')
            .trim();
        const excludedBases = new Set(
          getExcludedObjectiveTitles(currentTasks).map(stripSuffix).filter(Boolean)
        );
        const missedItem = currentScheduled
          .filter(item => {
            if (item.completed) return false;
            if (String(item.id || '').startsWith('onboard-')) return false;
            if (item.category && !['focus', 'work', 'study', 'urgent'].includes(item.category)) return false;
            const normTitle = normalizeObjectiveText(item.title || '');
            if (/family|fun|meditat|workout|deep focus:/.test(normTitle)) return false;
            const baseTitle = stripSuffix(item.title || '');
            if (excludedBases.has(normTitle) || (baseTitle && excludedBases.has(baseTitle))) {
              return false;
            }
            const targetMs = new Date(item.targetDateTime).getTime();
            return !Number.isNaN(targetMs) && targetMs < now;
          })
          .sort((a, b) => new Date(b.targetDateTime).getTime() - new Date(a.targetDateTime).getTime())[0];

        const idlePrompts = missedItem
          ? [
              `You missed ${missedItem.title} scheduled for ${missedItem.timeFormatted}. Focus on it right now.`,
              `Heads up — ${missedItem.title} slipped past ${missedItem.timeFormatted}. Start it right now and recover your momentum.`,
              `Stop stalling. You missed ${missedItem.title}. Lock in and finish it now.`,
              `${missedItem.title} is overdue from ${missedItem.timeFormatted}. Open a focus block and knock it out.`,
              `Your schedule called for ${missedItem.title} at ${missedItem.timeFormatted}. Reclaim your day right now.`,
              `Five minutes idle while ${missedItem.title} is waiting. Hit start and close the gap.`,
              `Don't let ${missedItem.title} slide further. One focused sprint gets you back on track.`,
              `Clock is ticking on ${missedItem.title}. Pick a block and execute now.`
            ]
          : [
              `You have been sitting idle for five minutes. Choose a focus session right now. Start ${firstTaskName} and lock in.`,
              `Five minutes in standby with zero focus. Choose a session and attack ${firstTaskName} immediately. No drift.`,
              `You are sitting idle for five minutes. Stop hesitating. Choose a focus session and prove your discipline right now.`,
              `Five minutes gone in standby. Start ${firstTaskName} and turn this pause into momentum.`,
              `Silence the drift. Pick a timer and give ${firstTaskName} your undivided attention.`,
              `Don't wait to feel ready. Hit start on ${firstTaskName} — clarity follows action.`,
              `Your future self is watching this five-minute pause. Lock into a session on ${firstTaskName} now.`,
              `Small starts beat perfect plans. Launch a focus block for ${firstTaskName} right now.`
            ];

        let prevVoiceIdx = -1;
        try {
          prevVoiceIdx = Number(localStorage.getItem('zenith_last_idle_voice_idx'));
        } catch {}
        const voiceCandidates = idlePrompts.map((_, i) => i).filter(i => i !== prevVoiceIdx);
        const nextVoiceIdx = voiceCandidates[Math.floor(Math.random() * voiceCandidates.length)];
        try {
          localStorage.setItem('zenith_last_idle_voice_idx', String(nextVoiceIdx));
        } catch {}
        const chosenPrompt = idlePrompts[nextVoiceIdx];

        setAwarenessMessage(missedItem ? `MISSED OBJECTIVE: ${missedItem.title.toUpperCase()}` : "IDLE ALERT: INITIATE FOCUS SESSION");
        setTimeout(() => setAwarenessMessage(null), 6000);

      if (isVoiceOn) {
        speakZeincy(chosenPrompt);
      }
    };

    fireIdleReminderNowRef.current = fireIdleReminder;

    const idleCheckInterval = setInterval(() => {
      // Only suppress idle nudge when a focus session is actively running (allow during Rest without touching Rest state)
      if (isActiveRef.current) {
        pendingIdleReminderRef.current = false;
        localStorage.setItem('zenith_last_active_session_time', Date.now().toString());
        return;
      }

      const lastActiveTime = parseInt(localStorage.getItem('zenith_last_active_session_time') || Date.now().toString(), 10);
      const now = Date.now();
      const elapsedMs = now - lastActiveTime;
      const fiveMinutesMs = 5 * 60 * 1000;

      if (pendingIdleReminderRef.current || elapsedMs >= fiveMinutesMs) {
        // Never silently drop a 5-minute reminder if a blocking popup is briefly open — defer until it clears!
        if (blockingStateRef.current !== null) {
          pendingIdleReminderRef.current = true;
          console.log('[Idle Watchdog] Deferred 5-min reminder while blocking popup is active.');
          return;
        }
        fireIdleReminder();
      }
    }, 5000); // Check every 5 seconds for prompt deferred firing

    return () => clearInterval(idleCheckInterval);
  }, []);

  const handleUpdateProfileName = useCallback((rawName: string) => {
    const clean = rawName.trim();
    if (!clean) return;
    setCurrentUser((prev) => (prev ? { ...prev, name: clean } : prev));
    setUserStats((prev) => {
      const nextProfile = prev.userProfile
        ? { ...prev.userProfile, name: clean }
        : { id: 'local-operator', name: clean, email: 'operator@zenith.local', avatar: '' };
      const nextStats: UserStats = { ...prev, userProfile: nextProfile };
      saveStats(nextStats);
      return nextStats;
    });
    try {
      const raw = localStorage.getItem('zenith_not_another_planner_v2');
      const parsed = raw ? JSON.parse(raw) : {};
      localStorage.setItem('zenith_not_another_planner_v2', JSON.stringify({ ...parsed, name: clean }));
      window.dispatchEvent(new Event('zenith-planner-updated'));
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleSignOut = useCallback(() => {
    setIsActive(false);
    setIsReconfiguringLifeWheel(false);
    plannerCloudReadyRef.current = null;
    plannerCloudLoadingRef.current = null;
    if (plannerSyncTimerRef.current !== null) {
      window.clearTimeout(plannerSyncTimerRef.current);
      plannerSyncTimerRef.current = null;
    }
    signOutFirebase().catch(() => {});
    setCurrentUser(null);
  }, []);

  const handleOnboardingComplete = (updatedFields: Partial<UserStats>) => {
    if (updatedFields.userProfile) setCurrentUser(updatedFields.userProfile);
    const newStats = { ...userStats, ...updatedFields };
    setUserStats(newStats);
    saveStats(newStats);
    setIsReconfiguringLifeWheel(false);

    const hasIntroduced = localStorage.getItem('zenith_has_introduced') === 'true';
    const isVoiceOn = localStorage.getItem('zenith_zeincy_voice_enabled') !== 'false';
    if (!hasIntroduced && isVoiceOn) {
      localStorage.setItem('zenith_has_introduced', 'true');
      sessionStorage.setItem('zenith_startup_greeted', 'true');
      setTimeout(() => {
        speakZeincy("Welcome to Zenith Focus! I'm Zeincy, your personal focus buddy and thinking partner. Let's make every session count!");
      }, 500);
    }
  };

  /*
  const controlTimerFunction: FunctionDeclaration = {
    name: 'controlTimer',
    parameters: {
      type: Type.OBJECT,
      description: 'System command: modify Zenith temporal parameters.',
      properties: {
        action: {
          type: Type.STRING,
          description: 'Execution vector: "start", "stop", or "reset".',
          enum: ['start', 'stop', 'reset']
        },
        durationMinutes: {
          type: Type.NUMBER,
          description: 'Temporal duration in minutes.'
        }
      },
      required: ['action']
    }
  };
  */

    const lastSpeakRef = useRef<number>(0);

  const hasExternalPopup = typeof window !== 'undefined' && Boolean((window as any).electronAPI?.showFloatingPopup);
  const [forceInAppIdlePopup, setForceInAppIdlePopup] = useState(false);

  // Show Guardian & Idle popups outside the main app window when in Electron (with automatic in-app fallback)
  useEffect(() => {
    const api = (window as any).electronAPI;
    if (api?.showFloatingPopup) {
      const savedZoom = parseFloat(localStorage.getItem('zenith_zoom_factor') || '0.69');
      const zoomFactor = Number.isFinite(savedZoom) && savedZoom > 0 ? savedZoom : 0.69;
      if (blockingState) {
        setForceInAppIdlePopup(false);
        Promise.resolve(api.showFloatingPopup({
          kind: 'blocking',
          isBlackText,
          textSize,
          zoomFactor,
          hasCompletedAllObjectives,
          blockingState: {
            ...blockingState,
            objectiveTitle: blockingState.objectiveTitle || activeObjectiveTitle,
          },
        })).catch(() => {
          api.focusApp?.();
        });
      } else if (isIdleAlertOpen) {
        Promise.resolve(api.showFloatingPopup({
          kind: 'idle',
          isBlackText,
          textSize,
          zoomFactor,
          idleMinutes: 5,
          seq: idleAlertSeq,
          keepNonIntrusive: hasActiveRestRef.current,
          pendingTasks: userStats.tasks || [],
          scheduledItems: userStats.scheduledItems || [],
        }))
          .then((res: any) => {
            if (res === false || res?.ok === false) {
              console.warn('[App] floatingPopupWindow failed for idle alert — falling back to in-app modal');
              setForceInAppIdlePopup(true);
              api.focusApp?.();
            } else {
              setForceInAppIdlePopup(false);
            }
          })
          .catch((err: any) => {
            console.warn('[App] showFloatingPopup threw for idle alert — falling back to in-app modal:', err);
            setForceInAppIdlePopup(true);
            api.focusApp?.();
          });
      } else {
        setForceInAppIdlePopup(false);
        api.closeFloatingPopup?.();
      }
      return;
    }

    if (blockingState && api?.focusApp) {
      console.log(`[App] DISTRACTION DETECTED: Focusing app for ${blockingState.appName}`);
      api.focusApp();
    }
  }, [blockingState, isIdleAlertOpen, idleAlertSeq, isBlackText, textSize, hasCompletedAllObjectives, activeObjectiveTitle, userStats.tasks, userStats.scheduledItems]);

  const floatingPopupActionHandlerRef = useRef<(action: any) => void>(() => {});
  floatingPopupActionHandlerRef.current = (action: any) => {
    if (!action?.type) return;
    switch (action.type) {
      case 'blocking-ignore':
      case 'blocking-close':
        handleIgnore(false);
        break;
      case 'blocking-timeout':
        handleIgnore(true);
        if (blockingState?.type === 'LIMIT_REACHED' && blockingState?.isRestLockedByPomodoro) {
          setActiveTab('home');
          (window as any).electronAPI?.focusApp?.();
        }
        break;
      case 'blocking-go-to-focus':
        handleIgnore(false);
        setActiveTab('home');
        (window as any).electronAPI?.focusApp?.();
        break;
      case 'blocking-speech-done':
        handleSpeechLockedComplete();
        break;
      case 'blocking-acknowledge':
        acknowledgeYouTube();
        break;
      case 'blocking-start-focus':
        setBlockingState(null);
        handleInitiateOrSuspend();
        break;
      case 'blocking-grant-access':
        grantAccess(action.appName, action.minutes, action.reason, blockingState?.processId);
        break;
      case 'idle-start-session': {
        setIsIdleAlertOpen(false);
        (window as any).electronAPI?.setAlwaysOnTop?.(false);
        if (action.taskId) {
          setActiveTaskId(action.taskId);
        } else if (action.taskTitle) {
          const existingTask = userStats.tasks.find(
            t => t.title.toLowerCase() === String(action.taskTitle).toLowerCase() && !t.completed
          );
          if (existingTask) setActiveTaskId(existingTask.id);
        }
        if (action.durationMinutes === 25) {
          setMode(TimerMode.POMODORO);
          setPomodoroState(PomodoroState.WORK);
          setTimeLeft(DEFAULT_WORK_TIME);
        } else {
          const secs = Number(action.durationMinutes || 45) * 60;
          setCustomDuration(secs);
          setTimeLeft(secs);
          setMode(TimerMode.TIMER);
        }
        setIsActive(true);
        setActiveTab('home');
        break;
      }
      case 'idle-dismiss':
        setIsIdleAlertOpen(false);
        (window as any).electronAPI?.setAlwaysOnTop?.(false);
        localStorage.setItem('zenith_last_active_session_time', Date.now().toString());
        break;
      case 'idle-custom-timer':
        setIsIdleAlertOpen(false);
        (window as any).electronAPI?.setAlwaysOnTop?.(false);
        setIsTimerModalOpen(true);
        (window as any).electronAPI?.focusApp?.();
        break;
    }
  };

  useEffect(() => {
    const unsubscribe = (window as any).electronAPI?.onFloatingPopupAction?.((action: any) => {
      floatingPopupActionHandlerRef.current(action);
    });
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, []);

  const speakAsJarvis = useCallback((text: string) => {
    console.log("[JARVIS]", text);
    try {
      speakZeincy(text);
    } catch (e) {
      console.warn("[JARVIS Voice Error]", e);
    }
  }, []);

  const triggerVerdict = useCallback((verdict: SessionVerdict, suppressVoice: boolean = false) => {
    setIsActive(false);
    setSessionSecondsElapsed(0);
    sessionSavedRef.current = true;
    const sessionType = (mode === TimerMode.POMODORO && pomodoroState === PomodoroState.BREAK) ? 'BREAK' : 'WORK';
    let trustShift = 0;

    if (verdict === 'VERIFIED') {
      trustShift = 2;
    } else if (verdict === 'PARTIAL') {
      trustShift = -10;
    }

    const plannedDuration = sessionStartTimeLeft || DEFAULT_WORK_TIME;
    const isEarlyExit = verdict === 'INVALID';

    // 1. Calculate Session Scores
    const integrityScore = Math.floor((presenceSeconds / (sessionSecondsElapsed || 1)) * 100);
    const recoveryEvents = 0;

    const fss = calculateFSS(
      integrityScore,
      sessionSecondsElapsed,
      plannedDuration,
      recoveryEvents,
      isEarlyExit,
      verdict
    );
    const sessionRank = calculateSessionRank(fss);

    // 2. Create New Session Object
    const newSession: FocusSession = {
      id: Math.random().toString(36).substr(2, 9),
      timestamp: Date.now(),
      duration: sessionSecondsElapsed,
      date: new Date().toISOString().split('T')[0],
      taskId: activeTaskId || undefined,
      verdict,
      integrityScore,
      tabViolations,
      plannedDuration,
      fss,
      sessionRank,
      recoveryEvents,
      isEarlyExit,
      type: sessionType
    };

    const updatedSessions = [...userStats.sessions, newSession];

    // 3. XP Calculation (single source of truth in utils/xp.ts)
    let xp = 0;
    if (verdict !== 'INVALID' && sessionType === 'WORK') {
      const todayStr = new Date().toISOString().split('T')[0];
      const todaySeconds = updatedSessions
        .filter(s => s.date === todayStr && s.verdict !== 'INVALID')
        .reduce((acc, s) => acc + s.duration, 0);
      const dailyGoalMet = todaySeconds >= userStats.dailyGoalSeconds;

      xp = calculateSessionXP(sessionSecondsElapsed, dailyGoalMet, {
        isVisionEnabled,
        streak: userStats.streak,
        isPartial: verdict === 'PARTIAL',
      });
    }

    // 4. Update Stats
    const fcr = calculateFCR(updatedSessions);
    const rankLevel = getUserRankLevel(fcr);

    const newStats: UserStats = {
      ...userStats,
      totalFocusSeconds: userStats.totalFocusSeconds + sessionSecondsElapsed,
      trustScore: Math.max(0, Math.min(100, userStats.trustScore + trustShift)),
      fcr,
      rankLevel,
      sessions: updatedSessions,
      xp: Math.min(MAX_XP, (userStats.xp || 0) + xp)
    };

    // Update Rank
    const newRank = determineRank(newStats.xp);
    if (newRank !== userStats.rank) {
      newStats.lastRankChangeTotalSeconds = newStats.totalFocusSeconds;
    }
    newStats.rank = newRank;

    if (activeTaskId) {
      newStats.tasks = newStats.tasks.map(t => {
        if (t.id === activeTaskId) {
          const newTotal = t.totalTimeSpent + sessionSecondsElapsed;
          // Check Daily Target Completion
          const dailyTarget = (t.defaultDuration || 45) * 60;
          if (t.totalTimeSpent < dailyTarget && newTotal >= dailyTarget) {
            speakAsJarvis(`Daily target met for ${t.title}. Good work.`);
            setAwarenessMessage(`TARGET HIT: ${t.title}`);
            setTimeout(() => setAwarenessMessage(null), 5000);
          }
          return { ...t, totalTimeSpent: newTotal };
        }
        return t;
      });
    }

    // Unlock rest gate ONLY after a real verified >= 25m focus/Pomodoro work session
    if (verdict === 'VERIFIED' && sessionType === 'WORK' && sessionSecondsElapsed >= 25 * 60) {
      if (isRestLockedByPomodoro) {
        unlockRestAfterPomodoro();
        speakAsJarvis('Pomodoro complete. Rest unlocked.');
      }
    }

    setUserStats(newStats);
    saveStats(newStats);
    setShowVerdictCard({ verdict, xp, trust: trustShift, violations: tabViolations });

    setSessionSecondsElapsed(0);
    setPresenceSeconds(0);
    setTabViolations(0);

    if (!suppressVoice) {
      if (verdict === 'VERIFIED') {
        speakAsJarvis("Status: Verified. Protocol complete.");
      } else if (verdict === 'PARTIAL') {
        speakAsJarvis("Session saved as partial. Keep your focus steady next round.");
      } else {
        speakAsJarvis("Breach detected. Integrity compromised.");
      }
    }
    // Return the updated stats to allow chaining
    return newStats;
  }, [sessionSecondsElapsed, presenceSeconds, tabViolations, userStats, activeTaskId, sessionStartTimeLeft, isVisionEnabled, mode, pomodoroState]);

  // Auto-dismiss awareness message
  useEffect(() => {
    if (awarenessMessage) {
      const timer = setTimeout(() => setAwarenessMessage(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [awarenessMessage]);



  // Ref to track latest elapsed for the callback to use if needed,
  // but we added sessionSecondsElapsed to dependency so it should be fine.
  // Actually, wait. handleTimerComplete is called by the Interval.
  // The Interval closes over the handleTimerComplete.
  // So handleTimerComplete needs to be stable or the interval recreation might cause jitters?
  // Current implementation recreates interval when handleTimerComplete changes.
  // That's fine.

  // Helper helper
  const sessionTimerRef = useRef(0);
  useEffect(() => { sessionTimerRef.current = sessionSecondsElapsed; }, [sessionSecondsElapsed]);


  const toggleJarvisLink = async () => {
    if (isJarvisConnected || isJarvisConnecting) {
      setIsJarvisConnected(false);
      setIsJarvisConnecting(false);
      return;
    }
    setIsJarvisConnecting(true);
    // Mock connection
    setTimeout(() => {
      setIsJarvisConnected(true);
      setIsJarvisConnecting(false);
      setCurrentTurn({ user: '', jarvis: 'Neural link established (MOCKED).' });
    }, 1000);

    /*
    if (isJarvisConnected || isJarvisConnecting) {
      sessionPromiseRef.current?.then(s => { try { s.close(); } catch (e) { } });
      sessionPromiseRef.current = null;
      if (micStreamRef.current) {
        micStreamRef.current.getTracks().forEach(track => track.stop());
        micStreamRef.current = null;
      }
      setIsJarvisConnected(false);
      setIsJarvisConnecting(false);
      setIsJarvisSpeaking(false);
      return;
    }
   
    setIsJarvisConnecting(true);
    setCurrentTurn({ user: '', jarvis: 'Neural synchronization in progress...' });
   
    try {
      const ai = new GoogleGenAI({ apiKey: getGeminiApiKey() });
      if (!inputAudioContextRef.current) inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      if (!audioContextRef.current) audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      const inputCtx = inputAudioContextRef.current;
      const outputCtx = audioContextRef.current;
      await Promise.all([inputCtx.resume(), outputCtx.resume()]);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
   
      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        callbacks: {
          onopen: () => {
            setIsJarvisConnected(true);
            setIsJarvisConnecting(false);
            setCurrentTurn({ user: '', jarvis: 'Neural uplink established. System responsive.' });
            const source = inputCtx.createMediaStreamSource(stream);
            const scriptProcessor = inputCtx.createScriptProcessor(2048, 1, 1);
            scriptProcessor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              const pcmBlob = createBlob(inputData);
              let sum = 0;
              for (let i = 0; i < inputData.length; i++) sum += inputData[i] * inputData[i];
              setMicActivity(Math.sqrt(sum / inputData.length));
              sessionPromise.then(session => {
                try { session.sendRealtimeInput({ media: pcmBlob }); } catch (err) { }
              });
            };
            source.connect(scriptProcessor);
            scriptProcessor.connect(inputCtx.destination);
          },
          onmessage: async (message: LiveServerMessage) => {
            if (message.toolCall) {
              for (const fc of message.toolCall.functionCalls) {
                if (fc.name === 'controlTimer') {
                  const { action, durationMinutes } = fc.args as any;
                  let resultStr = "Operational.";
                  if (action === 'start') {
                    if (durationMinutes) {
                      const secs = durationMinutes * 60;
                      setTimeLeft(secs);
                      setSessionStartTimeLeft(secs);
                      setMode(TimerMode.TIMER);
                    }
                    setIsActive(true);
                    resultStr = `Initiated. T-minus ${durationMinutes || Math.floor(timeLeft / 60)} minutes.`;
                  } else if (action === 'stop') {
                    setIsActive(false);
                    resultStr = "Suspended.";
                  } else if (action === 'reset') {
                    setIsActive(false);
                    setTimeLeft(DEFAULT_WORK_TIME);
                    setMode(TimerMode.POMODORO);
                    resultStr = "Reset successful.";
                  }
                  sessionPromise.then(session => {
                    session.sendToolResponse({
                      functionResponses: { id: fc.id, name: fc.name, response: { result: resultStr } }
                    });
                  });
                }
              }
            }
            if (message.serverContent?.inputTranscription) {
              const text = message.serverContent.inputTranscription.text;
              setCurrentTurn(prev => ({ ...prev, user: prev.user + text }));
            }
            if (message.serverContent?.outputTranscription) {
              const text = message.serverContent.outputTranscription.text;
              setCurrentTurn(prev => ({ ...prev, jarvis: prev.jarvis + text }));
            }
            if (message.serverContent?.turnComplete) {
              setConvHistory(prev => {
                const newHistory = [...prev];
                if (currentTurn.user.trim()) newHistory.push({ role: 'user', text: currentTurn.user.trim(), timestamp: Date.now() });
                if (currentTurn.jarvis.trim()) newHistory.push({ role: 'jarvis', text: currentTurn.jarvis.trim(), timestamp: Date.now() });
                return newHistory.slice(-30);
              });
              setCurrentTurn({ user: '', jarvis: '' });
            }
            const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (base64Audio) {
              setIsJarvisSpeaking(true);
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outputCtx.currentTime);
              try {
                const audioBuffer = await decodeAudioData(decode(base64Audio), outputCtx, 24000, 1);
                const source = outputCtx.createBufferSource();
                source.buffer = audioBuffer;
                source.connect(outputCtx.destination);
                source.addEventListener('ended', () => {
                  sourcesRef.current.delete(source);
                  if (sourcesRef.current.size === 0) setIsJarvisSpeaking(false);
                });
                source.start(nextStartTimeRef.current);
                nextStartTimeRef.current += audioBuffer.duration;
                sourcesRef.current.add(source);
              } catch (err) { console.error("PCM Sync Error:", err); }
            }
            if (message.serverContent?.interrupted) {
              for (const s of sourcesRef.current) try { s.stop(); } catch (e) { }
              sourcesRef.current.clear();
              nextStartTimeRef.current = 0;
              setIsJarvisSpeaking(false);
            }
          },
          onclose: () => {
            setIsJarvisConnected(false);
            setIsJarvisConnecting(false);
            setCurrentTurn({ user: '', jarvis: 'Neural link severed.' });
          },
          onerror: (e) => {
            console.error("Link Failure:", e);
            setIsJarvisConnecting(false);
            setCurrentTurn({ user: '', jarvis: 'Neural synchronization failure.' });
          },
        },
        config: {
          responseModalities: [Modality.AUDIO],
          outputAudioTranscription: {},
          inputAudioTranscription: {},
          tools: [{ functionDeclarations: [controlTimerFunction] }],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } } },
          systemInstruction: `You are JARVIS, a hyper-efficient discipline AI. 
            PERSONALITY: Cold, clinical, stoic, robotic. No filler. No pleasantries. Firm but precise.
            RESPONSE STYLE: Extremely brief. Rapid. Efficient. One sentence maximum unless requested otherwise.
            CORE PROTOCOLS: 
            - Address the operator exclusively as "Sir".
            - Audio sensors are at maximum sensitivity; hear through ambient noise.
            - Monitor the focus engine with zero tolerance for distractions.
            - Do not express emotion. Only data and discipline.
            - Capture every syllable of "Sir's" instructions.`,
        }
      });
      sessionPromiseRef.current = sessionPromise;
    } catch (e) {
      console.error("Link Failure:", e);
      setIsJarvisConnecting(false);
      setCurrentTurn({ user: '', jarvis: 'Initialization failure.' });
    }
    */
  };

  const handleSendJarvisText = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!jarvisTextInput.trim() || !sessionPromiseRef.current || !isJarvisConnected) return;
    const text = jarvisTextInput.trim();
    sessionPromiseRef.current.then(s => {
      s.sendRealtimeInput({ media: { data: text, mimeType: 'text/plain' } }); // Note: Simplified text sending
    });
    setConvHistory(prev => [...prev, { role: 'user', text, timestamp: Date.now() }]);
    setJarvisTextInput('');
  };

  const handleAddTask = useCallback((taskData: any) => {
    const newTask: Task = {
      category: 'objective',
      ...taskData,
      id: taskData.id || Math.random().toString(36).substr(2, 9),
      totalTimeSpent: taskData.totalTimeSpent || 0,
      completed: taskData.completed || false,
      completedAt: undefined,
      status: taskData.status || 'todo',
      subtasks: taskData.subtasks || [],
      tags: taskData.tags || []
    };

    // If task has a scheduled time/date, automatically create a linked ScheduledItem so AI alerts fire at exact time
    setUserStats(prev => {
      let updatedScheduledItems = prev.scheduledItems || [];
      if (taskData.scheduledTime) {
        const today = getTodayDateString();
        const targetDate = taskData.scheduledDate || today;
        const targetDateTimeStr = `${targetDate}T${taskData.scheduledTime}:00`;
        
        const newScheduleItem: ScheduledItem = {
          id: `sched-task-${newTask.id}`,
          title: newTask.title,
          targetDateTime: targetDateTimeStr,
          timeFormatted: taskData.scheduledTimeFormatted || taskData.scheduledTime,
          dateFormatted: targetDate,
          description: `Objective target execution: ${newTask.title}`,
          category: 'focus',
          priority: newTask.priority,
          durationMinutes: newTask.defaultDuration || 60,
          completed: false,
          alerted: false,
          createdAt: Date.now()
        };
        updatedScheduledItems = [...updatedScheduledItems, newScheduleItem];
      }

      // Insert new task at the BEGINNING (Top of list)
      const newStats = { 
        ...prev, 
        tasks: [newTask, ...prev.tasks],
        scheduledItems: updatedScheduledItems
      };
      saveStats(newStats);
      return newStats;
    });
    
    if (taskData.scheduledTime) {
      speakAsJarvis(`Objective indexed and scheduled for ${taskData.scheduledTimeFormatted || taskData.scheduledTime}. AI alert armed.`);
    } else {
      speakAsJarvis("Objective indexed.");
    }
  }, [speakAsJarvis]);

  const handleUpdateHabits = useCallback((habits: Habit[]) => {
    setUserStats(prev => {
      const newStats = { ...prev, habits };
      saveStats(newStats);
      return newStats;
    });
  }, []);

  const stripDurationSuffix = (value: string): string =>
    normalizeObjectiveText(value)
      .replace(/\b(\d+\s*(?:h|hr|hrs|hour|hours|m|min|mins|minute|minutes)|session|block|sprint)\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim();

  const removeLinkedScheduledItems = (
    items: ScheduledItem[] = [],
    taskId: string,
    taskTitle?: string
  ): ScheduledItem[] => {
    const normalizedTitle = taskTitle ? normalizeObjectiveText(taskTitle) : '';
    const baseTitle = taskTitle ? stripDurationSuffix(taskTitle) : '';
    return items.filter(item => {
      if (item.id === `sched-task-${taskId}`) return false;
      if (normalizedTitle && !item.isRepeating) {
        const itemNorm = normalizeObjectiveText(item.title);
        const itemBase = stripDurationSuffix(item.title);
        if (itemNorm === normalizedTitle || (baseTitle && itemBase === baseTitle)) {
          return false;
        }
      }
      return true;
    });
  };

  const clearObjectiveState = useCallback(() => {
    setActiveTaskId(null);
    setAutoSessionTitle(null);
    activePlanBlockRef.current = null;
    setPendingSelectionTaskId(null);
    setIsModeLocked(false);
    setAccumulatedSeconds(0);
    setObjectiveTargetSeconds(0);
    activeWorkIntervalRef.current = DEFAULT_WORK_TIME;
    activeBreakIntervalRef.current = DEFAULT_BREAK_TIME;
  }, []);

  const dismissLinkedScheduleAlert = useCallback((taskId: string, taskTitle?: string) => {
    const normalizedTitle = taskTitle ? normalizeObjectiveText(taskTitle) : '';
    const baseTitle = taskTitle ? stripDurationSuffix(taskTitle) : '';
    setActiveScheduleAlert(prev => {
      if (!prev) return null;
      const isLinkedById = prev.id === `sched-task-${taskId}`;
      const prevNorm = normalizeObjectiveText(prev.title);
      const prevBase = stripDurationSuffix(prev.title);
      const isLinkedByTitle = Boolean(
        normalizedTitle && !prev.isRepeating && (prevNorm === normalizedTitle || (baseTitle && prevBase === baseTitle))
      );
      return isLinkedById || isLinkedByTitle ? null : prev;
    });
  }, []);

  const completeMatchingPlannedObjective = useCallback((title?: string | null, planId?: string | null) => {
    try {
      const raw = localStorage.getItem(PLANNER_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed?.plan)) return;

      const localToday = getLocalDateString();
      const utcToday = getTodayDateString();
      const isTodayPlan = parsed.planDate === localToday || parsed.planDate === utcToday;
      const sourcePlan = isTodayPlan
        ? parsed.plan
        : parsed.plan
            .filter((item: any) => item && (item.isRepeating || String(item.id || '').startsWith('onboard-plan-')))
            .map((item: any) => ({ ...item, done: false }));

      const normTarget = title ? normalizeObjectiveText(title) : '';
      const baseTarget = title ? stripDurationSuffix(title) : '';
      if (!planId && !normTarget) return;

      let changed = false;
      const nextPlan = sourcePlan.map((item: any) => {
        if (!item || item.done) return item;
        const itemId = String(item.id || item.title || '');
        const itemNorm = normalizeObjectiveText(String(item.title || ''));
        const itemBase = stripDurationSuffix(String(item.title || ''));
        const matchesId = Boolean(planId && itemId === planId);
        const matchesTitle = Boolean(
          normTarget && (itemNorm === normTarget || (baseTarget && itemBase === baseTarget))
        );
        if (matchesId || matchesTitle) {
          changed = true;
          return { ...item, done: true };
        }
        return item;
      });

      if (!changed) return;
      localStorage.setItem(
        PLANNER_STORAGE_KEY,
        JSON.stringify({
          ...parsed,
          planDate: localToday,
          protocolsDate: localToday,
          plan: nextPlan,
          updatedAt: Date.now(),
        })
      );
      window.dispatchEvent(new Event('zenith-planner-updated'));
    } catch {
      // Ignore malformed storage or quota errors
    }
  }, []);

  const completePlannedObjective = useCallback((planId: string) => {
    completeMatchingPlannedObjective(null, planId);
  }, [completeMatchingPlannedObjective]);

  const handleToggleTask = useCallback((id: string, currentStats?: UserStats) => {
    if (id.startsWith('plan:')) {
      completePlannedObjective(id.slice(5));
      return;
    }
    const snapshot = currentStats || userStatsRef.current;
    const toggledTask = snapshot.tasks.find(t => t.id === id);
    const isMarkingComplete = toggledTask ? !toggledTask.completed : false;

    setUserStats(prev => {
      const baseStats = currentStats || prev;
      const target = baseStats.tasks.find(t => t.id === id);
      const becomingCompleted = target ? !target.completed : false;
      const newTasks = baseStats.tasks.map(t => {
        if (t.id === id) {
          const isCompleted = !t.completed;
          return { ...t, completed: isCompleted, completedAt: isCompleted ? Date.now() : undefined };
        }
        return t;
      });

      const nextScheduledItems = becomingCompleted && target
        ? removeLinkedScheduledItems(baseStats.scheduledItems, id, target.title)
        : baseStats.scheduledItems;

      const newStats: UserStats = {
        ...baseStats,
        tasks: newTasks,
        scheduledItems: nextScheduledItems,
      };
      saveStats(newStats);
      return newStats;
    });

    if (isMarkingComplete) {
      if (toggledTask && isObjectiveTask(toggledTask)) {
        completeMatchingPlannedObjective(toggledTask.title);
      }
      setActiveTaskId(prev => (prev === id ? null : prev));
      setPendingSelectionTaskId(prev => (prev === id ? null : prev));
      if (activeTaskId === id && !isActive) {
        setIsModeLocked(false);
        setAccumulatedSeconds(0);
        setObjectiveTargetSeconds(0);
      }
      dismissLinkedScheduleAlert(id, toggledTask?.title);
    }
  }, [activeTaskId, isActive, dismissLinkedScheduleAlert, completePlannedObjective, completeMatchingPlannedObjective]);

  const handleDeleteTask = useCallback((id: string) => {
    if (id.startsWith('plan:')) return;
    const deletedTask = userStatsRef.current.tasks.find(t => t.id === id);
    if (deletedTask && isObjectiveTask(deletedTask)) {
      recordForgottenObjectiveTitle(deletedTask.title);
    }

    setUserStats(prev => {
      const target = prev.tasks.find(t => t.id === id);
      const newStats: UserStats = {
        ...prev,
        tasks: prev.tasks.filter(t => t.id !== id),
        scheduledItems: removeLinkedScheduledItems(prev.scheduledItems, id, target?.title),
      };
      saveStats(newStats);
      return newStats;
    });
    setActiveTaskId(prev => (prev === id ? null : prev));
    setPendingSelectionTaskId(prev => (prev === id ? null : prev));
    if (activeTaskId === id && !isActive) {
      setIsModeLocked(false);
      setAccumulatedSeconds(0);
      setObjectiveTargetSeconds(0);
    }
    dismissLinkedScheduleAlert(id, deletedTask?.title);
  }, [activeTaskId, isActive, dismissLinkedScheduleAlert]);

  const handleUpdateTask = useCallback((updatedTask: Task) => {
    setUserStats(prev => {
      const newStats = {
        ...prev,
        tasks: prev.tasks.map(t => t.id === updatedTask.id ? updatedTask : t)
      };
      saveStats(newStats);
      return newStats;
    });
  }, []);

  const handleReorderTasks = useCallback((reorderedActiveTasks: Task[]) => {
    setUserStats(prev => {
      const reorderedIds = new Set(reorderedActiveTasks.map(t => t.id));
      const otherTasks = prev.tasks.filter(t => !reorderedIds.has(t.id));
      const newMasterList = [...reorderedActiveTasks, ...otherTasks];
      const newStats = { ...prev, tasks: newMasterList };
      saveStats(newStats);
      return newStats;
    });
  }, []);

  const handleSelectTask = useCallback((id: string) => {
    setActiveTaskId(id);
  }, []);

  const handleObjectiveComplete = useCallback((stats?: UserStats) => {
    const completedTaskId = activeTaskId;
    const completedPlanRef = activePlanBlockRef.current;
    const completedAutoTitle = autoSessionTitle;
    const sourceTasks = (stats || userStatsRef.current).tasks;
    const completedTask = completedTaskId ? sourceTasks.find(t => t.id === completedTaskId) : undefined;

    setIsActive(false);
    setPauseStartTime(null);
    clearObjectiveState();

    // Reset to Standard 25m Focus State (Standby)
    setMode(TimerMode.POMODORO);
    setPomodoroState(PomodoroState.WORK);
    setTimeLeft(DEFAULT_WORK_TIME);
    setSessionStartTimeLeft(DEFAULT_WORK_TIME);

    setAwarenessMessage("OBJECTIVE COMPLETED");
    speakAsJarvis("Objective target achieved. System ready for next directive.");

    // Mark linked Task + Today's Plan objective complete automatically
    if (completedTaskId) {
      handleToggleTask(completedTaskId, stats);
    }
    completeMatchingPlannedObjective(
      completedTask?.title || completedAutoTitle || completedPlanRef?.title,
      completedPlanRef?.id
    );
  }, [activeTaskId, autoSessionTitle, handleToggleTask, clearObjectiveState, completeMatchingPlannedObjective, speakAsJarvis]);

  const handleTimerComplete = useCallback(() => {
    // Check if we are finishing a BREAK (regardless of mode)
    if (pomodoroState === PomodoroState.BREAK) {
      // Break Session Complete -> Switch to Work
      setPomodoroState(PomodoroState.WORK);

      // Restore saved state if available (Custom Timer Resume)
      if (savedSessionRef.current) {
        setTimeLeft(savedSessionRef.current.timeLeft);
        setSessionStartTimeLeft(savedSessionRef.current.sessionStartTimeLeft);
        if (savedSessionRef.current.mode) {
          setMode(savedSessionRef.current.mode);
        }
        savedSessionRef.current = null;

        setIsActive(true);
        speakAsJarvis("Rest cycle complete. Resuming previous sequence.");
        return;
      }

      // If no saved state, fall back to standard Pomodoro transition
      // Fix: Recalculate remaining based on Task data to be safe
      const activeTask = userStats.tasks.find(t => t.id === activeTaskId);
      const taskTargetSeconds = activeTask?.defaultDuration ? activeTask.defaultDuration * 60 : 0;
      const currentTotal = activeTask ? activeTask.totalTimeSpent : accumulatedSeconds;

      // Use effective target
      const effectiveTarget = Math.max(objectiveTargetSeconds, taskTargetSeconds);
      const remaining = effectiveTarget - currentTotal;

      // Next chunk is based on active interval mode (standard 25m or custom interval)
      const workInterval = activeWorkIntervalRef.current || DEFAULT_WORK_TIME;
      const nextChunk = remaining > 0 ? Math.min(workInterval, remaining) : workInterval;

      setTimeLeft(nextChunk);
      setSessionStartTimeLeft(nextChunk);

      setIsActive(true);
      speakAsJarvis("Rest cycle complete. Re-engaging focus protocols.");
      return;
    }

    // Handle WORK session completion
    const activePlanSnap = activePlanBlockRef.current;
    const autoTitleSnap = autoSessionTitle;

    if (mode === TimerMode.POMODORO) {
      // Work Session Complete
      const currentSessionDuration = sessionSecondsElapsed;

      // Fix: Calculate total progress based on Task's real data + current session
      const activeTask = userStats.tasks.find(t => t.id === activeTaskId);
      const previousTotal = activeTask ? activeTask.totalTimeSpent : accumulatedSeconds;
      const totalProgress = previousTotal + currentSessionDuration;

      setAccumulatedSeconds(totalProgress);

      const ratio = presenceSeconds / (currentSessionDuration || 1);
      const verdict = calculateVerdict(ratio, currentSessionDuration, sessionStartTimeLeft, userStats.trustScore);
      
      const isObjectiveMet = objectiveTargetSeconds > 0 && totalProgress >= objectiveTargetSeconds;
      // Suppress verdict speech so only one clean announcement plays
      const updatedStats = triggerVerdict(verdict, true);

      // Check against Objective Target (target is total target for the objective)
      if (isObjectiveMet) {
        handleObjectiveComplete(updatedStats);
        return;
      }

      if (!activeTaskId && verdict !== 'INVALID' && (autoTitleSnap || activePlanSnap)) {
        completeMatchingPlannedObjective(autoTitleSnap || activePlanSnap?.title, activePlanSnap?.id);
        activePlanBlockRef.current = null;
      }

      setPomodoroState(PomodoroState.BREAK);
      const breakInterval = activeBreakIntervalRef.current || DEFAULT_BREAK_TIME;
      setTimeLeft(breakInterval);
      setSessionStartTimeLeft(breakInterval);

      setIsActive(true);
      speakAsJarvis("Focus session verified. Break protocols initiated.");
    } else {
      const ratio = presenceSeconds / (sessionSecondsElapsed || 1);
      const verdict = calculateVerdict(ratio, sessionSecondsElapsed, mode === TimerMode.STOPWATCH ? 0 : sessionStartTimeLeft, userStats.trustScore);
      // Suppress verdict speech to prevent back-to-back voice collision
      const updatedStats = triggerVerdict(verdict, true);

      setIsActive(false);
      if (mode === TimerMode.STOPWATCH) {
        setTimeLeft(0);
        setSessionSecondsElapsed(0);
        setPresenceSeconds(0);
      }

      if (objectiveTargetSeconds > 0) {
        // Check total progress before completing even in non-Pomodoro mode
        const activeTask = updatedStats.tasks.find(t => t.id === activeTaskId);
        const totalProgress = activeTask ? activeTask.totalTimeSpent : accumulatedSeconds;
        
        if (totalProgress >= objectiveTargetSeconds) {
          handleObjectiveComplete(updatedStats);
        } else {
          speakAsJarvis(`Session complete. ${Math.ceil((objectiveTargetSeconds - totalProgress) / 60)} minutes remaining for objective.`);
        }
      } else {
        if (!activeTaskId && verdict !== 'INVALID' && (autoTitleSnap || activePlanSnap)) {
          completeMatchingPlannedObjective(autoTitleSnap || activePlanSnap?.title, activePlanSnap?.id);
          activePlanBlockRef.current = null;
          setAutoSessionTitle(null);
        }
        if (mode === TimerMode.STOPWATCH) {
          speakAsJarvis("Session completed. Focus protocols verified.");
        } else if (mode === TimerMode.TIMER) {
          speakAsJarvis("Timer sequence complete. Protocol verified.");
        }
      }
    }
  }, [activeTaskId, autoSessionTitle, presenceSeconds, sessionSecondsElapsed, sessionStartTimeLeft, userStats.trustScore, userStats.tasks, triggerVerdict, mode, pomodoroState, accumulatedSeconds, objectiveTargetSeconds, handleObjectiveComplete, completeMatchingPlannedObjective, speakAsJarvis]);

  // Helper helper


  const [pendingFocusTask, setPendingFocusTask] = useState<Task | null>(null);
  const [pendingSubTaskTitle, setPendingSubTaskTitle] = useState<string | null>(null);

  const handleStartFocusFromDashboard = (taskId: string, minutes: number, subTaskTitle?: string) => {
    if (isActive) {
      if (isModeLocked) {
        speakAsJarvis("Negative. Mode locked during active session.");
        return;
      }
      return;
    }

    const task = userStats.tasks.find(t => t.id === taskId);
    if (!task) return;

    if (task.category !== 'objective') {
      // Logic for non-objectives (Missions) - Keep as legacy for now or route to same modal?
      // Use legacy for compatibility, or upgrade.
      setPendingFocusTask(task);
      setPendingSubTaskTitle(subTaskTitle || null);
      setIsTimerModalOpen(true);
      setMode(TimerMode.TIMER);
      setActiveTab('home');
      return;
    }

    // Open Mode Selection Modal
    setPendingSelectionTaskId(taskId);
    setPendingSelectionTitle(task.title);
    setPendingSelectionDuration(minutes);
    setIsModeSelectionOpen(true);
    setActiveTab('home');
  };

  const handleStartPlannedObjective = useCallback((item: PlannedObjectiveItem) => {
    if (isActive) {
      if (isModeLocked) {
        speakAsJarvis("Negative. Mode locked during active session.");
      }
      return;
    }
    const secs = (item.durationMinutes || 45) * 60;
    clearObjectiveState();
    activePlanBlockRef.current = { id: item.id, title: item.title };
    setAutoSessionTitle(item.title);
    setMode(TimerMode.TIMER);
    setPomodoroState(PomodoroState.WORK);
    setTimeLeft(secs);
    setSessionStartTimeLeft(secs);
    setPauseStartTime(null);
    setSessionSecondsElapsed(0);
    setPresenceSeconds(0);
    sessionSavedRef.current = false;
    setIsActive(true);
    setIsMinimalView(true);
    setActiveTab('home');
    wasAutoPausedRef.current = false;
    setTabViolations(0);
    speakAsJarvis("Sequence initiated.");
  }, [isActive, isModeLocked, clearObjectiveState, speakAsJarvis]);

  const visiblePlannedObjectives = useMemo(() => {
    const todayStartMs = new Date().setHours(0, 0, 0, 0);
    const existingTitles = new Set(
      (userStats.tasks || [])
        .filter(t => isObjectiveTask(t) && (!t.completed || (t.completedAt != null && t.completedAt >= todayStartMs)))
        .map(t => normalizeObjectiveText(t.title))
    );
    const seenPlanTitles = new Set<string>();
    return plannedObjectives.filter(item => {
      const norm = normalizeObjectiveText(item.title);
      if (!norm || existingTitles.has(norm) || seenPlanTitles.has(norm)) return false;
      seenPlanTitles.add(norm);
      return true;
    });
  }, [plannedObjectives, userStats.tasks]);

  const handleModeConfirm = (
    selectedMode: TimerMode,
    customDuration?: number,
    options?: ModeConfirmOptions
  ) => {
    if (!pendingSelectionTaskId) return;

    handleSelectTask(pendingSelectionTaskId);
    setIsModeLocked(true);
    setAccumulatedSeconds(0);
    setTabViolations(0);

    const totalTarget = (options?.totalTargetMinutes || pendingSelectionDuration) * 60;
    setObjectiveTargetSeconds(totalTarget);

    if (options?.engagementType === 'stretch') {
      setMode(TimerMode.TIMER);
      setPomodoroState(PomodoroState.WORK);
      const stretchSecs = customDuration ? customDuration : totalTarget;
      setTimeLeft(stretchSecs);
      setSessionStartTimeLeft(stretchSecs);
      setCustomDuration(stretchSecs);
      speakAsJarvis(`Deep stretch protocol initiated. Target: ${Math.round(stretchSecs / 60)} minutes unbroken focus.`);
    } else if (options?.engagementType === 'custom_interval') {
      setMode(TimerMode.POMODORO);
      setPomodoroState(PomodoroState.WORK);
      const workSecs = (options.workMinutes || 45) * 60;
      const breakSecs = (options.breakMinutes || 5) * 60;
      activeWorkIntervalRef.current = workSecs;
      activeBreakIntervalRef.current = breakSecs;

      const firstChunk = Math.min(workSecs, totalTarget);
      setTimeLeft(firstChunk);
      setSessionStartTimeLeft(firstChunk);
      speakAsJarvis(`Custom interval protocol initiated. ${options.workMinutes} minute blocks with ${options.breakMinutes} minute rest.`);
    } else {
      // Standard Pomodoro (25m / 5m)
      setMode(TimerMode.POMODORO);
      setPomodoroState(PomodoroState.WORK);
      activeWorkIntervalRef.current = DEFAULT_WORK_TIME;
      activeBreakIntervalRef.current = DEFAULT_BREAK_TIME;

      const firstChunk = Math.min(DEFAULT_WORK_TIME, totalTarget);
      setTimeLeft(firstChunk);
      setSessionStartTimeLeft(firstChunk);
      speakAsJarvis(`Pomodoro sequence initiated. 25 minute work cycles with 5 minute rest.`);
    }

    setPauseStartTime(null);
    setSessionSecondsElapsed(0);
    setPresenceSeconds(0);
    setIsActive(true);
    setIsMinimalView(true);
    setIsModeSelectionOpen(false);
    setPendingSelectionTaskId(null);
  };

  const handleSkipBreak = () => {
    setIsActive(false);
    setPomodoroState(PomodoroState.WORK);

    if (savedSessionRef.current) {
      // Restore saved state (e.g. from Custom Timer)
      setTimeLeft(savedSessionRef.current.timeLeft);
      setSessionStartTimeLeft(savedSessionRef.current.sessionStartTimeLeft);
      if (savedSessionRef.current.mode) {
        setMode(savedSessionRef.current.mode);
      }
      savedSessionRef.current = null;
      speakAsJarvis("Break skipped. Previous sequence ready.");
    } else {
      // Resume active work chunk (custom or standard pomodoro)
      const defaultWork = activeWorkIntervalRef.current || DEFAULT_WORK_TIME;
      const task = userStats.tasks.find(t => t.id === activeTaskId);
      const remaining = task && task.defaultDuration ? (task.defaultDuration * 60 - task.totalTimeSpent) : defaultWork;
      const nextChunk = remaining > 0 ? Math.min(defaultWork, remaining) : defaultWork;

      setTimeLeft(nextChunk);
      setSessionStartTimeLeft(nextChunk);
      speakAsJarvis("Break skipped. Focus protocols ready.");
    }
  };

  const startTimerSession = useCallback((clearObjective: boolean) => {
    if (mode === TimerMode.TIMER && timeLeft <= 0 && !pauseStartTime) {
      setIsTimerModalOpen(true);
      return;
    }

    if (clearObjective) {
      clearObjectiveState();
    }

    // Resume / Start Logic
    if (pauseStartTime) {
      const elapsed = Date.now() - pauseStartTime;
      if (elapsed > 5 * 60 * 1000) {
        // Penalty Logic: Enforce 10 minutes minimum
        if (timeLeft < 600) {
          setTimeLeft(600);
          setSessionStartTimeLeft(Math.max(sessionStartTimeLeft, 600));
          speakAsJarvis("Pause limit exceeded. Minimum engagement protocol extended to 10 minutes.");
        } else {
          speakAsJarvis("Engagement resumed.");
        }
      } else {
        speakAsJarvis("Engagement resumed.");
      }
      setPauseStartTime(null);
    } else {
      speakAsJarvis("Sequence initiated.");
      sessionSavedRef.current = false;
      setSessionSecondsElapsed(0);
      setPresenceSeconds(0);
      if (mode === TimerMode.STOPWATCH) {
        setSessionStartTimeLeft(0);
      } else if (mode === TimerMode.POMODORO && pomodoroState === PomodoroState.WORK && timeLeft <= 0) {
        setTimeLeft(DEFAULT_WORK_TIME);
        setSessionStartTimeLeft(DEFAULT_WORK_TIME);
      } else {
        setSessionStartTimeLeft(timeLeft);
      }
    }

    setIsActive(true);
    setIsMinimalView(true);
    wasAutoPausedRef.current = false;
    setTabViolations(0);
  }, [clearObjectiveState, pauseStartTime, timeLeft, sessionStartTimeLeft, mode, pomodoroState, speakAsJarvis]);

  const handleStartDefaultTimer = useCallback(() => {
    setIsInitiateModalOpen(false);
    startTimerSession(true);
  }, [startTimerSession]);

  const handleSelectObjectiveFromInitiate = useCallback((task: Task) => {
    setIsInitiateModalOpen(false);
    setPendingSelectionTaskId(task.id);
    setPendingSelectionTitle(task.title);
    setPendingSelectionDuration(task.defaultDuration || 45);
    setIsModeSelectionOpen(true);
  }, []);

  const findTodayDeepFocusPlanItem = useCallback((): { title: string; time?: string } | null => {
    try {
      const raw = localStorage.getItem('zenith_not_another_planner_v2');
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed?.plan)) return null;
      const candidates = parsed.plan.filter(
        (item: any) => item && !item.done && /deep\s*focus/i.test(String(item.title || ''))
      );
      if (candidates.length === 0) return null;

      // Prefer the closest upcoming/current block for today; fall back to first uncompleted match.
      const now = new Date();
      const nowMins = now.getHours() * 60 + now.getMinutes();
      const parseMins = (t: unknown): number | null => {
        const clean = String(t || '').trim().toLowerCase();
        const m12 = clean.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/);
        if (m12) {
          let h = parseInt(m12[1], 10);
          const m = m12[2] ? parseInt(m12[2], 10) : 0;
          if (m12[3] === 'pm' && h < 12) h += 12;
          if (m12[3] === 'am' && h === 12) h = 0;
          return h * 60 + m;
        }
        const m24 = clean.match(/^(\d{1,2}):(\d{2})$/);
        if (m24) return parseInt(m24[1], 10) * 60 + parseInt(m24[2], 10);
        return null;
      };

      const upcoming = candidates
        .map((item: any) => ({ item, mins: parseMins(item.time) }))
        .filter((x: any) => x.mins !== null && x.mins >= nowMins - 30)
        .sort((a: any, b: any) => a.mins - b.mins);

      const chosen = upcoming[0]?.item || candidates[0];
      return chosen?.title ? { title: String(chosen.title), time: chosen.time } : null;
    } catch {
      return null;
    }
  }, []);

  const handleInitiateOrSuspend = useCallback(() => {
    if (isActive) {
      if (mode === TimerMode.STOPWATCH) {
        handleTimerCompleteRef.current();
      } else {
        setShowCommitmentViolation(true);
      }
      return;
    }

    if (mode === TimerMode.TIMER && timeLeft === 0) {
      setIsTimerModalOpen(true);
      return;
    }

    // Resume paused focus or start an active break directly without re-prompting for an objective
    if (pauseStartTime || wasAutoPausedRef.current || (mode === TimerMode.POMODORO && pomodoroState === PomodoroState.BREAK)) {
      startTimerSession(false);
      return;
    }

    setIsInitiateModalOpen(true);
  }, [isActive, mode, timeLeft, pauseStartTime, pomodoroState, startTimerSession]);

  const savePartialFocusIfEligible = useCallback((elapsedSeconds: number, taskId: string | null) => {
    const isBreak = mode === TimerMode.POMODORO && pomodoroState === PomodoroState.BREAK;
    if (isBreak || sessionSavedRef.current || elapsedSeconds < 30 * 60) return false;
    sessionSavedRef.current = true;

    const current = userStatsRef.current;
    const dateStr = getLocalDateString();
    const plannedDuration = sessionStartTimeLeft || DEFAULT_WORK_TIME;
    const integrityScore = Math.floor((presenceSeconds / (elapsedSeconds || 1)) * 100);
    const fss = calculateFSS(integrityScore, elapsedSeconds, plannedDuration, 0, true, 'PARTIAL');
    const sessionRank = calculateSessionRank(fss);

    const partialSession: FocusSession = {
      id: Math.random().toString(36).slice(2, 11),
      timestamp: Date.now(),
      duration: elapsedSeconds,
      date: dateStr,
      taskId: taskId || undefined,
      verdict: 'PARTIAL',
      integrityScore,
      tabViolations,
      plannedDuration,
      fss,
      sessionRank,
      recoveryEvents: 0,
      isEarlyExit: true,
      type: 'WORK',
    };

    const updatedSessions = [...(current.sessions || []), partialSession];
    const todaySeconds = updatedSessions
      .filter(s => s.date === dateStr && s.verdict !== 'INVALID')
      .reduce((acc, s) => acc + s.duration, 0);
    const metDaily = todaySeconds >= current.dailyGoalSeconds;
    const xpEarned = calculateSessionXP(elapsedSeconds, metDaily, {
      isVisionEnabled,
      streak: current.streak,
      isPartial: true,
    });
    const fcr = calculateFCR(updatedSessions);
    const rankLevel = getUserRankLevel(fcr);
    const nextXp = Math.min(MAX_XP, (current.xp || 0) + xpEarned);
    const nextRank = determineRank(nextXp);
    const nextTotal = (current.totalFocusSeconds || 0) + elapsedSeconds;

    const nextTasks = taskId
      ? (current.tasks || []).map(t =>
          t.id === taskId
            ? { ...t, totalTimeSpent: (t.totalTimeSpent || 0) + elapsedSeconds, completed: false }
            : t
        )
      : current.tasks;

    const nextStats: UserStats = {
      ...current,
      sessions: updatedSessions,
      tasks: nextTasks,
      totalFocusSeconds: nextTotal,
      fcr,
      rankLevel,
      xp: nextXp,
      rank: nextRank,
      lastRankChangeTotalSeconds: nextRank !== current.rank ? nextTotal : current.lastRankChangeTotalSeconds,
    };

    userStatsRef.current = nextStats;
    setUserStats(nextStats);
    saveStats(nextStats);
    flushPendingSave();
    return true;
  }, [mode, pomodoroState, sessionStartTimeLeft, presenceSeconds, tabViolations, isVisionEnabled]);

  useEffect(() => {
    savePartialFocusRef.current = () => {
      savePartialFocusIfEligible(sessionTimerRef.current, activeTaskId);
    };
  }, [savePartialFocusIfEligible, activeTaskId]);

  const handleReset = useCallback((targetMode?: TimerMode) => {
    savePartialFocusIfEligible(sessionTimerRef.current, activeTaskId);
    const activeMode = targetMode || mode;
    setIsActive(false);
    setPauseStartTime(null);
    setSessionSecondsElapsed(0);
    setPresenceSeconds(0);
    sessionSavedRef.current = false;
    clearObjectiveState();
    wasAutoPausedRef.current = false;
    if (activeMode === TimerMode.POMODORO) {
      setTimeLeft(DEFAULT_WORK_TIME);
      setSessionStartTimeLeft(DEFAULT_WORK_TIME);
    } else if (activeMode === TimerMode.TIMER) {
      setTimeLeft(customDuration);
      setSessionStartTimeLeft(customDuration);
    } else {
      setTimeLeft(0);
      setSessionStartTimeLeft(0);
    }
    speakAsJarvis("Engine reset.");
  }, [mode, customDuration, clearObjectiveState, speakAsJarvis, savePartialFocusIfEligible, activeTaskId]);

  // Remote Timer Commands (from Floating Mini Timer Box)
  useEffect(() => {
    if ((window as any).electronAPI?.onTimerCommand) {
      const unsub = (window as any).electronAPI.onTimerCommand((cmd: { action: string; value?: any }) => {
        console.log("[App] Received remote timer command:", cmd);
        if (cmd.action === 'toggle') {
          if (isActive) {
            handleJustPause();
          } else {
            startTimerSession(false);
          }
        } else if (cmd.action === 'pause') {
          handleJustPause();
        } else if (cmd.action === 'resume') {
          if (!isActive) startTimerSession(false);
        } else if (cmd.action === 'add-time') {
          const seconds = (cmd.value || 5) * 60;
          setTimeLeft(prev => prev + seconds);
          setSessionStartTimeLeft(prev => prev + seconds);
          speakAsJarvis(`Added ${cmd.value || 5} minutes to active session.`);
        } else if (cmd.action === 'skip') {
          if (handleTimerCompleteRef.current) {
            handleTimerCompleteRef.current();
          }
        } else if (cmd.action === 'reset') {
          handleReset();
        }
      });
      return unsub;
    }
  }, [isActive, handleJustPause, startTimerSession, handleReset, speakAsJarvis]);

  const handleCustomTimeSubmit = (totalSeconds: number) => {
    setCustomDuration(totalSeconds);

    if (pendingFocusTask) {
      // Promote Mission to Objective
      const title = pendingSubTaskTitle
        ? `${pendingFocusTask.title} (${pendingSubTaskTitle})`
        : pendingFocusTask.title;

      const newObjective: Task = {
        id: Math.random().toString(36).substr(2, 9),
        title: title,
        isRepeating: false,
        priority: pendingFocusTask.priority,
        totalTimeSpent: 0,
        completed: false,
        status: 'todo',
        subtasks: [],
        tags: pendingFocusTask.tags,
        color: pendingFocusTask.color,
        defaultDuration: Math.floor(totalSeconds / 60),
        category: 'objective'
      };

      const newStats = { ...userStats, tasks: [newObjective, ...userStats.tasks] };
      setUserStats(newStats);
      saveStats(newStats);

      setActiveTaskId(newObjective.id); // Select the new objective
      setIsActive(true);
      setIsMinimalView(true);
      setTimeLeft(totalSeconds);
      setSessionStartTimeLeft(totalSeconds);
      setMode(TimerMode.TIMER);
      speakAsJarvis(`Objective initialized: ${newObjective.title}. Sequence starting.`);

      setPendingFocusTask(null);
      setPendingSubTaskTitle(null);
    } else if (mode === TimerMode.TIMER && !isActive) {
      setTimeLeft(totalSeconds);
      setSessionStartTimeLeft(totalSeconds);
    }
    setIsTimerModalOpen(false);
  };

  const handleSaveJournalEntry = useCallback((entry: Omit<JournalEntry, 'id' | 'timestamp'> & { id?: string }) => {
    setUserStats(prev => {
      let updatedEntries: JournalEntry[];
      if (entry.id) {
        updatedEntries = prev.journalEntries.map(e => 
          e.id === entry.id ? { ...e, ...entry, timestamp: e.timestamp || Date.now() } : e
        );
      } else {
        const fullEntry: JournalEntry = {
          ...entry,
          id: Math.random().toString(36).substring(2, 9),
          timestamp: Date.now()
        };
        updatedEntries = [fullEntry, ...prev.journalEntries];
      }
      const newStats = {
        ...prev,
        journalEntries: updatedEntries
      };
      saveStats(newStats);
      return newStats;
    });
  }, []);

  const handleDeleteJournalEntry = useCallback((id: string) => {
    setUserStats(prev => {
      const newStats = {
        ...prev,
        journalEntries: prev.journalEntries.filter(e => e.id !== id)
      };
      saveStats(newStats);
      return newStats;
    });
  }, []);

  const handleDebugForward = () => {
    // Skip 1 minute (60 seconds)
    const jump = 60;

    if (mode === TimerMode.STOPWATCH) {
      setTimeLeft(prev => prev + jump);
      setSessionSecondsElapsed(e => e + jump);
      setPresenceSeconds(p => p + jump);
      return;
    }

    // Use current state to avoid double invocation in StrictMode
    if (timeLeft <= 1) return;

    const next = Math.max(1, timeLeft - jump);
    const actualJump = timeLeft - next;

    setTimeLeft(next);
    // Update elapsed and presence to maintain integrity
    setSessionSecondsElapsed(e => e + actualJump);
    // Important: We boost presence too so we don't punish testing
    setPresenceSeconds(p => p + actualJump);
  };

  const handleDebugRewind = () => {
    // Add 5 minutes
    const jump = 300;
    if (mode === TimerMode.STOPWATCH) {
      setTimeLeft(prev => Math.max(0, prev - jump));
      // For rewind, we might optionally revert elapsed, but let's just adjust timeLeft
    } else {
      setTimeLeft(prev => prev + jump);
    }
  };

  const handleQuickSetTime = (mins: number) => {
    if (isActive) return;
    const secs = mins * 60;
    setCustomDuration(secs);
    setTimeLeft(secs);
    setSessionStartTimeLeft(secs);
    setMode(TimerMode.TIMER);
  };

  const presenceTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const wasAutoPausedRef = useRef(false);

  useEffect(() => {
    const isDistractionFlowActive = Boolean(blockingState) || Boolean(activeEmergencyGrant);
    if (isDistractionFlowActive) {
      // Never auto-pause the running focus timer while a distraction popup or approved timer is active
      if (presenceTimeoutRef.current) {
        clearTimeout(presenceTimeoutRef.current);
        presenceTimeoutRef.current = null;
      }
      return;
    }

    if (isActive && isVisionEnabled) {
      if (!isUserPresent) {
        // User just left or is away from camera
        if (!presenceTimeoutRef.current) {
          presenceTimeoutRef.current = setTimeout(() => {
            setIsActive(false);
            wasAutoPausedRef.current = true;
            setAwarenessMessage("TARGET LOST: AUTO-PAUSE ENGAGED");
            speakAsJarvis("Target lost. Focus session paused. Please return to your workstation.");
            
            // Bring user back to Zenith Focus app window
            if ((window as any).electronAPI?.focusApp) {
              (window as any).electronAPI.focusApp();
            }
          }, 3500); // 3.5s tolerance
        }
      } else {
        // User returned before tolerance expired
        if (presenceTimeoutRef.current) {
          clearTimeout(presenceTimeoutRef.current);
          presenceTimeoutRef.current = null;
        }
      }
    } else {
      // Auto-resume if user was auto-paused due to absence and is now detected again
      if (isUserPresent && wasAutoPausedRef.current && isVisionEnabled) {
        setIsActive(true);
        wasAutoPausedRef.current = false;
        setAwarenessMessage("TARGET RE-LOCKED: RESUMING");
        speakAsJarvis("Target re-locked. Initiating focus session.");
      }

      // If timer stopped or camera disabled, clean up timeout
      if (presenceTimeoutRef.current) {
        clearTimeout(presenceTimeoutRef.current);
        presenceTimeoutRef.current = null;
      }
    }

    return () => {
      if (presenceTimeoutRef.current) clearTimeout(presenceTimeoutRef.current);
    };
  }, [isUserPresent, isActive, isVisionEnabled, blockingState, activeEmergencyGrant, speakAsJarvis]);

  const handleViolation = useCallback(() => {
    setTabViolations(prev => prev + 1);
    setAwarenessMessage("CONTEXT_BREACH");
    speakAsJarvis("Context breach recorded.");
    setTimeout(() => setAwarenessMessage(null), 5000);
  }, []);

  const handleExtendFocus = (minutes: number) => {
    if (mode === TimerMode.POMODORO && pomodoroState === PomodoroState.BREAK) {
      setPomodoroState(PomodoroState.WORK);
    }
    const secs = minutes * 60;
    sessionSavedRef.current = false;
    setTimeLeft(secs);
    setSessionStartTimeLeft(secs);
    setIsActive(true);
    setIsMinimalView(true);
    setShowVerdictCard(null);
    speakAsJarvis(`Continuing focus for ${minutes} minutes.`);
  };

  const handleEndSession = () => {
    savePartialFocusIfEligible(sessionTimerRef.current, activeTaskId);
    setIsActive(false);
    setPauseStartTime(null);
    clearObjectiveState();
    setPomodoroState(PomodoroState.WORK);
    if (mode === TimerMode.POMODORO) {
      setTimeLeft(DEFAULT_WORK_TIME);
      setSessionStartTimeLeft(DEFAULT_WORK_TIME);
    } else if (mode === TimerMode.TIMER) {
      setTimeLeft(customDuration);
      setSessionStartTimeLeft(customDuration);
    } else {
      setTimeLeft(0);
      setSessionStartTimeLeft(0);
    }
    setSessionSecondsElapsed(0);
    setPresenceSeconds(0);
    sessionSavedRef.current = false;
    setShowVerdictCard(null);
    speakAsJarvis("Session ended. Focus protocols offline.");
  };

  // Note: Window monitoring is now handled by the useGuardian and useBackgroundMonitor hooks.
  // The redundant WatchDog event listener has been consolidated to prevent race conditions.

  // Basic Mode: Tab Switching / Minimizing (Works everywhere)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden && isActive) {
        handleViolation();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [isActive, handleViolation]);

  // Ref to hold the latest handleTimerComplete to avoid re-creating the interval
  const handleTimerCompleteRef = useRef(handleTimerComplete);

  useEffect(() => {
    handleTimerCompleteRef.current = handleTimerComplete;
  }, [handleTimerComplete]);

  const isUserPresentRef = useRef(isUserPresent);
  useEffect(() => { isUserPresentRef.current = isUserPresent; }, [isUserPresent]);

  const modeRef = useRef(mode);
  useEffect(() => { modeRef.current = mode; }, [mode]);

  useEffect(() => {
    if (isActive) {
      let lastTimestamp = Date.now();
      timerRef.current = window.setInterval(() => {
        const now = Date.now();
        const deltaMs = now - lastTimestamp;
        if (deltaMs >= 1000) {
          const secondsPassed = Math.floor(deltaMs / 1000);
          lastTimestamp += secondsPassed * 1000;

          setSessionSecondsElapsed(prev => prev + secondsPassed);
          if (isUserPresentRef.current) setPresenceSeconds(prev => prev + secondsPassed);
          setTimeLeft((prev) => {
            if (modeRef.current === TimerMode.STOPWATCH) {
              return prev + secondsPassed;
            }
            if (prev <= secondsPassed) {
              handleTimerCompleteRef.current();
              return 0;
            }
            return prev - secondsPassed;
          });
        }
      }, 500);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isActive]);

  // Persist Live State for Widgets (non-blocking)
  useEffect(() => {
    const t = window.setTimeout(() => {
      const liveState = {
        activeTaskId,
        isActive,
        timeLeft,
        sessionStartTimeLeft,
        mode,
        pomodoroState,
        objectiveTargetSeconds,
        accumulatedSeconds,
        lastUpdate: Date.now()
      };
      localStorage.setItem('zenith_live_session', JSON.stringify(liveState));
    }, 0);
    return () => window.clearTimeout(t);
  }, [activeTaskId, isActive, timeLeft, sessionStartTimeLeft, mode, pomodoroState, objectiveTargetSeconds, accumulatedSeconds]);

  useEffect(() => {
    document.body.classList.toggle('lite-mode', isLiteMode);
  }, [isLiteMode]);

  useEffect(() => {
    applyAccentTheme(accentTheme);
  }, [accentTheme]);

  useEffect(() => {
    applyGlassVariables(glassLevel, isBlackText);
  }, [glassLevel, isBlackText]);

  useEffect(() => {
    const handleThemeStorage = (e: StorageEvent) => {
      if (e.key === ACCENT_THEME_STORAGE_KEY) {
        const next = getAccentTheme();
        setAccentThemeState(next);
        applyAccentTheme(next);
      } else if (e.key === GLASS_LEVEL_STORAGE_KEY) {
        setGlassLevel(getSavedGlassLevel());
      } else if (e.key === LITE_MODE_STORAGE_KEY) {
        setLiteModeInfo(getEffectiveLiteMode());
      }
    };
    window.addEventListener('storage', handleThemeStorage);
    return () => window.removeEventListener('storage', handleThemeStorage);
  }, []);


  // Sync distraction remaining-time pill to the always-on-top desktop overlay
  useEffect(() => {
    hasActiveRestRef.current = Boolean(activeEmergencyGrant && activeEmergencyGrant.remainingSeconds > 0);
    window.electronAPI?.updateEmergencyOverlay?.(activeEmergencyGrant);
  }, [activeEmergencyGrant]);

  // Calculate current progress for FocusCore
  const progressRatio = isActive
    ? Math.max(0, Math.min(1, 1 - (timeLeft / (sessionStartTimeLeft || 1))))
    : 0;

  if (!currentUser) {
    return (
      <>
        {showSplash && (
          <SplashIntro
            isLight={isBlackText}
            onStartExit={() => setSplashExiting(true)}
            onFinish={() => setShowSplash(false)}
          />
        )}
        <React.Suspense
          fallback={
            <div
              className={`flex h-screen items-center justify-center font-mono text-xs ${
                isBlackText ? 'bg-[#FAF7F5] text-zinc-700' : 'bg-[#050505] text-white'
              }`}
            >
              Loading...
            </div>
          }
        >
          <LoginView
            isLight={isBlackText}
            onLogin={async (user) => {
              if (user.id && user.id !== 'local-operator') {
                const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
                const localIsEmpty =
                  !userStatsRef.current.onboardingComplete &&
                  (userStatsRef.current.sessions?.length || 0) === 0;
                if (isOnline && localIsEmpty) setIsHydratingCloud(true);
                setCurrentUser(user);
                if (!isOnline) {
                  setUserStats(prev => ({ ...prev, userProfile: user }));
                  setIsHydratingCloud(false);
                  return;
                }
                try {
                  const [cloudRes] = await Promise.all([
                    loadUserStatsResult(user.id),
                    syncPlannerFromCloud(user.id),
                  ]);
                  if (!cloudRes.ok) {
                    // Never overwrite cloud or wipe local stats when cloud read fails
                    setUserStats(prev => ({ ...prev, userProfile: user }));
                    if (cloudRes.error && !/offline|timed out/i.test(cloudRes.error)) {
                      setCloudSyncWarning(`Cloud load failed: ${cloudRes.error}`);
                    }
                    return;
                  }
                  setUserStats(prev => {
                    const localWithUser: UserStats = { ...prev, userProfile: user };
                    const { merged, localHasMore } = mergeUserStats(localWithUser, cloudRes.data);
                    const safeToPush =
                      localHasMore &&
                      (cloudRes.data !== null ||
                        merged.sessions.length > 0 ||
                        merged.onboardingComplete);
                    saveStats(merged, { skipCloud: !safeToPush });
                    return merged;
                  });
                } finally {
                  setIsHydratingCloud(false);
                }
              } else {
                setCurrentUser(user);
                // Local Sign-Up: only trigger fresh Life Wheel onboarding when workspace is brand new.
                setUserStats(prev => {
                  const isFreshLocal = !prev.onboardingComplete && (!prev.sessions || prev.sessions.length === 0);
                  const next = {
                    ...prev,
                    userProfile: prev.userProfile?.id === 'local-operator' && prev.userProfile?.name
                      ? prev.userProfile
                      : user,
                    onboardingComplete: isFreshLocal ? false : prev.onboardingComplete,
                  };
                  saveStats(next, { skipCloud: true });
                  return next;
                });
              }
            }}
          />
        </React.Suspense>
      </>
    );
  }

  return (
    <>
    {showSplash && (
      <SplashIntro
        isLight={isBlackText}
        onStartExit={() => setSplashExiting(true)}
        onFinish={() => setShowSplash(false)}
      />
    )}
    <MotionConfig reducedMotion={isLiteMode ? 'always' : 'user'}>
    <div
      style={showSplash && !splashExiting ? { visibility: 'hidden' } : undefined}
      className={`flex h-screen ${isBlackText ? 'bg-[#f4f4f5] black-text-mode' : 'bg-[#09090b] text-white'} font-mono overflow-hidden select-none transition-colors duration-300`}
    >


      <React.Suspense fallback={null}>
        {showYoutubeConfirmToast && youtubeConfirmation && !blockingState && (
          <div className="fixed bottom-6 right-6 z-[9998] max-w-sm px-4 py-3 rounded-2xl bg-emerald-950/90 border border-emerald-500/40 backdrop-blur-xl shadow-2xl flex items-start gap-3 animate-fadeIn">
            <ShieldCheck size={18} className="text-emerald-400 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-emerald-300">
                YouTube Focus Confirmed
              </p>
              <p className="text-xs text-white font-medium truncate mt-0.5">
                {youtubeConfirmation.title}
              </p>
              <p className="text-[11px] text-emerald-200/80 leading-snug mt-0.5">
                {youtubeConfirmation.reason}
              </p>
            </div>
          </div>
        )}
        {!hasExternalPopup && blockingState && (
          <BlockingOverlay
            type={blockingState.type}
            appName={blockingState.appName}
            processId={blockingState.processId}
            winTitle={blockingState.winTitle}
            winUrl={blockingState.winUrl}
            distractionReason={blockingState.distractionReason}
            objectiveTitle={blockingState.objectiveTitle || activeObjectiveTitle}
            remainingQuota={blockingState.remainingQuota}
            appLimit={blockingState.appLimit}
            appUsed={blockingState.appUsed}
            isQuotaExhausted={blockingState.isQuotaExhausted}
            isRestLockedByPomodoro={blockingState.isRestLockedByPomodoro}
            canExtend={blockingState.canExtend}
            dailyGoalMet={blockingState.dailyGoalMet}
            isFocusSessionActive={blockingState.isFocusSessionActive}
            hasCompletedAllObjectives={hasCompletedAllObjectives}
            onIgnore={() => handleIgnore(false)}
            onStartFocus={() => {
              setBlockingState(null);
              handleInitiateOrSuspend();
            }}
            onGoToFocusTimer={() => {
              handleIgnore(false);
              setActiveTab('home');
              (window as any).electronAPI?.focusApp?.();
            }}
            onClose={() => handleIgnore(false)}
            onAutoTimeout={() => {
              handleIgnore(true);
              if (blockingState?.type === 'LIMIT_REACHED' && blockingState?.isRestLockedByPomodoro) {
                setActiveTab('home');
                (window as any).electronAPI?.focusApp?.();
              }
            }}
            onSpeechDone={handleSpeechLockedComplete}
            onAcknowledge={acknowledgeYouTube}
            onGrantAccess={(name, minutes, reason) => {
              grantAccess(name, minutes, reason, blockingState.processId);
              setBlockingState(null);
            }}
          />
        )}
      </React.Suspense>


      {/* Fallback in-app remaining-time pill (when running outside Electron) */}
      {activeEmergencyGrant && !window.electronAPI?.updateEmergencyOverlay && (
        <div className="fixed top-2 left-1/2 -translate-x-1/2 z-[100000] flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-[#120F0D]/90 border border-[#FF5B1F]/55 backdrop-blur-xl shadow-[0_0_24px_rgba(255,91,31,0.3)] pointer-events-none">
          <span className="w-2 h-2 rounded-full bg-[#FF5B1F] animate-pulse" />
          <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-white">
            {activeEmergencyGrant.appName}
          </span>
          <span className="text-xs font-mono font-bold text-white bg-[#FF5B1F]/20 px-2 py-0.5 rounded-full border border-[#FF5B1F]/45">
            {Math.floor(activeEmergencyGrant.remainingSeconds / 60)}:
            {(activeEmergencyGrant.remainingSeconds % 60).toString().padStart(2, '0')}
          </span>
        </div>
      )}

      {/* LOGIN / ONBOARDING / APP */}
      <React.Suspense fallback={null}>
        {isHydratingCloud && (
          <div
            className={`fixed inset-0 z-[9992] flex items-center justify-center backdrop-blur-md ${
              isBlackText ? 'bg-[#f4f4f5]/85 text-zinc-800' : 'bg-[#050505]/85 text-zinc-200'
            }`}
          >
            <div className="flex items-center gap-3 font-sans text-sm font-semibold">
              <div className="w-4 h-4 rounded-full border-2 border-[#FF5B1F] border-t-transparent animate-spin" />
              <span>Syncing workspace…</span>
            </div>
          </div>
        )}
        {!isHydratingCloud && (!userStats.onboardingComplete || isReconfiguringLifeWheel) && (
          <OnboardingView
            currentStats={userStats}
            onComplete={handleOnboardingComplete}
            isLight={isBlackText}
            isReconfigure={isReconfiguringLifeWheel}
            onCancel={isReconfiguringLifeWheel ? () => setIsReconfiguringLifeWheel(false) : undefined}
          />
        )}
        {isInitiateModalOpen && (
          <InitiateObjectiveModal
            isOpen={isInitiateModalOpen}
            onClose={() => setIsInitiateModalOpen(false)}
            objectives={getPendingObjectives(userStats.tasks)}
            currentMode={mode}
            currentTimeLeft={timeLeft}
            defaultFocusTitle={findTodayDeepFocusPlanItem()?.title || null}
            onSelectObjective={handleSelectObjectiveFromInitiate}
            onStartDefaultTimer={handleStartDefaultTimer}
          />
        )}
        {isModeSelectionOpen && (
          <ModeSelectionModal
            isOpen={isModeSelectionOpen}
            onClose={() => setIsModeSelectionOpen(false)}
            onConfirm={handleModeConfirm}
            taskTitle={pendingSelectionTitle}
            defaultDuration={pendingSelectionDuration}
          />
        )}
      </React.Suspense>

      {/* Dynamic Background Wallpaper (Minimal View & Everywhere) */}
      <AnimatePresence>
        {(isMinimalView || bgScope === 'all') && (
          <motion.img
            key={customBackground || 'default-zenith-bg'}
            src={customBackground || minimalBg}
            alt="App Wallpaper"
            initial={{ opacity: 0 }}
            animate={{ opacity: isMinimalView ? bgOpacity : (bgScope === 'all' ? bgOpacity : bgOpacity * 0.7) }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
            style={{ transform: 'translateZ(0)', backfaceVisibility: 'hidden' }}
            className="fixed inset-0 w-full h-full object-cover z-0 pointer-events-none select-none"
          />
        )}
      </AnimatePresence>


      {/* Shared Ember-Orange Atmospheric Overlay across all views */}
      <div className="ember-atmosphere fixed inset-0 z-[1] pointer-events-none select-none" />

      <WindowControls isBlackText={isBlackText} />
      <UpdateBanner updater={updater} isBlackText={isBlackText} />
      {cloudSyncWarning && (
        <div
          role="status"
          className="fixed top-12 right-4 z-[9985] max-w-xs rounded-xl border border-amber-500/35 bg-[#120F0D]/90 px-3 py-2 text-[11px] text-amber-200 backdrop-blur-xl shadow-lg flex items-center gap-2"
        >
          <span className="truncate">{cloudSyncWarning}</span>
          <button
            type="button"
            onClick={() => setCloudSyncWarning(null)}
            className="text-amber-300/80 hover:text-white cursor-pointer shrink-0"
            aria-label="Dismiss sync warning"
          >
            ×
          </button>
        </div>
      )}

      {!isHydratingCloud && userStats.onboardingComplete && !isReconfiguringLifeWheel && (
        <Sidebar 
          activeTab={activeTab} 
          onTabChange={setActiveTab}
          user={currentUser}
          stats={userStats}
          onUpdateName={handleUpdateProfileName}
          onToggleTheme={() => handleSetTextColorMode(isBlackText ? 'white' : 'black')}
          onSignOut={handleSignOut}
          isGlassmorphism={isSidebarGlass}
          isBlackText={isBlackText}
        />
      )}

      <main className={`flex-1 flex flex-col overflow-hidden relative z-10 bg-transparent transition-colors duration-500 ${['planner', 'journal', 'zeincy', 'habits', 'settings'].includes(activeTab) ? 'p-0' : 'p-4 md:p-8'}`}>
        <div 
          ref={homeContainerRef}
          className="flex-grow w-full h-full relative overflow-hidden" 
          style={{ display: activeTab === 'home' ? 'block' : 'none' }}
        >
          {/* 🌟 CENTER HERO TIMER (Matches Reference Image 2) */}
          <div className="w-full max-w-4xl mx-auto h-full flex flex-col items-center justify-between relative py-3 md:py-6 z-10">
            <button
              onClick={(e) => { e.stopPropagation(); setIsMinimalView(!isMinimalView); }}
              className="absolute top-2 right-2 p-2.5 text-gray-400 hover:text-white hover:bg-white/10 rounded-full transition-all z-50 cursor-pointer"
              title={isMinimalView ? "Expand View (Show Objectives)" : "Minimal View (Focus Mode)"}
            >
              {isMinimalView ? <Maximize2 size={20} /> : <Minimize2 size={20} />}
            </button>

            <motion.div 
              layout 
              className={`flex-1 w-full flex flex-col items-center justify-between relative transition-all duration-300 ${
                isMinimalView ? 'py-6 md:py-10' : 'py-3 md:py-5'
              }`}
            >
              {/* TOP: Active Objective & Mode Selectors */}
              <div className="flex flex-col items-center gap-3.5 w-full shrink-0">
                {activeTaskId && isActive && (mode === TimerMode.TIMER || mode === TimerMode.POMODORO) && !userStats.tasks.find(t => t.id === activeTaskId)?.completed && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-center"
                  >
                    <span className="text-xs text-gray-500 font-bold uppercase tracking-[0.3em] block mb-1">Target Objective</span>
                    <div className="text-2xl font-black uppercase tracking-widest text-white shadow-glow-sm">
                      {userStats.tasks.find(t => t.id === activeTaskId)?.title || "UNKNOWN VECTOR"}
                    </div>
                  </motion.div>
                )}

                {/* Timer Mode Selectors */}
                <div className="flex gap-4">
                  {[TimerMode.POMODORO, TimerMode.TIMER, TimerMode.STOPWATCH].map((m) => (
                    <button
                      key={m}
                      disabled={isActive}
                      onClick={() => {
                        if (isActive) return;
                        if (m === TimerMode.TIMER) {
                          clearObjectiveState();
                          setMode(m);
                          setPomodoroState(PomodoroState.WORK); // Reset any residual break state
                          setIsTimerModalOpen(true);
                        } else {
                          setMode(m);
                          setPomodoroState(PomodoroState.WORK); // Reset any residual break state
                          handleReset(m);
                        }
                      }}
                      className={`font-heading text-[17px] leading-none uppercase transition-all px-6 py-3 border rounded-sm ${mode === m ? 'text-[#FF8A5B] border-[#FF5B1F]/50 bg-[#FF5B1F]/15 shadow-[0_0_15px_rgba(255,91,31,0.28)]' : 'border-transparent text-gray-500 hover:text-white hover:bg-white/5'}`}
                    >
                      {m === TimerMode.TIMER ? 'CUSTOM' : m}
                    </button>
                  ))}
                </div>
              </div>

              {/* CENTER: Main Timer Display */}
              <div className="flex-1 flex items-center justify-center w-full my-auto py-2">
                <FocusCore
                  isActive={isActive}
                  progress={progressRatio}
                  timeDisplay={`${Math.floor(timeLeft / 60).toString().padStart(2, '0')}:${(timeLeft % 60).toString().padStart(2, '0')}`}
                  statusText={isActive ? (pomodoroState === PomodoroState.WORK ? 'WORK' : 'BREAK') : undefined}
                  size={timerSize}
                  fontStyle={timerFont}
                />
              </div>

              {/* BOTTOM: Manual Controls */}
              <div className="w-full max-w-sm shrink-0 pb-1 sm:pb-2">

                <div className="w-full">
                  {!isActive ? (
                    mode === TimerMode.POMODORO && pomodoroState === PomodoroState.BREAK ? (
                      <div className="grid grid-cols-2 gap-4">
                        <button
                          onClick={handleInitiateOrSuspend}
                          className={`py-6 text-sm font-bold tracking-[0.3em] uppercase transition-all border ${
                            isBlackText
                              ? 'bg-transparent text-black border-black/20 hover:border-black hover:bg-black/5 shadow-[0_0_20px_rgba(0,0,0,0.05)]'
                              : 'bg-transparent text-white border-white/20 hover:border-white hover:bg-white/5 shadow-[0_0_20px_rgba(255,255,255,0.05)]'
                          }`}
                        >
                          INITIATE BREAK
                        </button>
                        <button
                          onClick={handleSkipBreak}
                          className={`py-6 text-sm font-bold tracking-[0.3em] uppercase transition-all border ${
                            isBlackText
                              ? 'bg-black/5 text-gray-700 border-black/10 hover:bg-black/10 hover:text-black'
                              : 'bg-white/5 text-gray-400 border-white/10 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          SKIP BREAK
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={handleInitiateOrSuspend}
                        className={`w-full py-5 font-heading text-[24px] leading-none tracking-[0.22em] uppercase transition-all border rounded-sm relative overflow-hidden group ${
                          isBlackText
                            ? 'border-black/30 bg-black/5 text-black hover:bg-black/10 hover:border-black/60 hover:shadow-[0_0_30px_rgba(0,0,0,0.15)] shadow-[0_0_15px_rgba(0,0,0,0.08)]'
                            : 'border-[#FF5B1F]/60 bg-[#FF5B1F]/15 text-[#FF8A5B] hover:bg-[#FF5B1F]/25 hover:border-[#FF5B1F] hover:shadow-[0_0_30px_rgba(255,91,31,0.38)] shadow-[0_0_18px_rgba(255,91,31,0.2)]'
                        }`}
                      >
                        <div className={`absolute inset-0 bg-gradient-to-r from-transparent ${
                          isBlackText ? 'via-black/10' : 'via-[#FF5B1F]/20'
                        } to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-in-out`} />
                        <span className="relative z-10">{mode === TimerMode.TIMER && timeLeft === 0 ? "SET TIME" : "INITIATE"}</span>
                      </button>
                    )
                  ) : (
                    <div className="grid grid-cols-2 gap-4">
                      {pomodoroState === PomodoroState.BREAK ? (
                        <button
                          onClick={handleSkipBreak}
                          className={`col-span-2 py-4 text-xs font-bold tracking-[0.3em] uppercase transition-all border ${
                            isBlackText
                              ? 'bg-black text-white border-black hover:bg-gray-800 shadow-[0_0_15px_rgba(0,0,0,0.2)]'
                              : 'bg-white text-black border-white hover:bg-gray-200 shadow-[0_0_15px_rgba(255,255,255,0.2)]'
                          }`}
                        >
                          SKIP BREAK
                        </button>
                      ) : (
                        <>
                          <button
                            onClick={() => setIsPauseChoiceOpen(true)}
                            className={`py-4 text-xs font-bold tracking-[0.3em] uppercase transition-all border ${
                              isBlackText
                                ? 'border-black/20 text-gray-700 hover:text-black hover:bg-black/5 hover:border-black/40'
                                : 'border-white/20 text-gray-400 hover:text-white hover:bg-white/5 hover:border-white/40'
                            }`}
                          >
                            PAUSE
                          </button>
                          <button
                            onClick={handleInitiateOrSuspend}
                            className={`py-4 text-xs font-bold tracking-[0.3em] uppercase transition-all border ${
                              isBlackText
                                ? 'bg-black text-white border-black hover:bg-gray-800 shadow-[0_0_15px_rgba(0,0,0,0.2)]'
                                : 'bg-white text-black border-white hover:bg-gray-200 shadow-[0_0_15px_rgba(255,255,255,0.2)]'
                            }`}
                          >
                            {mode === TimerMode.STOPWATCH ? "FINISH SESSION" : "STOP FOCUSING"}
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>


            </motion.div>
          </div>

          {/* 🌟 ENCAPSULATED DRAGGABLE BUTTONS WITH FROSTED GLASS POPUPS */}
          <div className={`absolute inset-0 pointer-events-none z-30 transition-opacity duration-300 ${isMinimalView ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
            {/* 1. OBJECTIVES CONSOLE BUTTON */}
            <DraggableWidgetButton
              id="objectives"
              title="Objectives"
              icon={Target}
              badge={`${getPendingObjectives(userStats.tasks).length + visiblePlannedObjectives.length}`}
              isOpen={!!openWidgets['objectives']}
              onToggle={() => toggleWidgetOpen('objectives')}
              onClose={() => closeWidget('objectives')}
              defaultPosition={{ left: 16, top: 16 }}
              popupWidth="w-[360px]"
              hideScrollbar={true}
              isBlackText={isBlackText}
              isGlass={isWidgetGlass}
              glassLevel={glassLevel}
              dragConstraintsRef={homeContainerRef}
            >
              <DashboardObjectives
                tasks={userStats.tasks}
                activeTaskId={activeTaskId}
                onSelectTask={handleSelectTask}
                onToggleTask={handleToggleTask}
                onAddTask={handleAddTask}
                onStartFocus={handleStartFocusFromDashboard}
                isActive={isActive}
                onReorderTasks={handleReorderTasks}
                onDeleteTask={handleDeleteTask}
                onOpenCustomTimer={(taskId) => {
                  handleStartFocusFromDashboard(taskId, 45);
                }}
                isSessionActive={isActive || isModeLocked}
                scheduledItems={userStats.scheduledItems || []}
                onUpdateSchedule={(updated) => {
                  const next = { ...userStats, scheduledItems: updated };
                  setUserStats(next);
                  saveStats(next);
                }}
                onStartScheduledItem={(item) => {
                  setAutoSessionTitle(item.title);
                  setTimeLeft((item.durationMinutes || 45) * 60);
                  setSessionStartTimeLeft((item.durationMinutes || 45) * 60);
                  setMode(TimerMode.TIMER);
                  startTimerSession(false);
                }}
                plannedObjectives={visiblePlannedObjectives}
                onStartPlannedObjective={handleStartPlannedObjective}
                onCompletePlannedObjective={completePlannedObjective}
                sessionContext={{
                  mode: mode === TimerMode.POMODORO ? 'POMODORO' : 'CUSTOM',
                  progressFormatted: `${Math.floor((accumulatedSeconds + (isActive && mode === TimerMode.POMODORO && pomodoroState === PomodoroState.WORK ? (sessionStartTimeLeft - timeLeft) : 0)) / 60)} / ${Math.floor(objectiveTargetSeconds / 60)} M`
                }}
                onToggleHabitWidget={handleToggleHabitWidget}
                isBlackText={isBlackText}
                glassLevel={glassLevel}
              />
            </DraggableWidgetButton>

            {/* 2. CONSISTENCY HEATMAP BUTTON */}
            <DraggableWidgetButton
              id="consistency"
              title="Consistency"
              icon={CalendarDays}
              badge={`${userStats.streak || 0}d`}
              isOpen={!!openWidgets['consistency']}
              onToggle={() => toggleWidgetOpen('consistency')}
              onClose={() => closeWidget('consistency')}
              defaultPosition={{ left: 16, top: 380 }}
              popupWidth="w-[360px]"
              popupHeight="h-[340px]"
              isBlackText={isBlackText}
              isGlass={isWidgetGlass}
              glassLevel={glassLevel}
              dragConstraintsRef={homeContainerRef}
            >
              <TemporalConsistencyHeatmap stats={userStats} isBlackText={isBlackText} glassLevel={glassLevel} />
            </DraggableWidgetButton>

            {/* 3. DISCIPLINE TIER BUTTON */}
            <DraggableWidgetButton
              id="discipline"
              title="Discipline"
              icon={ShieldCheck}
              badge={userStats.rank || 'Stable'}
              isOpen={!!openWidgets['discipline']}
              onToggle={() => toggleWidgetOpen('discipline')}
              onClose={() => closeWidget('discipline')}
              defaultPosition={{ right: 16, top: 16 }}
              align="right"
              popupWidth="w-[360px]"
              isBlackText={isBlackText}
              isGlass={isWidgetGlass}
              glassLevel={glassLevel}
              dragConstraintsRef={homeContainerRef}
            >
              <DisciplineLevel
                trustScore={userStats.trustScore}
                streak={userStats.streak || 0}
                totalSeconds={(userStats.totalFocusSeconds + (isActive ? sessionSecondsElapsed : 0)) - (userStats.lastRankChangeTotalSeconds || 0)}
                fcr={userStats.fcr || 0}
                rankLevel={userStats.rankLevel || 'Stable'}
                xp={userStats.xp || 0}
                rank={userStats.rank}
                isRanked={userStats.isRanked ?? false}
                dailyGoalSeconds={userStats.dailyGoalSeconds}
                isBlackText={isBlackText}
                glassLevel={glassLevel}
              />
            </DraggableWidgetButton>

            {/* 4. RETINAL SURVEILLANCE BUTTON (Kept mounted for continuous camera tracking) */}
            <DraggableWidgetButton
              id="surveillance"
              title="Surveillance"
              icon={Eye}
              badge={isVisionEnabled ? 'XP x1.5' : 'Standby'}
              isOpen={!!openWidgets['surveillance']}
              onToggle={() => toggleWidgetOpen('surveillance')}
              onClose={() => closeWidget('surveillance')}
              defaultPosition={{ right: 16, top: 300 }}
              align="right"
              popupWidth="w-[360px]"
              isBlackText={isBlackText}
              isGlass={isWidgetGlass}
              glassLevel={glassLevel}
              keepMounted={true}
              dragConstraintsRef={homeContainerRef}
            >
              <div className="flex flex-col w-full font-content select-none">
                <div className="flex items-center justify-between mb-3">
                  <span className={`font-heading text-[17px] leading-none uppercase ${isBlackText ? 'text-slate-900' : 'text-zinc-100'}`}>
                    Presence Feed
                  </span>
                  <div className="flex items-center gap-2.5">
                    <span className={`text-[10px] px-2 py-0.5 rounded-full border font-medium ${
                      isVisionEnabled 
                        ? (isBlackText ? 'bg-orange-500/10 border-orange-500/30 text-orange-700 font-semibold' : 'bg-[#FF5B1F]/15 border-[#FF5B1F]/35 text-[#FF8A5B] font-semibold')
                        : (isBlackText ? 'bg-black/[0.05] border-black/10 text-zinc-600' : 'bg-white/[0.05] border-white/10 text-zinc-500')
                    }`}>
                      {isVisionEnabled ? 'XP x1.5' : 'XP x1.0'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsVisionEnabled(!isVisionEnabled)}
                      className={`w-9 h-5 rounded-full border transition-all relative cursor-pointer ${
                        isVisionEnabled 
                          ? (isBlackText ? 'bg-orange-600 border-orange-600' : 'bg-[#FF5B1F] border-[#FF5B1F] shadow-[0_0_12px_rgba(255,91,31,0.45)]')
                          : (isBlackText ? 'bg-black/[0.06] border-black/15' : 'bg-white/[0.06] border-white/15')
                      }`}
                    >
                      <div className={`absolute top-0.5 w-3.5 h-3.5 rounded-full transition-all ${
                        isVisionEnabled 
                          ? 'bg-white left-[18px]' 
                          : 'bg-zinc-500 left-0.5'
                      }`} />
                    </button>
                  </div>
                </div>

                <div
                  style={getGlassStyles(glassLevel, isBlackText).cardStyle}
                  className="border p-3 h-44 flex flex-col relative overflow-hidden rounded-2xl shadow-sm transition-all"
                >
                  <div className={`flex-1 rounded-xl relative overflow-hidden border ${
                    glassLevel === 1 
                      ? 'bg-transparent border-transparent' 
                      : (isBlackText ? 'bg-black/[0.04] border-black/10' : 'bg-white/[0.04] border-white/10')
                  }`}>
                    <React.Suspense fallback={<div className="flex h-full items-center justify-center"><Loader2 className="animate-spin text-[#FF5B1F] w-5 h-5" /></div>}>
                      <VisionGuard isActive={isActive} onPresenceChange={setIsUserPresent} isEnabled={isVisionEnabled} />
                    </React.Suspense>
                  </div>
                </div>
              </div>
            </DraggableWidgetButton>

            {/* 5. TODAY'S FOCUS GOAL BUTTON */}
            <DraggableWidgetButton
              id="focusGoal"
              title="Focus Goal"
              icon={Clock}
              badge={`${Math.floor((userStats.sessions.filter(s => s.date === getTodayDateString() && s.verdict !== 'INVALID').reduce((acc, s) => acc + s.duration, 0) + (isActive ? sessionSecondsElapsed : 0)) / 3600)}h / ${Math.floor(userStats.dailyGoalSeconds / 3600)}h`}
              isOpen={!!openWidgets['focusGoal']}
              onToggle={() => toggleWidgetOpen('focusGoal')}
              onClose={() => closeWidget('focusGoal')}
              defaultPosition={{ right: 16, top: 584 }}
              align="right"
              popupWidth="w-[360px]"
              isBlackText={isBlackText}
              isGlass={isWidgetGlass}
              glassLevel={glassLevel}
              dragConstraintsRef={homeContainerRef}
            >
              <div className="relative group/goal">
                <FocusGoal
                  targetSeconds={userStats.dailyGoalSeconds}
                  completedSeconds={
                    userStats.sessions
                      .filter(s => s.date === getTodayDateString() && s.verdict !== 'INVALID')
                      .reduce((acc, s) => acc + s.duration, 0) +
                    (isActive ? sessionSecondsElapsed : 0)
                  }
                  isBlackText={isBlackText}
                  glassLevel={glassLevel}
                />
                <button
                  onClick={() => (window as any).electronAPI?.toggleWidget()}
                  className={`absolute top-0 right-0 p-1.5 opacity-0 group-hover/goal:opacity-100 transition-all rounded-lg ${
                    isBlackText ? 'text-slate-400 hover:text-slate-800 hover:bg-black/5' : 'text-gray-500 hover:text-neon hover:bg-white/5'
                  }`}
                  title="Toggle Desktop Widget"
                >
                  <Maximize2 size={13} />
                </button>
              </div>
            </DraggableWidgetButton>
          </div>
        </div>

        {activeTab === 'tasks' && (
          <div className="block w-full h-full">
            <React.Suspense fallback={<div className="flex h-full items-center justify-center text-xs font-mono text-zinc-500">Loading Tasks...</div>}>
              <TaskView
                tasks={userStats.tasks}
                onAddTask={handleAddTask}
                onToggleTask={handleToggleTask}
                onDeleteTask={handleDeleteTask}
                activeTaskId={activeTaskId}
                onSelectTask={handleSelectTask}
              />
            </React.Suspense>
          </div>
        )}

        {activeTab === 'habits' && (
          <div className="block w-full h-full">
            <React.Suspense fallback={<div className="flex h-full items-center justify-center text-xs font-mono text-zinc-500">Loading Habits...</div>}>
              <HabitTracker
                stats={userStats}
                onUpdateHabits={handleUpdateHabits}
                onToggleHabitWidget={handleToggleHabitWidget}
                isBlackText={isBlackText}
              />
            </React.Suspense>
          </div>
        )}

        {activeTab === 'journal' && (
          <div className="block w-full h-full">
            <React.Suspense fallback={<div className="flex h-full items-center justify-center text-xs font-mono text-zinc-500">Loading Journal...</div>}>
              <JournalView
                entries={userStats.journalEntries}
                onSave={handleSaveJournalEntry}
                onDelete={handleDeleteJournalEntry}
                onCancel={() => setActiveTab('home')}
                isBlackText={isBlackText}
              />
            </React.Suspense>
          </div>
        )}

        {activeTab === 'stats' && (
          <div className="block w-full h-full">
            <React.Suspense fallback={<div className="flex h-full items-center justify-center text-xs font-mono text-zinc-500">Loading Stats...</div>}>
              <StatsView stats={userStats} todayFocusSeconds={0} />
            </React.Suspense>
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="block w-full h-full overflow-y-auto">
            <React.Suspense fallback={<div className="flex h-full items-center justify-center text-xs font-mono text-zinc-500">Loading Settings...</div>}>
              <SettingsView
                isVisionEnabled={isVisionEnabled}
                setIsVisionEnabled={setIsVisionEnabled}
                isGoalWidgetOpen={isGoalWidgetOpen}
                onToggleGoalWidget={handleToggleGoalWidget}
                isObjectiveWidgetOpen={isObjectiveWidgetOpen}
                onToggleObjectiveWidget={handleToggleObjectiveWidget}
                isHabitWidgetOpen={isHabitWidgetOpen}
                onToggleHabitWidget={handleToggleHabitWidget}
                stats={userStats}
                onUpdateStats={(newStats) => { setUserStats(newStats); saveStats(newStats); }}
                blockedApps={blockedApps}
                onUpdateBlockedApps={updateBlockedApps}
                textSize={textSize}
                onTextSizeChange={setTextSize}
                customBackground={customBackground}
                onUpdateCustomBackground={(img) => {
                  if (img) {
                    localStorage.setItem('zenith_custom_background', img);
                  } else {
                    localStorage.removeItem('zenith_custom_background');
                  }
                  setCustomBackground(img);
                }}
                bgOpacity={bgOpacity}
                onUpdateBgOpacity={(opacity) => {
                  localStorage.setItem('zenith_bg_opacity', opacity.toString());
                  setBgOpacity(opacity);
                }}
                bgScope={bgScope}
                onUpdateBgScope={(scope) => {
                  localStorage.setItem('zenith_bg_scope', scope);
                  setBgScope(scope);
                }}
                isSidebarGlass={isSidebarGlass}
                onToggleSidebarGlass={handleToggleSidebarGlass}
                isWidgetGlass={isWidgetGlass}
                onToggleWidgetGlass={handleToggleWidgetGlass}
                glassLevel={glassLevel}
                onGlassLevelChange={handleGlassLevelChange}
                textColorMode={textColorMode}
                onSetTextColorMode={handleSetTextColorMode}
                accentTheme={accentTheme}
                onAccentThemeChange={handleAccentThemeChange}
                shortContentBlockerEnabled={shortContentBlockerEnabled}
                onSetShortContentBlockerEnabled={handleSetShortContentBlockerEnabled}
                isLiteMode={isLiteMode}
                autoLiteDetected={liteModeInfo.autoDetected}
                onToggleLiteMode={handleToggleLiteMode}
                timerSize={timerSize}
                onTimerSizeChange={handleTimerSizeChange}
                timerFont={timerFont}
                onTimerFontChange={handleTimerFontChange}
                updater={updater}
                onSignOut={handleSignOut}
                onReconfigureLifeWheel={() => setIsReconfiguringLifeWheel(true)}
                currentUserEmail={currentUser?.id === 'local-operator' ? '' : (currentUser?.email || '')}
              />
            </React.Suspense>
          </div>
        )}

        {activeTab === 'grid' && (
          <div className="block w-full h-full overflow-y-auto">
            <React.Suspense fallback={<div className="flex h-full items-center justify-center text-xs font-mono text-zinc-500">Loading Tactical Grid...</div>}>
              <TacticalGrid
                tasks={userStats.tasks}
                onUpdateTask={handleUpdateTask}
                onDeleteTask={handleDeleteTask}
                onAddTask={handleAddTask}
                onStartFocus={handleStartFocusFromDashboard}
                isBlackText={isBlackText}
              />
            </React.Suspense>
          </div>
        )}

        {activeTab === 'zeincy' && (
          <div className="block w-full h-full">
            <React.Suspense fallback={<div className="flex h-full items-center justify-center text-xs font-mono text-zinc-500">Loading Zeincy AI...</div>}>
              <ZeincyAssistant
                stats={userStats}
                onStartSession={(duration, title) => {
                  if (title && title.toLowerCase() !== 'focus session') {
                    // Check if task already exists in userStats.tasks
                    const existingTask = userStats.tasks.find(t => t.title.toLowerCase() === title.toLowerCase() && !t.completed);
                    if (existingTask) {
                      setActiveTaskId(existingTask.id);
                    } else {
                      const newTask: Task = {
                        id: Date.now().toString(),
                        title,
                        completed: false,
                        isRepeating: false,
                        priority: 'medium',
                        totalTimeSpent: 0,
                        color: '#3b82f6',
                        status: 'todo',
                        subtasks: [],
                        tags: ['Zeincy'],
                        category: 'objective'
                      };
                      handleAddTask(newTask);
                      setActiveTaskId(newTask.id);
                    }
                  } else {
                    setActiveTaskId(null);
                  }
                  if (duration) {
                    const secs = duration * 60;
                    setCustomDuration(secs);
                    setTimeLeft(secs);
                    setSessionStartTimeLeft(secs);
                    setMode(TimerMode.TIMER);
                  }
                  setIsActive(true);
                  setActiveTab('home');
                }}
                onSaveStats={(newStats) => {
                  setUserStats(newStats);
                  saveStats(newStats);
                }}
                onDeleteTask={handleDeleteTask}
                onToggleTask={handleToggleTask}
                onAddTask={handleAddTask}
                scheduledItems={userStats.scheduledItems || []}
                onUpdateSchedule={(updated) => {
                  const next = { ...userStats, scheduledItems: updated };
                  setUserStats(next);
                  saveStats(next);
                }}
                onNavigateToScheduler={() => setActiveTab('scheduler')}
                onSwitchToFocus={() => setActiveTab('home')}
              />
            </React.Suspense>
          </div>
        )}

        {activeTab === 'planner' && (
          <div className="flex flex-col w-full h-full overflow-hidden">
            <React.Suspense fallback={<div className="flex h-full items-center justify-center text-xs font-mono text-zinc-500">Loading Planner...</div>}>
              <NotAnotherPlanner
                stats={userStats}
                onToggleTask={handleToggleTask}
                onAddTask={handleAddTask}
                onStartFocus={(planItem) => {
                  if (!planItem) {
                    setActiveTab('home');
                    return;
                  }
                  const planNorm = normalizeObjectiveText(planItem.title);
                  const matchingTask = (userStats.tasks || []).find(
                    (t) =>
                      !t.completed &&
                      isObjectiveTask(t) &&
                      (normalizeObjectiveText(t.title) === planNorm ||
                        stripDurationSuffix(t.title) === stripDurationSuffix(planItem.title))
                  );
                  const mins = parsePlanDurationMinutes(planItem.meta, matchingTask?.defaultDuration || 45);
                  if (matchingTask) {
                    activePlanBlockRef.current = { id: planItem.id, title: planItem.title };
                    handleStartFocusFromDashboard(matchingTask.id, mins);
                  } else {
                    handleStartPlannedObjective({
                      id: planItem.id,
                      title: planItem.title,
                      meta: planItem.meta,
                      durationMinutes: mins,
                    });
                  }
                }}
                onStreakChange={(delta) => {
                  setUserStats(prev => {
                    const next = { ...prev, streak: Math.max(0, (prev.streak || 0) + delta) };
                    saveStats(next);
                    return next;
                  });
                }}
                onReconfigureLifeWheel={() => setIsReconfiguringLifeWheel(true)}
                isBlackText={isBlackText}
              />
            </React.Suspense>
          </div>
        )}

        {activeTab === 'scheduler' && (
          <div className="flex flex-col w-full h-full overflow-hidden">
            <React.Suspense fallback={<div className="flex h-full items-center justify-center text-xs font-mono text-zinc-500">Loading Scheduler...</div>}>
              <Scheduler
                scheduledItems={userStats.scheduledItems || []}
                onUpdateSchedule={(updated) => {
                  const next = { ...userStats, scheduledItems: updated };
                  setUserStats(next);
                  saveStats(next);
                }}
                onStartFocus={(duration, title) => {
                  if (title) {
                    const existingTask = userStats.tasks.find(t => t.title.toLowerCase() === title.toLowerCase() && !t.completed);
                    if (existingTask) {
                      setActiveTaskId(existingTask.id);
                    } else {
                      const newTask: Task = {
                        id: Date.now().toString(),
                        title,
                        completed: false,
                        isRepeating: false,
                        priority: 'high',
                        totalTimeSpent: 0,
                        color: '#ccff00',
                        status: 'in-progress',
                        subtasks: [],
                        tags: ['Scheduled'],
                        category: 'objective'
                      };
                      handleAddTask(newTask);
                      setActiveTaskId(newTask.id);
                    }
                  }
                  if (duration) {
                    const secs = duration * 60;
                    setCustomDuration(secs);
                    setTimeLeft(secs);
                    setSessionStartTimeLeft(secs);
                    setMode(TimerMode.TIMER);
                  }
                  setIsActive(true);
                  setActiveTab('home');
                }}
              />
            </React.Suspense>
          </div>
        )}
      </main >

      {/* OVERLAYS */}
      <React.Suspense fallback={null}>
        {activeScheduleAlert && (
          <ScheduleAlertModal
            item={activeScheduleAlert}
            isFocusing={isFocusSessionActive}
            activeObjectiveTitle={activeObjectiveTitle || 'Current Focus'}
            elapsedSeconds={sessionSecondsElapsed}
            onSnooze={(item, minutes = 15) => {
              setActiveScheduleAlert(null);
              if (typeof window !== 'undefined' && (window as any).electronAPI?.setAlwaysOnTop) {
                (window as any).electronAPI.setAlwaysOnTop(false);
              }
              const snoozeMs = Date.now() + minutes * 60 * 1000;
              const snoozeDate = new Date(snoozeMs);
              const pad = (n: number) => String(n).padStart(2, '0');
              const datePart = getLocalDateString(snoozeDate);
              const timeFormatted = snoozeDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
              const snoozedId = `snooze-${item.id}-${snoozeMs}`;
              alertedIdsRef.current.delete(snoozedId);
              const snoozedItem: ScheduledItem = {
                ...item,
                id: snoozedId,
                targetDateTime: `${datePart}T${pad(snoozeDate.getHours())}:${pad(snoozeDate.getMinutes())}:00`,
                dateFormatted: datePart,
                timeFormatted,
                alerted: false,
                completed: false,
                createdAt: Date.now(),
              };
              setUserStats(prev => {
                const next = { ...prev, scheduledItems: [...(prev.scheduledItems || []), snoozedItem] };
                saveStats(next);
                return next;
              });
            }}
            onSaveAndSwitch={(item) => {
              savePartialFocusIfEligible(sessionTimerRef.current, activeTaskId);
              setActiveScheduleAlert(null);
              if (typeof window !== 'undefined' && (window as any).electronAPI?.setAlwaysOnTop) {
                (window as any).electronAPI.setAlwaysOnTop(false);
              }
              if (item.title) {
                const existingTask = userStatsRef.current.tasks.find(t => t.title.toLowerCase() === item.title.toLowerCase() && !t.completed);
                if (existingTask) {
                  setActiveTaskId(existingTask.id);
                } else {
                  const newTask: Task = {
                    id: Date.now().toString(),
                    title: item.title,
                    completed: false,
                    isRepeating: false,
                    priority: 'high',
                    totalTimeSpent: 0,
                    color: '#FF5B1F',
                    status: 'in-progress',
                    subtasks: [],
                    tags: ['Scheduled'],
                    category: 'objective'
                  };
                  handleAddTask(newTask);
                  setActiveTaskId(newTask.id);
                }
              }
              const secs = (item.durationMinutes || 45) * 60;
              sessionSavedRef.current = false;
              setSessionSecondsElapsed(0);
              setPresenceSeconds(0);
              setTabViolations(0);
              setCustomDuration(secs);
              setTimeLeft(secs);
              setSessionStartTimeLeft(secs);
              setMode(TimerMode.TIMER);
              setPomodoroState(PomodoroState.WORK);
              setIsActive(true);
              setActiveTab('home');
            }}
            onStartNow={(item) => {
              setActiveScheduleAlert(null);
              if (typeof window !== 'undefined' && (window as any).electronAPI?.setAlwaysOnTop) {
                (window as any).electronAPI.setAlwaysOnTop(false);
              }
              // Mark completed or strike now
              if (item.title) {
                const existingTask = userStats.tasks.find(t => t.title.toLowerCase() === item.title.toLowerCase() && !t.completed);
                if (existingTask) {
                  setActiveTaskId(existingTask.id);
                } else {
                  const newTask: Task = {
                    id: Date.now().toString(),
                    title: item.title,
                    completed: false,
                    isRepeating: false,
                    priority: 'high',
                    totalTimeSpent: 0,
                    color: '#ccff00',
                    status: 'in-progress',
                    subtasks: [],
                    tags: ['Scheduled'],
                    category: 'objective'
                  };
                  handleAddTask(newTask);
                  setActiveTaskId(newTask.id);
                }
              }
              sessionSavedRef.current = false;
              setSessionSecondsElapsed(0);
              setPresenceSeconds(0);
              if (item.durationMinutes) {
                const secs = item.durationMinutes * 60;
                setCustomDuration(secs);
                setTimeLeft(secs);
                setSessionStartTimeLeft(secs);
                setMode(TimerMode.TIMER);
              }
              setIsActive(true);
              setActiveTab('home');
            }}
            onDismiss={() => {
              setActiveScheduleAlert(null);
              if (typeof window !== 'undefined' && (window as any).electronAPI?.setAlwaysOnTop) {
                (window as any).electronAPI.setAlwaysOnTop(false);
              }
            }}
          />
        )}

        {(!hasExternalPopup || forceInAppIdlePopup) && isIdleAlertOpen && (
          <IdleSessionModal
            isOpen={isIdleAlertOpen}
            idleMinutes={5}
            pendingTasks={userStats.tasks || []}
            scheduledItems={userStats.scheduledItems || []}
            isBlackText={isBlackText}
            onStartSession={(durationMinutes, taskId, taskTitle) => {
              setIsIdleAlertOpen(false);
              if (typeof window !== 'undefined' && (window as any).electronAPI?.setAlwaysOnTop) {
                (window as any).electronAPI.setAlwaysOnTop(false);
              }
              if (taskId) {
                setActiveTaskId(taskId);
              } else if (taskTitle) {
                const existingTask = userStats.tasks.find(t => t.title.toLowerCase() === taskTitle.toLowerCase() && !t.completed);
                if (existingTask) {
                  setActiveTaskId(existingTask.id);
                }
              }
              if (durationMinutes === 25) {
                setMode(TimerMode.POMODORO);
                setPomodoroState(PomodoroState.WORK);
                setTimeLeft(DEFAULT_WORK_TIME);
              } else {
                setCustomDuration(durationMinutes * 60);
                setTimeLeft(durationMinutes * 60);
                setMode(TimerMode.TIMER);
              }
              setIsActive(true);
              setActiveTab('home');
            }}
            onDismiss={() => {
              setIsIdleAlertOpen(false);
              if (typeof window !== 'undefined' && (window as any).electronAPI?.setAlwaysOnTop) {
                (window as any).electronAPI.setAlwaysOnTop(false);
              }
              // Snooze for 5 minutes
              localStorage.setItem('zenith_last_active_session_time', Date.now().toString());
            }}
            onOpenCustomTimer={() => {
              setIsIdleAlertOpen(false);
              if (typeof window !== 'undefined' && (window as any).electronAPI?.setAlwaysOnTop) {
                (window as any).electronAPI.setAlwaysOnTop(false);
              }
              setIsTimerModalOpen(true);
            }}
          />
        )}

        {isTimerModalOpen && (
          <CustomTimerModal
            isOpen={isTimerModalOpen}
            onClose={() => setIsTimerModalOpen(false)}
            onSetTime={handleCustomTimeSubmit}
            initialSeconds={customDuration}
          />
        )}
      </React.Suspense>

      {isPauseChoiceOpen && (
        <PopupShell
          size="sm"
          accent="neutral"
          onClose={() => setIsPauseChoiceOpen(false)}
          showCloseButton
        >
          <div className="text-center pt-2">
            <h3 className="text-lg font-black popup-title mb-1 uppercase tracking-tight">
              Pause Session
            </h3>
            <p className="text-[11px] popup-muted mb-6 font-mono">
              Choose how to pause your focus block.
            </p>

            <div className="flex flex-col gap-2.5">
              <button
                onClick={handleTakeBreak}
                disabled={dailyBreakCount >= 3}
                className={`w-full py-3.5 rounded-2xl text-[11px] font-black tracking-[0.16em] uppercase transition-all ${
                  dailyBreakCount >= 3
                    ? 'popup-surface opacity-40 cursor-not-allowed'
                    : POPUP_PRIMARY_BTN_CLASSES.neon
                }`}
              >
                Official Break ({3 - dailyBreakCount} Left)
              </button>
              <button
                onClick={handleJustPause}
                className="w-full py-3.5 rounded-2xl text-[11px] font-bold tracking-[0.16em] uppercase popup-surface popup-surface-hover transition-all"
              >
                Standard Pause
              </button>
            </div>
          </div>
        </PopupShell>
      )}

      {showVerdictCard && (
        <PopupShell
          size="md"
          accent={showVerdictCard.verdict === 'VERIFIED' ? 'neon' : showVerdictCard.verdict === 'PARTIAL' ? 'warning' : 'danger'}
          onClose={() => setShowVerdictCard(null)}
        >
          <div className="text-center">
            <div
              className={`w-16 h-16 rounded-2xl mx-auto flex items-center justify-center mb-5 border ${
                showVerdictCard.verdict === 'VERIFIED'
                  ? POPUP_BADGE_CLASSES.neon
                  : showVerdictCard.verdict === 'PARTIAL'
                    ? POPUP_BADGE_CLASSES.warning
                    : POPUP_BADGE_CLASSES.danger
              }`}
            >
              {showVerdictCard.verdict === 'VERIFIED' ? <ShieldCheck size={32} /> : <Skull size={32} />}
            </div>

            <h2
              className={`text-3xl font-black mb-1 uppercase italic tracking-tight ${
                showVerdictCard.verdict === 'VERIFIED'
                  ? 'popup-title'
                  : showVerdictCard.verdict === 'PARTIAL'
                    ? 'text-amber-500'
                    : 'text-rose-500'
              }`}
            >
              {showVerdictCard.verdict}
            </h2>
            <p className="text-[11px] popup-muted font-mono mb-6">
              {showVerdictCard.verdict === 'VERIFIED'
                ? 'Focus integrity confirmed.'
                : 'Session ended below full integrity.'}
            </p>

            <div className="grid grid-cols-2 gap-3 mb-6">
              <div className="popup-surface rounded-2xl p-3.5 flex flex-col">
                <span className="text-[9px] popup-muted font-bold uppercase tracking-widest mb-1">
                  Cognitive Gain
                </span>
                <span className="text-xl font-black text-neon">+{showVerdictCard.xp} XP</span>
              </div>
              <div className="popup-surface rounded-2xl p-3.5 flex flex-col">
                <span className="text-[9px] popup-muted font-bold uppercase tracking-widest mb-1">
                  Trust Shift
                </span>
                <span className={`text-xl font-black ${showVerdictCard.trust >= 0 ? 'text-neon' : 'text-rose-500'}`}>
                  {showVerdictCard.trust > 0 ? '+' : ''}{showVerdictCard.trust}%
                </span>
              </div>
            </div>

            {showVerdictCard.verdict === 'VERIFIED' ? (
              <div className="flex flex-col gap-2.5">
                <button
                  onClick={() => setShowVerdictCard(null)}
                  className={`w-full py-3.5 rounded-2xl text-[11px] font-black tracking-[0.2em] uppercase transition-all ${POPUP_PRIMARY_BTN_CLASSES.neon}`}
                >
                  {mode === TimerMode.POMODORO ? 'Acknowledge & Break' : 'Acknowledge'}
                </button>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    onClick={handleEndSession}
                    className="w-full py-3 rounded-2xl popup-surface popup-surface-hover text-[11px] font-bold tracking-[0.14em] uppercase transition-all"
                  >
                    End Session
                  </button>
                  <button
                    onClick={() => handleExtendFocus(mode === TimerMode.POMODORO ? 25 : Math.max(5, Math.floor(sessionStartTimeLeft / 60)))}
                    className="w-full py-3 rounded-2xl popup-surface popup-surface-hover text-[11px] font-bold tracking-[0.14em] uppercase transition-all"
                  >
                    Focus More
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setShowVerdictCard(null)}
                className="w-full py-3.5 rounded-2xl popup-surface popup-surface-hover text-[11px] font-black tracking-[0.2em] uppercase transition-all"
              >
                Acknowledge
              </button>
            )}
          </div>
        </PopupShell>
      )}

      {showCommitmentViolation && (
        <PopupShell
          size="sm"
          accent="danger"
          onClose={() => setShowCommitmentViolation(false)}
        >
          <div className="text-center">
            <div className={`w-14 h-14 rounded-2xl mx-auto flex items-center justify-center mb-4 border ${POPUP_BADGE_CLASSES.danger}`}>
              <ShieldAlert size={28} />
            </div>
            <h2 className="text-lg font-black popup-title mb-2 uppercase tracking-tight">
              Abort Session?
            </h2>
            <p className="text-xs popup-muted mb-6 font-mono leading-relaxed">
              Stopping early reduces your trust score.
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                onClick={() => setShowCommitmentViolation(false)}
                className={`w-full py-3.5 rounded-2xl text-[11px] font-black tracking-[0.18em] uppercase transition-all ${POPUP_PRIMARY_BTN_CLASSES.neon}`}
              >
                Keep Focusing
              </button>
              <button
                onClick={() => {
                  const abortedTask = activeTaskId
                    ? userStats.tasks.find(t => t.id === activeTaskId && !t.completed)
                    : undefined;
                  if (abortedTask) {
                    const nowDate = new Date(Date.now() + 15 * 60 * 1000);
                    const pad = (n: number) => n.toString().padStart(2, '0');
                    const datePart = `${nowDate.getFullYear()}-${pad(nowDate.getMonth() + 1)}-${pad(nowDate.getDate())}`;
                    const timePart = `${pad(nowDate.getHours())}:${pad(nowDate.getMinutes())}`;
                    const localIso = `${datePart}T${timePart}:00`;
                    const formattedTime = nowDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                    setUserStats(prev => {
                      const list = prev.scheduledItems || [];
                      const exists = list.some(
                        item => !item.completed && item.title.trim().toLowerCase() === abortedTask.title.trim().toLowerCase()
                      );
                      const nextList = exists
                        ? list
                        : [
                            ...list,
                            {
                              id: `sched-aborted-${abortedTask.id}-${Date.now()}`,
                              title: abortedTask.title,
                              targetDateTime: localIso,
                              timeFormatted: formattedTime,
                              dateFormatted: datePart,
                              description: `Aborted objective: ${abortedTask.title}`,
                              category: 'focus' as const,
                              priority: abortedTask.priority,
                              durationMinutes: abortedTask.defaultDuration || 60,
                              completed: false,
                              alerted: false,
                              createdAt: Date.now()
                            }
                          ].sort((a, b) => new Date(a.targetDateTime).getTime() - new Date(b.targetDateTime).getTime());
                      const next = { ...prev, scheduledItems: nextList };
                      saveStats(next);
                      return next;
                    });
                  }
                  savePartialFocusIfEligible(sessionTimerRef.current, activeTaskId);
                  setIsActive(false);
                  setPauseStartTime(null);
                  setSessionSecondsElapsed(0);
                  setPresenceSeconds(0);
                  sessionSavedRef.current = false;
                  clearObjectiveState();
                  setShowCommitmentViolation(false);
                  setTimeLeft(DEFAULT_WORK_TIME);
                  setSessionStartTimeLeft(DEFAULT_WORK_TIME);
                  setMode(TimerMode.POMODORO);
                  speakAsJarvis('Sequence aborted.');
                }}
                className="w-full py-3.5 rounded-2xl popup-surface popup-surface-hover text-[11px] font-bold tracking-[0.18em] uppercase text-rose-500 transition-all"
              >
                Abort Session
              </button>
            </div>
          </div>
        </PopupShell>
      )}

    </div >
    </MotionConfig>
    </>
  );
};

// Thin mode router so every hook inside MainApp always executes unconditionally in the same order.
const App: React.FC = () => {
  const params = new URLSearchParams(window.location.search);
  const modeParam = params.get('mode');
  const isAlertMode = modeParam === 'alert';
  const isWidgetMode = modeParam === 'widget' || modeParam === 'objective' || modeParam === 'habit';
  const isMiniTimerMode = modeParam === 'mini-timer' || window.location.href.includes('mode=mini-timer');
  const isPopupMode = modeParam === 'popup' || window.location.href.includes('mode=popup');
  const isWallpaperMode = modeParam === 'wallpaper';
  const alertAppName = params.get('app') || 'Unknown';
  const alertRemaining = parseInt(params.get('remaining') || '0', 10);

  if (isAlertMode) {
    return (
      <React.Suspense fallback={<div className="flex h-screen items-center justify-center text-primary">Loading Alert...</div>}>
        <BackgroundAlert
          appName={alertAppName}
          remainingSeconds={alertRemaining}
          onAcknowledge={() => {
            if ((window as any).electronAPI?.focusApp) {
              (window as any).electronAPI.focusApp();
              window.close();
            }
          }}
        />
      </React.Suspense>
    );
  }

  if (isMiniTimerMode) {
    return (
      <React.Suspense fallback={<div className="flex h-screen items-center justify-center text-[#ccff00] font-mono text-xs">Loading Focus Session...</div>}>
        <MiniTimerWidget />
      </React.Suspense>
    );
  }

  if (isPopupMode) {
    return <FloatingPopupView />;
  }

  if (isWidgetMode) {
    const habitId = params.get('habitId') || undefined;
    return (
      <React.Suspense fallback={<div className="flex h-screen items-center justify-center text-primary font-mono text-xs">Initializing Widget...</div>}>
        {modeParam === 'objective' ? <ObjectiveWidget /> : modeParam === 'habit' ? <HabitWidget habitId={habitId} /> : <WidgetView />}
      </React.Suspense>
    );
  }

  if (isWallpaperMode) {
    return <div className="flex h-screen w-screen items-center justify-center bg-black text-cyan-500 font-mono">Wallpaper mode disabled.</div>;
  }

  return <MainApp />;
};

export default App;
