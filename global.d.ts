import React from 'react';

declare global {
    interface Window {
        electronAPI: {
            getActiveWindow: () => Promise<any>;
            killProcess: (pid: number) => Promise<boolean>;
            onBlockSite: (callback: (url: string) => void) => void;
            focusApp: () => Promise<boolean>;
            openExternal?: (url: string) => Promise<boolean>;
            triggerScheduleAlert: (data: { title: string; description?: string; time: string }) => Promise<boolean>;
            triggerIdleAlert?: (data?: { title?: string; description?: string; idleMinutes?: number }) => Promise<boolean>;
            setAlwaysOnTop?: (flag: boolean) => Promise<boolean>;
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
            geminiChat?: (payload: {
                message: string;
                systemInstruction?: string;
                apiKey?: string;
                chatHistory?: { role: string; message: string }[];
                maxOutputTokens?: number;
                temperature?: number;
                responseMimeType?: string;
            }) => Promise<{ success: boolean; text?: string; model?: string; usage?: any; error?: string }>;
            geminiTranscribe?: (payload: {
                audioBase64: string;
                mimeType?: string;
                apiKey?: string;
            }) => Promise<{ success: boolean; transcript?: string; model?: string; usage?: any; error?: string }>;
            getGoogleTTS: (text: string, lang?: string) => Promise<{ success: boolean; audioUrls?: string[]; audioDataUrl?: string; error?: string }>;
            speechRecognize: (audioBase64: string, mimeType?: string) => Promise<{ success: boolean; transcript?: string; error?: string }>;
            startVoiceInput?: () => Promise<{ success: boolean; error?: string }>;
            stopVoiceInput?: () => Promise<{ success: boolean; error?: string }>;
            onVoiceText?: (callback: (data: { text: string; isFinal: boolean }) => void) => (() => void);
            onVoiceState?: (callback: (state: { listening: boolean; error?: string }) => void) => (() => void);
            getZoomFactor: () => number;
            setZoomFactor: (factor: number) => void;
            closeMiniTimer: () => Promise<boolean>;
            toggleMiniTimer: () => Promise<boolean>;
            updateEmergencyOverlay?: (payload: { appName: string; remainingSeconds: number } | null) => Promise<boolean>;
            showFloatingPopup?: (payload: any) => Promise<boolean>;
            getFloatingPopupData?: () => Promise<any>;
            closeFloatingPopup?: () => Promise<boolean>;
            closeYouTubeTab?: () => Promise<boolean>;
            closeBrowserTab?: (matchTerm?: string) => Promise<boolean>;
            isYouTubeOpen?: () => Promise<boolean>;
            onFloatingPopupData?: (callback: (payload: any) => void) => (() => void);
            sendFloatingPopupAction?: (action: any) => Promise<boolean>;
            onFloatingPopupAction?: (callback: (action: any) => void) => (() => void);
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
