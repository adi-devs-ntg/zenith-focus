import { useState, useEffect, useRef } from 'react';
import { SHARED_DISTRACTION_LIMIT_MINUTES, isAdultContentDetected } from '../constants';
import { UserStats, BlockedApp } from '../types';
import { BlockingType } from '../components/BlockingOverlay';
import { classifyWindowDistraction, classifyYouTubeVideo, extractSiteLabel, extractYouTubeVideoId, fetchYouTubeOEmbedTitle, getUrlHostname, isBrowserApp, isSearchEnginePage, isYouTubeVideoUrl, isZeincyVoiceEnabled, localClassifyDistraction, markYouTubeVideoAsUsual } from '../utils/gemini';
import { getFinishedObjectives, getPendingObjectives } from '../utils/objectives';
import { getLocalDateString } from '../utils/storage';

// Match desktop apps ONLY against owner process name (never against browser titles/URLs!)
const DESKTOP_PRODUCTIVITY_APPS = [
    'visual studio', 'vscode', 'code.exe', 'sublime', 'neovim', 'intellij', 'webstorm', 'pycharm', 'eclipse',
    'terminal', 'powershell', 'cmd.exe', 'bash', 'git bash', 'zenith focus', 'winword', 'microsoft word',
    'excel', 'powerpoint', 'notion', 'obsidian', 'figma', 'calculator', 'calendar', 'slack', 'teams',
    'zoom', 'antigravity', 'cursor', 'windsurf'
];

// Match web productivity tools ONLY against exact URL hostname or subdomain (never title substrings!)
const PRODUCTIVITY_DOMAINS = [
    'github.com', 'docs.google.com', 'drive.google.com', 'sheets.google.com', 'slides.google.com',
    'notion.so', 'notion.site', 'stackoverflow.com', 'chatgpt.com', 'chat.openai.com', 'claude.ai',
    'anthropic.com', 'cohere.com', 'figma.com', 'obsidian.md', 'linear.app', 'developer.mozilla.org',
    'wikipedia.org', 'arxiv.org', 'nptel.ac.in', 'mit.edu', 'stanford.edu', 'localhost', '127.0.0.1'
];

const isAllowlistedDesktopApp = (appName: string): boolean => {
    const lower = (appName || '').toLowerCase();
    if (!lower || isBrowserApp(lower)) return false;
    return DESKTOP_PRODUCTIVITY_APPS.some(p => lower.includes(p)) || lower === 'code' || lower === 'vim' || lower === 'git';
};

const isAllowlistedWebHost = (url: string): boolean => {
    const host = getUrlHostname(url);
    if (!host) return false;
    return PRODUCTIVITY_DOMAINS.some(domain => host === domain || host.endsWith(`.${domain}`));
};

const isStickyModal = (type?: BlockingType | null): boolean =>
    type === 'INTERROGATION' ||
    type === 'LIMIT_REACHED' ||
    type === 'SHORTS_REELS_BLOCKED' ||
    type === 'YOUTUBE_DISTRACTION' ||
    type === 'YOUTUBE_INSTRUCTION' ||
    type === 'YOUTUBE_USUAL' ||
    type === 'YOUTUBE_UNVERIFIED';

const focusFallbackIfNoFloatingPopup = () => {
    if (!window.electronAPI?.showFloatingPopup) {
        window.electronAPI?.focusApp?.();
    }
};

const normalizeAppKey = (str: string): string => {
    const lower = (str || '').toLowerCase();
    const apps = ['instagram', 'facebook', 'youtube', 'pinterest', 'twitter', 'tiktok', 'reddit', 'netflix', 'discord', 'steam'];
    for (const a of apps) {
        if (lower.includes(a)) return a;
    }
    return lower.trim();
};

const MAX_REST_EXTENSIONS = 1;
const POMODOROS_TO_UNLOCK_REST = 1;
const LOCKOUT_DURATION_MS = 180000;
const REST_STATE_STORAGE_KEY = 'zenith_rest_state_v1';
const LEGACY_REST_LOCK_KEY = 'zenith_rest_locked_until_pomodoro';

interface GlobalRestState {
    date: string;
    extensionsUsed: 0 | 1;
    lockedUntilPomodoro: boolean;
    pomodorosCompletedSinceLock: number;
}

const defaultGlobalRestState = (): GlobalRestState => ({
    date: getLocalDateString(),
    extensionsUsed: 0,
    lockedUntilPomodoro: false,
    pomodorosCompletedSinceLock: 0,
});

const readGlobalRestState = (): GlobalRestState => {
    if (typeof localStorage === 'undefined') return defaultGlobalRestState();
    const today = getLocalDateString();
    try {
        const raw = localStorage.getItem(REST_STATE_STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed?.date === today) {
                return {
                    date: today,
                    extensionsUsed: parsed?.extensionsUsed >= 1 ? 1 : 0,
                    lockedUntilPomodoro: Boolean(parsed?.lockedUntilPomodoro),
                    pomodorosCompletedSinceLock: Math.max(0, Number(parsed?.pomodorosCompletedSinceLock) || 0),
                };
            }
            const fresh = defaultGlobalRestState();
            localStorage.setItem(REST_STATE_STORAGE_KEY, JSON.stringify(fresh));
            return fresh;
        }
        // Migrate legacy key cleanly once
        const legacy = localStorage.getItem(LEGACY_REST_LOCK_KEY);
        if (legacy) {
            const parsed = JSON.parse(legacy);
            localStorage.removeItem(LEGACY_REST_LOCK_KEY);
            if (parsed?.locked && parsed?.date === today) {
                const migrated: GlobalRestState = {
                    date: today,
                    extensionsUsed: 1,
                    lockedUntilPomodoro: true,
                    pomodorosCompletedSinceLock: Math.max(0, Number(parsed?.pomodorosCompletedSinceLock) || 0),
                };
                localStorage.setItem(REST_STATE_STORAGE_KEY, JSON.stringify(migrated));
                return migrated;
            }
        }
        return defaultGlobalRestState();
    } catch {
        return defaultGlobalRestState();
    }
};

const writeGlobalRestState = (state: GlobalRestState): void => {
    if (typeof localStorage === 'undefined') return;
    try {
        localStorage.setItem(REST_STATE_STORAGE_KEY, JSON.stringify(state));
        localStorage.removeItem(LEGACY_REST_LOCK_KEY);
    } catch {
        // ignore storage errors
    }
};

const getShortFormMatch = (url: string): { isShortForm: boolean; label: string; isYouTube: boolean } => {
    const raw = (url || '').trim();
    if (!raw) return { isShortForm: false, label: '', isYouTube: false };
    const host = getUrlHostname(raw);
    if (
        (host === 'youtube.com' || host.endsWith('.youtube.com')) &&
        /\/shorts(\/|$|\?)/i.test(raw)
    ) {
        return { isShortForm: true, label: 'YouTube Shorts', isYouTube: true };
    }
    if (
        (host === 'instagram.com' || host.endsWith('.instagram.com')) &&
        /\/reels?(\/|$|\?)/i.test(raw)
    ) {
        return { isShortForm: true, label: 'Instagram Reels', isYouTube: false };
    }
    if (
        (host === 'facebook.com' || host.endsWith('.facebook.com')) &&
        /\/reels?(\/|$|\?)/i.test(raw)
    ) {
        return { isShortForm: true, label: 'Facebook Reels', isYouTube: false };
    }
    return { isShortForm: false, label: '', isYouTube: false };
};

interface ActiveRestSession {
    endAt: number;
    totalSeconds: number;
    lastTickAt: number;
    uncommittedSeconds: number;
    committedSeconds: number;
    appName: string;
    key: string;
    processId?: number;
    isBrowser?: boolean;
    host?: string;
    videoId?: string | null;
}

const isWindowMatchingGrant = (
    win: any,
    key: string,
    isYtDistraction: boolean,
    grant?: Partial<ActiveRestSession>
): boolean => {
    if (!win || !key) return false;
    const appName = (win.owner?.name || '').toLowerCase();
    const title = (win.title || '').toLowerCase();
    const url = (win.url || '').toLowerCase();
    const winHost = getUrlHostname(win.url || '');
    const allowlistedDesktop = isAllowlistedDesktopApp(appName);

    if (key === 'youtube') {
        if (allowlistedDesktop) return false;
        const isYt =
            winHost === 'youtube.com' ||
            winHost.endsWith('.youtube.com') ||
            winHost === 'youtu.be' ||
            (!winHost && (title.includes('youtube') || url.includes('youtube.com') || url.includes('youtu.be')));
        if (!isYt) return false;
        // Any YouTube Shorts URL always belongs to an active YouTube rest grant
        if (/\/shorts\//i.test(win.url || '')) {
            return true;
        }
        const winVideoId = extractYouTubeVideoId(win.url || '');
        if (grant?.videoId && winVideoId && winVideoId === grant.videoId) {
            return true;
        }
        // Keep an active YouTube rest grant alive across video swipes while classification runs
        // (only positively verified USUAL videos or leaving YouTube stop the grant).
        if (grant && isYouTubeVideoUrl(win.url || '')) {
            return true;
        }
        return isYtDistraction;
    }

    if (allowlistedDesktop) return false;

    // Match non-YouTube browser sites by exact hostname even when the tab title doesn't repeat the domain
    if (grant?.host && winHost) {
        if (
            winHost === grant.host ||
            winHost.endsWith(`.${grant.host}`) ||
            grant.host.endsWith(`.${winHost}`)
        ) {
            return true;
        }
        return false;
    }

    // Match native desktop apps by processId if known
    if (!grant?.isBrowser && grant?.processId && win.owner?.processId === grant.processId) {
        return true;
    }

    return `${title} ${appName} ${url}`.includes(key);
};

export const useGuardian = (
    isActive: boolean,
    dailyGoalMet: boolean,
    blockedAppsList: BlockedApp[],
    userStats: UserStats,
    dailyPenalty: (appName: string) => void,
    onCommitUsageSeconds?: (appName: string, seconds: number) => void,
    activeObjectiveTitle?: string,
    sharedPoolUsedSeconds: number = 0,
    isFocusSessionActive: boolean = false,
    onRedirectToFocusTimer?: () => void,
    shortContentBlockerEnabled: boolean = true
) => {
    const [blockingState, setBlockingState] = useState<{ 
        type: BlockingType; 
        appName: string; 
        processId?: number; 
        isBrowser?: boolean;
        winTitle?: string; 
        winUrl?: string;
        distractionReason?: string;
        objectiveTitle?: string;
        remainingQuota?: number;
        appLimit?: number;
        appUsed?: number;
        isQuotaExhausted?: boolean;
        dailyGoalMet?: boolean;
        isFocusSessionActive?: boolean;
        isRestLockedByPomodoro?: boolean;
        canExtend?: boolean;
    } | null>(null);
    const [activeWindow, setActiveWindow] = useState<any>(null);
    const [rewardAllowList, setRewardAllowList] = useState<{ appName: string; expiry: number }[]>([]);
    const [activeEmergencyGrant, setActiveEmergencyGrant] = useState<{ appName: string; remainingSeconds: number } | null>(null);
    const [isProductiveYouTube, setIsProductiveYouTube] = useState(false);
    const [youtubeConfirmation, setYoutubeConfirmation] = useState<{ title: string; reason: string; timestamp: number } | null>(null);
    const initialRestState = readGlobalRestState();
    const [isRestLockedByPomodoro, setIsRestLockedByPomodoroState] = useState<boolean>(() => initialRestState.lockedUntilPomodoro);

    const blockingStateRef = useRef<typeof blockingState>(null);
    const globalRestStateRef = useRef<GlobalRestState>(initialRestState);
    const isRestLockedByPomodoroRef = useRef<boolean>(initialRestState.lockedUntilPomodoro);
    const syncGlobalRestState = (next: GlobalRestState) => {
        globalRestStateRef.current = next;
        isRestLockedByPomodoroRef.current = next.lockedUntilPomodoro;
        writeGlobalRestState(next);
        setIsRestLockedByPomodoroState(next.lockedUntilPomodoro);
    };
    const ensureTodayGlobalRestState = (): GlobalRestState => {
        const today = getLocalDateString();
        if (globalRestStateRef.current.date !== today) {
            const fresh = defaultGlobalRestState();
            syncGlobalRestState(fresh);
            return fresh;
        }
        return globalRestStateRef.current;
    };
    const setRestLockedByPomodoro = (locked: boolean, completedCount: number = 0) => {
        const cur = ensureTodayGlobalRestState();
        syncGlobalRestState({
            date: cur.date,
            extensionsUsed: locked ? cur.extensionsUsed : 0,
            lockedUntilPomodoro: locked,
            pomodorosCompletedSinceLock: locked ? completedCount : 0,
        });
    };
    const setGlobalExtensionUsed = (used: 0 | 1) => {
        const cur = ensureTodayGlobalRestState();
        syncGlobalRestState({
            ...cur,
            extensionsUsed: used,
        });
    };
    const unlockRestAfterPomodoro = () => {
        const cur = ensureTodayGlobalRestState();
        if (!cur.lockedUntilPomodoro) {
            // Even if not locked yet, completing a 25m Pomodoro resets daily extension allowance
            syncGlobalRestState({
                date: cur.date,
                extensionsUsed: 0,
                lockedUntilPomodoro: false,
                pomodorosCompletedSinceLock: 0,
            });
            lockedOutAppsRef.current = {};
            return;
        }
        const nextCount = cur.pomodorosCompletedSinceLock + 1;
        if (nextCount >= POMODOROS_TO_UNLOCK_REST) {
            syncGlobalRestState({
                date: cur.date,
                extensionsUsed: 0,
                lockedUntilPomodoro: false,
                pomodorosCompletedSinceLock: 0,
            });
            lockedOutAppsRef.current = {};
        } else {
            syncGlobalRestState({
                ...cur,
                pomodorosCompletedSinceLock: nextCount,
            });
        }
    };
    const activeRestRef = useRef<ActiveRestSession | null>(null);
    const lockedOutAppsRef = useRef<{ [key: string]: number }>({});
    const inFlightSignatureRef = useRef<string>('');
    const inFlightStartedAtRef = useRef<number>(0);
    const IN_FLIGHT_MAX_MS = 4000;
    const consecutiveNullWinRef = useRef<number>(0);
    const clearInFlight = () => {
        inFlightSignatureRef.current = '';
        inFlightStartedAtRef.current = 0;
    };
    const isInFlightStale = (now: number = Date.now()): boolean =>
        Boolean(
            inFlightSignatureRef.current &&
            (inFlightStartedAtRef.current === 0 || now - inFlightStartedAtRef.current > IN_FLIGHT_MAX_MS)
        );
    const youtubeAcknowledgedRef = useRef<boolean>(false);
    const youtubeGraceRef = useRef<{ title: string; until: number } | null>(null);
    const youtubeDistractionRawTitleRef = useRef<string>('');
    const youtubeCardUrlRef = useRef<string>('');
    const ytIsDistractionRef = useRef<boolean>(false);
    const usualYouTubeGrantRef = useRef<{ signature: string; until: number } | null>(null);
    const pendingUsualVideoKeyRef = useRef<string>('');
    const lastYouTubeVideoRef = useRef<{ videoId: string; rawTitle: string } | null>(null);
    const prevYouTubeRawTitleRef = useRef<string>('');
    const activeWindowRef = useRef<any>(null);

    const getYouTubeVideoKey = (url: string, cleanTitle: string): string => {
        const videoId = extractYouTubeVideoId(url);
        return videoId ? `yt:id:${videoId}` : `${(url || '').toLowerCase()}|${cleanTitle.toLowerCase()}`;
    };
    const handleWindowChangeRef = useRef<(win: any) => void>(() => {});
    const recheckForegroundWindowRef = useRef<() => void>(() => {});
    const windowGenRef = useRef<number>(0);
    const lastYouTubeOpenCheckRef = useRef<number>(0);
    const pendingExpiredRef = useRef<{ key: string; appName: string; processId?: number; isBrowser?: boolean } | null>(null);
    const dismissCooldownUntilRef = useRef<Record<string, number>>({});
    const globalDismissCooldownUntilRef = useRef<number>(0);
    const sharedPoolUsedSecondsRef = useRef<number>(Math.max(0, sharedPoolUsedSeconds || 0));
    const onCommitUsageRef = useRef(onCommitUsageSeconds);
    const onRedirectFocusTimerRef = useRef(onRedirectToFocusTimer);
    useEffect(() => {
        onRedirectFocusTimerRef.current = onRedirectToFocusTimer;
    }, [onRedirectToFocusTimer]);
    const speechLockedPopupRef = useRef<{
        key: string;
        appName: string;
        processId?: number;
        isBrowser?: boolean;
        winUrl?: string;
        winTitle?: string;
        redirectHome: boolean;
        settled: boolean;
        fallbackTimer: ReturnType<typeof setTimeout> | null;
        delayTimer: ReturnType<typeof setTimeout> | null;
    } | null>(null);
    const lastDistractionKeyRef = useRef<string>('');
    const interrogationTargetRef = useRef<{ key: string; host: string; appName: string; processId?: number; isBrowser: boolean } | null>(null);
    const enforcementRetryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const DISMISS_COOLDOWN_MS = 1500;

    const closeDistractionTarget = (
        appName: string,
        processId?: number,
        isBrowser?: boolean,
        allowKillNative: boolean = true,
        winUrl?: string,
        winTitle?: string
    ) => {
        if (normalizeAppKey(appName) === 'youtube') {
            window.electronAPI?.closeYouTubeTab?.();
        } else if (isBrowser) {
            window.electronAPI?.closeBrowserTab?.(appName, winUrl, winTitle);
        } else if (allowKillNative && processId && window.electronAPI?.killProcess) {
            window.electronAPI.killProcess(processId);
        }
    };

    const closePendingExpired = (): boolean => {
        const pending = pendingExpiredRef.current;
        pendingExpiredRef.current = null;
        if (!pending) return false;
        lockedOutAppsRef.current[pending.key] = Date.now() + LOCKOUT_DURATION_MS;
        closeDistractionTarget(pending.appName, pending.processId, pending.isBrowser, !pending.isBrowser);
        return true;
    };

    // Accurately compute objectives status
    const pendingObjectives = getPendingObjectives(userStats.tasks || []);
    const completedObjectives = getFinishedObjectives(userStats.tasks || []);
    const hasCompletedAllObjectives = completedObjectives.length > 0 && pendingObjectives.length === 0;
    const resolvedObjectiveTitle = activeObjectiveTitle || pendingObjectives[0]?.title || '';

    const currentState = useRef({
        isActive,
        dailyGoalMet,
        blockedAppsList,
        pendingObjectivesCount: pendingObjectives.length,
        completedObjectivesCount: completedObjectives.length,
        hasCompletedAllObjectives,
        rewardAllowList,
        activeObjectiveTitle: resolvedObjectiveTitle,
        isFocusSessionActive,
        shortContentBlockerEnabled
    });

    useEffect(() => {
        blockingStateRef.current = blockingState;
        if (!blockingState && speechLockedPopupRef.current && !speechLockedPopupRef.current.settled) {
            clearSpeechLock();
        }
    }, [blockingState]);

    useEffect(() => {
        onCommitUsageRef.current = onCommitUsageSeconds;
    }, [onCommitUsageSeconds]);

    useEffect(() => {
        sharedPoolUsedSecondsRef.current = Math.max(0, sharedPoolUsedSeconds || 0);
    }, [sharedPoolUsedSeconds]);

    const getTotalUncommittedSeconds = (): number => {
        return Math.max(0, activeRestRef.current?.uncommittedSeconds || 0);
    };

    const commitRestUsage = (session: ActiveRestSession, flushFraction: boolean = false) => {
        const billableLeft = Math.max(0, session.totalSeconds - session.committedSeconds);
        const raw = Math.min(billableLeft, Math.max(0, session.uncommittedSeconds));
        const toCommit = flushFraction ? Math.min(billableLeft, Math.round(raw)) : Math.min(billableLeft, Math.floor(raw));
        if (toCommit <= 0) {
            if (flushFraction && billableLeft === 0) session.uncommittedSeconds = 0;
            return;
        }
        session.uncommittedSeconds = flushFraction ? 0 : Math.max(0, raw - toCommit);
        session.committedSeconds += toCommit;
        const maxPoolSeconds = SHARED_DISTRACTION_LIMIT_MINUTES * 60;
        sharedPoolUsedSecondsRef.current = Math.min(maxPoolSeconds, sharedPoolUsedSecondsRef.current + toCommit);
        onCommitUsageRef.current?.(session.appName, toCommit);
    };

    const flushActiveRest = (flushFraction: boolean = true) => {
        if (activeRestRef.current) {
            commitRestUsage(activeRestRef.current, flushFraction);
        }
    };

    const hasActiveRestSession = (): boolean => {
        const session = activeRestRef.current;
        return Boolean(session && Date.now() < session.endAt);
    };

    const clearCooldownsForKey = (key: string) => {
        dismissCooldownUntilRef.current[key] = 0;
        globalDismissCooldownUntilRef.current = 0;
        inFlightSignatureRef.current = '';
        if (key === 'youtube') {
            youtubeGraceRef.current = null;
        }
    };

    const endActiveRestImmediately = () => {
        const session = activeRestRef.current;
        if (!session) return;
        commitRestUsage(session, true);
        clearCooldownsForKey(session.key);
        activeRestRef.current = null;
        ytIsDistractionRef.current = false;
        setRewardAllowList([]);
        setActiveEmergencyGrant(null);
    };

    const updateActiveRestLabel = (
        newKey: string,
        newAppName: string,
        win: any,
        videoId?: string | null
    ): boolean => {
        const session = activeRestRef.current;
        if (!session || Date.now() >= session.endAt || currentState.current.isFocusSessionActive) {
            return false;
        }
        const remainingSeconds = Math.max(0, Math.ceil((session.endAt - Date.now()) / 1000));
        if (remainingSeconds <= 0) return false;

        session.key = newKey;
        session.appName = newAppName;
        session.isBrowser = isBrowserApp(win?.owner?.name || '');
        session.host = getUrlHostname(win?.url || '') || undefined;
        session.processId = win?.owner?.processId ?? session.processId;
        session.videoId = newKey === 'youtube' ? (videoId ?? extractYouTubeVideoId(win?.url || '')) : null;
        ytIsDistractionRef.current = newKey === 'youtube';
        interrogationTargetRef.current = null;
        delete dismissCooldownUntilRef.current[newKey];
        globalDismissCooldownUntilRef.current = 0;

        setRewardAllowList([{ appName: newAppName, expiry: session.endAt }]);
        setActiveEmergencyGrant({ appName: newAppName, remainingSeconds });
        setBlockingState(null);
        return true;
    };

    const clearSpeechLock = () => {
        const lock = speechLockedPopupRef.current;
        if (!lock) return;
        if (lock.fallbackTimer) clearTimeout(lock.fallbackTimer);
        if (lock.delayTimer) clearTimeout(lock.delayTimer);
        speechLockedPopupRef.current = null;
    };

    const executeSpeechLockedClose = (lock: {
        key: string;
        appName: string;
        processId?: number;
        isBrowser?: boolean;
        winUrl?: string;
        winTitle?: string;
        redirectHome: boolean;
    }) => {
        const now = Date.now();
        blockingStateRef.current = null;
        windowGenRef.current += 1;
        inFlightSignatureRef.current = '';
        if (!hasActiveRestSession()) {
            ytIsDistractionRef.current = false;
        }
        youtubeDistractionRawTitleRef.current = '';
        youtubeCardUrlRef.current = '';
        interrogationTargetRef.current = null;
        activeWindowRef.current = null;
        setActiveWindow(null);
        globalDismissCooldownUntilRef.current = now + DISMISS_COOLDOWN_MS;
        if (lock.key) {
            dismissCooldownUntilRef.current[lock.key] = now + DISMISS_COOLDOWN_MS;
            lastDistractionKeyRef.current = lock.key;
        }
        setBlockingState(null);
        closeDistractionTarget(
            lock.appName,
            lock.processId,
            lock.isBrowser,
            !lock.isBrowser,
            lock.winUrl,
            lock.winTitle
        );
        window.electronAPI?.focusApp?.();
        if (lock.redirectHome) {
            onRedirectFocusTimerRef.current?.();
        }
    };

    const finishSpeechLockedPopup = (delayMs: number = 0) => {
        const lock = speechLockedPopupRef.current;
        if (!lock || lock.settled) return;
        lock.settled = true;
        if (lock.fallbackTimer) {
            clearTimeout(lock.fallbackTimer);
            lock.fallbackTimer = null;
        }
        const snapshot = {
            key: lock.key,
            appName: lock.appName,
            processId: lock.processId,
            isBrowser: lock.isBrowser,
            winUrl: lock.winUrl,
            winTitle: lock.winTitle,
            redirectHome: lock.redirectHome,
        };
        if (delayMs > 0) {
            lock.delayTimer = setTimeout(() => {
                clearSpeechLock();
                executeSpeechLockedClose(snapshot);
            }, delayMs);
            return;
        }
        clearSpeechLock();
        executeSpeechLockedClose(snapshot);
    };

    const handleSpeechLockedComplete = () => {
        finishSpeechLockedPopup(250);
    };

    const armSpeechLockedPopup = (target: {
        key: string;
        appName: string;
        processId?: number;
        isBrowser?: boolean;
        winUrl?: string;
        winTitle?: string;
        redirectHome: boolean;
    }) => {
        clearSpeechLock();
        const safetyMs = isZeincyVoiceEnabled() ? 8000 : 2500;
        const lock = {
            ...target,
            settled: false,
            delayTimer: null as ReturnType<typeof setTimeout> | null,
            fallbackTimer: null as ReturnType<typeof setTimeout> | null,
        };
        lock.fallbackTimer = setTimeout(() => {
            if (speechLockedPopupRef.current === lock && !lock.settled) {
                finishSpeechLockedPopup(0);
            }
        }, safetyMs);
        speechLockedPopupRef.current = lock;
    };

    // Auto-close distracting or expired tab/app if user doesn't respond
    // (skip for speech-locked Pomodoro/quota popups so speech ALWAYS finishes completely first!)
    useEffect(() => {
        const isInterrogation = blockingState?.type === 'INTERROGATION';
        const isYtDistraction = blockingState?.type === 'YOUTUBE_DISTRACTION';
        const isExpiredLimit = blockingState?.type === 'LIMIT_REACHED';
        if (!isInterrogation && !isYtDistraction && !isExpiredLimit) return;
        const isSpeechLocked =
            !blockingState?.isFocusSessionActive &&
            (Boolean(blockingState?.isRestLockedByPomodoro) ||
                (isExpiredLimit && blockingState?.canExtend === false) ||
                (Boolean(blockingState?.isQuotaExhausted) && !blockingState?.canExtend));
        if (isSpeechLocked) return;
        const timeoutMs =
            blockingState?.isFocusSessionActive && (isInterrogation || isYtDistraction)
                ? 3000
                : isExpiredLimit && blockingState?.canExtend === true
                    ? 15000
                    : isExpiredLimit && blockingState?.canExtend !== false && !blockingState?.isQuotaExhausted
                        ? 15000
                        : 10000;
        const timer = setTimeout(() => {
            const current = blockingStateRef.current;
            if (!current) return;
            if (current.type === 'INTERROGATION' || current.type === 'YOUTUBE_DISTRACTION' || current.type === 'LIMIT_REACHED') {
                handleIgnore(true);
            }
        }, timeoutMs);
        return () => clearTimeout(timer);
    }, [blockingState?.type, blockingState?.appName, blockingState?.winTitle, blockingState?.isQuotaExhausted, blockingState?.isRestLockedByPomodoro, blockingState?.canExtend, blockingState?.isFocusSessionActive]);

    useEffect(() => {
        currentState.current = {
            isActive,
            dailyGoalMet,
            blockedAppsList,
            pendingObjectivesCount: pendingObjectives.length,
            completedObjectivesCount: completedObjectives.length,
            hasCompletedAllObjectives,
            rewardAllowList,
            activeObjectiveTitle: resolvedObjectiveTitle,
            isFocusSessionActive,
            shortContentBlockerEnabled
        };
    }, [isActive, dailyGoalMet, blockedAppsList, pendingObjectives.length, completedObjectives.length, hasCompletedAllObjectives, rewardAllowList, resolvedObjectiveTitle, isFocusSessionActive, shortContentBlockerEnabled]);

    const getAppQuota = (detectedName: string) => {
        const key = normalizeAppKey(detectedName);
        const matchedConfig = currentState.current.blockedAppsList.find(b =>
            normalizeAppKey(b.name) === key ||
            b.name.toLowerCase().includes(key) ||
            key.includes(b.name.toLowerCase())
        );
        // Hard-blocked entries (e.g., Adult Content) stay permanently locked at 0m
        if (matchedConfig?.tier === 'HARD') {
            return { key, appLimit: 0, appUsed: 0, remainingQuota: 0, remainingSeconds: 0, isQuotaExhausted: true };
        }
        // Common shared 45-minute daily rest pool across all distracting apps & sites
        const appLimit = SHARED_DISTRACTION_LIMIT_MINUTES;
        const maxPoolSeconds = appLimit * 60;
        const usedSeconds = Math.min(maxPoolSeconds, Math.max(0, sharedPoolUsedSecondsRef.current + getTotalUncommittedSeconds()));
        const remainingSeconds = Math.max(0, maxPoolSeconds - usedSeconds);
        const remainingQuota = Math.floor(remainingSeconds / 60);
        const appUsed = Math.max(0, appLimit - remainingQuota);
        const isQuotaExhausted = remainingSeconds < 60;
        return { key, appLimit, appUsed, remainingQuota, remainingSeconds, isQuotaExhausted };
    };

    const grantAccess = (appName: string, minutes: number = 2, reason: string = '', processId?: number) => {
        const now = Date.now();
        const lowerApp = appName.toLowerCase();

        // Never grant distraction rest time during an active Focus Session OR while locked until a 25m Pomodoro completes
        if ((currentState.current.isFocusSessionActive || isRestLockedByPomodoroRef.current) && minutes > 0 && !lowerApp.includes('youtube usual') && !lowerApp.includes('mark usual')) {
            return;
        }
        if (lowerApp === 'youtube usual' || lowerApp === 'youtube mark usual') {
            const current = blockingStateRef.current;
            if (lowerApp === 'youtube mark usual' && current) {
                markYouTubeVideoAsUsual(current.winTitle || '', current.winUrl || '');
                setYoutubeConfirmation({
                    title: current.winTitle || 'YouTube Video',
                    reason: 'Saved as a usual study video — will not be flagged again.',
                    timestamp: now
                });
            }
            ytIsDistractionRef.current = false;
            setIsProductiveYouTube(true);
            youtubeDistractionRawTitleRef.current = '';
            inFlightSignatureRef.current = '';
            const overrideSig = current
                ? getYouTubeVideoKey(current.winUrl || '', current.winTitle || '')
                : pendingUsualVideoKeyRef.current;
            usualYouTubeGrantRef.current = {
                signature: overrideSig,
                until: Number.MAX_SAFE_INTEGER
            };
            setBlockingState(null);
            return;
        }
        const { key, appLimit, appUsed, remainingQuota, remainingSeconds, isQuotaExhausted } = getAppQuota(appName);
        const currentWin = activeWindowRef.current || activeWindow;
        const targetIsBrowser =
            Boolean(blockingStateRef.current?.isBrowser) ||
            Boolean(interrogationTargetRef.current?.isBrowser) ||
            isBrowserApp(currentWin?.owner?.name || '') ||
            Boolean(currentWin?.url && /^https?:\/\//i.test(currentWin.url));
        if (isQuotaExhausted) {
            // Show popup first and wait for spoken notice to finish before closing tab & returning to Zenith Focus
            armSpeechLockedPopup({
                key,
                appName,
                processId: processId || currentWin?.owner?.processId,
                isBrowser: targetIsBrowser,
                winUrl: currentWin?.url,
                winTitle: currentWin?.title,
                redirectHome: false,
            });
            focusFallbackIfNoFloatingPopup();
            setBlockingState({
                type: 'LIMIT_REACHED',
                appName,
                processId: processId || currentWin?.owner?.processId,
                isBrowser: targetIsBrowser,
                winTitle: currentWin?.title,
                winUrl: currentWin?.url,
                distractionReason: 'Rest time is complete — get back to focus.',
                remainingQuota: 0,
                appLimit,
                appUsed,
                isQuotaExhausted: true,
                canExtend: false,
                dailyGoalMet: currentState.current.dailyGoalMet
            });
            return;
        }
        const maxAllowed = appLimit > 0 ? Math.min(10, remainingQuota) : 10;
        const isExtension = reason.toLowerCase().includes('extension');
        const restStateNow = ensureTodayGlobalRestState();
        const usedExtensions = restStateNow.extensionsUsed;

        // Strictly cap "+2 More Minutes" extension globally across ALL apps (persisted in zenith_rest_state_v1)
        if (isExtension && usedExtensions >= MAX_REST_EXTENSIONS) {
            setRestLockedByPomodoro(true);
            lockedOutAppsRef.current[key] = now + LOCKOUT_DURATION_MS;
            pendingExpiredRef.current = null;
            armSpeechLockedPopup({
                key,
                appName,
                processId: processId || currentWin?.owner?.processId,
                isBrowser: targetIsBrowser,
                winUrl: currentWin?.url,
                winTitle: currentWin?.title,
                redirectHome: true,
            });
            focusFallbackIfNoFloatingPopup();
            setBlockingState({
                type: 'LIMIT_REACHED',
                appName,
                processId: processId || currentWin?.owner?.processId,
                isBrowser: targetIsBrowser,
                winTitle: currentWin?.title,
                winUrl: currentWin?.url,
                distractionReason: 'Rest time is over. You can rest after completing a 25-minute Pomodoro session.',
                objectiveTitle: currentState.current.activeObjectiveTitle,
                remainingQuota,
                appLimit,
                appUsed,
                isQuotaExhausted: true,
                isRestLockedByPomodoro: true,
                canExtend: false,
                dailyGoalMet: currentState.current.dailyGoalMet,
                isFocusSessionActive: currentState.current.isFocusSessionActive
            });
            return;
        }

        if (isExtension) {
            setGlobalExtensionUsed(1);
        }

        const durationMins = Math.max(1, Math.min(maxAllowed, minutes || 1));
        const budgetSeconds = Math.min(durationMins * 60, Math.floor(remainingSeconds));

        // Flush any previous rest session before starting the new wall-clock countdown
        flushActiveRest(true);

        const currentBlocking = blockingStateRef.current;
        const effectiveUrl = currentWin?.url || currentBlocking?.winUrl || '';
        const grantHost = getUrlHostname(effectiveUrl) || (key === 'youtube' ? 'youtube.com' : '');
        const grantVideoId = key === 'youtube' ? extractYouTubeVideoId(effectiveUrl) : null;
        const endAt = now + budgetSeconds * 1000;
        activeRestRef.current = {
            endAt,
            totalSeconds: budgetSeconds,
            lastTickAt: now,
            uncommittedSeconds: 0,
            committedSeconds: 0,
            appName,
            key,
            processId: processId || currentWin?.owner?.processId || currentBlocking?.processId,
            isBrowser: targetIsBrowser || key === 'youtube',
            host: grantHost || undefined,
            videoId: grantVideoId,
        };

        if (key === 'youtube') {
            ytIsDistractionRef.current = true;
        }

        delete lockedOutAppsRef.current[key];
        pendingExpiredRef.current = null;
        interrogationTargetRef.current = null;
        blockingStateRef.current = null;

        setRewardAllowList([{ appName, expiry: endAt }]);
        setActiveEmergencyGrant({ appName, remainingSeconds: budgetSeconds });
        setBlockingState(null);
    };

    useEffect(() => {
        if (!window.electronAPI?.onWindowChanged) return;

        const isYouTubeModalType = (type?: BlockingType): boolean =>
            type === 'YOUTUBE_DISTRACTION' ||
            type === 'YOUTUBE_INSTRUCTION' ||
            type === 'YOUTUBE_USUAL' ||
            type === 'YOUTUBE_UNVERIFIED';

        const isZenithWindow = (w: any): boolean => {
            if (!w) return false;
            const t = (w.title || '').toLowerCase();
            const a = (w.owner?.name || '').toLowerCase();
            const u = (w.url || '').toLowerCase();
            const full = `${t} ${a} ${u}`;
            return full.includes('zenith focus') || a.includes('electron') || t.includes('zenith');
        };

        const isDesktopOrShellWindow = (w: any): boolean => {
            if (!w) return true;
            const t = (w.title || '').trim().toLowerCase();
            const a = (w.owner?.name || '').trim().toLowerCase();
            const u = (w.url || '').trim();
            if (!t && !u && (!a || a === 'explorer' || a === 'windows explorer' || a === 'explorer.exe')) {
                return true;
            }
            return t === 'program manager' || t === 'task switching' || t === 'windows default lock screen';
        };

        const isSameWindowTarget = (a: any, b: any): boolean => {
            if (!a || !b) return false;
            if (a.id != null && b.id != null && a.id !== b.id) return false;
            if ((a.owner?.processId ?? null) !== (b.owner?.processId ?? null)) return false;
            if ((a.title || '') !== (b.title || '')) return false;
            if ((a.url || '') !== (b.url || '')) return false;
            return true;
        };

        const matchesActiveInterrogationTarget = (w: any): boolean => {
            const target = interrogationTargetRef.current;
            if (!target || !w) return false;
            const winIsBrowser = isBrowserApp(w.owner?.name || '');
            if (target.isBrowser || winIsBrowser) {
                const winHost = getUrlHostname(w.url || '');
                if (target.host && winHost) {
                    return (
                        winHost === target.host ||
                        winHost.endsWith(`.${target.host}`) ||
                        target.host.endsWith(`.${winHost}`)
                    );
                }
                if (target.host && !winHost) {
                    const lowerTitle = (w.title || '').trim().toLowerCase();
                    if (
                        lowerTitle === '' ||
                        lowerTitle === 'brave' ||
                        lowerTitle === 'google chrome' ||
                        lowerTitle === 'microsoft edge'
                    ) {
                        // Brief empty URL / generic browser title flicker on the same window -> keep popup active
                        return target.processId == null || w.owner?.processId == null || target.processId === w.owner.processId;
                    }
                    return lowerTitle.includes(target.key);
                }
                return (
                    (w.owner?.name || '').toLowerCase() === target.appName &&
                    (w.title || '').toLowerCase().includes(target.key)
                );
            }
            if (target.processId != null && w.owner?.processId != null) {
                return target.processId === w.owner.processId;
            }
            return (w.owner?.name || '').toLowerCase() === target.appName;
        };

        const isNewTabBrowserWindow = (w: any): boolean => {
            if (!w || !isBrowserApp(w.owner?.name || '')) return false;
            const rawTitle = (w.title || '').trim().toLowerCase();
            const rawUrl = (w.url || '').trim().toLowerCase();
            if (/^(chrome|edge|brave|about):(\/\/)?(newtab|blank|home)/i.test(rawUrl)) return true;
            return !rawUrl && rawTitle === 'new tab';
        };

        const clearStaleWindowAndPopup = (clearPopup: boolean) => {
            activeWindowRef.current = null;
            setActiveWindow(null);
            // Wall-clock rest timer keeps running uninterrupted even when switching to Zenith/Desktop/null.
            if (!hasActiveRestSession() || currentState.current.isFocusSessionActive) {
                ytIsDistractionRef.current = false;
            }
            setIsProductiveYouTube(false);
            clearInFlight();
            windowGenRef.current += 1;
            if (clearPopup) {
                blockingStateRef.current = null;
                youtubeDistractionRawTitleRef.current = '';
                youtubeCardUrlRef.current = '';
                lastYouTubeVideoRef.current = null;
                prevYouTubeRawTitleRef.current = '';
                interrogationTargetRef.current = null;
                setBlockingState(null);
            }
        };

        const isStillActiveTarget = async (expectedWin: any, gen: number): Promise<boolean> => {
            if (windowGenRef.current !== gen) return false;
            try {
                const freshWin = await window.electronAPI?.getActiveWindow?.();
                if (windowGenRef.current !== gen) return false;
                if (!freshWin || isZenithWindow(freshWin) || isDesktopOrShellWindow(freshWin)) {
                    clearStaleWindowAndPopup(isYouTubeModalType(blockingStateRef.current?.type) || !isStickyModal(blockingStateRef.current?.type));
                    return false;
                }
                if (!isSameWindowTarget(expectedWin, freshWin)) {
                    return false;
                }
                return true;
            } catch {
                return false;
            }
        };

        const recheckForegroundWindow = () => {
            if (Date.now() < globalDismissCooldownUntilRef.current) return;
            if (isInFlightStale()) {
                console.warn('[Guardian] Expiring stale in-flight classification (>4s) during recheck.');
                clearInFlight();
            }
            window.electronAPI?.getActiveWindow?.().then((freshWin) => {
                if (Date.now() < globalDismissCooldownUntilRef.current) return;
                if (!freshWin) {
                    consecutiveNullWinRef.current += 1;
                    if (consecutiveNullWinRef.current === 5 || consecutiveNullWinRef.current % 30 === 0) {
                        console.warn(`[Guardian] getActiveWindow() returned null (${consecutiveNullWinRef.current} consecutive polls).`);
                    }
                    const stickyType = blockingStateRef.current?.type;
                    clearStaleWindowAndPopup(stickyType !== 'LIMIT_REACHED' && stickyType !== 'SHORTS_REELS_BLOCKED');
                    return;
                }
                consecutiveNullWinRef.current = 0;
                if (speechLockedPopupRef.current && !speechLockedPopupRef.current.settled) {
                    if (isZenithWindow(freshWin) || isDesktopOrShellWindow(freshWin) || matchesActiveInterrogationTarget(freshWin)) {
                        return;
                    }
                    console.warn('[Guardian] User switched away during speechLock — closing previous locked target.');
                    finishSpeechLockedPopup(0);
                }
                if (isDesktopOrShellWindow(freshWin)) {
                    const stickyType = blockingStateRef.current?.type;
                    clearStaleWindowAndPopup(stickyType !== 'LIMIT_REACHED' && stickyType !== 'SHORTS_REELS_BLOCKED');
                    return;
                }
                if (isZenithWindow(freshWin)) {
                    const currentType = blockingStateRef.current?.type;
                    if (isYouTubeModalType(currentType)) {
                        window.electronAPI?.isYouTubeOpen?.().then((stillOpen) => {
                            if (!stillOpen) {
                                youtubeAcknowledgedRef.current = false;
                                clearStaleWindowAndPopup(true);
                            }
                        }).catch(() => {});
                        return;
                    }
                    // Keep active INTERROGATION / LIMIT_REACHED open if user focused Zenith to answer it,
                    // but never keep stale activeWindowRef around for closed tabs.
                    const keepSticky = currentType === 'INTERROGATION' || currentType === 'LIMIT_REACHED' || currentType === 'HARD' || currentType === 'SHORTS_REELS_BLOCKED';
                    clearStaleWindowAndPopup(!keepSticky);
                    return;
                }
                const activeType = blockingStateRef.current?.type;
                if (activeType === 'LIMIT_REACHED' || activeType === 'SHORTS_REELS_BLOCKED') {
                    // Never auto-dismiss an active expiry or Shorts/Reels block card on URL flicker or Short swipes
                    const freshHost = getUrlHostname(freshWin.url || '');
                    const targetHost = interrogationTargetRef.current?.host || '';
                    if (
                        activeType === 'SHORTS_REELS_BLOCKED' ||
                        !freshHost ||
                        !targetHost ||
                        matchesActiveInterrogationTarget(freshWin)
                    ) {
                        return;
                    }
                    // Only clear LIMIT_REACHED when the user genuinely navigates to a different site with a real URL
                    interrogationTargetRef.current = null;
                    windowGenRef.current += 1;
                    clearInFlight();
                    setBlockingState(null);
                } else if (activeType === 'INTERROGATION') {
                    if (matchesActiveInterrogationTarget(freshWin)) {
                        return;
                    }
                    // Foreground moved away from the blocked site/app -> cancel its popup & 10s timer immediately
                    interrogationTargetRef.current = null;
                    windowGenRef.current += 1;
                    clearInFlight();
                    setBlockingState(null);
                } else if (blockingStateRef.current !== null) {
                    return;
                }
                if (inFlightSignatureRef.current && !isInFlightStale()) return;
                handleWindowChangeRef.current(freshWin);
            }).catch((err) => {
                console.warn('[Guardian] getActiveWindow() failed during recheck:', err?.message || err);
            });
        };
        recheckForegroundWindowRef.current = recheckForegroundWindow;

        const handleWindowChange = (win: any) => {
            if (!win) {
                consecutiveNullWinRef.current += 1;
                if (consecutiveNullWinRef.current === 5 || consecutiveNullWinRef.current % 30 === 0) {
                    console.warn(`[Guardian] getActiveWindow() returned null (${consecutiveNullWinRef.current} consecutive polls).`);
                }
                const stickyType = blockingStateRef.current?.type;
                clearStaleWindowAndPopup(stickyType !== 'LIMIT_REACHED' && stickyType !== 'SHORTS_REELS_BLOCKED');
                return;
            }
            consecutiveNullWinRef.current = 0;
            if (speechLockedPopupRef.current && !speechLockedPopupRef.current.settled) {
                if (isZenithWindow(win) || isDesktopOrShellWindow(win) || matchesActiveInterrogationTarget(win)) {
                    console.warn('[Guardian] Skipping window change due to speechLock on active locked target.');
                    return;
                }
                console.warn('[Guardian] User switched to another window during speechLock — closing previous locked target.');
                finishSpeechLockedPopup(0);
            }
            if (isDesktopOrShellWindow(win)) {
                const stickyType = blockingStateRef.current?.type;
                clearStaleWindowAndPopup(stickyType !== 'LIMIT_REACHED' && stickyType !== 'SHORTS_REELS_BLOCKED');
                return;
            }
            const title = (win.title || "").toLowerCase();
            const appName = (win.owner?.name || "").toLowerCase();
            const url = (win.url || "").toLowerCase();

            // 0. If Zenith Focus itself is focused, keep active INTERROGATION / LIMIT_REACHED modals open,
            // but clear stale activeWindowRef so enforcement never re-triggers on a closed tab.
            if (isZenithWindow(win)) {
                const currentType = blockingStateRef.current?.type;
                if (isYouTubeModalType(currentType)) {
                    window.electronAPI?.isYouTubeOpen?.().then((stillOpen) => {
                        if (!stillOpen) {
                            youtubeAcknowledgedRef.current = false;
                            clearStaleWindowAndPopup(true);
                        }
                    }).catch(() => {});
                    return;
                }
                const keepSticky = currentType === 'INTERROGATION' || currentType === 'LIMIT_REACHED' || currentType === 'HARD' || currentType === 'SHORTS_REELS_BLOCKED';
                clearStaleWindowAndPopup(!keepSticky);
                return;
            }

            if (!isSameWindowTarget(activeWindowRef.current, win)) {
                windowGenRef.current += 1;
            }
            activeWindowRef.current = win;
            setActiveWindow(win);

            // 0.1 Keep sticky modals until interaction, EXCEPT:
            // - re-evaluate immediately if the user switches to a different YouTube video
            // - immediately dismiss INTERROGATION / LIMIT_REACHED when the user leaves that site/app
            //   (cancels the old site's 10s auto-close timer so it never fires on the new tab!)
            const activeType = blockingStateRef.current?.type;
            if (isStickyModal(activeType)) {
                const isDynamicYouTubeCard =
                    activeType === 'YOUTUBE_DISTRACTION' ||
                    activeType === 'YOUTUBE_USUAL' ||
                    activeType === 'YOUTUBE_UNVERIFIED';
                if (isDynamicYouTubeCard) {
                    const sameTitle = (win.title || '') === youtubeDistractionRawTitleRef.current;
                    const sameUrl = (win.url || '') === youtubeCardUrlRef.current;
                    if (sameTitle && sameUrl) {
                        return;
                    }
                } else if (activeType === 'LIMIT_REACHED' || activeType === 'SHORTS_REELS_BLOCKED') {
                    // Pin LIMIT_REACHED & SHORTS_REELS_BLOCKED across Shorts swipes, title changes, and brief empty URLs
                    const freshHost = getUrlHostname(win.url || '');
                    const targetHost = interrogationTargetRef.current?.host || '';
                    if (
                        activeType === 'SHORTS_REELS_BLOCKED' ||
                        !freshHost ||
                        !targetHost ||
                        matchesActiveInterrogationTarget(win)
                    ) {
                        return;
                    }
                    interrogationTargetRef.current = null;
                    windowGenRef.current += 1;
                    clearInFlight();
                    setBlockingState(null);
                } else if (activeType === 'INTERROGATION') {
                    if (matchesActiveInterrogationTarget(win)) {
                        return;
                    }
                    interrogationTargetRef.current = null;
                    windowGenRef.current += 1;
                    inFlightSignatureRef.current = '';
                    setBlockingState(null);
                } else {
                    return;
                }
            }

            // 1. HARD BLOCK: ZERO TOLERANCE ADULT CONTENT
            if (isAdultContentDetected(`${title} ${appName}`, url)) {
                console.warn("[Guardian] Adult Content Intercepted! Terminating process.");
                endActiveRestImmediately();
                const isBrowserHard = isBrowserApp(win.owner?.name || '');
                if (!isBrowserHard && win.owner?.processId) {
                    window.electronAPI.killProcess(win.owner.processId);
                } else if (isBrowserHard) {
                    window.electronAPI?.closeBrowserTab?.(extractSiteLabel(win.url || '', win.title || ''));
                }
                dailyPenalty('ADULT CONTENT BLOCKED');
                setBlockingState({ type: 'HARD', appName: 'ADULT CONTENT BLOCKED', isBrowser: isBrowserHard });
                return;
            }

            // 1.2 SHORTS & REELS COMPLETE BLOCK (when protection toggle is ON — zero rest, zero AI wait!)
            if (currentState.current.shortContentBlockerEnabled) {
                const sf = getShortFormMatch(win.url || '');
                if (sf.isShortForm) {
                    clearInFlight();
                    console.log(`[Guardian] Shorts/Reels hard block: "${sf.label}" url="${win.url || ''}"`);
                    const sfKey = sf.isYouTube ? 'youtube' : normalizeAppKey(sf.label);
                    armSpeechLockedPopup({
                        key: sfKey,
                        appName: sf.isYouTube ? 'YouTube' : sf.label,
                        processId: win.owner?.processId,
                        isBrowser: true,
                        winUrl: win.url || '',
                        winTitle: win.title || sf.label,
                        redirectHome: false,
                    });
                    focusFallbackIfNoFloatingPopup();
                    interrogationTargetRef.current = {
                        key: sfKey,
                        host: getUrlHostname(win.url || ''),
                        appName: (win.owner?.name || '').toLowerCase(),
                        processId: win.owner?.processId,
                        isBrowser: true,
                    };
                    setBlockingState({
                        type: 'SHORTS_REELS_BLOCKED',
                        appName: sf.label,
                        processId: win.owner?.processId,
                        isBrowser: true,
                        winTitle: win.title || sf.label,
                        winUrl: win.url || '',
                        distractionReason: 'Short-form content is blocked to protect your focus.',
                        isQuotaExhausted: true,
                        canExtend: false,
                    });
                    return;
                }
            }

            // 1.5 Quiet window after closing a distraction popup so the user has time to close the tab
            if (Date.now() < globalDismissCooldownUntilRef.current) {
                const probe = localClassifyDistraction(win.owner?.name || '', win.title || '', win.url || '');
                if (probe.isDistraction) {
                    console.warn(`[Guardian] Skipping "${probe.label || win.owner?.name}" due to cooldown (${globalDismissCooldownUntilRef.current - Date.now()}ms left).`);
                }
                return;
            }

            // 2. Strict Productivity Allowlist (never skip browsers; match desktop by process name, web by hostname)
            const isBrowser = isBrowserApp(win.owner?.name || '');
            const allowlistedDesktop = isAllowlistedDesktopApp(appName);
            const winHost = getUrlHostname(win.url || '');
            const isYouTubeHost =
                winHost === 'youtube.com' ||
                winHost.endsWith('.youtube.com') ||
                winHost === 'youtu.be' ||
                winHost.endsWith('.youtu.be');
            const isYouTube = !allowlistedDesktop && (
                winHost
                    ? isYouTubeHost
                    : !isSearchEnginePage(win.url || '', win.title || '') && title.includes('youtube')
            );
            if (!isYouTube) {
                ytIsDistractionRef.current = false;
                if (
                    blockingStateRef.current?.type === 'YOUTUBE_DISTRACTION' ||
                    blockingStateRef.current?.type === 'YOUTUBE_INSTRUCTION' ||
                    blockingStateRef.current?.type === 'YOUTUBE_USUAL' ||
                    blockingStateRef.current?.type === 'YOUTUBE_UNVERIFIED'
                ) {
                    setBlockingState(null);
                }
                // Only reset YouTube acknowledgement once YouTube is actually closed across all browsers
                if (youtubeAcknowledgedRef.current && Date.now() - lastYouTubeOpenCheckRef.current > 3000) {
                    lastYouTubeOpenCheckRef.current = Date.now();
                    window.electronAPI?.isYouTubeOpen?.().then((stillOpen) => {
                        if (!stillOpen) {
                            youtubeAcknowledgedRef.current = false;
                        }
                    }).catch(() => {});
                }
            }
            const isProductive = !isYouTube && (
                allowlistedDesktop || (isBrowser && isAllowlistedWebHost(url)) || isNewTabBrowserWindow(win)
            );
            if (isProductive) {
                const probe = !isNewTabBrowserWindow(win) ? localClassifyDistraction(win.owner?.name || '', win.title || '', win.url || '') : { isDistraction: false, label: '' };
                if (probe.isDistraction) {
                    console.warn(`[Guardian] Skipping "${probe.label || win.owner?.name}" due to allowlist.`);
                }
                // Keep any active wall-clock rest session running uninterrupted.
                if (lastDistractionKeyRef.current) {
                    delete dismissCooldownUntilRef.current[lastDistractionKeyRef.current];
                    lastDistractionKeyRef.current = '';
                }
                globalDismissCooldownUntilRef.current = 0;
                setIsProductiveYouTube(false);
                setBlockingState(null);
                return;
            }

            const applyDistractionBlock = (
                detectedName: string,
                blockType: BlockingType,
                extra?: { winTitle?: string; distractionReason?: string; objectiveTitle?: string }
            ) => {
                const { key, appLimit, appUsed, remainingQuota, isQuotaExhausted } = getAppQuota(detectedName);
                const now = Date.now();
                const { dailyGoalMet } = currentState.current;

                // Moving to a different distraction clears the previous app's cooldown
                if (lastDistractionKeyRef.current && lastDistractionKeyRef.current !== key) {
                    delete dismissCooldownUntilRef.current[lastDistractionKeyRef.current];
                }
                lastDistractionKeyRef.current = key;

                if (now < (dismissCooldownUntilRef.current[key] || 0)) {
                    console.warn(`[Guardian] Skipping "${detectedName}" due to cooldown (${(dismissCooldownUntilRef.current[key] || 0) - now}ms left).`);
                    return;
                }

                const restLocked = isRestLockedByPomodoroRef.current;
                const focusActiveNow = currentState.current.isFocusSessionActive;
                // Priority 1: Focus Session Active -> strict 3s close, zero rest allowed
                if (focusActiveNow) {
                    console.log(`[Guardian] Priority 1 (Focus Session) blocking "${detectedName}"`);
                    focusFallbackIfNoFloatingPopup();
                    const targetIsBrowser = isBrowserApp(win.owner?.name || '');
                    interrogationTargetRef.current = {
                        key,
                        host: getUrlHostname(win.url || ''),
                        appName: (win.owner?.name || '').toLowerCase(),
                        processId: win.owner?.processId,
                        isBrowser: targetIsBrowser,
                    };
                    setBlockingState({
                        type: blockType,
                        appName: detectedName,
                        processId: win.owner?.processId,
                        isBrowser: targetIsBrowser,
                        winTitle: extra?.winTitle || win.title,
                        winUrl: win.url,
                        distractionReason: extra?.distractionReason,
                        objectiveTitle: extra?.objectiveTitle,
                        remainingQuota,
                        appLimit,
                        appUsed,
                        isQuotaExhausted,
                        dailyGoalMet,
                        isFocusSessionActive: true,
                    });
                    return;
                }
                // Priority 2: Rest Locked by Pomodoro / quota exhausted / lockout -> speak full sentence, close tab, redirect home
                if (restLocked || isQuotaExhausted || (lockedOutAppsRef.current[key] && now < lockedOutAppsRef.current[key])) {
                    console.warn(`[Guardian] Enforcing lock on "${detectedName}" due to ${restLocked ? 'restLocked' : isQuotaExhausted ? 'quotaExhausted' : 'lockout'}.`);
                    const targetIsBrowser = isBrowserApp(win.owner?.name || '');
                    armSpeechLockedPopup({
                        key,
                        appName: detectedName,
                        processId: win.owner?.processId,
                        isBrowser: targetIsBrowser,
                        winUrl: win.url,
                        winTitle: win.title,
                        redirectHome: restLocked,
                    });
                    focusFallbackIfNoFloatingPopup();
                    interrogationTargetRef.current = {
                        key,
                        host: getUrlHostname(win.url || ''),
                        appName: (win.owner?.name || '').toLowerCase(),
                        processId: win.owner?.processId,
                        isBrowser: targetIsBrowser,
                    };
                    setBlockingState({
                        type: restLocked ? 'INTERROGATION' : 'LIMIT_REACHED',
                        appName: detectedName,
                        processId: win.owner?.processId,
                        isBrowser: targetIsBrowser,
                        winTitle: win.title,
                        winUrl: win.url,
                        distractionReason: restLocked
                            ? `Complete at least ${POMODOROS_TO_UNLOCK_REST} Pomodoro session (25m) to unlock rest again.`
                            : undefined,
                        remainingQuota,
                        appLimit,
                        appUsed,
                        isQuotaExhausted: restLocked || isQuotaExhausted,
                        isRestLockedByPomodoro: restLocked,
                        canExtend: false,
                        dailyGoalMet,
                        ...extra
                    });
                    return;
                }

                // While a wall-clock rest session is active, never open another distraction popup —
                // just update the pill label to the newly focused distraction keeping the exact same endAt.
                const isHardBlocked = currentState.current.blockedAppsList.some(b =>
                    b.tier === 'HARD' &&
                    (normalizeAppKey(b.name) === key || b.name.toLowerCase().includes(key) || key.includes(b.name.toLowerCase()))
                );
                if (hasActiveRestSession() && !isHardBlocked && !currentState.current.isFocusSessionActive && !isQuotaExhausted) {
                    if (updateActiveRestLabel(key, detectedName, win)) {
                        console.warn(`[Guardian] Skipping popup for "${detectedName}" due to rest (pill updated).`);
                        return;
                    }
                }
                console.log(`[Guardian] Blocking "${detectedName}" | app="${win.owner?.name || ''}" url="${win.url || ''}" title="${win.title || ''}" focusMode=${currentState.current.isFocusSessionActive}`);

                focusFallbackIfNoFloatingPopup();
                const targetIsBrowser = isBrowserApp(win.owner?.name || '');
                interrogationTargetRef.current = {
                    key,
                    host: getUrlHostname(win.url || ''),
                    appName: (win.owner?.name || '').toLowerCase(),
                    processId: win.owner?.processId,
                    isBrowser: targetIsBrowser,
                };
                setBlockingState(prev => {
                    if (prev && prev.type === blockType && normalizeAppKey(prev.appName) === key) {
                        return prev;
                    }
                    return {
                        type: blockType,
                        appName: detectedName,
                        processId: win.owner?.processId,
                        isBrowser: targetIsBrowser,
                        winTitle: extra?.winTitle || win.title,
                        winUrl: win.url,
                        distractionReason: extra?.distractionReason,
                        objectiveTitle: extra?.objectiveTitle,
                        remainingQuota,
                        appLimit,
                        appUsed,
                        isQuotaExhausted,
                        dailyGoalMet,
                        isFocusSessionActive: currentState.current.isFocusSessionActive
                    };
                });
            };

            // Run instant local distraction classifier synchronously BEFORE checking inFlightSignatureRef
            // so known distractions (Instagram, Pinterest, Facebook, JioHotstar, etc.) NEVER wait on Gemini/oEmbed.
            if (!isYouTube && !(isBrowser && isSearchEnginePage(win.url || '', win.title || ''))) {
                const instant = localClassifyDistraction(win.owner?.name || '', win.title || '', win.url || '');
                if (instant.isDistraction) {
                    clearInFlight();
                    setIsProductiveYouTube(false);
                    const detectedName =
                        instant.label && !(isBrowser && isBrowserApp(instant.label))
                            ? instant.label
                            : isBrowser
                            ? extractSiteLabel(win.url || '', win.title || '')
                            : win.owner?.name || 'Distraction';
                    applyDistractionBlock(detectedName, 'INTERROGATION');
                    return;
                }
            }

            // 3. YouTube Objective-Aware Evaluation (allows productive/educational videos, flags movie reviews, Shorts, entertainment)
            const activeObj = currentState.current.activeObjectiveTitle;
            const signature = `${appName}|${title}|${url}|${isYouTube ? activeObj : ''}`;
            if (signature === inFlightSignatureRef.current && !isInFlightStale()) {
                return;
            }
            if (isInFlightStale()) {
                console.warn('[Guardian] Expiring stale in-flight classification (>4s).');
                clearInFlight();
            }
            inFlightSignatureRef.current = signature;
            inFlightStartedAtRef.current = Date.now();

            const requestGen = windowGenRef.current;

            if (isYouTube) {
                const focusActiveNow = currentState.current.isFocusSessionActive;
                const restRunningNow = hasActiveRestSession() && !focusActiveNow;
                const restLockedNow = isRestLockedByPomodoroRef.current;
                const incomingVideoIdEarly = extractYouTubeVideoId(win.url || '') || '';
                const isShortsUrl = /\/shorts(\/|$|\?)/i.test(win.url || '');

                // Priority 3: Active Rest Timer -> uninterrupted pill, zero duplicate popups
                if (restRunningNow) {
                    clearInFlight();
                    youtubeAcknowledgedRef.current = true;
                    updateActiveRestLabel('youtube', 'YouTube', win, incomingVideoIdEarly);
                    return;
                }

                // Fast-path YouTube /shorts/: NEVER wait on YOUTUBE_INSTRUCTION, oEmbed, or Gemini!
                if (isShortsUrl) {
                    clearInFlight();
                    ytIsDistractionRef.current = true;
                    setIsProductiveYouTube(false);
                    const ytQuota = getAppQuota('YouTube');
                    const shortsTitle = (win.title || '').replace(/\s*-\s*youtube$/i, '').trim() || 'YouTube Shorts';
                    youtubeDistractionRawTitleRef.current = win.title || '';
                    youtubeCardUrlRef.current = win.url || '';

                    // Priority 1: Focus Session Active -> strict 3s close, zero rest allowed
                    if (focusActiveNow) {
                        console.log(`[Guardian] Priority 1 (Focus Session) fast-blocking Shorts: url="${win.url || ''}"`);
                        focusFallbackIfNoFloatingPopup();
                        setBlockingState({
                            type: 'YOUTUBE_DISTRACTION',
                            appName: 'YouTube',
                            processId: win.owner?.processId,
                            isBrowser: true,
                            winTitle: shortsTitle,
                            winUrl: win.url || '',
                            distractionReason: 'YouTube Shorts blocked during active Focus Session.',
                            objectiveTitle: activeObj,
                            remainingQuota: ytQuota.remainingQuota,
                            appLimit: ytQuota.appLimit,
                            appUsed: ytQuota.appUsed,
                            isQuotaExhausted: ytQuota.isQuotaExhausted,
                            dailyGoalMet: currentState.current.dailyGoalMet,
                            isFocusSessionActive: true,
                        });
                        return;
                    }

                    // Priority 2: Rest Locked by Pomodoro / quota exhausted / lockout -> speak full sentence, close tab, redirect home
                    const isLockedOut = Boolean(lockedOutAppsRef.current['youtube'] && Date.now() < lockedOutAppsRef.current['youtube']);
                    if (restLockedNow || ytQuota.isQuotaExhausted || isLockedOut) {
                        console.warn(`[Guardian] Priority 2 fast-locking Shorts (${restLockedNow ? 'restLocked' : ytQuota.isQuotaExhausted ? 'quotaExhausted' : 'lockout'}).`);
                        armSpeechLockedPopup({
                            key: 'youtube',
                            appName: 'YouTube',
                            processId: win.owner?.processId,
                            isBrowser: true,
                            winUrl: win.url || '',
                            winTitle: shortsTitle,
                            redirectHome: restLockedNow,
                        });
                        focusFallbackIfNoFloatingPopup();
                        setBlockingState({
                            type: restLockedNow ? 'YOUTUBE_DISTRACTION' : 'LIMIT_REACHED',
                            appName: 'YouTube',
                            processId: win.owner?.processId,
                            isBrowser: true,
                            winTitle: shortsTitle,
                            winUrl: win.url || '',
                            distractionReason: restLockedNow
                                ? `Complete at least ${POMODOROS_TO_UNLOCK_REST} Pomodoro session (25m) to unlock rest again.`
                                : 'Rest time is complete — get back to focus.',
                            objectiveTitle: activeObj,
                            remainingQuota: ytQuota.remainingQuota,
                            appLimit: ytQuota.appLimit,
                            appUsed: ytQuota.appUsed,
                            isQuotaExhausted: restLockedNow || ytQuota.isQuotaExhausted,
                            isRestLockedByPomodoro: restLockedNow,
                            canExtend: false,
                            dailyGoalMet: currentState.current.dailyGoalMet,
                        });
                        return;
                    }

                    // Priority 4: Normal Idle State -> instant Rest popup (1m-5m)
                    console.log(`[Guardian] Priority 4 (Idle) fast-blocking Shorts: url="${win.url || ''}"`);
                    focusFallbackIfNoFloatingPopup();
                    setBlockingState({
                        type: 'YOUTUBE_DISTRACTION',
                        appName: 'YouTube',
                        processId: win.owner?.processId,
                        isBrowser: true,
                        winTitle: shortsTitle,
                        winUrl: win.url || '',
                        distractionReason: 'YouTube Shorts detected.',
                        objectiveTitle: activeObj,
                        remainingQuota: ytQuota.remainingQuota,
                        appLimit: ytQuota.appLimit,
                        appUsed: ytQuota.appUsed,
                        isQuotaExhausted: ytQuota.isQuotaExhausted,
                        dailyGoalMet: currentState.current.dailyGoalMet,
                        isFocusSessionActive: false,
                    });
                    return;
                }

                // Only show YOUTUBE_INSTRUCTION in Priority 4 (Idle) before acknowledging;
                // never hide Priority 1 (Focus) or Priority 2 (Pomodoro Lock) behind it on video pages!
                if (!youtubeAcknowledgedRef.current && !focusActiveNow && !restLockedNow) {
                    clearInFlight();
                    focusFallbackIfNoFloatingPopup();
                    setBlockingState({
                        type: 'YOUTUBE_INSTRUCTION',
                        appName: 'YouTube',
                        processId: win.owner?.processId,
                        isBrowser: true,
                        winTitle: win.title,
                        objectiveTitle: activeObj
                    });
                    return;
                }

                // Stay quiet on search results, homepage, feeds, and channel pages so users can browse freely.
                // Run usual/unusual pop-ups ONLY once a video page (/watch?v=, /shorts/, youtu.be/) is open.
                if (!isYouTubeVideoUrl(win.url || '')) {
                    inFlightSignatureRef.current = '';
                    ytIsDistractionRef.current = false;
                    setIsProductiveYouTube(false);
                    youtubeDistractionRawTitleRef.current = '';
                    youtubeCardUrlRef.current = '';
                    lastYouTubeVideoRef.current = null;
                    prevYouTubeRawTitleRef.current = '';
                    if (
                        blockingStateRef.current?.type === 'YOUTUBE_USUAL' ||
                        blockingStateRef.current?.type === 'YOUTUBE_DISTRACTION' ||
                        blockingStateRef.current?.type === 'YOUTUBE_UNVERIFIED'
                    ) {
                        setBlockingState(null);
                    }
                    return;
                }

                // YouTube SPA navigation updates the URL (v=NEW_ID) BEFORE the tab <title>.
                // Dismiss the previous video's modal immediately on videoId change and resolve the
                // authoritative title via oEmbed so Video A's title never flashes for Video B.
                const incomingVideoId = incomingVideoIdEarly;
                const incomingRawTitle = (win.title || '').trim();
                const prevVideo = lastYouTubeVideoRef.current;
                const videoIdChanged = Boolean(incomingVideoId && prevVideo?.videoId && prevVideo.videoId !== incomingVideoId);
                if (videoIdChanged) {
                    prevYouTubeRawTitleRef.current = prevVideo!.rawTitle;
                    lastYouTubeVideoRef.current = { videoId: incomingVideoId, rawTitle: '' };
                    ytIsDistractionRef.current = false;
                    setIsProductiveYouTube(false);
                    youtubeDistractionRawTitleRef.current = '';
                    youtubeCardUrlRef.current = '';
                    if (
                        blockingStateRef.current?.type === 'YOUTUBE_USUAL' ||
                        blockingStateRef.current?.type === 'YOUTUBE_DISTRACTION' ||
                        blockingStateRef.current?.type === 'YOUTUBE_UNVERIFIED'
                    ) {
                        setBlockingState(null);
                    }
                } else if (incomingVideoId && !prevVideo) {
                    lastYouTubeVideoRef.current = { videoId: incomingVideoId, rawTitle: incomingRawTitle };
                }

                const strippedIncoming = incomingRawTitle.replace(/\s*-\s*youtube$/i, '').trim();
                const isGenericTitle = !strippedIncoming || /^youtube$/i.test(strippedIncoming);
                const isStalePrevTitle = Boolean(
                    incomingVideoId &&
                    prevYouTubeRawTitleRef.current &&
                    incomingRawTitle === prevYouTubeRawTitleRef.current
                );
                if (incomingVideoId && !isStalePrevTitle && !isGenericTitle) {
                    prevYouTubeRawTitleRef.current = '';
                    lastYouTubeVideoRef.current = { videoId: incomingVideoId, rawTitle: incomingRawTitle };
                }

                const runYouTubeClassification = async () => {
                    let effectiveTitle = win.title || '';
                    let effectiveAuthor: string | undefined;
                    if (incomingVideoId && (videoIdChanged || isStalePrevTitle || isGenericTitle)) {
                        const oembed = await fetchYouTubeOEmbedTitle(incomingVideoId);
                        if (windowGenRef.current !== requestGen || inFlightSignatureRef.current !== signature) {
                            return null;
                        }
                        if (oembed?.title) {
                            effectiveTitle = oembed.title;
                            effectiveAuthor = oembed.authorName;
                        } else if (isStalePrevTitle || isGenericTitle) {
                            // oEmbed unavailable AND tab title is still stale/blank -> wait for next poll
                            return null;
                        }
                    }
                    return classifyYouTubeVideo(effectiveTitle, activeObj, win.url || '', effectiveAuthor);
                };

                runYouTubeClassification()
                    .then(async (ytResult) => {
                        if (inFlightSignatureRef.current !== signature || windowGenRef.current !== requestGen) {
                            return;
                        }
                        if (!ytResult) {
                            inFlightSignatureRef.current = '';
                            return;
                        }
                        if (!(await isStillActiveTarget(win, requestGen))) {
                            if (inFlightSignatureRef.current === signature) {
                                inFlightSignatureRef.current = '';
                            }
                            return;
                        }
                        inFlightSignatureRef.current = '';

                        const currentModal = blockingStateRef.current?.type;
                        if (
                            isStickyModal(currentModal) &&
                            currentModal !== 'YOUTUBE_DISTRACTION' &&
                            currentModal !== 'YOUTUBE_USUAL' &&
                            currentModal !== 'YOUTUBE_UNVERIFIED'
                        ) {
                            return;
                        }

                        // Guard against racing in-flight classifications after a rest session started
                        if (hasActiveRestSession() && !currentState.current.isFocusSessionActive) {
                            updateActiveRestLabel('youtube', 'YouTube', win, incomingVideoId);
                            return;
                        }

                        if (!ytResult.isDistraction) {
                            ytIsDistractionRef.current = false;
                            if (ytResult.verdict === 'NEUTRAL') {
                                setIsProductiveYouTube(false);
                                setBlockingState(null);
                                return;
                            }
                            if (ytResult.verdict === 'UNVERIFIED') {
                                setIsProductiveYouTube(false);
                                youtubeDistractionRawTitleRef.current = win.title || '';
                                youtubeCardUrlRef.current = win.url || '';
                                focusFallbackIfNoFloatingPopup();
                                setBlockingState({
                                    type: 'YOUTUBE_UNVERIFIED',
                                    appName: 'YouTube',
                                    processId: win.owner?.processId,
                                    isBrowser: true,
                                    winTitle: ytResult.cleanTitle,
                                    winUrl: win.url || ytResult.url,
                                    distractionReason: ytResult.reason,
                                    objectiveTitle: activeObj,
                                    remainingQuota: getAppQuota('YouTube').remainingQuota,
                                    isQuotaExhausted: getAppQuota('YouTube').isQuotaExhausted,
                                    dailyGoalMet: currentState.current.dailyGoalMet
                                });
                                return;
                            }
                            setIsProductiveYouTube(true);

                            const videoKey = getYouTubeVideoKey(win.url || '', ytResult.cleanTitle);
                            const activeUsual = usualYouTubeGrantRef.current;
                            if (activeUsual && Date.now() < activeUsual.until && activeUsual.signature === videoKey) {
                                setBlockingState(null);
                                setYoutubeConfirmation({
                                    title: ytResult.cleanTitle,
                                    reason: ytResult.reason,
                                    timestamp: Date.now()
                                });
                                return;
                            }

                            pendingUsualVideoKeyRef.current = videoKey;
                            youtubeDistractionRawTitleRef.current = win.title || '';
                            youtubeCardUrlRef.current = win.url || '';
                            focusFallbackIfNoFloatingPopup();
                            setBlockingState({
                                type: 'YOUTUBE_USUAL',
                                appName: 'YouTube',
                                processId: win.owner?.processId,
                                isBrowser: true,
                                winTitle: ytResult.cleanTitle,
                                winUrl: win.url || ytResult.url,
                                distractionReason: ytResult.reason,
                                objectiveTitle: activeObj
                            });
                            return;
                        }
                        ytIsDistractionRef.current = true;
                        setIsProductiveYouTube(false);
                        const grace = youtubeGraceRef.current;
                        if (grace && Date.now() < grace.until && grace.title === ytResult.cleanTitle) {
                            setBlockingState(null);
                            return;
                        }
                        const ytQuota = getAppQuota('YouTube');
                        const restLockedYt = isRestLockedByPomodoroRef.current;
                        const focusActiveYt = currentState.current.isFocusSessionActive;
                        const isLockedOut = Boolean(lockedOutAppsRef.current['youtube'] && Date.now() < lockedOutAppsRef.current['youtube']);
                        if (!focusActiveYt && (restLockedYt || ytQuota.isQuotaExhausted || isLockedOut)) {
                            armSpeechLockedPopup({
                                key: 'youtube',
                                appName: 'YouTube',
                                processId: win.owner?.processId,
                                isBrowser: true,
                                winUrl: win.url || ytResult.url,
                                winTitle: ytResult.cleanTitle,
                                redirectHome: restLockedYt,
                            });
                            focusFallbackIfNoFloatingPopup();
                            setBlockingState({
                                type: restLockedYt ? 'YOUTUBE_DISTRACTION' : 'LIMIT_REACHED',
                                appName: 'YouTube',
                                isBrowser: true,
                                winTitle: ytResult.cleanTitle,
                                winUrl: win.url || ytResult.url,
                                distractionReason: restLockedYt
                                    ? `Complete at least ${POMODOROS_TO_UNLOCK_REST} Pomodoro session (25m) to unlock rest again.`
                                    : 'Rest time is complete — get back to focus.',
                                objectiveTitle: activeObj,
                                remainingQuota: ytQuota.remainingQuota,
                                appLimit: ytQuota.appLimit,
                                appUsed: ytQuota.appUsed,
                                isQuotaExhausted: restLockedYt || ytQuota.isQuotaExhausted,
                                isRestLockedByPomodoro: restLockedYt,
                                canExtend: false,
                                dailyGoalMet: currentState.current.dailyGoalMet
                            });
                            return;
                        }
                        youtubeDistractionRawTitleRef.current = win.title || '';
                        youtubeCardUrlRef.current = win.url || '';
                        focusFallbackIfNoFloatingPopup();
                        setBlockingState({
                            type: 'YOUTUBE_DISTRACTION',
                            appName: 'YouTube',
                            processId: win.owner?.processId,
                            isBrowser: true,
                            winTitle: ytResult.cleanTitle,
                            winUrl: win.url || ytResult.url,
                            distractionReason: ytResult.reason,
                            objectiveTitle: activeObj,
                            remainingQuota: ytQuota.remainingQuota,
                            appLimit: ytQuota.appLimit,
                            appUsed: ytQuota.appUsed,
                            isQuotaExhausted: ytQuota.isQuotaExhausted,
                            dailyGoalMet: currentState.current.dailyGoalMet,
                            isFocusSessionActive: currentState.current.isFocusSessionActive
                        });
                    })
                    .catch(() => {
                        if (inFlightSignatureRef.current === signature) {
                            inFlightSignatureRef.current = '';
                        }
                    });
                return;
            }

            setIsProductiveYouTube(false);

            // Never trigger generic site blockers on search-engine result pages
            if (isBrowser && isSearchEnginePage(win.url || '', win.title || '')) {
                inFlightSignatureRef.current = '';
                setBlockingState(null);
                return;
            }

            // 4. Gemini fallback for unknown sites/clones (instant local check already ran above)
            classifyWindowDistraction(win.owner?.name || '', win.title || '', win.url || '')
                .then(async (classification) => {
                    // Ignore stale responses if the user already closed/navigated away from this tab
                    if (inFlightSignatureRef.current !== signature || windowGenRef.current !== requestGen) {
                        return;
                    }
                    if (!(await isStillActiveTarget(win, requestGen))) {
                        if (inFlightSignatureRef.current === signature) {
                            inFlightSignatureRef.current = '';
                        }
                        return;
                    }
                    inFlightSignatureRef.current = '';

                    if (isStickyModal(blockingStateRef.current?.type)) {
                        return;
                    }

                    if (!classification.isDistraction) {
                        setBlockingState(null);
                        return;
                    }

                    const detectedName =
                        classification.label && !(isBrowser && isBrowserApp(classification.label))
                            ? classification.label
                            : isBrowser
                            ? extractSiteLabel(win.url || '', win.title || '')
                            : win.owner?.name || 'Distraction';
                    applyDistractionBlock(detectedName, 'INTERROGATION');
                })
                .catch(() => {
                    if (inFlightSignatureRef.current === signature) {
                        inFlightSignatureRef.current = '';
                    }
                });
        };

        handleWindowChangeRef.current = handleWindowChange;
        const unsubscribe = window.electronAPI.onWindowChanged(handleWindowChange);
        window.electronAPI.getActiveWindow().then(handleWindowChange);

        // Single uninterrupted wall-clock rest countdown — keeps ticking until 0:00
        // regardless of tab close, app switch, New Tab, Zenith Focus, Shorts swipes, or idle reminder.
        const isTransientFocusGap = (w: any): boolean => {
            if (!w) return false;
            const rawTitle = (w.title || '').trim().toLowerCase();
            const rawUrl = (w.url || '').trim();
            return isBrowserApp(w.owner?.name || '') && !rawUrl && (rawTitle === 'loading...' || rawTitle === 'loading');
        };

        const showLimitReachedForGrant = (grant: ActiveRestSession, key: string, targetWin: any) => {
            const now = Date.now();
            const expiredQuota = getAppQuota(grant.appName);
            const restStateNow = ensureTodayGlobalRestState();
            const usedExtensions = restStateNow.extensionsUsed;
            const hitExtensionCap = usedExtensions >= MAX_REST_EXTENSIONS;
            const canExtend =
                !expiredQuota.isQuotaExhausted &&
                !hitExtensionCap &&
                !restStateNow.lockedUntilPomodoro &&
                !currentState.current.isFocusSessionActive;
            const targetIsBrowser = Boolean(grant.isBrowser || isBrowserApp(targetWin?.owner?.name || ''));
            focusFallbackIfNoFloatingPopup();

            interrogationTargetRef.current = {
                key,
                host: grant.host || getUrlHostname(targetWin?.url || '') || (key === 'youtube' ? 'youtube.com' : ''),
                appName: (targetWin?.owner?.name || grant.appName || '').toLowerCase(),
                processId: grant.processId || targetWin?.owner?.processId,
                isBrowser: targetIsBrowser,
            };

            if (!canExtend) {
                // Persist strict global Pomodoro lock after Rest + 1 extension (or exhausted pool).
                // Wait for full spoken notice to finish before closing the distracting tab & returning to Focus Timer!
                if (hitExtensionCap) {
                    setRestLockedByPomodoro(true);
                }
                lockedOutAppsRef.current[key] = now + LOCKOUT_DURATION_MS;
                pendingExpiredRef.current = null;
                armSpeechLockedPopup({
                    key,
                    appName: grant.appName,
                    processId: grant.processId || targetWin?.owner?.processId,
                    isBrowser: targetIsBrowser,
                    winUrl: targetWin?.url || (grant.host ? `https://${grant.host}` : undefined),
                    winTitle: targetWin?.title,
                    redirectHome: isRestLockedByPomodoroRef.current,
                });
            } else {
                pendingExpiredRef.current = {
                    key,
                    appName: grant.appName,
                    processId: grant.processId || targetWin?.owner?.processId,
                    isBrowser: targetIsBrowser
                };
            }

            const lockedNow = isRestLockedByPomodoroRef.current;
            const nextLimitState = {
                type: 'LIMIT_REACHED' as BlockingType,
                appName: grant.appName,
                processId: grant.processId || targetWin?.owner?.processId,
                isBrowser: targetIsBrowser,
                winTitle: targetWin?.title,
                winUrl: targetWin?.url,
                distractionReason: lockedNow
                    ? 'Rest time is over. You can rest after completing a 25-minute Pomodoro session.'
                    : 'Your rest time is over. Acknowledge and get back to focus.',
                objectiveTitle: currentState.current.activeObjectiveTitle,
                remainingQuota: expiredQuota.remainingQuota,
                appLimit: expiredQuota.appLimit,
                appUsed: expiredQuota.appUsed,
                isQuotaExhausted: lockedNow || expiredQuota.isQuotaExhausted,
                isRestLockedByPomodoro: lockedNow,
                canExtend,
                dailyGoalMet: currentState.current.dailyGoalMet,
                isFocusSessionActive: currentState.current.isFocusSessionActive
            };
            // Synchronously update blockingStateRef BEFORE setBlockingState so 1s polls / window-changed
            // events can NEVER overwrite LIMIT_REACHED with YOUTUBE_DISTRACTION before React commits!
            blockingStateRef.current = nextLimitState;
            setBlockingState(nextLimitState);
        };

        const grantTimerInterval = setInterval(() => {
            const session = activeRestRef.current;
            if (!session) {
                setActiveEmergencyGrant(null);
                return;
            }

            const now = Date.now();
            const remainingSeconds = Math.max(0, Math.ceil((session.endAt - now) / 1000));
            const deltaSec = Math.min(2, Math.max(0, (now - session.lastTickAt) / 1000));
            session.lastTickAt = now;

            const billableLeft = Math.max(0, session.totalSeconds - (session.committedSeconds + session.uncommittedSeconds));
            session.uncommittedSeconds += Math.min(deltaSec, billableLeft);
            commitRestUsage(session, false);

            const maxPoolSeconds = SHARED_DISTRACTION_LIMIT_MINUTES * 60;
            const remainingInPool = Math.max(0, maxPoolSeconds - (sharedPoolUsedSecondsRef.current + session.uncommittedSeconds));

            if (remainingSeconds <= 0 || remainingInPool <= 0) {
                const finished: ActiveRestSession = { ...session };
                // Ensure total billed never exceeds totalSeconds
                finished.uncommittedSeconds = Math.max(0, Math.min(finished.totalSeconds - finished.committedSeconds, finished.uncommittedSeconds + (remainingSeconds <= 0 ? (finished.totalSeconds - (finished.committedSeconds + finished.uncommittedSeconds)) : 0)));
                commitRestUsage(finished, true);
                activeRestRef.current = null;
                clearCooldownsForKey(finished.key);
                setRewardAllowList([]);
                setActiveEmergencyGrant(null);

                // Show expiry popup IMMEDIATELY — never block/delay on getActiveWindow() or PowerShell!
                showLimitReachedForGrant(finished, finished.key, activeWindowRef.current);
                return;
            }

            setActiveEmergencyGrant({
                appName: session.appName,
                remainingSeconds: Math.min(remainingSeconds, Math.ceil(remainingInPool))
            });
        }, 1000);

        const handleVisibilityChange = () => {
            if (document.hidden) flushActiveRest(false);
        };
        const handleBeforeUnload = () => {
            flushActiveRest(true);
        };
        // Re-check immediately whenever Zenith Focus loses focus (never touches activeRestRef)
        const handleWindowBlur = () => {
            inFlightSignatureRef.current = '';
            window.electronAPI?.getActiveWindow?.().then((win) => {
                if (win) handleWindowChangeRef.current(win);
            }).catch(() => {});
        };
        // Always query the fresh OS foreground window (never reuse stale activeWindowRef.current).
        const enforcementInterval = setInterval(() => {
            if (Date.now() < globalDismissCooldownUntilRef.current) return;
            recheckForegroundWindow();
        }, 1000);

        document.addEventListener('visibilitychange', handleVisibilityChange);
        window.addEventListener('beforeunload', handleBeforeUnload);
        window.addEventListener('pagehide', handleBeforeUnload);
        window.addEventListener('blur', handleWindowBlur);

        return () => {
            flushActiveRest(true);
            document.removeEventListener('visibilitychange', handleVisibilityChange);
            window.removeEventListener('beforeunload', handleBeforeUnload);
            window.removeEventListener('pagehide', handleBeforeUnload);
            window.removeEventListener('blur', handleWindowBlur);
            if (enforcementRetryTimerRef.current) {
                clearTimeout(enforcementRetryTimerRef.current);
                enforcementRetryTimerRef.current = null;
            }
            clearInterval(enforcementInterval);
            if (unsubscribe) unsubscribe();
            clearInterval(grantTimerInterval);
        };
    }, []);

    const handleIgnore = (fromAutoTimeout: boolean = false) => {
        const isAutoTimeout = fromAutoTimeout === true;
        clearSpeechLock();
        const current = blockingStateRef.current;
        if (!current) return;
        blockingStateRef.current = null;
        const now = Date.now();
        windowGenRef.current += 1;
        inFlightSignatureRef.current = '';
        if (!hasActiveRestSession()) {
            ytIsDistractionRef.current = false;
        }
        youtubeDistractionRawTitleRef.current = '';
        youtubeCardUrlRef.current = '';
        const savedTarget = interrogationTargetRef.current;
        interrogationTargetRef.current = null;

        const activeWin = activeWindowRef.current;
        // Clear cached window immediately so a closing tab/app can never re-trigger from stale state
        activeWindowRef.current = null;
        setActiveWindow(null);

        globalDismissCooldownUntilRef.current = now + DISMISS_COOLDOWN_MS;
        if (current?.appName) {
            const key = normalizeAppKey(current.appName);
            dismissCooldownUntilRef.current[key] = now + DISMISS_COOLDOWN_MS;
            lastDistractionKeyRef.current = key;
        }
        setBlockingState(null);

        const isYouTubeBlock =
            current?.type === 'YOUTUBE_DISTRACTION' ||
            current?.type === 'YOUTUBE_UNVERIFIED' ||
            (current?.type === 'LIMIT_REACHED' && normalizeAppKey(current?.appName || '') === 'youtube');
        const targetIsBrowser =
            Boolean(current?.isBrowser) ||
            Boolean(savedTarget?.isBrowser) ||
            isYouTubeBlock ||
            Boolean(current?.winUrl) ||
            isBrowserApp(activeWin?.owner?.name || '') ||
            Boolean(activeWin?.url && /^https?:\/\//i.test(activeWin.url));

        const closedPending = Boolean(
            isAutoTimeout && current?.type === 'LIMIT_REACHED' && closePendingExpired()
        );
        if (!closedPending && isAutoTimeout) {
            pendingExpiredRef.current = null;
            // Only auto-timeout closes the single distracting tab; NEVER kill a browser process
            if (isYouTubeBlock) {
                window.electronAPI?.closeYouTubeTab?.();
            } else if (current?.type === 'INTERROGATION' || current?.type === 'LIMIT_REACHED') {
                closeDistractionTarget(
                    current.appName,
                    current.processId || savedTarget?.processId || activeWin?.owner?.processId,
                    targetIsBrowser,
                    !targetIsBrowser,
                    current.winUrl || (savedTarget?.host ? `https://${savedTarget.host}` : activeWin?.url),
                    current.winTitle || activeWin?.title
                );
            }
        } else if (!isAutoTimeout) {
            pendingExpiredRef.current = null;
            // User clicked "Return to Focus": bring Zenith Focus to front cleanly, NEVER kill the browser!
            window.electronAPI?.focusApp?.();
        }

        if (isAutoTimeout) {
            focusFallbackIfNoFloatingPopup();
        }

        // Re-verify against the real OS foreground window after the close grace.
        if (enforcementRetryTimerRef.current) {
            clearTimeout(enforcementRetryTimerRef.current);
        }
        enforcementRetryTimerRef.current = setTimeout(() => {
            enforcementRetryTimerRef.current = null;
            if (blockingStateRef.current === null) {
                recheckForegroundWindowRef.current();
            }
        }, DISMISS_COOLDOWN_MS + 300);
    };

    const acknowledgeYouTube = () => {
        youtubeAcknowledgedRef.current = true;
        windowGenRef.current += 1;
        inFlightSignatureRef.current = '';
        setBlockingState(null);
        window.electronAPI?.getActiveWindow?.().then((freshWin) => {
            if (freshWin) handleWindowChangeRef.current(freshWin);
        }).catch(() => {});
    };

    return { 
        blockingState, 
        setBlockingState, 
        handleIgnore, 
        acknowledgeYouTube,
        grantAccess, 
        rewardAllowList, 
        temporaryAllowList: rewardAllowList, 
        activeWindow,
        hasCompletedAllObjectives,
        activeEmergencyGrant,
        isProductiveYouTube,
        youtubeConfirmation,
        isRestLockedByPomodoro,
        unlockRestAfterPomodoro,
        handleSpeechLockedComplete
    };
};
