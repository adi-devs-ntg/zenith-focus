import { useEffect, useRef } from 'react';
import { BLOCKED_TITLES } from '../constants';

const DISTRACTION_KEYWORDS = BLOCKED_TITLES;

interface BackgroundMonitorProps {
    isActive: boolean;
    dailyGoalSeconds: number;
    totalFocusSeconds: number;
    onDistractionDetected: (appName: string, remainingSeconds: number) => void;
    isDailyGoalMet: boolean;
    temporaryAllowList: { appName: string; expiry: number }[];
}

export const useBackgroundMonitor = ({
    isActive,
    dailyGoalSeconds,
    totalFocusSeconds,
    onDistractionDetected,
    isDailyGoalMet,
    temporaryAllowList
}: BackgroundMonitorProps) => {
    const intervalRef = useRef<number | null>(null);

    // Keep allowList in ref to access inside interval closure
    const allowListRef = useRef(temporaryAllowList);
    useEffect(() => {
        allowListRef.current = temporaryAllowList;
    }, [temporaryAllowList]);

    useEffect(() => {
        // If we're already in a focus session or the goal is met, the active blocker handles it.
        // This hook is SPECIFICALLY for when we are NOT in a focus session but the goal is unmet.
        if (isActive || isDailyGoalMet || !window.electronAPI?.onWindowChanged) {
            return;
        }

        const handleWindowUpdate = (win: any) => {
            if (!win || !win.title) return;

            const title = (win.title || "").toLowerCase();
            const appName = (win.owner?.name || "").toLowerCase();
            const url = (win.url || "").toLowerCase();

            console.log(`[useBackgroundMonitor] Inspecting: T:"${title}" | A:"${appName}" | U:"${url}"`);

            const isDistraction = DISTRACTION_KEYWORDS.some(keyword =>
                title.includes(keyword) || 
                appName.includes(keyword) || 
                url.includes(keyword)
            );

            if (isDistraction) {
                const detectedApp = DISTRACTION_KEYWORDS.find(k =>
                    title.includes(k) || appName.includes(k) || url.includes(k)
                ) || "Distraction";

                // Capitalize for UI
                const displayAppName = detectedApp.charAt(0).toUpperCase() + detectedApp.slice(1);

                // CHECK ALLOW LIST
                const allowed = allowListRef.current.find(a =>
                    displayAppName.toLowerCase() === a.appName.toLowerCase()
                );

                if (allowed && Date.now() < allowed.expiry) {
                    return;
                }

                console.log("[BackgroundMonitor] Distraction Detected!", win.title);
                const remaining = Math.max(0, dailyGoalSeconds - totalFocusSeconds);
                onDistractionDetected(displayAppName, remaining);
            }
        };

        console.log("[BackgroundMonitor] Initializing Push Model. isActive:", isActive, "GoalMet:", isDailyGoalMet);
        const unsubscribe = window.electronAPI.onWindowChanged(handleWindowUpdate);

        // Initial check
        window.electronAPI.getActiveWindow().then(handleWindowUpdate);

        // Re-check for static distracting windows
        const interval = setInterval(() => {
            window.electronAPI.getActiveWindow().then(handleWindowUpdate);
        }, 10000);

        return () => {
            if (unsubscribe) unsubscribe();
            clearInterval(interval);
        };
    }, [isActive, isDailyGoalMet, dailyGoalSeconds, totalFocusSeconds, onDistractionDetected]);
};
