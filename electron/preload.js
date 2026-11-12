const { contextBridge, ipcRenderer, webFrame } = require('electron');

// Set default zoom factor to 69% on load
try {
    webFrame.setZoomFactor(0.69);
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
    getActiveWindow: () => ipcRenderer.invoke('get-active-window'),
    killProcess: (pid) => ipcRenderer.invoke('kill-process', pid),
    onBlockSite: (callback) => ipcRenderer.on('block-site', (_, url) => callback(url)),
    focusApp: () => ipcRenderer.invoke('focus-app'),
    triggerScheduleAlert: (data) => ipcRenderer.invoke('trigger-schedule-alert', data),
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
    getGoogleTTS: (text, lang) => ipcRenderer.invoke('get-google-tts', { text, lang }),
    speechRecognize: (audioBase64, mimeType) => ipcRenderer.invoke('speech-recognize', { audioBase64, mimeType }),
    getZoomFactor: () => webFrame.getZoomFactor(),
    setZoomFactor: (factor) => webFrame.setZoomFactor(factor),
    closeMiniTimer: () => ipcRenderer.invoke('close-mini-timer'),
    getMiniTimerBounds: () => ipcRenderer.invoke('get-mini-timer-bounds'),
    setMiniTimerBounds: (bounds) => ipcRenderer.invoke('set-mini-timer-bounds', bounds),
    toggleMiniTimer: () => ipcRenderer.invoke('toggle-mini-timer'),
    sendTimerCommand: (cmd) => ipcRenderer.invoke('timer-command', cmd),
    onTimerCommand: (callback) => {
        const subscription = (_, cmd) => callback(cmd);
        ipcRenderer.on('timer-command', subscription);
        return () => ipcRenderer.removeListener('timer-command', subscription);
    },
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
    onMaximizeChanged: (callback) => {
        const subscription = (_, isMax) => callback(isMax);
        ipcRenderer.on('window-maximize-changed', subscription);
        return () => ipcRenderer.removeListener('window-maximize-changed', subscription);
    },
});
