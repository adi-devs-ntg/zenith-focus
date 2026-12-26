import { useState, useEffect, useRef } from 'react';
import { isAdultContentDetected } from '../constants';
import { UserStats, BlockedApp } from '../types';
import { BlockingType } from '../components/BlockingOverlay';
import { classifyWindowDistraction, classifyYouTubeVideo, extractSiteLabel, isBrowserApp, speakZeincy } from '../utils/gemini';
import { getFinishedObjectives, getPendingObjectives } from '../utils/objectives';

const PRODUCTIVITY_ALLOWLIST = [
    'code', 'visual studio', 'sublime', 'vim', 'intellij', 'webstorm', 'pycharm', 'eclipse',
    'terminal', 'powershell', 'cmd', 'bash', 'git', 'zenith focus', 'word', 'excel', 'powerpoint',
    'notion', 'obsidian', 'figma', 'docs', 'sheets', 'slides', 'stackoverflow', 'github',
    'cohere', 'chatgpt', 'claude', 'anthropic', 'calculator', 'calendar', 'slack', 'teams', 'zoom', 'antigravity'
];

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

interface ActiveGrant {
    appName: string;
    durationMinutes: number;
    expiry: number;
    nextCheckIn: number;
    reason: string;
    checkInCount: number;
    processId?: number;
    isBrowser?: boolean;
    warnedAtExpiry?: boolean;
}

export const useGuardian = (
    isActive: boolean,
    dailyGoalMet: boolean,
    blockedAppsList: BlockedApp[],
    userStats: UserStats,
    dailyPenalty: (appName: string) => void,
    onGrantAccess?: (appName: string, minutes?: number) => void,
    activeObjectiveTitle?: string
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
    const usualYouTubeGrantRef = useRef<{ signature: string; until: number } | null>(null);
    const pendingUsualVideoKeyRef = useRef<string>('');
    const activeWindowRef = useRef<any>(null);
    const handleWindowChangeRef = useRef<(win: any) => void>(() => {});
    const lastYouTubeOpenCheckRef = useRef<number>(0);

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

    // Auto-close distracting or time-exceeded YouTube tab if user doesn't act within 10 seconds
    useEffect(() => {
        const isYtTimedBlock =
            blockingState?.type === 'YOUTUBE_DISTRACTION' ||
            (blockingState?.type === 'LIMIT_REACHED' && normalizeAppKey(blockingState.appName) === 'youtube');
        if (!isYtTimedBlock) return;
        const timer = setTimeout(() => {
            const currentType = blockingStateRef.current?.type;
            if (
                currentType === 'YOUTUBE_DISTRACTION' ||
                (currentType === 'LIMIT_REACHED' && normalizeAppKey(blockingStateRef.current?.appName || '') === 'youtube')
            ) {
                setBlockingState(null);
                window.electronAPI?.closeYouTubeTab?.();
            }
        }, 10000);
        return () => clearTimeout(timer);
    }, [blockingState?.type, blockingState?.appName, blockingState?.winTitle]);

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
        const appLimit = matchedConfig?.limit ?? 2;
        const appUsed = matchedConfig?.used ?? 0;
        const remainingQuota = Math.max(0, appLimit - appUsed);
        const isQuotaExhausted = appLimit > 0 && remainingQuota < 1;
        return { key, appLimit, appUsed, remainingQuota, isQuotaExhausted };
    };

    const grantAccess = (appName: string, minutes: number = 2, reason: string = '', processId?: number) => {
        const now = Date.now();
        if (appName.toLowerCase() === 'youtube usual') {
            usualYouTubeGrantRef.current = {
                signature: pendingUsualVideoKeyRef.current,
                until: Number.MAX_SAFE_INTEGER
            };
            setBlockingState(null);
            return;
        }
        const { key, appLimit, appUsed, remainingQuota, isQuotaExhausted } = getAppQuota(appName);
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
        const expiry = now + durationMins * 60 * 1000;

        activeGrantsRef.current[key] = {
            appName,
            durationMinutes: durationMins,
            expiry,
            nextCheckIn: expiry,
            reason: reason || `${durationMins}m timer`,
            checkInCount: 0,
            processId: processId || activeWindow?.owner?.processId,
            isBrowser: targetIsBrowser,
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

            // 2. Productivity Allowlist Check (allowlisted apps like Antigravity/VS Code are never treated as YouTube)
            const isAllowlistedApp = PRODUCTIVITY_ALLOWLIST.some(p => appName.includes(p));
            const isYouTube = !isAllowlistedApp && (title.includes('youtube') || url.includes('youtube.com') || url.includes('youtu.be'));
            if (!isYouTube) {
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
            const isProductive = !isYouTube && PRODUCTIVITY_ALLOWLIST.some(p => fullTargetString.includes(p));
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
                if (activeGrant && now < activeGrant.expiry) {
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
                            setIsProductiveYouTube(true);
                            if (ytResult.verdict === 'NEUTRAL') {
                                setBlockingState(null);
                                return;
                            }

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
                        setIsProductiveYouTube(false);
                        const grace = youtubeGraceRef.current;
                        if (grace && Date.now() < grace.until && grace.title === ytResult.cleanTitle) {
                            setBlockingState(null);
                            return;
                        }
                        const activeGrant = activeGrantsRef.current['youtube'];
                        if (activeGrant && Date.now() < activeGrant.expiry) {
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

            // 4. Standard Distraction Classification for all other apps/sites
            classifyWindowDistraction(win.owner?.name || '', win.title || '', win.url || '')
                .then((classification) => {
                    if (inFlightSignatureRef.current === signature) {
                        inFlightSignatureRef.current = '';
                    }

                    if (isStickyModal(blockingStateRef.current?.type)) {
                        return;
                    }

                    if (!classification.isDistraction) {
                        setBlockingState(null);
                        return;
                    }

                    const isBrowser = isBrowserApp(win.owner?.name || '');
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

                        // 1. Close only the distracting tab in browsers; kill native distracting apps directly
                        if (key !== 'youtube') {
                            if (grant.isBrowser) {
                                window.electronAPI?.closeBrowserTab?.(grant.appName);
                            } else if (grant.processId && window.electronAPI?.killProcess) {
                                window.electronAPI.killProcess(grant.processId);
                            }
                        }
                        // 2. Bring Zenith Focus to foreground only if floating popup is unavailable
                        focusFallbackIfNoFloatingPopup();
                        // 3. Zeincy voice announcement
                        const mins = grant.durationMinutes || 5;
                        speakZeincy(`${mins} ${mins === 1 ? 'minute' : 'minutes'} expired. Your access to ${grant.appName} is closed. Refocus now.`);

                        // 5. Trigger LIMIT_REACHED screen
                        setBlockingState({
                            type: 'LIMIT_REACHED',
                            appName: grant.appName,
                            winTitle: activeWindowRef.current?.title,
                            winUrl: activeWindowRef.current?.url,
                            objectiveTitle: currentState.current.activeObjectiveTitle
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
        const currentType = blockingStateRef.current?.type;
        const isYouTubeBlock =
            currentType === 'YOUTUBE_DISTRACTION' ||
            (currentType === 'LIMIT_REACHED' && normalizeAppKey(blockingStateRef.current?.appName || '') === 'youtube');
        setBlockingState(null);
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
