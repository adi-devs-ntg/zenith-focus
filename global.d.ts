import React from 'react';

declare global {
    interface Window {
        electronAPI: {
            getActiveWindow: () => Promise<any>;
            killProcess: (pid: number) => Promise<boolean>;
            onBlockSite: (callback: (url: string) => void) => void;
            focusApp: () => Promise<boolean>;
            showAlert: (appName: string, remaining: number) => Promise<void>;
            takeBreak: () => Promise<void>;
            onTriggerBreak: (callback: (appName: string) => void) => void;
            extendSession: (appName: string) => Promise<void>;
            onSessionExtended: (callback: (appName: string) => void) => void;
            onWindowChanged: (callback: (win: any) => void) => (() => void);
            toggleWidget: () => Promise<boolean>;
            toggleObjectiveWidget: () => Promise<boolean>;
            toggleHabitWidget: () => Promise<boolean>;
            getZoomFactor: () => number;
            setZoomFactor: (factor: number) => void;
        };
    }

    // Custom elements for Electron
    // Note: Standard HTML elements are provided by @types/react
}

export {};
