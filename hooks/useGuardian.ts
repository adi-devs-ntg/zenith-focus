import { useState, useEffect, useRef } from 'react';
import { BLOCKED_APPS, BLOCKED_TITLES, BLOCKED_PROCESSES } from '../constants';
import { UserStats, BlockedApp } from '../types';
import { BlockingType } from '../components/BlockingOverlay';

export const useGuardian = (
    isActive: boolean,
    dailyGoalMet: boolean,
    blockedAppsList: BlockedApp[],
    dailyPenalty: (appName: string) => void,
    onGrantAccess?: (appName: string) => void
) => {
    const [blockingState, setBlockingState] = useState<{ type: BlockingType; appName: string } | null>(null);
    const [activeWindow, setActiveWindow] = useState<any>(null);
    const [temporaryAllowList, setTemporaryAllowList] = useState<{ appName: string; expiry: number }[]>([]);

    // Use passed blockedAppsList directly or merge? 
    // App.tsx manages the source of truth now, so we just use what's passed.
    // However, App.tsx passes `blockedApps` which includes both defaults and custom.
    // So we can just use `blockedAppsList` directly.

    // We trust the passed list from App.tsx
    const [blockedApps, setBlockedApps] = useState<BlockedApp[]>(blockedAppsList);

    useEffect(() => {
        setBlockedApps(blockedAppsList);
    }, [blockedAppsList]);

    // Ref for mutable state in the interval
    const currentState = useRef({ isActive, dailyGoalMet, blockedApps, temporaryAllowList });

    // Sync refs
    useEffect(() => {
        currentState.current = { isActive, dailyGoalMet, blockedApps, temporaryAllowList };
    }, [isActive, dailyGoalMet, blockedApps, temporaryAllowList]);

    // Aggressive Defense: Clear all temporary bypasses when a focus session starts
    useEffect(() => {
        if (isActive) {
            setTemporaryAllowList([]);
        }
    }, [isActive]);

    useEffect(() => {
        if (!window.electronAPI?.onWindowChanged) return;

        const handleWindowChange = (win: any) => {
            if (!win) return;

            setActiveWindow(win);
            const title = (win.title || "").toLowerCase();
            const appName = (win.owner?.name || "").toLowerCase();
            const url = (win.url || "").toLowerCase();

            console.log(`[useGuardian] Window Changed: T:"${title}" | A:"${appName}" | U:"${url}"`);

            // 1. Check HARD BLOCKS (Adult Content)
            const hardBlock = currentState.current.blockedApps.find(app => app.tier === 'HARD' &&
                (title.includes(app.name.toLowerCase()) ||
                    title.includes('porn') ||
                    title.includes('xxx') ||
                    title.includes('adult')
                ));

            if (hardBlock) {
                if (win.owner.processId) window.electronAPI.killProcess(win.owner.processId);
                dailyPenalty('RESTRICTED CONTENT');
                setBlockingState({ type: 'HARD', appName: 'RESTRICTED CONTENT' });
                return;
            }

            const softApp = currentState.current.blockedApps.find(app =>
                app.tier === 'SOFT' && (
                    title.includes(app.name.toLowerCase()) ||
                    appName.includes(app.name.toLowerCase()) ||
                    url.includes(app.name.toLowerCase())
                )
            );

            const matchedTitle = BLOCKED_TITLES.find(t => 
                title.includes(t) || 
                appName.includes(t) ||
                url.includes(t)
            );
            const matchedProcess = BLOCKED_PROCESSES.find(p => appName.includes(p));

            // Determine the display name for the distraction
            let detectedAppName = "";
            if (softApp) {
                detectedAppName = softApp.name;
            } else if (matchedTitle) {
                detectedAppName = matchedTitle.charAt(0).toUpperCase() + matchedTitle.slice(1);
            } else if (matchedProcess) {
                detectedAppName = matchedProcess.charAt(0).toUpperCase() + matchedProcess.slice(1);
            }

            if (detectedAppName) {
                const allowed = currentState.current.temporaryAllowList.find(a =>
                    a.appName.toLowerCase() === detectedAppName.toLowerCase()
                );

                if (allowed && Date.now() < allowed.expiry) {
                    setBlockingState(null);
                    return;
                }

                const { isActive } = currentState.current;
                if (isActive) {
                    if (win.owner.processId) window.electronAPI.killProcess(win.owner.processId);
                    dailyPenalty(detectedAppName);
                    setBlockingState({ type: 'SOFT_FOCUS', appName: detectedAppName });
                    return;
                }

                // Check limits only if it's a tracked app
                if (softApp && (softApp.used || 0) >= (softApp.limit || 30)) {
                    if (win.owner.processId) window.electronAPI.killProcess(win.owner.processId);
                    dailyPenalty(detectedAppName);
                    setBlockingState({ type: 'LIMIT_REACHED', appName: detectedAppName });
                    return;
                }
            } else {
                setBlockingState(null);
            }
        };

        const unsubscribe = window.electronAPI.onWindowChanged(handleWindowChange);

        // Initial check
        window.electronAPI.getActiveWindow().then(handleWindowChange);

        // Periodic re-check for static windows (e.g. user stays on page after ignore)
        const checkInterval = setInterval(() => {
            window.electronAPI.getActiveWindow().then(handleWindowChange);
        }, 2000); // 2s polling for aggressive defense

        return () => {
            if (unsubscribe) unsubscribe();
            clearInterval(checkInterval);
        };
    }, []);

    const handleIgnore = () => {
        if (activeWindow) {
            const detectedTitle = activeWindow.title || "Unknown";
            // Aggressive Defense: 5s grace period instead of 30s
            setTemporaryAllowList(prev => [
                ...prev.filter(a => a.appName !== detectedTitle),
                { appName: detectedTitle, expiry: Date.now() + 5000 }
            ]);
        }
        setBlockingState(null);
    };

    const grantAccess = (appName: string, minutes: number) => {
        setTemporaryAllowList(prev => {
            const existing = prev.filter(a => a.appName !== appName);
            return [...existing, {
                appName,
                expiry: Date.now() + (minutes * 60 * 1000)
            }];
        });
        setBlockingState(null);

        // Deduct usage immediately via callback
        if (onGrantAccess) {
            onGrantAccess(appName);
        }
    };

    return { blockingState, setBlockingState, handleIgnore, grantAccess, temporaryAllowList, activeWindow };
};
