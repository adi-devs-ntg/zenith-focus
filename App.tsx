import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { TimerMode, PomodoroState, UserStats, JournalEntry, SessionVerdict, Task, User, Habit, FocusSession, BlockedApp, Rank } from './types';
import { DEFAULT_WORK_TIME, DEFAULT_BREAK_TIME, DEFAULT_TIMER_TIME, MODE_LABELS, BLOCKED_APPS, BLOCKED_PROCESSES, BLOCKED_TITLES } from './constants';
import { Sidebar as SidebarComponent } from './components/Sidebar';
import { LoginView } from './components/LoginView';
import { CustomTimerModal } from './components/CustomTimerModal';
import { TaskView } from './components/TaskView';
import { WatchDog } from './components/WatchDog';
import { StudyPortal } from './components/StudyPortal';
import { DisciplineLevel } from './components/DisciplineLevel';
import { DashboardObjectives } from './components/DashboardObjectives';
import { TemporalConsistencyHeatmap } from './components/TemporalConsistencyHeatmap';
import { HabitTracker } from './components/HabitTracker';
import { JournalView as JournalViewComponent } from './components/JournalView';
import { TacticalGrid } from './components/TacticalGrid';
import { FocusGoal } from './components/FocusGoal';
import { WindowControls } from './components/WindowControls';
import { Scheduler } from './components/Scheduler';
import { ScheduleAlertModal } from './components/ScheduleAlertModal';
import { ScheduledItem } from './types';
import { getStats, saveStats, INITIAL_STATS, calculateVerdict } from './utils/storage';
import { decode, decodeAudioData, createBlob, playAlarmSound, playFallbackBeep } from './utils/audio';
import { OnboardingView } from './components/OnboardingView';
import { SettingsView } from './components/SettingsView';
// import { DailyGoalPanel } from './components/DailyGoalPanel.tsx'; // Removed
import { processDailyUpdates } from './utils/xp';
import { getTodayDateString } from './utils/storage';
import { calculateFSS, calculateSessionRank, calculateFCR, getUserRankLevel } from './utils/ranking';
import { calculateSessionXP, determineRank } from './utils/xp';
import { BlockingOverlay } from './components/BlockingOverlay';
import { useGuardian } from './hooks/useGuardian';
import { useBackgroundMonitor } from './hooks/useBackgroundMonitor';
import { SafeViewer as SafeViewerComponent } from './components/SafeViewer';
import { ModeSelectionModal } from './components/ModeSelectionModal';
import { ZeincyAssistant } from './components/ZeincyAssistant';
import { speakZeincy } from './utils/cohere';
import minimalBg from './public/minimal-bg.png';
// Memoized heavy components to prevent interaction lag
const Sidebar = React.memo(SidebarComponent);
const SafeViewer = React.memo(SafeViewerComponent);

// Lazy Loaded Components
const FocusCore = React.lazy(() => import('./components/FocusCore').then(m => ({ default: m.FocusCore })));
const VisionGuard = React.lazy(() => import('./components/VisionGuard').then(m => ({ default: m.VisionGuard })));
const StatsView = React.lazy(() => import('./components/StatsView').then(m => ({ default: m.StatsView })));
const JournalView = React.memo(React.lazy(() => import('./components/JournalView').then(m => ({ default: m.JournalView }))));
const WidgetView = React.lazy(() => import('./components/WidgetView').then(m => ({ default: m.WidgetView })));
const ObjectiveWidget = React.lazy(() => import('./components/ObjectiveWidget'));
const HabitWidget = React.lazy(() => import('./components/HabitWidget').then(m => ({ default: m.HabitWidget })));
const BackgroundAlert = React.lazy(() => import('./components/BackgroundAlert').then(m => ({ default: m.BackgroundAlert })));
const MiniTimerWidget = React.lazy(() => import('./components/MiniTimerWidget').then(m => ({ default: m.MiniTimerWidget })));
// const WallpaperApp = React.lazy(() => import('./wallpaper/WallpaperApp'));

import { Settings2, ShieldCheck, Zap, ShieldAlert, Activity, Skull, Mic2, ShieldX, Radio, Volume2, Loader2, MessageSquareText, Terminal, Waves, Layout, SendHorizontal, Timer, Target, Plus, Eye, Power, TrendingUp, Maximize2, Minimize2 } from 'lucide-react';
// import { GoogleGenAI, Type, FunctionDeclaration, Modality, LiveServerMessage } from "@google/genai";
// import { Modality } from "@google/genai";
// Temporary fix for crash:
// const GoogleGenAI: any = null;
// const Type: any = { OBJECT: 'OBJECT', STRING: 'STRING', NUMBER: 'NUMBER' };
// const FunctionDeclaration: any = null;
// const LiveServerMessage: any = null;

const App: React.FC = () => {
  // Check for Alert Mode (Separate Window)
  const params = new URLSearchParams(window.location.search);
  const isAlertMode = params.get('mode') === 'alert';
  const isWidgetMode = params.get('mode') === 'widget' || params.get('mode') === 'objective' || params.get('mode') === 'habit';
  const isMiniTimerMode = params.get('mode') === 'mini-timer' || window.location.href.includes('mode=mini-timer');
  const isWallpaperMode = params.get('mode') === 'wallpaper';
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
              (window as any).electronAPI.focusApp(); // This brings main window to front
              window.close(); // Close the alert window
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

  if (isWidgetMode) {
    const params = new URLSearchParams(window.location.search);
    const mode = params.get('mode');
    const habitId = params.get('habitId') || undefined;
    
    return (
      <React.Suspense fallback={<div className="flex h-screen items-center justify-center text-primary font-mono text-xs">Initializing Widget...</div>}>
        {mode === 'objective' ? <ObjectiveWidget /> : mode === 'habit' ? <HabitWidget habitId={habitId} /> : <WidgetView />}
      </React.Suspense>
    );
  }

  // Wallpaper mode removed - migrated to separate bundle
  if (isWallpaperMode) {
    return <div className="flex h-screen w-screen items-center justify-center bg-black text-cyan-500 font-mono">Wallpaper mode disabled.</div>;
  }

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState('home');
  const [mode, setMode] = useState<TimerMode>(TimerMode.POMODORO);
  const [pomodoroState, setPomodoroState] = useState<PomodoroState>(PomodoroState.WORK);
  const [timeLeft, setTimeLeft] = useState(DEFAULT_WORK_TIME);
  const [sessionStartTimeLeft, setSessionStartTimeLeft] = useState(DEFAULT_WORK_TIME);
  const [isActive, setIsActive] = useState(false);
  const [userStats, setUserStats] = useState<UserStats>(INITIAL_STATS);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);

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

  // Sidebar Glassmorphism & Text Contrast Mode (Dark vs Light Wallpapers)
  const [isSidebarGlass, setIsSidebarGlass] = useState<boolean>(() => {
    return localStorage.getItem('zenith_sidebar_glass') !== 'false';
  });
  const [textColorMode, setTextColorMode] = useState<'white' | 'black'>(() => {
    return (localStorage.getItem('zenith_text_color_mode') as 'white' | 'black') || 'white';
  });
  const isBlackText = textColorMode === 'black';

  // Focus Timer Display Size State
  const [timerSize, setTimerSize] = useState<'normal' | 'large' | 'xl' | 'huge'>(() => {
    return (localStorage.getItem('zenith_timer_size') as 'normal' | 'large' | 'xl' | 'huge') || 'normal';
  });

  const handleTimerSizeChange = (size: 'normal' | 'large' | 'xl' | 'huge') => {
    setTimerSize(size);
    localStorage.setItem('zenith_timer_size', size);
  };

  const handleToggleSidebarGlass = () => {
    setIsSidebarGlass(prev => {
      const next = !prev;
      localStorage.setItem('zenith_sidebar_glass', next.toString());
      return next;
    });
  };

  const handleSetTextColorMode = (mode: 'white' | 'black') => {
    setTextColorMode(mode);
    localStorage.setItem('zenith_text_color_mode', mode);
  };

  // Sync Electron titleBarOverlay theme with text color mode
  useEffect(() => {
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

  // Guardian Protocol Config
  const [blockedApps, setBlockedApps] = useState<BlockedApp[]>(() => {
    try {
      const saved = localStorage.getItem('blockedApps');
      const parsed = saved ? JSON.parse(saved) : null;
      return Array.isArray(parsed) ? parsed : BLOCKED_APPS;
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
    return (localStorage.getItem('zenith_text_size') as 'normal' | 'large' | 'xl') || 'normal';
  });

  const [isVisionEnabled, setIsVisionEnabled] = useState(true);
  const [isUserPresent, setIsUserPresent] = useState(true);
  const [customDuration, setCustomDuration] = useState(DEFAULT_TIMER_TIME);
  const [isTimerModalOpen, setIsTimerModalOpen] = useState(false);
  const [isMinimalView, setIsMinimalView] = useState(true);

  const timerRef = useRef<number | null>(null);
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
  const [isModeSelectionOpen, setIsModeSelectionOpen] = useState(false);
  const [isModeLocked, setIsModeLocked] = useState(false);
  const [objectiveTargetSeconds, setObjectiveTargetSeconds] = useState(0);
  const [accumulatedSeconds, setAccumulatedSeconds] = useState(0);
  const [pendingSelectionTaskId, setPendingSelectionTaskId] = useState<string | null>(null);
  const [pendingSelectionTitle, setPendingSelectionTitle] = useState<string>('');
  const [pendingSelectionDuration, setPendingSelectionDuration] = useState<number>(45);

  // Precision AI Schedule Alert System
  const [activeScheduleAlert, setActiveScheduleAlert] = useState<ScheduledItem | null>(null);
  const alertedIdsRef = useRef<Set<string>>(new Set());

  // Precision Real-time Schedule Tracker (checks every second for exact time match)
  useEffect(() => {
    const checkScheduleInterval = setInterval(() => {
      const items = userStats.scheduledItems || [];
      if (items.length === 0) return;

      const nowMs = Date.now();
      let hasUpdates = false;
      const updatedList = items.map(item => {
        if (item.completed || item.alerted || alertedIdsRef.current.has(item.id)) {
          return item;
        }

        const targetMs = new Date(item.targetDateTime).getTime();
        // Exact time reached (within current or past 60 seconds)
        if (nowMs >= targetMs && (nowMs - targetMs) < 180000) {
          alertedIdsRef.current.add(item.id);
          hasUpdates = true;

          // 1. Trigger Modal in App
          setActiveScheduleAlert(item);

          // 2. Play Alarm Audio Alert
          try {
            playFallbackBeep();
            if (audioContextRef.current) {
              playAlarmSound(audioContextRef.current);
            }
          } catch (e) {
            console.warn('[Schedule Alert] Audio play warning:', e);
          }

          // 3. AI Voice Alert Announcement
          const alertSpeech = `Attention operator. Target time ${item.timeFormatted} reached for: ${item.title}. Stand up and execute immediately. Zero excuses.`;
          speakZeincy(alertSpeech);

          // 4. Electron Native OS Notification & Bring-To-Front
          if (typeof window !== 'undefined' && (window as any).electronAPI?.triggerScheduleAlert) {
            (window as any).electronAPI.triggerScheduleAlert({
              title: item.title,
              description: item.description || `Target scheduled time: ${item.timeFormatted}`,
              time: item.timeFormatted
            });
          }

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

  const handleUsageDeduction = useCallback((appName: string, minutes: number = 5) => {
    // Find the app in blockedApps and increment usage by minutes
    setBlockedApps(prev => {
      const newList = prev.map(app => {
        if (appName.toLowerCase().includes(app.name.toLowerCase()) || app.name.toLowerCase().includes(appName.toLowerCase())) {
          const newUsage = (app.used || 0) + minutes;
          console.log(`[Guardian] Deducted ${minutes} minutes for ${app.name}. New usage: ${newUsage}/${app.limit}`);
          return { ...app, used: newUsage };
        }
        return app;
      });
      localStorage.setItem('blockedApps', JSON.stringify(newList));
      return newList;
    });
  }, []);

  const { blockingState, setBlockingState, handleIgnore, grantAccess, temporaryAllowList, activeWindow, hasCompletedAllObjectives, activeEmergencyGrant } = useGuardian(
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
    handleUsageDeduction
  );

  // Active Usage Tracking
  useEffect(() => {
    if (!activeWindow) return;

    const interval = setInterval(() => {
      const title = activeWindow.title?.toLowerCase() || '';
      const processName = activeWindow.owner?.name?.toLowerCase() || '';

      setBlockedApps(prev => {
        const newList = prev.map(app => {
          // If app is active AND matching a blocked app
          if (title.includes(app.name.toLowerCase()) || processName.includes(app.name.toLowerCase())) {
            // Active Usage Tracking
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
  }, [activeWindow]);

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
      window.electronAPI.setZoomFactor(0.69);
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

  useEffect(() => {
    const loadData = async () => {
      let stats = await getStats();

      // Run Daily XP & Ranking Update
      const updatedStats = processDailyUpdates(stats);
      if (updatedStats.lastProcessedDate !== stats.lastProcessedDate) {
        saveStats(updatedStats);
        stats = updatedStats;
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

        if (activeTasks.length !== stats.tasks.length) {
          // If we filtered
          stats.tasks = activeTasks;
          saveStats(stats);
        } else {
          // Just save the sorted order to ensure consistent view
          stats.tasks = activeTasks;
          // We don't necessarily need to save if cleaning didn't remove anything, 
          // but we want to persist the SORT.
          saveStats(stats);
        }
        setActiveTaskId(stats.tasks[0]?.id || null);
      }

      if (stats.userProfile) setCurrentUser(stats.userProfile);
      setUserStats(stats);

      // Play human startup greeting once per app launch session
      const hasGreetedThisSession = sessionStorage.getItem('zenith_startup_greeted') === 'true';
      const isVoiceOn = localStorage.getItem('zenith_zeincy_voice_enabled') !== 'false';
      if (!hasGreetedThisSession && isVoiceOn && stats.onboardingComplete) {
        sessionStorage.setItem('zenith_startup_greeted', 'true');
        setTimeout(() => {
          const now = new Date();
          const hour = now.getHours();
          const timeGreeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
          const timeFormatted = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          const pending = (stats.tasks || []).filter(t => !t.completed && t.title !== 'Primary Directive');

          let greeting = `${timeGreeting}! The current time is ${timeFormatted}.`;
          if (pending.length > 0) {
            const firstTask = pending[0].title;
            greeting += ` You have ${pending.length} objective${pending.length > 1 ? 's' : ''} pending. Focus on ${firstTask} first.`;
          } else {
            greeting += ` All objectives are clear. Ready to begin your day?`;
          }
          speakZeincy(greeting);
        }, 1200);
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

      // Check if we have processed for today
      if (currentStats.lastProcessedDate && currentStats.lastProcessedDate !== today) {
        console.log(`[Midnight Watchdog] New Day Detected: ${today}. Processing updates...`);

        // Run Daily Logic
        const updatedStats = processDailyUpdates(currentStats);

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

  // Idle Focus Nudge Watchdog: Fires every 5 minutes when user is in standby
  const isActiveRef = useRef(isActive);
  useEffect(() => {
    isActiveRef.current = isActive;
    if (isActive) {
      // Whenever a session becomes active, refresh the idle marker
      localStorage.setItem('zenith_last_active_session_time', Date.now().toString());
    }
  }, [isActive]);

  useEffect(() => {
    // Initialize idle start time if not already present
    if (!localStorage.getItem('zenith_last_active_session_time')) {
      localStorage.setItem('zenith_last_active_session_time', Date.now().toString());
    }

    const idleCheckInterval = setInterval(() => {
      // If user is currently focusing, update the timestamp so idle countdown resets
      if (isActiveRef.current) {
        localStorage.setItem('zenith_last_active_session_time', Date.now().toString());
        return;
      }

      const lastActiveTime = parseInt(localStorage.getItem('zenith_last_active_session_time') || Date.now().toString(), 10);
      const now = Date.now();
      const elapsedMs = now - lastActiveTime;
      const fiveMinutesMs = 5 * 60 * 1000;

      if (elapsedMs >= fiveMinutesMs) {
        // Reset timestamp for next 5 minute interval
        localStorage.setItem('zenith_last_active_session_time', now.toString());

        const isVoiceOn = localStorage.getItem('zenith_zeincy_voice_enabled') !== 'false';
        console.log(`[Idle Watchdog] 5 minutes idle threshold reached. Voice enabled: ${isVoiceOn}`);

        const currentTasks = userStatsRef.current?.tasks || [];
        const pending = currentTasks.filter(t => !t.completed && t.title !== 'Primary Directive');
        const firstTaskName = pending[0]?.title || 'your pending objective';

        const idlePrompts = [
          `You still have not initiated any focus session. Why are you waiting? Start ${firstTaskName} right now. Lock in and see what happens.`,
          `The clock is ticking and you are sitting in standby. No focus session is running. Attack ${firstTaskName} immediately. No drift.`,
          `Zero minutes focused in the last interval. Stop hesitating. Hit Initiate and prove your discipline right now.`
        ];
        const chosenPrompt = idlePrompts[Math.floor(Math.random() * idlePrompts.length)];

        setAwarenessMessage("IDLE ALERT: INITIATE FOCUS SESSION");
        setTimeout(() => setAwarenessMessage(null), 6000);

        if (isVoiceOn) {
          speakZeincy(chosenPrompt);
        }
      }
    }, 10000); // Check every 10 seconds

    return () => clearInterval(idleCheckInterval);
  }, []);

  const handleOnboardingComplete = (updatedFields: Partial<UserStats>) => {
    const newStats = { ...userStats, ...updatedFields };
    setUserStats(newStats);
    saveStats(newStats);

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

  // Auto-focus the app when a block is triggered
  useEffect(() => {
    if (blockingState && (window as any).electronAPI?.focusApp) {
      console.log(`[App] DISTRACTION DETECTED: Focusing app for ${blockingState.appName}`);
      (window as any).electronAPI.focusApp();
    }
  }, [blockingState]);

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

    // 3. XP Calculation (Unified)
    let xp = 0;
    if (verdict !== 'INVALID' && sessionType === 'WORK') {
      const currentRank = userStats.rank;

      // Calculate Today's Focus Time including this session
      const todayStr = new Date().toISOString().split('T')[0];
      const todaySessions = updatedSessions.filter(s => s.date === todayStr && s.verdict !== 'INVALID');
      const todaySeconds = todaySessions.reduce((acc, s) => acc + s.duration, 0);

      const dailyGoalMet = todaySeconds >= userStats.dailyGoalSeconds;

      // 3. XP Calculation (Strict & Transparent - REBUILT)
      // Step 1: Convert to Hours
      // focusMinutes = sessionDuration / 60
      const focusMinutes = sessionSecondsElapsed / 60;
      const hours = focusMinutes / 60;

      // Step 2: Base XP
      // Ensure we have a valid rank
      const effectiveRank = currentRank || Rank.STABLE;

      // HARD BASE CONSTANTS (Strictly enforced)
      const STRICT_BASE_XP: Record<string, number> = {
        'Stable': 12, 'Drifter': 9, 'Seeker': 8, 'Builder': 6,
        'Monk': 5, 'Shadow': 4, 'Vanguard': 3
      };

      // DAILY BONUS MULTIPLIERS (Strictly enforced from previous logic/user implication)
      const DAILY_BONUS_MULTIPLIERS: Record<string, number> = {
        'Stable': 1.5, 'Drifter': 1.4, 'Seeker': 1.3, 'Builder': 1.25,
        'Monk': 1.2, 'Shadow': 1.1, 'Vanguard': 1.05
      };

      const rankBaseXP = STRICT_BASE_XP[effectiveRank] || 12;
      let baseXP = hours * rankBaseXP;

      // Step 3: Apply Bonuses Sequentially
      console.log(`[XP_DEBUG] Minutes: ${focusMinutes.toFixed(2)}`);
      console.log(`[XP_DEBUG] Rank Base: ${rankBaseXP}`);
      console.log(`[XP_DEBUG] Hours: ${hours.toFixed(4)}`);
      console.log(`[XP_DEBUG] Base XP (Pre-Bonus): ${baseXP.toFixed(4)}`);

      if (dailyGoalMet) {
        const dailyMultiplier = DAILY_BONUS_MULTIPLIERS[effectiveRank] || 1.0;
        baseXP *= dailyMultiplier;
        console.log(`[XP_DEBUG] Daily Goal Met. Multiplier: ${dailyMultiplier}. New Base XP: ${baseXP.toFixed(4)}`);
      }

      if (isVisionEnabled) {
        baseXP *= 1.5;
        console.log(`[XP_DEBUG] Vision Guard Enabled. Multiplier: 1.5. New Base XP: ${baseXP.toFixed(4)}`);
      }

      if (verdict === 'PARTIAL') {
        baseXP *= 0.5;
        console.log(`[XP_DEBUG] Session Stopped Early (PARTIAL). Multiplier: 0.5. New Base XP: ${baseXP.toFixed(4)}`);
      }

      // Step 4: Final Rounding
      xp = Math.round(baseXP);
      console.log(`[XP_DEBUG] Final XP: ${xp}`);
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
      xp: Math.min(1100, (userStats.xp || 0) + xp)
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

    setUserStats(newStats);
    saveStats(newStats);
    setShowVerdictCard({ verdict, xp, trust: trustShift, violations: tabViolations });

    setSessionSecondsElapsed(0);
    setPresenceSeconds(0);
    setTabViolations(0);

    if (!suppressVoice) {
      if (verdict === 'VERIFIED') {
        speakAsJarvis("Status: Verified. Protocol complete.");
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
      const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY });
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
          durationMinutes: newTask.defaultDuration || 45,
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

  const handleToggleTask = useCallback((id: string, currentStats?: UserStats) => {
    setUserStats(prev => {
      const baseStats = currentStats || prev;
      const newTasks = baseStats.tasks.map(t => {
        if (t.id === id) {
          const isCompleted = !t.completed;
          return { ...t, completed: isCompleted, completedAt: isCompleted ? Date.now() : undefined };
        }
        return t;
      });

      const newStats: UserStats = {
        ...baseStats,
        tasks: newTasks,
      };
      saveStats(newStats);
      return newStats;
    });
  }, []);

  const handleDeleteTask = useCallback((id: string) => {
    setUserStats(prev => {
      const newStats = { ...prev, tasks: prev.tasks.filter(t => t.id !== id) };
      saveStats(newStats);
      return newStats;
    });
    setActiveTaskId(prev => (prev === id ? null : prev));
  }, []);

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
    setIsActive(false);
    setIsModeLocked(false);
    setAccumulatedSeconds(0);
    setObjectiveTargetSeconds(0);

    // Reset to Standard 25m Focus State (Standby)
    setMode(TimerMode.POMODORO);
    setPomodoroState(PomodoroState.WORK);
    setTimeLeft(DEFAULT_WORK_TIME);
    setSessionStartTimeLeft(DEFAULT_WORK_TIME);

    setAwarenessMessage("OBJECTIVE COMPLETED");
    speakAsJarvis("Objective target achieved. System ready for next directive.");

    // Mark Task Complete - PASSING STATS to avoid race condition
    if (activeTaskId) {
      handleToggleTask(activeTaskId, stats);
    }
  }, [activeTaskId, handleToggleTask]);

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

      // Next chunk is either standard 25m, or whatever is left if less.
      const nextChunk = remaining > 0 ? Math.min(DEFAULT_WORK_TIME, remaining) : DEFAULT_WORK_TIME;

      setTimeLeft(nextChunk);
      setSessionStartTimeLeft(nextChunk);

      setIsActive(true);
      speakAsJarvis("Rest cycle complete. Re-engaging focus protocols.");
      return;
    }

    // Handle WORK session completion
    if (mode === TimerMode.POMODORO) {
      // Work Session Complete
      const currentSessionDuration = sessionSecondsElapsed;

      // Fix: Calculate total progress based on Task's real data + current session
      const activeTask = userStats.tasks.find(t => t.id === activeTaskId);
      const previousTotal = activeTask ? activeTask.totalTimeSpent : accumulatedSeconds;
      const totalProgress = previousTotal + currentSessionDuration;

      setAccumulatedSeconds(totalProgress);

      const ratio = presenceSeconds / (currentSessionDuration || 1);
      const verdict = calculateVerdict(ratio, currentSessionDuration, mode === TimerMode.STOPWATCH ? 0 : sessionStartTimeLeft, userStats.trustScore);
      
      const isObjectiveMet = objectiveTargetSeconds > 0 && totalProgress >= objectiveTargetSeconds;
      // Suppress verdict speech so only one clean announcement plays
      triggerVerdict(verdict, true);

      // Check against Objective Target (target is total target for the objective)
      if (isObjectiveMet) {
        handleObjectiveComplete(undefined);
        return;
      }

      setPomodoroState(PomodoroState.BREAK);
      setTimeLeft(DEFAULT_BREAK_TIME);
      setSessionStartTimeLeft(DEFAULT_BREAK_TIME);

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
        if (mode === TimerMode.STOPWATCH) {
          speakAsJarvis("Session completed. Focus protocols verified.");
        } else if (mode === TimerMode.TIMER) {
          speakAsJarvis("Timer sequence complete. Protocol verified.");
        }
      }
    }
  }, [presenceSeconds, sessionSecondsElapsed, sessionStartTimeLeft, userStats.trustScore, triggerVerdict, mode, pomodoroState, accumulatedSeconds, objectiveTargetSeconds, handleObjectiveComplete]);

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

  const handleModeConfirm = (selectedMode: TimerMode, customDuration?: number) => {
    if (!pendingSelectionTaskId) return;

    handleSelectTask(pendingSelectionTaskId);
    setMode(selectedMode);
    setPomodoroState(PomodoroState.WORK);
    setIsModeLocked(true);
    setAccumulatedSeconds(0);

    let durationToSet = 0;

    if (selectedMode === TimerMode.TIMER) {
      // Custom Timer Mode
      durationToSet = customDuration ? customDuration : (pendingSelectionDuration * 60);
      setTimeLeft(durationToSet);
      setSessionStartTimeLeft(durationToSet);
      // Fix: Objective target should be the TOTAL objective goal, not just this session duration
      setObjectiveTargetSeconds(pendingSelectionDuration * 60); 

      speakAsJarvis(`Custom sequence initiated. Duration: ${durationToSet / 60} minutes.`);
    } else {
      // Pomodoro Mode
      // Target is the Objective's total default duration
      const totalTarget = pendingSelectionDuration * 60;
      setObjectiveTargetSeconds(totalTarget);

      // First chunk is 25m or remaining if less
      const firstChunk = Math.min(DEFAULT_WORK_TIME, totalTarget);
      setTimeLeft(firstChunk);
      setSessionStartTimeLeft(firstChunk);

      speakAsJarvis(`Pomodoro sequence initiated. Target: ${pendingSelectionDuration} minutes.`);
    }

    setIsActive(true);
    setIsMinimalView(true);
    setIsModeSelectionOpen(false);
    setTabViolations(0);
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
      // Default Pomodoro Resume
      const task = userStats.tasks.find(t => t.id === activeTaskId);
      const remaining = task && task.defaultDuration ? (task.defaultDuration * 60 - task.totalTimeSpent) : DEFAULT_WORK_TIME;
      const nextChunk = remaining > 0 ? Math.min(DEFAULT_WORK_TIME, remaining) : DEFAULT_WORK_TIME;

      setTimeLeft(nextChunk);
      setSessionStartTimeLeft(nextChunk);
      speakAsJarvis("Break skipped. Focus protocols ready.");
    }
  };

  const handleInitiateOrSuspend = () => {
    if (isActive) {
      if (mode === TimerMode.STOPWATCH) {
        handleTimerCompleteRef.current();
      } else {
        setShowCommitmentViolation(true);
      }
    } else {
      if (mode === TimerMode.TIMER && timeLeft === 0) {
        setIsTimerModalOpen(true);
        return;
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
        setSessionSecondsElapsed(0);
      }

      setIsActive(true);
      setIsMinimalView(true);
      wasAutoPausedRef.current = false;
      // setSessionStartTimeLeft(timeLeft); // Don't reset this on resume! Only on fresh start?
      // actually setSessionStartTimeLeft is used for ratio calc. If we resume, we keep original plan?
      // If we extended it (penalty), we updated it above.
      // If fresh start (pauseStartTime null), we might want to set it.
      if (!sessionStartTimeLeft || sessionStartTimeLeft <= 0) setSessionStartTimeLeft(timeLeft);

      setTabViolations(0);
    }
  };

  const handleReset = (targetMode?: TimerMode) => {
    const activeMode = targetMode || mode;
    setIsActive(false);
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
  };

  // Remote Timer Commands (from Floating Mini Timer Box)
  useEffect(() => {
    if ((window as any).electronAPI?.onTimerCommand) {
      const unsub = (window as any).electronAPI.onTimerCommand((cmd: { action: string; value?: any }) => {
        console.log("[App] Received remote timer command:", cmd);
        if (cmd.action === 'toggle') {
          if (isActive) {
            handleJustPause();
          } else {
            handleInitiateOrSuspend();
          }
        } else if (cmd.action === 'pause') {
          handleJustPause();
        } else if (cmd.action === 'resume') {
          if (!isActive) handleInitiateOrSuspend();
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
  }, [isActive, handleJustPause, handleInitiateOrSuspend, handleReset]);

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
  }, [isUserPresent, isActive, isVisionEnabled, speakAsJarvis]);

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
    setTimeLeft(secs);
    setSessionStartTimeLeft(secs);
    setIsActive(true);
    setIsMinimalView(true);
    setShowVerdictCard(null);
    speakAsJarvis(`Continuing focus for ${minutes} minutes.`);
  };

  const handleEndSession = () => {
    setIsActive(false);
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
      }, 100);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isActive]);

  // Persist Live State for Widgets
  useEffect(() => {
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
  }, [activeTaskId, isActive, timeLeft, sessionStartTimeLeft, mode, pomodoroState, objectiveTargetSeconds, accumulatedSeconds]);


  // Calculate current progress for FocusCore
  const progressRatio = isActive
    ? Math.max(0, Math.min(1, 1 - (timeLeft / (sessionStartTimeLeft || 1))))
    : 0;

  if (!currentUser) return <LoginView onLogin={(user) => { setCurrentUser(user); setUserStats(prev => ({ ...prev, userProfile: user })); }} />;

  return (
    <div className={`flex h-screen ${isBlackText ? 'bg-[#f4f4f5] black-text-mode' : 'bg-[#050505] text-white'} font-mono overflow-hidden select-none transition-colors duration-300`}>


      {blockingState && (
        <BlockingOverlay
          type={blockingState.type}
          appName={blockingState.appName}
          processId={blockingState.processId}
          winTitle={blockingState.winTitle}
          remainingQuota={blockingState.remainingQuota}
          appLimit={blockingState.appLimit}
          appUsed={blockingState.appUsed}
          isQuotaExhausted={blockingState.isQuotaExhausted}
          dailyGoalMet={blockingState.dailyGoalMet}
          hasCompletedAllObjectives={hasCompletedAllObjectives}
          onIgnore={handleIgnore}
          onStartFocus={handleInitiateOrSuspend}
          onClose={() => setBlockingState(null)}
          onGrantAccess={(name, minutes, reason) => {
            grantAccess(name, minutes, reason, blockingState.processId);
            setBlockingState(null);
          }}
          onNavigateSafeViewer={() => {
            setBlockingState(null);
            setActiveTab('safe-viewer');
          }}
        />
      )}


      {/* Live 5-Minute Emergency Access Timer HUD */}
      {activeEmergencyGrant && (
        <div className="fixed top-3 right-20 z-50 flex items-center gap-2.5 px-4 py-1.5 rounded-2xl bg-black/80 border border-amber-500/40 backdrop-blur-xl shadow-[0_0_30px_rgba(245,158,11,0.25)] animate-in fade-in slide-in-from-top-2">
          <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-amber-400">
            Emergency Access: {activeEmergencyGrant.appName}
          </span>
          <span className="text-xs font-mono font-bold text-white bg-amber-500/20 px-2 py-0.5 rounded-lg border border-amber-500/30">
            {Math.floor(activeEmergencyGrant.remainingSeconds / 60)}:
            {(activeEmergencyGrant.remainingSeconds % 60).toString().padStart(2, '0')}
          </span>
        </div>
      )}

      {/* LOGIN / ONBOARDING / APP */}
      {!userStats.onboardingComplete && <OnboardingView currentStats={userStats} onComplete={handleOnboardingComplete} />}

      {/* Mode Selection Modal */}
      <ModeSelectionModal
        isOpen={isModeSelectionOpen}
        onClose={() => setIsModeSelectionOpen(false)}
        onConfirm={handleModeConfirm}
        taskTitle={pendingSelectionTitle}
        defaultDuration={pendingSelectionDuration}
      />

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
            className="fixed inset-0 w-full h-full object-cover z-0 pointer-events-none select-none"
          />
        )}
      </AnimatePresence>


      <WindowControls isBlackText={isBlackText} />

      <Sidebar 
        activeTab={activeTab} 
        onTabChange={setActiveTab} 
        isGlassmorphism={isSidebarGlass}
        isBlackText={isBlackText}
      />

      <main className="flex-1 flex flex-col p-4 md:p-8 overflow-hidden relative z-10 bg-transparent transition-colors duration-500">
        <div className="flex-1 w-full h-full overflow-hidden" style={{ display: activeTab === 'safe-viewer' ? 'block' : 'none' }}>
          <SafeViewer />
        </div>

        <div className="flex-grow grid grid-cols-12 gap-6 max-w-[1800px] mx-auto w-full h-full relative" style={{ display: activeTab === 'home' ? 'grid' : 'none' }}>
          {/* Vertical Separators - Visible on Large Screens */}
          {!isMinimalView && (
            <>
              <div className="absolute left-[25%] -top-4 -bottom-4 md:-top-8 md:-bottom-8 w-px bg-gradient-to-b from-transparent via-red-500 to-transparent opacity-50 shadow-[0_0_10px_rgba(239,68,68,0.5)] hidden lg:block" />
              <div className="absolute right-[25%] -top-4 -bottom-4 md:-top-8 md:-bottom-8 w-px bg-gradient-to-b from-transparent via-red-500 to-transparent opacity-50 shadow-[0_0_10px_rgba(239,68,68,0.5)] hidden lg:block" />
            </>
          )}

          {/* LEFT COLUMN: Objective Console */}
          <motion.div
            layout
            transition={{ duration: 0.5, ease: "easeInOut" }}
            className="col-span-12 lg:col-span-3 flex flex-col gap-6 h-full pb-2 overflow-hidden"
            style={{ display: isMinimalView ? 'none' : undefined }}
          >
            <div className="flex-1 overflow-hidden">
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
                sessionContext={{
                  mode: mode === TimerMode.POMODORO ? 'POMODORO' : 'CUSTOM',
                  progressFormatted: `${Math.floor((accumulatedSeconds + (isActive && mode === TimerMode.POMODORO && pomodoroState === PomodoroState.WORK ? (sessionStartTimeLeft - timeLeft) : 0)) / 60)} / ${Math.floor(objectiveTargetSeconds / 60)} M`
                }}
                onToggleHabitWidget={handleToggleHabitWidget}
              />
            </div>

            <div className="w-full border-t border-white/10 my-3 shrink-0" />

            <div className="mt-auto">
              <TemporalConsistencyHeatmap stats={userStats} />
            </div>
          </motion.div>

          {/* CENTER COLUMN: Core Timer Area */}
          <motion.div
            layout
            transition={{ duration: 0.5, ease: "easeInOut" }}
            className={`flex flex-col items-center h-full overflow-hidden relative ${isMinimalView ? 'col-span-12 max-w-4xl mx-auto' : 'col-span-12 lg:col-span-6'}`}
          >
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
                          setMode(m);
                          setPomodoroState(PomodoroState.WORK); // Reset any residual break state
                          setIsTimerModalOpen(true);
                        } else {
                          setMode(m);
                          setPomodoroState(PomodoroState.WORK); // Reset any residual break state
                          handleReset(m);
                        }
                      }}
                      className={`text-xs font-bold tracking-[0.2em] uppercase transition-all px-6 py-3 border rounded-sm ${mode === m ? 'text-neon border-neon/50 bg-neon/10 shadow-[0_0_15px_rgba(45,212,191,0.2)]' : 'border-transparent text-gray-500 hover:text-white hover:bg-white/5'}`}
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
                          className="py-6 text-sm font-bold tracking-[0.3em] uppercase transition-all border bg-transparent text-white border-white/20 hover:border-white hover:bg-white/5 shadow-[0_0_20px_rgba(255,255,255,0.05)]"
                        >
                          INITIATE BREAK
                        </button>
                        <button
                          onClick={handleSkipBreak}
                          className="py-6 text-sm font-bold tracking-[0.3em] uppercase transition-all border bg-white/5 text-gray-400 border-white/10 hover:bg-white/10 hover:text-white"
                        >
                          SKIP BREAK
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={handleInitiateOrSuspend}
                        className="w-full py-6 text-sm font-black tracking-[0.4em] uppercase transition-all border border-neon bg-neon/10 text-neon hover:bg-neon/20 hover:shadow-[0_0_30px_rgba(45,212,191,0.4)] shadow-[0_0_15px_rgba(45,212,191,0.2)] rounded-sm relative overflow-hidden group"
                      >
                        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-neon/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-in-out" />
                        <span className="relative z-10">{mode === TimerMode.TIMER && timeLeft === 0 ? "SET TIME" : "INITIATE"}</span>
                      </button>
                    )
                  ) : (
                    <div className="grid grid-cols-2 gap-4">
                      {pomodoroState === PomodoroState.BREAK ? (
                        <button
                          onClick={handleSkipBreak}
                          className="col-span-2 py-4 text-xs font-bold tracking-[0.3em] uppercase transition-all border bg-white text-black border-white hover:bg-gray-200 shadow-[0_0_15px_rgba(255,255,255,0.2)]"
                        >
                          SKIP BREAK
                        </button>
                      ) : (
                        <>
                          <button
                            onClick={() => setIsPauseChoiceOpen(true)}
                            className="py-4 text-xs font-bold tracking-[0.3em] uppercase transition-all border border-white/20 text-gray-400 hover:text-white hover:bg-white/5 hover:border-white/40"
                          >
                            PAUSE
                          </button>
                          <button
                            onClick={handleInitiateOrSuspend}
                            className="py-4 text-xs font-bold tracking-[0.3em] uppercase transition-all border bg-white text-black border-white hover:bg-gray-200 shadow-[0_0_15px_rgba(255,255,255,0.2)]"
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
          </motion.div>

          {/* RIGHT COLUMN: Bio-metrics & JARVIS */}
          {/* Always mounted and alive so VisionGuard & WatchDog keep tracking continuously */}
          <motion.div
            layout
            transition={{ duration: 0.5, ease: "easeInOut" }}
            className={isMinimalView 
              ? "absolute -left-[9999px] top-0 opacity-0 pointer-events-none w-[320px] h-[240px] overflow-hidden" 
              : "col-span-12 lg:col-span-3 flex flex-col justify-between gap-3 h-full pb-2 overflow-y-auto custom-scrollbar pr-0.5"
            }
          >
            <div className="flex flex-col gap-2 shrink-0">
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
              />
            </div>

            <div className="w-full border-t border-white/10 shrink-0" />

            <div className="flex flex-col w-full animate-fadeIn shrink-0">
              <div className="flex items-center justify-between mb-4">
                <span className="text-sm tracking-[0.2em] text-gray-400 font-bold uppercase block">Retinal Surveillance</span>
                <div className="flex items-center gap-3">
                  <span className={`text-[10px] font-bold tracking-widest ${isVisionEnabled ? 'text-neon shadow-glow-sm' : 'text-gray-600'}`}>
                    {isVisionEnabled ? 'XP x1.5' : 'XP x1.0'}
                  </span>
                  <button
                    onClick={() => setIsVisionEnabled(!isVisionEnabled)}
                    className={`w-12 h-6 rounded-full border transition-all relative ${isVisionEnabled ? 'bg-neon/20 border-neon' : 'bg-transparent border-gray-700'}`}
                  >
                    <div className={`absolute top-0.5 w-5 h-5 rounded-full transition-all ${isVisionEnabled ? 'bg-neon left-[26px] shadow-[0_0_10px_#ccff00]' : 'bg-gray-700 left-0.5'}`} />
                  </button>
                </div>
              </div>

              <div className="border border-white/5 bg-surface/50 p-4 h-48 flex flex-col relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Eye size={14} className="text-neon animate-pulse" />
                </div>

                <div className="flex-1 border border-white/10 relative overflow-hidden bg-black/50">
                  <React.Suspense fallback={<div className="flex h-full items-center justify-center"><Loader2 className="animate-spin text-neon w-6 h-6" /></div>}>
                    <VisionGuard isActive={isActive} onPresenceChange={setIsUserPresent} isEnabled={isVisionEnabled} />
                  </React.Suspense>
                </div>
              </div>
            </div>

            <div className="w-full border-t border-white/10 shrink-0" />

            <div className="relative group/goal shrink-0">
              <FocusGoal
                targetSeconds={userStats.dailyGoalSeconds}
                completedSeconds={
                  userStats.sessions
                    .filter(s => s.date === getTodayDateString() && s.verdict !== 'INVALID')
                    .reduce((acc, s) => acc + s.duration, 0) +
                  (isActive ? sessionSecondsElapsed : 0)
                }
              />
              <button
                onClick={() => (window as any).electronAPI?.toggleWidget()}
                className="absolute top-0 right-0 p-2 text-gray-500 hover:text-neon opacity-0 group-hover/goal:opacity-100 transition-all"
                title="Toggle Desktop Widget"
              >
                <Maximize2 size={14} />
              </button>
            </div>

            <div className="w-full border-t border-white/10 shrink-0" />

            <div className="shrink-0">
              <span className="text-sm tracking-[0.2em] text-gray-400 font-bold uppercase mb-2 block">Guardian Protocol</span>
              <WatchDog isActive={isActive} violations={tabViolations} threat={activeThreat} />
            </div>
          </motion.div>
        </div>

        <div className={activeTab === 'tasks' ? 'block w-full h-full' : 'hidden'}>
          <TaskView
            tasks={userStats.tasks}
            onAddTask={handleAddTask}
            onToggleTask={handleToggleTask}
            onDeleteTask={handleDeleteTask}
            activeTaskId={activeTaskId}
            onSelectTask={handleSelectTask}
          />
        </div>

        <div className={activeTab === 'habits' ? 'block w-full h-full' : 'hidden'}>
          <HabitTracker
            stats={userStats}
            onUpdateHabits={handleUpdateHabits}
            onToggleHabitWidget={handleToggleHabitWidget}
            isBlackText={isBlackText}
          />
        </div>

        <div className={activeTab === 'journal' ? 'block w-full h-full' : 'hidden'}>
          <JournalView
            entries={userStats.journalEntries}
            onSave={handleSaveJournalEntry}
            onDelete={handleDeleteJournalEntry}
            onCancel={() => setActiveTab('home')}
          />
        </div>

        <div className={activeTab === 'stats' ? 'block w-full h-full' : 'hidden'}>
          <StatsView stats={userStats} todayFocusSeconds={0} />
        </div>

        <div className={activeTab === 'settings' ? 'block w-full h-full overflow-y-auto' : 'hidden'}>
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
            textColorMode={textColorMode}
            onSetTextColorMode={handleSetTextColorMode}
            timerSize={timerSize}
            onTimerSizeChange={handleTimerSizeChange}
          />
        </div>

        <div className={activeTab === 'grid' ? 'block w-full h-full overflow-y-auto' : 'hidden'}>
          <TacticalGrid
            tasks={userStats.tasks}
            onUpdateTask={handleUpdateTask}
            onDeleteTask={handleDeleteTask}
            onAddTask={handleAddTask}
            onStartFocus={handleStartFocusFromDashboard}
          />
        </div>

        <div className={activeTab === 'zeincy' ? 'block w-full h-full' : 'hidden'}>
          <ZeincyAssistant
            stats={userStats}
            onStartSession={(duration, title) => {
              if (title) {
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
              }
              if (duration) {
                setCustomDuration(duration * 60);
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
          />
        </div>

        <div className={activeTab === 'scheduler' ? 'flex flex-col w-full h-full overflow-hidden' : 'hidden'}>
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
                setCustomDuration(duration * 60);
                setMode(TimerMode.TIMER);
              }
              setIsActive(true);
              setActiveTab('home');
            }}
          />
        </div>
      </main >

      {/* OVERLAYS */}
      <ScheduleAlertModal
        item={activeScheduleAlert}
        onStartNow={(item) => {
          setActiveScheduleAlert(null);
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
          if (item.durationMinutes) {
            setCustomDuration(item.durationMinutes * 60);
            setMode(TimerMode.TIMER);
          }
          setIsActive(true);
          setActiveTab('home');
        }}
        onDismiss={() => {
          setActiveScheduleAlert(null);
        }}
      />

      < CustomTimerModal
        isOpen={isTimerModalOpen}
        onClose={() => setIsTimerModalOpen(false)}
        onSetTime={handleCustomTimeSubmit}
        initialSeconds={customDuration}
      />

      {isPauseChoiceOpen && (
        <div className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-md flex items-center justify-center p-6 animate-fadeIn">
          <div className="bg-[#0a0a0a] border border-[#1a1a1a] p-8 max-w-sm w-full text-center shadow-2xl relative">
            <button
              onClick={() => setIsPauseChoiceOpen(false)}
              className="absolute top-4 right-4 text-gray-600 hover:text-white"
            >
              <ShieldX size={16} />
            </button>
            <h3 className="text-xl font-black text-white mb-2 uppercase tracking-tighter">Protocol Interruption</h3>
            <p className="text-[10px] text-gray-500 mb-8 uppercase tracking-widest">Select interruption category</p>

            <div className="flex flex-col gap-3">
              <button
                onClick={handleTakeBreak}
                disabled={dailyBreakCount >= 3}
                className={`w-full py-4 text-[11px] font-black tracking-[0.2em] uppercase transition-all border ${dailyBreakCount >= 3 ? 'border-gray-800 text-gray-700 cursor-not-allowed' : 'border-white text-white hover:bg-white hover:text-black'}`}
              >
                Take Official Break ({3 - dailyBreakCount} Left)
              </button>
              <div className="w-full">
                <button
                  onClick={handleJustPause}
                  className="w-full py-4 text-[11px] font-black tracking-[0.2em] uppercase transition-all border border-[#1a1a1a] text-gray-400 hover:border-white/20 hover:text-white bg-white/5"
                >
                  Standard Pause
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {
        showVerdictCard && (
          <div className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-xl flex items-center justify-center p-6 animate-fadeIn">
            <div className="bg-[#0a0a0a] border border-[#1a1a1a] p-10 max-w-md w-full text-center relative overflow-hidden shadow-[0_0_50px_rgba(0,0,0,0.5)]">
              <div className={`absolute top-0 left-0 w-full h-[2px] ${showVerdictCard.verdict === 'VERIFIED' ? 'bg-neon' : 'bg-red-500'}`} />
              <div className={`w-24 h-24 rounded-full mx-auto flex items-center justify-center mb-8 border transition-all ${showVerdictCard.verdict === 'VERIFIED' ? 'border-neon text-neon shadow-[0_0_30px_rgba(163,230,53,0.3)]' : 'border-red-500 text-red-500 shadow-[0_0_30px_rgba(239,68,68,0.3)]'}`}>
                {showVerdictCard.verdict === 'VERIFIED' ? <ShieldCheck size={48} /> : <Skull size={48} />}
              </div>
              <h2 className={`text-4xl font-black mb-2 uppercase italic tracking-tighter ${showVerdictCard.verdict === 'VERIFIED' ? 'text-white' : 'text-red-500'}`}>
                {showVerdictCard.verdict}
              </h2>
              <div className="grid grid-cols-2 gap-4 mb-10 mt-6">
                <div className="bg-black/40 border border-[#1a1a1a] p-4 flex flex-col">
                  <span className="text-[8px] text-gray-500 font-bold uppercase tracking-widest mb-1">Cognitive_Gain</span>
                  <span className="text-xl font-black text-neon">+{showVerdictCard.xp} XP</span>
                </div>
                <div className="bg-black/40 border border-[#1a1a1a] p-4 flex flex-col">
                  <span className="text-[8px] text-gray-500 font-bold uppercase tracking-widest mb-1">Trust_Shift</span>
                  <span className={`text-xl font-black ${showVerdictCard.trust >= 0 ? 'text-neon' : 'text-red-500'}`}>{showVerdictCard.trust > 0 ? '+' : ''}{showVerdictCard.trust}%</span>
                </div>
              </div>
              {showVerdictCard.verdict === 'VERIFIED' ? (
                <div className="flex flex-col gap-3">
                  <button
                    onClick={() => setShowVerdictCard(null)}
                    className="w-full bg-[#CCFF00] text-black py-4 text-[11px] font-black tracking-[0.5em] uppercase hover:bg-white transition-all transform hover:scale-[1.02] shadow-[0_0_20px_rgba(204,255,0,0.3)]"
                  >
                    {mode === TimerMode.POMODORO ? 'Acknowledge & Take Break' : 'Acknowledge_Protocol'}
                  </button>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={handleEndSession}
                      className="w-full border border-white/20 py-4 text-[11px] font-black tracking-[0.2em] uppercase hover:bg-white hover:text-black transition-all"
                    >
                      End Session
                    </button>
                    <button
                      onClick={() => handleExtendFocus(mode === TimerMode.POMODORO ? 25 : Math.max(5, Math.floor(sessionStartTimeLeft / 60)))}
                      className="w-full border border-white/20 py-4 text-[11px] font-black tracking-[0.2em] uppercase hover:bg-white hover:text-black transition-all"
                    >
                      Focus More
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setShowVerdictCard(null)}
                  className="w-full border border-white/20 py-4 text-[11px] font-black tracking-[0.5em] uppercase hover:bg-white hover:text-black transition-all"
                >
                  Acknowledge_Protocol
                </button>
              )}
            </div>
          </div>
        )
      }

      {
        showCommitmentViolation && (
          <div className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-md flex items-center justify-center p-6 animate-fadeIn">
            <div className="bg-[#0a0a0a] border border-red-500/40 p-10 max-w-sm w-full text-center shadow-2xl">
              <ShieldAlert size={48} className="text-red-500 mx-auto mb-6 animate-pulse" />
              <h2 className="text-xl font-black text-white mb-4 uppercase tracking-tighter">COMMITMENT_CHALLENGE</h2>
              <p className="text-xs text-gray-500 mb-8 uppercase tracking-widest leading-relaxed">Sir, suspending this session will impact your trust baseline. Deviations lead to decay.</p>
              <div className="flex flex-col gap-3">
                <button onClick={() => setShowCommitmentViolation(false)} className="w-full bg-white text-black py-4 text-[11px] font-black tracking-[0.5em] uppercase hover:bg-neon transition-all">
                  Maintain_Focus
                </button>
                <button onClick={() => { setIsActive(false); setShowCommitmentViolation(false); setTimeLeft(DEFAULT_WORK_TIME); setMode(TimerMode.POMODORO); speakAsJarvis("Sequence aborted."); }} className="w-full border border-[#1a1a1a] py-4 text-[11px] font-black tracking-[0.5em] uppercase text-gray-600 hover:text-red-500 hover:border-red-500 transition-all">
                  Abort_Protocol
                </button>
              </div>
            </div>
          </div>
        )
      }

    </div >
  );
};

export default App;
