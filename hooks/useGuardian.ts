import { useState, useEffect, useRef } from 'react';
import { SHARED_DISTRACTION_LIMIT_MINUTES, isAdultContentDetected } from '../constants';
import { UserStats, BlockedApp } from '../types';
import { BlockingType } from '../components/BlockingOverlay';
import { classifyWindowDistraction, classifyYouTubeVideo, extractSiteLabel, getUrlHostname, isBrowserApp, localClassifyDistraction, markYouTubeVideoAsUsual } from '../utils/gemini';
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
    type === 'YOUTUBE_USUAL';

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
    const ytIsDistractionRef = useRef<boolean>(false);
    const usualYouTubeGrantRef = useRef<{ signature: string; until: number } | null>(null);
    const pendingUsualVideoKeyRef = useRef<string>('');
    const activeWindowRef = useRef<any>(null);
    const handleWindowChangeRef = useRef<(win: any) => void>(() => {});
    const lastYouTubeOpenCheckRef = useRef<number>(0);
    const pendingExpiredRef = useRef<{ key: string; appName: string; processId?: number; isBrowser?: boolean } | null>(null);
    const dismissCooldownUntilRef = useRef<Record<string, number>>({});
    const globalDismissCooldownUntilRef = useRef<number>(0);
    const sharedPoolUsedSecondsRef = useRef<number>(Math.max(0, sharedPoolUsedSeconds || 0));
    const onCommitUsageRef = useRef(onCommitUsageSeconds);
    const DISMISS_COOLDOWN_MS = 3500;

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

    // Auto-close distracting or expired tab/app if user doesn't respond within 15s (10s for YouTube distraction)
    useEffect(() => {
        const isYtDistraction = blockingState?.type === 'YOUTUBE_DISTRACTION';
        const isExpiredLimit = blockingState?.type === 'LIMIT_REACHED';
        if (!isYtDistraction && !isExpiredLimit) return;
        const timeoutMs = isExpiredLimit && !blockingState?.isQuotaExhausted ? 15000 : 10000;
        const timer = setTimeout(() => {
            const current = blockingStateRef.current;
            if (!current) return;
            if (current.type === 'YOUTUBE_DISTRACTION') {
                setBlockingState(null);
                window.electronAPI?.closeYouTubeTab?.();
            } else if (current.type === 'LIMIT_REACHED') {
                if (!closePendingExpired() && normalizeAppKey(current.appName) === 'youtube') {
                    window.electronAPI?.closeYouTubeTab?.();
                }
                setBlockingState(null);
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
                ? `${(current.winUrl || '').toLowerCase()}|${(current.winTitle || '').toLowerCase()}`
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

        setRewardAllowList(prev => [
            ...prev.filter(r => normalizeAppKey(r.appName) !== key),
            { appName, expiry: now + budgetSeconds * 1000 }
        ]);
        setBlockingState(null);
    };

    useEffect(() => {
        if (!window.electronAPI?.onWindowChanged) return;

        const handleWindowChange = (win: any) => {
            if (!win) return;

            activeWindowRef.current = win;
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

            // 0.1 If an AI interrogation or YouTube card is currently active on screen, keep it until user interacts.
            // For YOUTUBE_DISTRACTION, allow re-evaluation if the user switches away from the flagged video.
            if (isStickyModal(blockingStateRef.current?.type)) {
                const isSameYoutubeDistraction =
                    blockingStateRef.current?.type === 'YOUTUBE_DISTRACTION' &&
                    (win.title || '') === youtubeDistractionRawTitleRef.current;
                if (blockingStateRef.current?.type !== 'YOUTUBE_DISTRACTION' || isSameYoutubeDistraction) {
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
            const isYouTube = !allowlistedDesktop && (title.includes('youtube') || url.includes('youtube.com') || url.includes('youtu.be'));
            if (!isYouTube) {
                ytIsDistractionRef.current = false;
                if (
                    blockingStateRef.current?.type === 'YOUTUBE_DISTRACTION' ||
                    blockingStateRef.current?.type === 'YOUTUBE_INSTRUCTION' ||
                    blockingStateRef.current?.type === 'YOUTUBE_USUAL'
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
                    setBlockingState(null);
                    return;
                }

                focusFallbackIfNoFloatingPopup();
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

                classifyYouTubeVideo(win.title || '', activeObj, win.url || '')
                    .then((ytResult) => {
                        if (inFlightSignatureRef.current === signature) {
                            inFlightSignatureRef.current = '';
                        }
                        if (isStickyModal(blockingStateRef.current?.type) && blockingStateRef.current?.type !== 'YOUTUBE_DISTRACTION') {
                            return;
                        }
                        if (!ytResult.isDistraction) {
                            ytIsDistractionRef.current = false;
                            if (ytResult.verdict === 'NEUTRAL') {
                                setIsProductiveYouTube(false);
                                setBlockingState(null);
                                return;
                            }
                            setIsProductiveYouTube(true);

                            const videoKey = `${(win.url || '').toLowerCase()}|${ytResult.cleanTitle.toLowerCase()}`;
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
                .then((classification) => {
                    // Ignore stale responses if the user already navigated to another tab/window
                    if (inFlightSignatureRef.current !== signature) {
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
        document.addEventListener('visibilitychange', handleVisibilityChange);
        window.addEventListener('beforeunload', handleBeforeUnload);
        window.addEventListener('pagehide', handleBeforeUnload);

        return () => {
            flushAllActiveGrants(true);
            document.removeEventListener('visibilitychange', handleVisibilityChange);
            window.removeEventListener('beforeunload', handleBeforeUnload);
            window.removeEventListener('pagehide', handleBeforeUnload);
            if (unsubscribe) unsubscribe();
            clearInterval(grantTimerInterval);
        };
    }, []);

    const handleIgnore = () => {
        const current = blockingStateRef.current;
        const now = Date.now();
        inFlightSignatureRef.current = '';
        globalDismissCooldownUntilRef.current = now + DISMISS_COOLDOWN_MS;
        if (current?.appName) {
            dismissCooldownUntilRef.current[normalizeAppKey(current.appName)] = now + DISMISS_COOLDOWN_MS;
        }
        setBlockingState(null);

        if (current?.type === 'LIMIT_REACHED' && closePendingExpired()) {
            return;
        }
        pendingExpiredRef.current = null;

        const isYouTubeBlock =
            current?.type === 'YOUTUBE_DISTRACTION' ||
            (current?.type === 'LIMIT_REACHED' && normalizeAppKey(current?.appName || '') === 'youtube');
        if (isYouTubeBlock) {
            window.electronAPI?.closeYouTubeTab?.();
        }
    };

    const acknowledgeYouTube = () => {
        youtubeAcknowledgedRef.current = true;
        inFlightSignatureRef.current = '';
        setBlockingState(null);
        if (activeWindowRef.current) {
            handleWindowChangeRef.current(activeWindowRef.current);
        }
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
