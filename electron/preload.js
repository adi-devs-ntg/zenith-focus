const { contextBridge, ipcRenderer } = require('electron');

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
});
