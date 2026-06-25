const { contextBridge, ipcRenderer, webFrame } = require('electron');

// Set default zoom factor to 76% on load
try {
    webFrame.setZoomFactor(0.76);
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
    toggleHabitWidget: () => ipcRenderer.invoke('toggle-habit-widget'),
    getZoomFactor: () => webFrame.getZoomFactor(),
    setZoomFactor: (factor) => webFrame.setZoomFactor(factor),
});
