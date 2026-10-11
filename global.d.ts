import React from 'react';

declare global {
    interface Window {
        electronAPI: {
            getActiveWindow: () => Promise<any>;
            killProcess: (pid: number) => Promise<boolean>;
            onBlockSite: (callback: (url: string) => void) => void;
            focusApp: () => Promise<boolean>;
            triggerScheduleAlert: (data: { title: string; description?: string; time: string }) => Promise<boolean>;
            showAlert: (appName: string, remaining: number) => Promise<void>;
            takeBreak: () => Promise<void>;
            onTriggerBreak: (callback: (appName: string) => void) => void;
            extendSession: (appName: string) => Promise<void>;
            onSessionExtended: (callback: (appName: string) => void) => void;
            onWindowChanged: (callback: (win: any) => void) => (() => void);
            toggleWidget: () => Promise<boolean>;
            toggleObjectiveWidget: () => Promise<boolean>;
            toggleHabitWidget: () => Promise<boolean>;
            resizeWidgetWindow: (type: string, height: number) => Promise<boolean>;
            cohereChat: (message: string, preamble: string, apiKey?: string, chatHistory?: { role: string; message: string }[]) => Promise<{ success: boolean; text?: string; error?: string }>;
            getGoogleTTS: (text: string, lang?: string) => Promise<{ success: boolean; audioUrls?: string[]; audioDataUrl?: string; error?: string }>;
            speechRecognize: (audioBase64: string, mimeType?: string) => Promise<{ success: boolean; transcript?: string; error?: string }>;
            getZoomFactor: () => number;
            setZoomFactor: (factor: number) => void;
            closeMiniTimer: () => Promise<boolean>;
            toggleMiniTimer: () => Promise<boolean>;
            sendTimerCommand: (cmd: { action: string; value?: any }) => Promise<boolean>;
            onTimerCommand: (callback: (cmd: { action: string; value?: any }) => void) => (() => void);
            checkForUpdates?: () => Promise<any>;
            installUpdate?: () => void;
            onUpdateStatus?: (callback: (status: any) => void) => (() => void);
        };
    }

    // Custom elements for Electron
    // Note: Standard HTML elements are provided by @types/react
}

export {};
