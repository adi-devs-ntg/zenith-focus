const { contextBridge, ipcRenderer, webFrame } = require('electron');

// Set saved zoom factor (default 69%) on load
try {
    let initialZoom = 0.69;
    try {
        const saved = parseFloat(window.localStorage?.getItem('zenith_zoom_factor') || '');
        if (Number.isFinite(saved) && saved > 0.3 && saved <= 2) {
            initialZoom = saved;
        }
    } catch {}
    webFrame.setZoomFactor(initialZoom);
} catch (e) {
    console.error("Failed to set initial zoom factor:", e);
}

// Listen for set-zoom IPC messages from the main process
ipcRenderer.on('set-zoom', (_, factor) => {
    try {
        webFrame.setZoomFactor(factor);
        window.dispatchEvent(new Event('resize'));
    } catch (e) {
        console.error("Failed to update zoom factor via IPC:", e);
    }
});

contextBridge.exposeInMainWorld('electronAPI', {
    getCapabilities: () => ipcRenderer.invoke('get-capabilities'),
    getActiveWindow: () => ipcRenderer.invoke('get-active-window'),
    killProcess: (pid) => ipcRenderer.invoke('kill-process', pid),
    onBlockSite: (callback) => ipcRenderer.on('block-site', (_, url) => callback(url)),
    focusApp: () => ipcRenderer.invoke('focus-app'),
    openExternal: (url) => ipcRenderer.invoke('open-external', url),
    triggerScheduleAlert: (data) => ipcRenderer.invoke('trigger-schedule-alert', data),
    triggerIdleAlert: (data) => ipcRenderer.invoke('trigger-idle-alert', data),
    setAlwaysOnTop: (flag) => ipcRenderer.invoke('set-always-on-top', flag),
    showAlert: (appName, remaining) => ipcRenderer.invoke('show-alert', { appName, remaining }),
    takeBreak: () => ipcRenderer.invoke('take-break'),
    onTriggerBreak: (callback) => ipcRenderer.on('trigger-break', (_, appName) => callback(appName)),
    extendSession: (appName) => ipcRenderer.invoke('extend-session', { appName }),
    onSessionExtended: (callback) => ipcRenderer.on('session-extended', (_, appName) => callback(appName)),
    onWindowChanged: (callback) => {
        const subscription = (_, win) => callback(win);
        ipcRenderer.on('window-changed', subscription);
        return () => ipcRenderer.removeListener('window-changed', subscription);
    },
    toggleWidget: () => ipcRenderer.invoke('toggle-widget'),
    toggleObjectiveWidget: () => ipcRenderer.invoke('toggle-objective-widget'),
    toggleHabitWidget: (habitId) => ipcRenderer.invoke('toggle-habit-widget', habitId),
    resizeWidgetWindow: (type, height) => ipcRenderer.invoke('resize-widget-window', { type, height }),
    cohereChat: (message, preamble, apiKey, chatHistory) => ipcRenderer.invoke('cohere-chat', { message, preamble, apiKey, chatHistory }),
    geminiChat: (payload) => ipcRenderer.invoke('gemini-chat', payload),
    geminiTranscribe: (payload) => ipcRenderer.invoke('gemini-transcribe', payload),
    getGoogleTTS: (text, lang) => ipcRenderer.invoke('get-google-tts', { text, lang }),
    speakNative: (text, preferBritish, voiceName) => ipcRenderer.invoke('speak-native', { text, preferBritish, voiceName }),
    stopNativeSpeech: () => ipcRenderer.invoke('stop-native-speech'),
    speechRecognize: (audioBase64, mimeType) => ipcRenderer.invoke('speech-recognize', { audioBase64, mimeType }),
    startVoiceInput: () => ipcRenderer.invoke('start-voice-input'),
    stopVoiceInput: () => ipcRenderer.invoke('stop-voice-input'),
    onVoiceText: (callback) => {
        const subscription = (_, data) => callback(data);
        ipcRenderer.on('voice-text', subscription);
        return () => ipcRenderer.removeListener('voice-text', subscription);
    },
    onVoiceState: (callback) => {
        const subscription = (_, state) => callback(state);
        ipcRenderer.on('voice-state', subscription);
        return () => ipcRenderer.removeListener('voice-state', subscription);
    },
    getZoomFactor: () => webFrame.getZoomFactor(),
    setZoomFactor: (factor) => {
        webFrame.setZoomFactor(factor);
        ipcRenderer.invoke('sync-zoom-factor', factor).catch(() => {});
    },
    closeMiniTimer: () => ipcRenderer.invoke('close-mini-timer'),
    getMiniTimerBounds: () => ipcRenderer.invoke('get-mini-timer-bounds'),
    setMiniTimerBounds: (bounds) => ipcRenderer.invoke('set-mini-timer-bounds', bounds),
    toggleMiniTimer: () => ipcRenderer.invoke('toggle-mini-timer'),
    updateEmergencyOverlay: (payload) => ipcRenderer.invoke('update-emergency-overlay', payload),
    showFloatingPopup: (payload) => ipcRenderer.invoke('show-floating-popup', payload),
    getFloatingPopupData: () => ipcRenderer.invoke('get-floating-popup-data'),
    closeFloatingPopup: () => ipcRenderer.invoke('close-floating-popup'),
    closeYouTubeTab: () => ipcRenderer.invoke('close-youtube-tab'),
    closeBrowserTab: (matchTerm, winUrl, winTitle) => ipcRenderer.invoke('close-browser-tab', { matchTerm, winUrl, winTitle }),
    isYouTubeOpen: () => ipcRenderer.invoke('is-youtube-open'),
    onFloatingPopupData: (callback) => {
        const subscription = (_, payload) => callback(payload);
        ipcRenderer.on('floating-popup-data', subscription);
        return () => ipcRenderer.removeListener('floating-popup-data', subscription);
    },
    sendFloatingPopupAction: (action) => ipcRenderer.invoke('floating-popup-action', action),
    onFloatingPopupAction: (callback) => {
        const subscription = (_, action) => callback(action);
        ipcRenderer.on('floating-popup-action', subscription);
        return () => ipcRenderer.removeListener('floating-popup-action', subscription);
    },
    sendTimerCommand: (cmd) => ipcRenderer.invoke('timer-command', cmd),
    onTimerCommand: (callback) => {
        const subscription = (_, cmd) => callback(cmd);
        ipcRenderer.on('timer-command', subscription);
        return () => ipcRenderer.removeListener('timer-command', subscription);
    },
    getAppVersion: () => ipcRenderer.invoke('get-app-version'),
    checkForUpdates: () => ipcRenderer.invoke('check-for-updates'),
    installUpdate: () => ipcRenderer.invoke('install-update'),
    onUpdateStatus: (callback) => {
        const subscription = (_, status) => callback(status);
        ipcRenderer.on('update-status', subscription);
        return () => ipcRenderer.removeListener('update-status', subscription);
    },
    minimizeWindow: () => ipcRenderer.invoke('window-minimize'),
    maximizeWindow: () => ipcRenderer.invoke('window-maximize'),
    closeWindow: () => ipcRenderer.invoke('window-close'),
    isWindowMaximized: () => ipcRenderer.invoke('is-window-maximized'),
    googleSignInBrowser: (firebaseConfig) => ipcRenderer.invoke('google-sign-in-browser', firebaseConfig),
    cancelGoogleSignIn: () => ipcRenderer.invoke('cancel-google-sign-in'),
    onMaximizeChanged: (callback) => {
        const subscription = (_, isMax) => callback(isMax);
        ipcRenderer.on('window-maximize-changed', subscription);
        return () => ipcRenderer.removeListener('window-maximize-changed', subscription);
    },
});
