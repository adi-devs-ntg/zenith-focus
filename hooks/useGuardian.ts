import { useState, useEffect, useRef } from 'react';
import { SHARED_DISTRACTION_LIMIT_MINUTES, isAdultContentDetected } from '../constants';
import { UserStats, BlockedApp } from '../types';
import { BlockingType } from '../components/BlockingOverlay';
import { classifyWindowDistraction, classifyYouTubeVideo, extractSiteLabel, extractYouTubeVideoId, fetchYouTubeOEmbedTitle, getUrlHostname, isBrowserApp, isSearchEnginePage, isYouTubeVideoUrl, localClassifyDistraction, markYouTubeVideoAsUsual } from '../utils/gemini';
import { getFinishedObjectives, getPendingObjectives } from '../utils/objectives';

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

const AWAY_GRACE_MS = 4000;

interface ActiveGrant {
    appName: string;
    durationMinutes: number;
    budgetSeconds: number;
    elapsedSeconds: number;
    uncommittedSeconds: number;
    lastTickAt: number;
    awaySince: number | null;
    reason: string;
    processId?: number;
    isBrowser?: boolean;
    warnedAtExpiry?: boolean;
}

const isWindowMatchingGrant = (win: any, key: string, isYtDistraction: boolean): boolean => {
    if (!win || !key) return false;
    const appName = (win.owner?.name || '').toLowerCase();
    const title = (win.title || '').toLowerCase();
    const url = (win.url || '').toLowerCase();
    const allowlistedDesktop = isAllowlistedDesktopApp(appName);

    if (key === 'youtube') {
        const isYt = !allowlistedDesktop && (title.includes('youtube') || url.includes('youtube.com') || url.includes('youtu.be'));
        return isYt && isYtDistraction;
    }

    if (allowlistedDesktop) return false;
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
    sharedPoolUsedSeconds: number = 0
) => {
    const [blockingState, setBlockingState] = useState<{ 
        type: BlockingType; 
        appName: string; 
        processId?: number; 
        winTitle?: string; 
        winUrl?: string;
        distractionReason?: string;
        objectiveTitle?: string;
        remainingQuota?: number;
        appLimit?: number;
        appUsed?: number;
        isQuotaExhausted?: boolean;
        dailyGoalMet?: boolean;
    } | null>(null);
    const [activeWindow, setActiveWindow] = useState<any>(null);
    const [rewardAllowList, setRewardAllowList] = useState<{ appName: string; expiry: number }[]>([]);
    const [activeEmergencyGrant, setActiveEmergencyGrant] = useState<{ appName: string; remainingSeconds: number } | null>(null);
    const [isProductiveYouTube, setIsProductiveYouTube] = useState(false);
    const [youtubeConfirmation, setYoutubeConfirmation] = useState<{ title: string; reason: string; timestamp: number } | null>(null);

    const blockingStateRef = useRef<typeof blockingState>(null);
    const activeGrantsRef = useRef<{ [key: string]: ActiveGrant }>({});
    const lockedOutAppsRef = useRef<{ [key: string]: number }>({});
    const inFlightSignatureRef = useRef<string>('');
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
    const lastDistractionKeyRef = useRef<string>('');
    const interrogationTargetRef = useRef<{ key: string; host: string; appName: string; processId?: number; isBrowser: boolean } | null>(null);
    const enforcementRetryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const DISMISS_COOLDOWN_MS = 1500;

    const closeDistractionTarget = (appName: string, processId?: number, isBrowser?: boolean) => {
        if (normalizeAppKey(appName) === 'youtube') {
            window.electronAPI?.closeYouTubeTab?.();
        } else if (isBrowser) {
            window.electronAPI?.closeBrowserTab?.(appName);
        } else if (processId && window.electronAPI?.killProcess) {
            window.electronAPI.killProcess(processId);
        }
    };

    const closePendingExpired = (): boolean => {
        const pending = pendingExpiredRef.current;
        pendingExpiredRef.current = null;
        if (!pending) return false;
        lockedOutAppsRef.current[pending.key] = Date.now() + 180000;
        closeDistractionTarget(pending.appName, pending.processId, pending.isBrowser);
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
        activeObjectiveTitle: resolvedObjectiveTitle
    });

    useEffect(() => {
        blockingStateRef.current = blockingState;
    }, [blockingState]);

    useEffect(() => {
        onCommitUsageRef.current = onCommitUsageSeconds;
    }, [onCommitUsageSeconds]);

    useEffect(() => {
        sharedPoolUsedSecondsRef.current = Math.max(0, sharedPoolUsedSeconds || 0);
    }, [sharedPoolUsedSeconds]);

    const getTotalUncommittedSeconds = (): number => {
        let sum = 0;
        Object.values(activeGrantsRef.current).forEach((g) => {
            sum += Math.max(0, g.uncommittedSeconds);
        });
        return sum;
    };

    const commitGrantUsage = (grant: ActiveGrant, flushFraction: boolean = false) => {
        const raw = Math.max(0, grant.uncommittedSeconds);
        const toCommit = flushFraction ? Math.round(raw) : Math.floor(raw);
        if (toCommit <= 0) return;
        grant.uncommittedSeconds = flushFraction ? 0 : Math.max(0, raw - toCommit);
        const maxPoolSeconds = SHARED_DISTRACTION_LIMIT_MINUTES * 60;
        sharedPoolUsedSecondsRef.current = Math.min(maxPoolSeconds, sharedPoolUsedSecondsRef.current + toCommit);
        onCommitUsageRef.current?.(grant.appName, toCommit);
    };

    const flushAllActiveGrants = (flushFraction: boolean = true) => {
        Object.values(activeGrantsRef.current).forEach((grant) => {
            commitGrantUsage(grant, flushFraction);
        });
    };

    // Auto-close distracting or expired tab/app if user doesn't respond (10s for INTERROGATION / YOUTUBE_DISTRACTION, 15s for extendable LIMIT_REACHED)
    useEffect(() => {
        const isInterrogation = blockingState?.type === 'INTERROGATION';
        const isYtDistraction = blockingState?.type === 'YOUTUBE_DISTRACTION';
        const isExpiredLimit = blockingState?.type === 'LIMIT_REACHED';
        if (!isInterrogation && !isYtDistraction && !isExpiredLimit) return;
        const timeoutMs = isExpiredLimit && !blockingState?.isQuotaExhausted ? 15000 : 10000;
        const timer = setTimeout(() => {
            const current = blockingStateRef.current;
            if (!current) return;
            if (current.type === 'INTERROGATION' || current.type === 'YOUTUBE_DISTRACTION' || current.type === 'LIMIT_REACHED') {
                handleIgnore();
            }
        }, timeoutMs);
        return () => clearTimeout(timer);
    }, [blockingState?.type, blockingState?.appName, blockingState?.winTitle, blockingState?.isQuotaExhausted]);

    useEffect(() => {
        currentState.current = {
            isActive,
            dailyGoalMet,
            blockedAppsList,
            pendingObjectivesCount: pendingObjectives.length,
            completedObjectivesCount: completedObjectives.length,
            hasCompletedAllObjectives,
            rewardAllowList,
            activeObjectiveTitle: resolvedObjectiveTitle
        };
    }, [isActive, dailyGoalMet, blockedAppsList, pendingObjectives.length, completedObjectives.length, hasCompletedAllObjectives, rewardAllowList, resolvedObjectiveTitle]);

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
            isBrowserApp(currentWin?.owner?.name || '') ||
            Boolean(currentWin?.url && /^https?:\/\//i.test(currentWin.url));
        if (isQuotaExhausted) {
            // Hard block: close only the tab for browsers; only kill native desktop apps
            if (key === 'youtube') {
                window.electronAPI?.closeYouTubeTab?.();
            } else if (targetIsBrowser) {
                window.electronAPI?.closeBrowserTab?.(appName);
            } else if (processId || activeWindow?.owner?.processId) {
                window.electronAPI?.killProcess?.(processId || activeWindow.owner.processId);
            }
            focusFallbackIfNoFloatingPopup();
            setBlockingState({
                type: 'LIMIT_REACHED',
                appName,
                remainingQuota: 0,
                appLimit,
                appUsed,
                isQuotaExhausted: true,
                dailyGoalMet: currentState.current.dailyGoalMet
            });
            return;
        }
        const maxAllowed = appLimit > 0 ? Math.min(10, remainingQuota) : 10;
        const durationMins = Math.max(1, Math.min(maxAllowed, minutes || 1));
        const budgetSeconds = Math.min(durationMins * 60, Math.floor(remainingSeconds));

        // Do NOT deduct upfront — only bill seconds while this distraction is actively focused.
        activeGrantsRef.current[key] = {
            appName,
            durationMinutes: durationMins,
            budgetSeconds,
            elapsedSeconds: 0,
            uncommittedSeconds: 0,
            lastTickAt: now,
            awaySince: null,
            reason: reason || `${durationMins}m timer`,
            processId: processId || activeWindow?.owner?.processId,
            isBrowser: targetIsBrowser,
            warnedAtExpiry: false
        };

        if (key === 'youtube') {
            ytIsDistractionRef.current = true;
        }

        // Remove from lockout & clear any pending expiry close prompt
        delete lockedOutAppsRef.current[key];
        pendingExpiredRef.current = null;
        interrogationTargetRef.current = null;

        setRewardAllowList(prev => [
            ...prev.filter(r => normalizeAppKey(r.appName) !== key),
            { appName, expiry: now + budgetSeconds * 1000 }
        ]);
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
                    return (w.title || '').toLowerCase().includes(target.key);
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

        const clearStaleWindowAndPopup = (clearPopup: boolean) => {
            activeWindowRef.current = null;
            setActiveWindow(null);
            ytIsDistractionRef.current = false;
            setIsProductiveYouTube(false);
            inFlightSignatureRef.current = '';
            windowGenRef.current += 1;
            if (clearPopup) {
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
            window.electronAPI?.getActiveWindow?.().then((freshWin) => {
                if (Date.now() < globalDismissCooldownUntilRef.current) return;
                if (!freshWin || isDesktopOrShellWindow(freshWin)) {
                    clearStaleWindowAndPopup(true);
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
                    const keepSticky = currentType === 'INTERROGATION' || currentType === 'LIMIT_REACHED' || currentType === 'HARD';
                    clearStaleWindowAndPopup(!keepSticky);
                    return;
                }
                const activeType = blockingStateRef.current?.type;
                if (activeType === 'INTERROGATION' || activeType === 'LIMIT_REACHED') {
                    if (matchesActiveInterrogationTarget(freshWin)) {
                        return;
                    }
                    // Foreground moved away from the blocked site/app -> cancel its popup & 10s timer immediately
                    interrogationTargetRef.current = null;
                    windowGenRef.current += 1;
                    inFlightSignatureRef.current = '';
                    setBlockingState(null);
                } else if (blockingStateRef.current !== null) {
                    return;
                }
                if (inFlightSignatureRef.current) return;
                handleWindowChangeRef.current(freshWin);
            }).catch(() => {});
        };
        recheckForegroundWindowRef.current = recheckForegroundWindow;

        const handleWindowChange = (win: any) => {
            if (!win || isDesktopOrShellWindow(win)) {
                clearStaleWindowAndPopup(true);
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
                const keepSticky = currentType === 'INTERROGATION' || currentType === 'LIMIT_REACHED' || currentType === 'HARD';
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
                } else if (activeType === 'INTERROGATION' || activeType === 'LIMIT_REACHED') {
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
                if (win.owner?.processId) window.electronAPI.killProcess(win.owner.processId);
                dailyPenalty('ADULT CONTENT BLOCKED');
                setBlockingState({ type: 'HARD', appName: 'ADULT CONTENT BLOCKED' });
                return;
            }

            // 1.5 Quiet window after closing a distraction popup so the user has time to close the tab (at least 3s)
            if (Date.now() < globalDismissCooldownUntilRef.current) {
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
                allowlistedDesktop || (isBrowser && isAllowlistedWebHost(url))
            );
            if (isProductive) {
                // Switching to a productive app clears the previous distraction's cooldown
                // so returning straight back to that distraction re-triggers immediately.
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
                    return;
                }

                if (isQuotaExhausted || (lockedOutAppsRef.current[key] && now < lockedOutAppsRef.current[key])) {
                    if (isQuotaExhausted) {
                        if (key === 'youtube') {
                            window.electronAPI?.closeYouTubeTab?.();
                        } else if (isBrowserApp(win.owner?.name || '')) {
                            window.electronAPI?.closeBrowserTab?.(detectedName);
                        } else if (win.owner?.processId && window.electronAPI?.killProcess) {
                            window.electronAPI.killProcess(win.owner.processId);
                        }
                    }
                    focusFallbackIfNoFloatingPopup();
                    interrogationTargetRef.current = {
                        key,
                        host: getUrlHostname(win.url || ''),
                        appName: (win.owner?.name || '').toLowerCase(),
                        processId: win.owner?.processId,
                        isBrowser: isBrowserApp(win.owner?.name || ''),
                    };
                    setBlockingState({
                        type: 'LIMIT_REACHED',
                        appName: detectedName,
                        remainingQuota,
                        appLimit,
                        appUsed,
                        isQuotaExhausted,
                        dailyGoalMet,
                        ...extra
                    });
                    return;
                }

                const activeGrant = activeGrantsRef.current[key];
                if (activeGrant && activeGrant.elapsedSeconds < activeGrant.budgetSeconds) {
                    interrogationTargetRef.current = null;
                    setBlockingState(null);
                    return;
                }

                focusFallbackIfNoFloatingPopup();
                interrogationTargetRef.current = {
                    key,
                    host: getUrlHostname(win.url || ''),
                    appName: (win.owner?.name || '').toLowerCase(),
                    processId: win.owner?.processId,
                    isBrowser: isBrowserApp(win.owner?.name || ''),
                };
                setBlockingState(prev => {
                    if (prev && prev.type === blockType && normalizeAppKey(prev.appName) === key) {
                        return prev;
                    }
                    return {
                        type: blockType,
                        appName: detectedName,
                        processId: win.owner?.processId,
                        winTitle: extra?.winTitle || win.title,
                        distractionReason: extra?.distractionReason,
                        objectiveTitle: extra?.objectiveTitle,
                        remainingQuota,
                        appLimit,
                        appUsed,
                        isQuotaExhausted,
                        dailyGoalMet
                    };
                });
            };

            // 3. YouTube Objective-Aware Evaluation (allows productive/educational videos, flags movie reviews, Shorts, entertainment)
            const activeObj = currentState.current.activeObjectiveTitle;
            const signature = `${appName}|${title}|${url}|${isYouTube ? activeObj : ''}`;
            if (signature === inFlightSignatureRef.current) {
                return;
            }
            inFlightSignatureRef.current = signature;

            const requestGen = windowGenRef.current;

            if (isYouTube) {
                if (!youtubeAcknowledgedRef.current) {
                    inFlightSignatureRef.current = '';
                    focusFallbackIfNoFloatingPopup();
                    setBlockingState({
                        type: 'YOUTUBE_INSTRUCTION',
                        appName: 'YouTube',
                        processId: win.owner?.processId,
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
                const incomingVideoId = extractYouTubeVideoId(win.url || '') || '';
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

                        if (!ytResult.isDistraction) {
                            ytIsDistractionRef.current = false;
                            if (ytResult.verdict === 'NEUTRAL') {
                                setIsProductiveYouTube(false);
                                setBlockingState(null);
                                return;
                            }
                            if (ytResult.verdict === 'UNVERIFIED') {
                                setIsProductiveYouTube(false);
                                const activeGrant = activeGrantsRef.current['youtube'];
                                if (activeGrant && activeGrant.elapsedSeconds < activeGrant.budgetSeconds) {
                                    setBlockingState(null);
                                    return;
                                }
                                youtubeDistractionRawTitleRef.current = win.title || '';
                                youtubeCardUrlRef.current = win.url || '';
                                focusFallbackIfNoFloatingPopup();
                                setBlockingState({
                                    type: 'YOUTUBE_UNVERIFIED',
                                    appName: 'YouTube',
                                    processId: win.owner?.processId,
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
                        const activeGrant = activeGrantsRef.current['youtube'];
                        if (activeGrant && activeGrant.elapsedSeconds < activeGrant.budgetSeconds) {
                            setBlockingState(null);
                            return;
                        }
                        const ytQuota = getAppQuota('YouTube');
                        const isLockedOut = Boolean(lockedOutAppsRef.current['youtube'] && Date.now() < lockedOutAppsRef.current['youtube']);
                        if (ytQuota.isQuotaExhausted || isLockedOut) {
                            focusFallbackIfNoFloatingPopup();
                            setBlockingState({
                                type: 'LIMIT_REACHED',
                                appName: 'YouTube',
                                winTitle: ytResult.cleanTitle,
                                winUrl: win.url || ytResult.url,
                                objectiveTitle: activeObj,
                                remainingQuota: ytQuota.remainingQuota,
                                appLimit: ytQuota.appLimit,
                                appUsed: ytQuota.appUsed,
                                isQuotaExhausted: ytQuota.isQuotaExhausted,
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
                            winTitle: ytResult.cleanTitle,
                            winUrl: win.url || ytResult.url,
                            distractionReason: ytResult.reason,
                            objectiveTitle: activeObj,
                            remainingQuota: ytQuota.remainingQuota,
                            appLimit: ytQuota.appLimit,
                            appUsed: ytQuota.appUsed,
                            isQuotaExhausted: ytQuota.isQuotaExhausted,
                            dailyGoalMet: currentState.current.dailyGoalMet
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

            // 4. Instant-first local distraction check, then Gemini fallback for unknown sites/clones
            const instant = localClassifyDistraction(win.owner?.name || '', win.title || '', win.url || '');
            if (instant.isDistraction) {
                inFlightSignatureRef.current = '';
                const detectedName =
                    instant.label && !(isBrowser && isBrowserApp(instant.label))
                        ? instant.label
                        : isBrowser
                        ? extractSiteLabel(win.url || '', win.title || '')
                        : win.owner?.name || 'Distraction';
                applyDistractionBlock(detectedName, 'INTERROGATION');
                return;
            }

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

        // Live 1-second active-time tracker: bills ONLY while the granted distraction is focused.
        const grantTimerInterval = setInterval(() => {
            const now = Date.now();
            let currentActive: { appName: string; remainingSeconds: number } | null = null;
            const win = activeWindowRef.current;

            Object.keys(activeGrantsRef.current).forEach(key => {
                const grant = activeGrantsRef.current[key];
                if (!grant) return;

                const deltaSec = Math.min(2, Math.max(0, (now - grant.lastTickAt) / 1000));
                grant.lastTickAt = now;

                const focused = isWindowMatchingGrant(win, key, ytIsDistractionRef.current);

                if (focused) {
                    grant.awaySince = null;
                    grant.elapsedSeconds += deltaSec;
                    grant.uncommittedSeconds += deltaSec;

                    const remainingOnGrant = grant.budgetSeconds - grant.elapsedSeconds;
                    const maxPoolSeconds = SHARED_DISTRACTION_LIMIT_MINUTES * 60;
                    const remainingInPool = maxPoolSeconds - (sharedPoolUsedSecondsRef.current + grant.uncommittedSeconds);

                    if (remainingOnGrant <= 0 || remainingInPool <= 0) {
                        grant.warnedAtExpiry = true;
                        commitGrantUsage(grant, true);
                        delete activeGrantsRef.current[key];
                        setRewardAllowList(prev => prev.filter(r => normalizeAppKey(r.appName) !== key));
                        const expiredQuota = getAppQuota(grant.appName);

                        // Bring Zenith Focus to foreground only if floating popup is unavailable
                        focusFallbackIfNoFloatingPopup();

                        if (expiredQuota.isQuotaExhausted) {
                            // Pool fully exhausted: lock out and close immediately
                            lockedOutAppsRef.current[key] = now + 180000;
                            closeDistractionTarget(grant.appName, grant.processId, grant.isBrowser);
                            pendingExpiredRef.current = null;
                        } else {
                            // Time left in shared pool: DO NOT close yet — ask if user wants +2 more minutes
                            pendingExpiredRef.current = {
                                key,
                                appName: grant.appName,
                                processId: grant.processId,
                                isBrowser: grant.isBrowser
                            };
                        }

                        setBlockingState({
                            type: 'LIMIT_REACHED',
                            appName: grant.appName,
                            processId: grant.processId,
                            winTitle: win?.title,
                            winUrl: win?.url,
                            objectiveTitle: currentState.current.activeObjectiveTitle,
                            remainingQuota: expiredQuota.remainingQuota,
                            appLimit: expiredQuota.appLimit,
                            appUsed: expiredQuota.appUsed,
                            isQuotaExhausted: expiredQuota.isQuotaExhausted,
                            dailyGoalMet: currentState.current.dailyGoalMet
                        });
                    } else {
                        currentActive = {
                            appName: grant.appName,
                            remainingSeconds: Math.ceil(Math.min(remainingOnGrant, remainingInPool))
                        };
                    }
                } else {
                    // User closed the distraction, switched to a productive app, or moved to a usual YouTube video.
                    // Never bill unused time and never show "Time Limit Exceeded" while away.
                    if (grant.awaySince === null) {
                        grant.awaySince = now;
                    } else if (now - grant.awaySince >= AWAY_GRACE_MS) {
                        commitGrantUsage(grant, true);
                        delete activeGrantsRef.current[key];
                        setRewardAllowList(prev => prev.filter(r => normalizeAppKey(r.appName) !== key));
                    }
                }
            });

            setActiveEmergencyGrant(currentActive);
        }, 1000);

        const handleVisibilityChange = () => {
            if (document.hidden) flushAllActiveGrants(false);
        };
        const handleBeforeUnload = () => {
            flushAllActiveGrants(true);
        };
        // Re-check immediately whenever Zenith Focus loses focus (catches pre-opened distractions)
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
        }, 2000);

        document.addEventListener('visibilitychange', handleVisibilityChange);
        window.addEventListener('beforeunload', handleBeforeUnload);
        window.addEventListener('pagehide', handleBeforeUnload);
        window.addEventListener('blur', handleWindowBlur);

        return () => {
            flushAllActiveGrants(true);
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

    const handleIgnore = () => {
        const current = blockingStateRef.current;
        if (!current) return;
        blockingStateRef.current = null;
        const now = Date.now();
        windowGenRef.current += 1;
        inFlightSignatureRef.current = '';
        ytIsDistractionRef.current = false;
        youtubeDistractionRawTitleRef.current = '';
        youtubeCardUrlRef.current = '';
        interrogationTargetRef.current = null;
        flushAllActiveGrants(true);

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

        if (current?.type === 'LIMIT_REACHED' && closePendingExpired()) {
            return;
        }
        pendingExpiredRef.current = null;

        const isYouTubeBlock =
            current?.type === 'YOUTUBE_DISTRACTION' ||
            current?.type === 'YOUTUBE_UNVERIFIED' ||
            (current?.type === 'LIMIT_REACHED' && normalizeAppKey(current?.appName || '') === 'youtube');
        const targetIsBrowser =
            isBrowserApp(activeWin?.owner?.name || '') ||
            Boolean(current?.winUrl) ||
            Boolean(activeWin?.url && /^https?:\/\//i.test(activeWin.url));

        if (isYouTubeBlock) {
            window.electronAPI?.closeYouTubeTab?.();
        } else if (current?.type === 'INTERROGATION' || current?.type === 'LIMIT_REACHED') {
            closeDistractionTarget(current.appName, current.processId || activeWin?.owner?.processId, targetIsBrowser);
        }

        focusFallbackIfNoFloatingPopup();

        // After the brief close grace, ask the OS for the REAL foreground window (never reuse stale ref).
        // If the distraction tab refused to close and is still focused, re-show the popup.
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
        youtubeConfirmation
    };
};
