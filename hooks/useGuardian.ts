import { useState, useEffect, useRef } from 'react';
import { BLOCKED_TITLES, BLOCKED_PROCESSES, isAdultContentDetected } from '../constants';
import { UserStats, BlockedApp } from '../types';
import { BlockingType } from '../components/BlockingOverlay';
import { speakZeincy } from '../utils/cohere';

const PRODUCTIVITY_ALLOWLIST = [
    'code', 'visual studio', 'sublime', 'vim', 'intellij', 'webstorm', 'pycharm', 'eclipse',
    'terminal', 'powershell', 'cmd', 'bash', 'git', 'zenith focus', 'word', 'excel', 'powerpoint',
    'notion', 'obsidian', 'figma', 'docs', 'sheets', 'slides', 'stackoverflow', 'github',
    'cohere', 'chatgpt', 'claude', 'anthropic', 'calculator', 'calendar', 'slack', 'teams', 'zoom', 'antigravity'
];

const AUTOMATIC_DISTRACTIONS = [
    // Social Media
    'facebook', 'instagram', 'twitter', 'x.com', 'tiktok', 'linkedin', 'snapchat', 'pinterest', 'threads',
    // Streaming & Video
    'youtube', 'netflix', 'primevideo', 'hulu', 'twitch', 'disney', 'hbo', 'hotstar', 'vimeo', 'dailymotion', 'spotify', 'soundcloud', 'anime',
    // Gaming
    'steam', 'epic games', 'roblox', 'minecraft', 'genshin', 'league of legends', 'blizzard', 'battlenet', 'discord', 'chess', 'poker',
    // Feeds & Entertainment
    'reddit', 'buzzfeed', 'tmz', 'amazon', 'ebay', 'shopping', '9gag'
];

const normalizeAppKey = (str: string): string => {
    const lower = (str || '').toLowerCase();
    const apps = ['instagram', 'facebook', 'youtube', 'pinterest', 'twitter', 'tiktok', 'reddit', 'netflix', 'discord', 'steam'];
    for (const a of apps) {
        if (lower.includes(a)) return a;
    }
    return lower.trim();
};

interface ActiveGrant {
    appName: string;
    expiry: number;
    nextCheckIn: number;
    reason: string;
    checkInCount: number;
    processId?: number;
    warnedAtExpiry?: boolean;
}

export const useGuardian = (
    isActive: boolean,
    dailyGoalMet: boolean,
    blockedAppsList: BlockedApp[],
    userStats: UserStats,
    dailyPenalty: (appName: string) => void,
    onGrantAccess?: (appName: string, minutes?: number) => void
) => {
    const [blockingState, setBlockingState] = useState<{ 
        type: BlockingType; 
        appName: string; 
        processId?: number; 
        winTitle?: string; 
        remainingQuota?: number;
        appLimit?: number;
        appUsed?: number;
        isQuotaExhausted?: boolean;
        dailyGoalMet?: boolean;
    } | null>(null);
    const [activeWindow, setActiveWindow] = useState<any>(null);
    const [rewardAllowList, setRewardAllowList] = useState<{ appName: string; expiry: number }[]>([]);
    const [activeEmergencyGrant, setActiveEmergencyGrant] = useState<{ appName: string; remainingSeconds: number } | null>(null);

    const blockingStateRef = useRef<typeof blockingState>(null);
    const activeGrantsRef = useRef<{ [key: string]: ActiveGrant }>({});
    const lockedOutAppsRef = useRef<{ [key: string]: number }>({});

    // Accurately compute objectives status
    const pendingObjectives = userStats.tasks?.filter(t => !t.completed && t.title !== 'Primary Directive' && t.category !== 'mission') || [];
    const completedObjectives = userStats.tasks?.filter(t => t.completed && t.title !== 'Primary Directive' && t.category !== 'mission') || [];
    const hasCompletedAllObjectives = completedObjectives.length > 0 && pendingObjectives.length === 0;

    const currentState = useRef({
        isActive,
        dailyGoalMet,
        blockedAppsList,
        pendingObjectivesCount: pendingObjectives.length,
        completedObjectivesCount: completedObjectives.length,
        hasCompletedAllObjectives,
        rewardAllowList
    });

    useEffect(() => {
        blockingStateRef.current = blockingState;
    }, [blockingState]);

    useEffect(() => {
        currentState.current = {
            isActive,
            dailyGoalMet,
            blockedAppsList,
            pendingObjectivesCount: pendingObjectives.length,
            completedObjectivesCount: completedObjectives.length,
            hasCompletedAllObjectives,
            rewardAllowList
        };
    }, [isActive, dailyGoalMet, blockedAppsList, pendingObjectives.length, completedObjectives.length, hasCompletedAllObjectives, rewardAllowList]);

    const grantAccess = (appName: string, minutes: number = 5, reason: string = '', processId?: number) => {
        const now = Date.now();
        // Support flexible emergency duration (e.g. 2 minutes or 5 minutes)
        const durationMins = Math.max(1, Math.min(15, minutes || 5));
        const expiry = now + durationMins * 60 * 1000;
        const key = normalizeAppKey(appName);

        activeGrantsRef.current[key] = {
            appName,
            expiry,
            nextCheckIn: now + durationMins * 60 * 1000,
            reason: reason || 'Approved emergency task',
            checkInCount: 0,
            processId: processId || activeWindow?.owner?.processId,
            warnedAtExpiry: false
        };

        // Remove from lockout
        delete lockedOutAppsRef.current[key];

        setRewardAllowList(prev => [
            ...prev.filter(r => normalizeAppKey(r.appName) !== key),
            { appName, expiry }
        ]);
        setBlockingState(null);

        // Deduct durationMins from daily quota for this app
        if (onGrantAccess) onGrantAccess(appName, durationMins);
    };

    useEffect(() => {
        if (!window.electronAPI?.onWindowChanged) return;

        const handleWindowChange = (win: any) => {
            if (!win) return;

            setActiveWindow(win);
            const title = (win.title || "").toLowerCase();
            const appName = (win.owner?.name || "").toLowerCase();
            const url = (win.url || "").toLowerCase();
            const fullTargetString = `${title} ${appName} ${url}`;

            // 0. If Zenith Focus itself is focused, do not dismiss an active interrogation!
            const isZenithApp = fullTargetString.includes('zenith focus') || appName.includes('electron') || title.includes('zenith');
            if (isZenithApp) {
                return;
            }

            // 0.1 If an AI interrogation is currently active on screen, keep it until user interacts
            if (blockingStateRef.current?.type === 'INTERROGATION') {
                return;
            }

            // 1. HARD BLOCK: ZERO TOLERANCE ADULT CONTENT
            if (isAdultContentDetected(`${title} ${appName}`, url)) {
                console.warn("[Guardian] Adult Content Intercepted! Terminating process.");
                if (win.owner?.processId) window.electronAPI.killProcess(win.owner.processId);
                dailyPenalty('ADULT CONTENT BLOCKED');
                setBlockingState({ type: 'HARD', appName: 'ADULT CONTENT BLOCKED' });
                return;
            }

            // 2. Productivity Allowlist Check
            const isProductive = PRODUCTIVITY_ALLOWLIST.some(p => fullTargetString.includes(p));
            if (isProductive) {
                setBlockingState(null);
                return;
            }

            // 3. Automatic Distraction Detection
            const matchedDistraction = AUTOMATIC_DISTRACTIONS.find(d => fullTargetString.includes(d)) ||
                BLOCKED_TITLES.find(t => fullTargetString.includes(t)) ||
                BLOCKED_PROCESSES.find(p => appName.includes(p));

            if (matchedDistraction) {
                const detectedName = matchedDistraction.charAt(0).toUpperCase() + matchedDistraction.slice(1);
                const key = normalizeAppKey(matchedDistraction);
                const now = Date.now();
                const { blockedAppsList, dailyGoalMet } = currentState.current;

                // Lookup app quota configuration
                const matchedConfig = blockedAppsList.find(b => 
                    normalizeAppKey(b.name) === key || 
                    b.name.toLowerCase().includes(key) ||
                    key.includes(b.name.toLowerCase())
                );
                const appLimit = matchedConfig?.limit ?? 30;
                const appUsed = matchedConfig?.used ?? 0;
                const remainingQuota = Math.max(0, appLimit - appUsed);
                const isQuotaExhausted = Boolean(matchedConfig && remainingQuota < 2 && appLimit > 0);

                // A. Check if app is in ACTIVE LOCKOUT (timer expired)
                if (lockedOutAppsRef.current[key] && now < lockedOutAppsRef.current[key]) {
                    if (window.electronAPI?.focusApp) {
                        window.electronAPI.focusApp();
                    }
                    setBlockingState({
                        type: 'LIMIT_REACHED',
                        appName: detectedName,
                        dailyGoalMet
                    });
                    return;
                }

                // B. Check if app has an Active Grant with remaining time
                const activeGrant = activeGrantsRef.current[key];
                if (activeGrant && now < activeGrant.expiry) {
                    setBlockingState(null);
                    return;
                }

                // C. Distraction detected and no active grant -> Interrogate!
                if (window.electronAPI?.focusApp) {
                    window.electronAPI.focusApp();
                }

                setBlockingState(prev => {
                    // If already interrogating this app, keep state
                    if (prev && prev.type === 'INTERROGATION' && normalizeAppKey(prev.appName) === key) {
                        return prev;
                    }
                    return {
                        type: 'INTERROGATION',
                        appName: detectedName,
                        processId: win.owner?.processId,
                        winTitle: win.title,
                        remainingQuota,
                        appLimit,
                        appUsed,
                        isQuotaExhausted,
                        dailyGoalMet
                    };
                });
            } else {
                setBlockingState(null);
            }
        };

        const unsubscribe = window.electronAPI.onWindowChanged(handleWindowChange);
        window.electronAPI.getActiveWindow().then(handleWindowChange);

        // Window polling interval (1.5s)
        const checkInterval = setInterval(() => {
            window.electronAPI.getActiveWindow().then(handleWindowChange);
        }, 1500);

        // Live 1-second countdown monitor for active 5-minute emergency grants
        const grantTimerInterval = setInterval(() => {
            const now = Date.now();
            let currentActive: { appName: string; remainingSeconds: number } | null = null;

            Object.keys(activeGrantsRef.current).forEach(key => {
                const grant = activeGrantsRef.current[key];
                if (grant) {
                    const remainingMs = grant.expiry - now;
                    if (remainingMs > 0) {
                        currentActive = {
                            appName: grant.appName,
                            remainingSeconds: Math.ceil(remainingMs / 1000)
                        };
                    } else if (!grant.warnedAtExpiry) {
                        grant.warnedAtExpiry = true;
                        delete activeGrantsRef.current[key];
                        // Lock app out for 3 minutes so it cannot be immediately accessed
                        lockedOutAppsRef.current[key] = now + 180000;

                        // 1. Terminate/close distracting process if native app
                        if (grant.processId && window.electronAPI?.killProcess) {
                            window.electronAPI.killProcess(grant.processId);
                        }
                        // 2. Bring Zenith Focus to foreground
                        if (window.electronAPI?.focusApp) {
                            window.electronAPI.focusApp();
                        }
                        // 3. Zeincy voice announcement
                        speakZeincy(`Five minutes expired. Your emergency clearance for ${grant.appName} is terminated. Step away from the distraction and refocus immediately.`);

                        // 5. Trigger LIMIT_REACHED screen
                        setBlockingState({
                            type: 'LIMIT_REACHED',
                            appName: grant.appName
                        });
                    }
                }
            });

            setActiveEmergencyGrant(currentActive);
        }, 1000);

        return () => {
            if (unsubscribe) unsubscribe();
            clearInterval(checkInterval);
            clearInterval(grantTimerInterval);
        };
    }, []);

    const handleIgnore = () => {
        setBlockingState(null);
    };

    return { 
        blockingState, 
        setBlockingState, 
        handleIgnore, 
        grantAccess, 
        rewardAllowList, 
        temporaryAllowList: rewardAllowList, 
        activeWindow,
        hasCompletedAllObjectives,
        activeEmergencyGrant
    };
};
