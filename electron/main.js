const { app, BrowserWindow, ipcMain, Menu, Tray, nativeImage } = require('electron');
const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');
const { autoUpdater } = require('electron-updater');

console.log("[Main] Zenith Focus Engine starting up...");

let lastActiveWindow = null;
let activeWinModule = null;

async function getActiveWinModule() {
    if (!activeWinModule) {
        try {
            console.log("[Main] Attempting to import active-win...");
            activeWinModule = await import('active-win');
            console.log("[Main] active-win imported successfully");
        } catch (e) {
            console.error("[Main] CRITICAL: Failed to import active-win:", e);
        }
    }
    return activeWinModule;
}

// Handle Active Window Check
ipcMain.handle('get-active-window', async () => {
    try {
        const activeWinFunc = await getActiveWinModule();
        if (!activeWinFunc) return null;
        const fn = typeof activeWinFunc.default === 'function' ? activeWinFunc.default : (typeof activeWinFunc === 'function' ? activeWinFunc : null);
        if (!fn) return null;
        const result = await fn();
        return result;
    } catch (e) {
        console.error("[Main] Error in get-active-window handler:", e);
        return null;
    }
});

// Handle Process Kill (The "Bite")
ipcMain.handle('kill-process', async (event, pid) => {
    if (!pid) return false;
    return new Promise((resolve) => {
        // Windows specific force kill
        exec(`taskkill /F /PID ${pid}`, (error) => {
            if (error) {
                console.error('Failed to kill process:', error);
                resolve(false);
            } else {
                console.log('Distraction eliminated:', pid);
                resolve(true);
            }
        });
    });
});

let mainWindow;
let tray = null;
let isQuitting = false;
let alertWindow = null;
let goalWidgetWindow = null;
let objectiveWidgetWindow = null;
let habitWidgetWindow = null;
const statePath = path.join(app.getPath('userData'), 'window-state.json');

function getWindowState() {
    try {
        if (fs.existsSync(statePath)) {
            return JSON.parse(fs.readFileSync(statePath, 'utf8'));
        }
    } catch (e) {
        console.error('Failed to load window state', e);
    }
    return { width: 1200, height: 800 }; // Default
}

function saveWindowState() {
    if (!mainWindow) return;
    try {
        const bounds = mainWindow.getBounds();
        fs.writeFileSync(statePath, JSON.stringify(bounds));
    } catch (e) {
        console.error('Failed to save window state', e);
    }
}

function createWindow() {
    const state = getWindowState();

    mainWindow = new BrowserWindow({
        width: state.width,
        height: state.height,
        x: state.x,
        y: state.y,
        backgroundColor: '#050505', // Match app background
        titleBarStyle: 'hidden',
        resizable: true,
        minWidth: 800,
        minHeight: 600,
        titleBarOverlay: {
            color: '#050505',
            symbolColor: '#ffffff',
            height: 30
        },
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            nodeIntegration: false,
            contextIsolation: true, // Secure default
            webviewTag: true, // Enable webview for SafeViewer
        },
    });

    mainWindow.on('close', (event) => {
        if (!isQuitting) {
            event.preventDefault();
            mainWindow.hide();
            return false;
        }
        saveWindowState();
    });

    mainWindow.on('resize', saveWindowState); // Optional: save on resize instantly? might be too frequent. 
    // Better to save on close, but if app crashes, changes lost. 
    // Let's stick to safe-guarding on close + strict debouncing if we wanted, 
    // but for now 'close' is standard. 'resize' is good if user just keeps it open.
    // Let's rely on 'close' and maybe 'blur' to be safe.
    mainWindow.on('blur', saveWindowState);

    const isDev = process.env.NODE_ENV === 'development';

    if (isDev) {
        mainWindow.loadURL('http://localhost:3005');
        mainWindow.webContents.openDevTools();
    } else {
        mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
    }

    mainWindow.on('closed', () => {
        mainWindow = null;
    });
}

function createTray() {
    const isDev = process.env.NODE_ENV === 'development';
    const iconPath = isDev
        ? path.join(app.getAppPath(), 'public', 'favicon.ico')
        : path.join(app.getAppPath(), 'dist', 'favicon.ico'); // Ensure this exists in build

    // Fallback if icon doesn't exist (avoid crash)
    let icon = nativeImage.createFromPath(iconPath);
    if (icon.isEmpty()) {
        console.warn("Tray icon not found at:", iconPath);
    }

    tray = new Tray(icon);
    tray.setToolTip('Zenith Focus');

    const contextMenu = Menu.buildFromTemplate([
        {
            label: 'Show Zenith Focus',
            click: () => {
                if (mainWindow) {
                    mainWindow.show();
                    mainWindow.focus();
                } else {
                    createWindow();
                }
            }
        },
        { type: 'separator' },
        {
            label: 'Quit',
            click: () => {
                isQuitting = true;
                app.quit();
            }
        }
    ]);

    tray.setContextMenu(contextMenu);

    tray.on('click', () => {
        if (mainWindow) {
            if (mainWindow.isVisible()) {
                if (mainWindow.isFocused()) {
                    mainWindow.hide();
                } else {
                    mainWindow.focus();
                }
            } else {
                mainWindow.show();
                mainWindow.focus();
            }
        }
    });
}

const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
    console.log("[Main] Another instance is already running. Quitting.");
    app.quit();
} else {
    app.on('second-instance', (event, commandLine, workingDirectory) => {
        if (mainWindow) {
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.show();
            mainWindow.focus();
        }
    });

    app.whenReady().then(() => {
    // Create a minimal menu to enable shortcuts like Zoom
    const menuTemplate = [
        {
            label: 'View',
            submenu: [
                { role: 'reload' },
                { role: 'forceReload' },
                { role: 'toggleDevTools' },
                { type: 'separator' },
                { 
                    label: 'Actual Size', 
                    accelerator: 'CommandOrControl+0',
                    click: (menuItem, browserWindow) => {
                        if (browserWindow && !browserWindow.isDestroyed()) {
                            browserWindow.webContents.send('set-zoom', 0.76);
                        }
                    }
                },
                { 
                    label: 'Zoom In', 
                    accelerator: 'CommandOrControl+=',
                    click: (menuItem, browserWindow) => {
                        if (browserWindow && !browserWindow.isDestroyed()) {
                            browserWindow.webContents.send('set-zoom', 0.76);
                        }
                    }
                },
                { 
                    label: 'Zoom In (Hidden)', 
                    accelerator: 'CommandOrControl+Shift+=',
                    visible: false,
                    click: (menuItem, browserWindow) => {
                        if (browserWindow && !browserWindow.isDestroyed()) {
                            browserWindow.webContents.send('set-zoom', 0.76);
                        }
                    }
                },
                { 
                    label: 'Zoom Out', 
                    accelerator: 'CommandOrControl+-',
                    click: (menuItem, browserWindow) => {
                        if (browserWindow && !browserWindow.isDestroyed()) {
                            browserWindow.webContents.send('set-zoom', 0.69);
                        }
                    }
                },
                { type: 'separator' },
                { role: 'togglefullscreen' }
            ]
        },
        {
            label: 'Window',
            submenu: [
                { role: 'minimize' },
                { role: 'close' }
            ]
        }
    ];
    const menu = Menu.buildFromTemplate(menuTemplate);
    Menu.setApplicationMenu(menu);

    createTray();
    createWindow();

    // Check for updates automatically in the background
    autoUpdater.checkForUpdatesAndNotify();

    app.on('before-quit', () => {
        isQuitting = true;
    });

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        } else if (mainWindow) {
            mainWindow.show();
        }
    });

    ipcMain.handle('focus-app', () => {
        if (mainWindow) {
            console.log("[Main] Focusing Zenith Focus window");
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.show();
            mainWindow.setAlwaysOnTop(true, 'screen-saver');
            mainWindow.focus();
            setTimeout(() => {
                if (mainWindow && !mainWindow.isDestroyed()) {
                    mainWindow.setAlwaysOnTop(false);
                }
            }, 1500);
            return true;
        }
        return false;
    });

    function createWidgetWindow(type = 'goal') {
        const isGoal = type === 'goal';
        let targetWindow;
        if (type === 'goal') targetWindow = goalWidgetWindow;
        else if (type === 'objective') targetWindow = objectiveWidgetWindow;
        else if (type === 'habit') targetWindow = habitWidgetWindow;

        console.log(`[Main] createWidgetWindow called for ${type}. Current state: ${!!targetWindow}`);
        
        if (targetWindow) {
            console.log(`[Main] Destroying existing ${type} widget window`);
            targetWindow.destroy();
            if (isGoal) goalWidgetWindow = null;
            else if (type === 'objective') objectiveWidgetWindow = null;
            else if (type === 'habit') habitWidgetWindow = null;
            return;
        }

        console.log("[Main] Obtaining screen dimensions...");
        const { screen } = require('electron');
        const primaryDisplay = screen.getPrimaryDisplay();
        const { width, height } = primaryDisplay.workAreaSize;

        // Position Goal at bottom right, Objective above it, Habit to the left or above Objective
        let x, y, windowHeight, windowWidth = 320;
        if (type === 'goal') {
            x = width - 340;
            y = height - 180;
            windowHeight = 160;
        } else if (type === 'objective') {
            x = width - 340;
            y = height - 450;
            windowHeight = 260;
        } else {
            // Habit Widget: Placed directly above the Objective console, same exact width and X alignment.
            x = width - 340;
            windowHeight = 480;
            // Place it above Objective (bottom Y is height - 350, so subtract height of this widget + gap)
            y = height - 350 - windowHeight - 20; 
            windowWidth = 320;
        }

        const newWin = new BrowserWindow({
            width: windowWidth,
            height: windowHeight,
            x,
            y,
            transparent: true,
            backgroundColor: '#00000000',
            frame: false,
            alwaysOnTop: false,
            focusable: false,
            skipTaskbar: true,
            resizable: false,
            hasShadow: false,
            webPreferences: {
                preload: path.join(__dirname, 'preload.js'),
                nodeIntegration: false,
                contextIsolation: true,
            },
        });

        if (isGoal) goalWidgetWindow = newWin;
        else if (type === 'objective') objectiveWidgetWindow = newWin;
        else if (type === 'habit') habitWidgetWindow = newWin;

        const isDev = process.env.NODE_ENV === 'development';
        const mode = type === 'goal' ? 'widget' : type; // 'widget', 'objective', 'habit'
        const url = isDev
            ? `http://localhost:3005/?mode=${mode}`
            : `file://${path.join(__dirname, '../dist/index.html')}?mode=${mode}`;

        console.log(`[Main] Loading ${type} Widget Window: ${url}`);
        newWin.loadURL(url);

        newWin.on('closed', () => {
            if (isGoal) goalWidgetWindow = null;
            else if (type === 'objective') objectiveWidgetWindow = null;
            else if (type === 'habit') habitWidgetWindow = null;
        });
    }

    ipcMain.handle('toggle-widget', () => {
        console.log("[Main] IPC: toggle-widget received (Goal)");
        createWidgetWindow('goal');
        return true;
    });

    ipcMain.handle('toggle-objective-widget', () => {
        console.log("[Main] IPC: toggle-objective-widget received");
        createWidgetWindow('objective');
        return true;
    });

    ipcMain.handle('toggle-habit-widget', () => {
        console.log("[Main] IPC: toggle-habit-widget received");
        createWidgetWindow('habit');
        return true;
    });

    ipcMain.handle('show-alert', async (event, { appName, remaining }) => {
        console.log(`[Main] Show Alert Request for ${appName}`);
        if (alertWindow) {
            alertWindow.show();
            alertWindow.focus();
            alertWindow.setAlwaysOnTop(true, 'screen-saver');
            return;
        }

        const { width, height } = require('electron').screen.getPrimaryDisplay().workAreaSize;

        alertWindow = new BrowserWindow({
            width,
            height,
            x: 0,
            y: 0,
            transparent: true,
            frame: false,
            alwaysOnTop: true,
            skipTaskbar: true,
            resizable: false,
            hasShadow: false,
            webPreferences: {
                preload: path.join(__dirname, 'preload.js'),
                nodeIntegration: false,
                contextIsolation: true,
            },
        });

        alertWindow.setAlwaysOnTop(true, 'screen-saver');
        alertWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

        const isDev = process.env.NODE_ENV === 'development';
        const url = isDev
            ? `http://localhost:3005/?mode=alert&app=${encodeURIComponent(appName)}&remaining=${remaining}`
            : `file://${path.join(__dirname, '../dist/index.html')}?mode=alert&app=${encodeURIComponent(appName)}&remaining=${remaining}`;

        console.log(`[Main] Loading Alert Window: ${url}`);
        alertWindow.loadURL(url);

        // Force focus interval (temporary, clears on close)
        let focusInterval = setInterval(() => {
            if (alertWindow && !alertWindow.isDestroyed()) {
                alertWindow.moveTop();
                alertWindow.focus();
            } else {
                clearInterval(focusInterval);
            }
        }, 500);

        alertWindow.on('closed', () => {
            alertWindow = null;
            clearInterval(focusInterval);
        });
    });

    ipcMain.handle('take-break', (event, { appName } = {}) => {
        if (alertWindow) {
            alertWindow.destroy();
            alertWindow = null;
        }
        if (mainWindow) {
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.show();
            mainWindow.webContents.send('trigger-break', appName);
        }
    });

    ipcMain.handle('extend-session', (event, { appName } = {}) => {
        console.log(`[Main] Extend Session Request for ${appName}`);
        if (alertWindow) {
            alertWindow.destroy();
            alertWindow = null;
        }
        if (mainWindow) {
            mainWindow.webContents.send('session-extended', appName);
        }
    });

    setInterval(async () => {
        try {
            const activeWinFunc = await getActiveWinModule();
            if (!activeWinFunc) {
                console.error("[Main] active-win module not loaded");
                return;
            }
            
            // Standard active-win (v7+) exports the function as default if imported via require,
            // but if imported via dynamic import, it might be the function itself or have a .default property.
            const fn = typeof activeWinFunc.default === 'function' ? activeWinFunc.default : (typeof activeWinFunc === 'function' ? activeWinFunc : null);
            
            if (!fn) {
                console.error("[Main] active-win function not found in module");
                return;
            }

            const result = await fn();
            
            if (result && (!lastActiveWindow || lastActiveWindow.title !== result.title || lastActiveWindow.owner.processId !== result.owner.processId)) {
                lastActiveWindow = result;
                console.log(`[Main] Window Changed: "${result.title}" (${result.owner.name})`);
                if (mainWindow && !mainWindow.isDestroyed()) {
                    mainWindow.webContents.send('window-changed', result);
                }
            }
        } catch (e) {
            console.error("[Main] Error in background window monitor:", e);
        }
    }, 1500); // 1.5s interval is safer than 1s to avoid overloading during crashes
});

    app.on('window-all-closed', () => {
        if (process.platform !== 'darwin' && !goalWidgetWindow && !objectiveWidgetWindow && !habitWidgetWindow) {
            app.quit();
        }
    });
}
