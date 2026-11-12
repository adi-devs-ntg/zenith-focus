const { app, BrowserWindow, ipcMain, Menu, Tray, nativeImage, Notification, session } = require('electron');
const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');
const { autoUpdater } = require('electron-updater');

// Aggressive garbage collection and memory limit to keep app lightweight
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=256');
app.commandLine.appendSwitch('enable-speech-dispatcher');
app.commandLine.appendSwitch('enable-features', 'AudioServiceOutOfProcess');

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
let wallpaperWindow = null;
let tray = null;
let isQuitting = false;
let alertWindow = null;
let goalWidgetWindow = null;
let objectiveWidgetWindow = null;
let habitWidgetWindow = null;
const habitWidgetWindows = new Map(); // habitId -> BrowserWindow
let miniTimerWindow = null;
const statePath = path.join(app.getPath('userData'), 'window-state.json');

function getWindowState() {
    try {
        if (fs.existsSync(statePath)) {
            const parsed = JSON.parse(fs.readFileSync(statePath, 'utf8'));
            if (parsed && typeof parsed.width === 'number' && parsed.width >= 800 && typeof parsed.height === 'number' && parsed.height >= 600) {
                if (parsed.x >= 0 && parsed.y >= 0) {
                    return parsed;
                }
                return { width: parsed.width, height: parsed.height };
            }
        }
    } catch (e) {
        console.error('Failed to load window state', e);
    }
    return { width: 1200, height: 800 }; // Default
}

function saveWindowState() {
    if (!mainWindow || mainWindow.isMinimized() || mainWindow.isMaximized()) return;
    try {
        const bounds = mainWindow.getBounds();
        if (bounds.x >= 0 && bounds.y >= 0) {
            fs.writeFileSync(statePath, JSON.stringify(bounds));
        }
    } catch (e) {
        console.error('Failed to save window state', e);
    }
}

function getAppIcon() {
    const candidatePaths = [
        path.join(app.getAppPath(), 'build/icon.ico'),
        path.join(app.getAppPath(), 'build/icon.png'),
        path.join(app.getAppPath(), 'dist/favicon.ico'),
        path.join(app.getAppPath(), 'public/favicon.ico'),
        path.join(__dirname, '../build/icon.ico'),
        path.join(__dirname, '../build/icon.png'),
        path.join(__dirname, '../dist/favicon.ico'),
        path.join(__dirname, '../public/favicon.ico'),
        path.join(process.resourcesPath, 'app.asar/build/icon.ico'),
        path.join(process.resourcesPath, 'app.asar/build/icon.png'),
        path.join(process.resourcesPath, 'app.asar/dist/favicon.ico'),
        path.join(process.resourcesPath, 'app.asar/public/favicon.ico')
    ];
    for (const p of candidatePaths) {
        if (fs.existsSync(p)) {
            const img = nativeImage.createFromPath(p);
            if (!img.isEmpty()) return img;
            return p;
        }
    }
    return path.join(__dirname, '../public/favicon.ico');
}

function createWindow() {
    const state = getWindowState();
    const appIcon = getAppIcon();

    mainWindow = new BrowserWindow({
        width: state.width || 1200,
        height: state.height || 800,
        icon: appIcon,
        ...(state.x !== undefined && state.y !== undefined ? { x: state.x, y: state.y } : {}),
        backgroundColor: '#050505', // Match app background
        titleBarStyle: 'hidden',
        resizable: true,
        minWidth: 800,
        minHeight: 600,
        show: true,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            nodeIntegration: false,
            contextIsolation: true, // Secure default
            webviewTag: true, // Enable webview for SafeViewer
            backgroundThrottling: false, // Prevent timer slowdown when minimized
        },
    });

    mainWindow.once('ready-to-show', () => {
        mainWindow.show();
        mainWindow.focus();
    });

    mainWindow.on('close', (event) => {
        if (!isQuitting) {
            event.preventDefault();
            mainWindow.hide();
            return false;
        }
        saveWindowState();
    });

    mainWindow.on('resize', saveWindowState);
    mainWindow.on('blur', saveWindowState);

    mainWindow.on('minimize', () => {
        console.log('[Main] Main window minimized - showing mini timer');
        createMiniTimerWindow();
    });

    mainWindow.on('maximize', () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('window-maximize-changed', true);
        }
    });

    mainWindow.on('unmaximize', () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('window-maximize-changed', false);
        }
    });

    mainWindow.on('hide', () => {
        console.log('[Main] Main window hidden - showing mini timer');
        if (!isQuitting) {
            createMiniTimerWindow();
        }
    });

    mainWindow.on('restore', () => {
        console.log('[Main] Main window restored - hiding mini timer');
        if (miniTimerWindow && !miniTimerWindow.isDestroyed()) {
            miniTimerWindow.destroy();
            miniTimerWindow = null;
        }
    });

    mainWindow.on('show', () => {
        console.log('[Main] Main window shown - hiding mini timer');
        if (miniTimerWindow && !miniTimerWindow.isDestroyed()) {
            miniTimerWindow.destroy();
            miniTimerWindow = null;
        }
    });

    mainWindow.on('focus', () => {
        if (mainWindow && !mainWindow.isMinimized() && mainWindow.isVisible()) {
            if (miniTimerWindow && !miniTimerWindow.isDestroyed()) {
                miniTimerWindow.destroy();
                miniTimerWindow = null;
            }
        }
    });

    const isDev = process.env.NODE_ENV === 'development';

    if (isDev) {
        mainWindow.loadURL('http://localhost:3005').catch(() => {
            if (fs.existsSync(path.join(__dirname, '../dist/index.html'))) {
                mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
            }
        });
        mainWindow.webContents.openDevTools();

        mainWindow.webContents.on('did-fail-load', (e, errorCode, errorDescription) => {
            console.log('Dev server not ready yet, loading local build...', errorDescription);
            if (fs.existsSync(path.join(__dirname, '../dist/index.html'))) {
                mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
            }
        });
    } else {
        mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
    }

    mainWindow.on('closed', () => {
        mainWindow = null;
    });
}

function createWallpaperWindow() {
    if (wallpaperWindow) return;

    const { screen } = require('electron');
    const primaryDisplay = screen.getPrimaryDisplay();
    const { width, height } = primaryDisplay.bounds;

    wallpaperWindow = new BrowserWindow({
        width,
        height,
        x: primaryDisplay.bounds.x,
        y: primaryDisplay.bounds.y,
        transparent: true,
        frame: false,
        type: 'desktop', // Works on Linux, ignored on Windows (handled below)
        skipTaskbar: true,
        enableLargerThanScreen: true,
        hasShadow: false,
        focusable: false,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            nodeIntegration: false,
            contextIsolation: true,
        }
    });

    const isDev = process.env.NODE_ENV === 'development';
    const url = isDev
        ? 'http://localhost:3005/?mode=wallpaper'
        : `file://${path.join(__dirname, '../dist/index.html')}?mode=wallpaper`;

    wallpaperWindow.loadURL(url);

    wallpaperWindow.on('closed', () => {
        wallpaperWindow = null;
    });

    wallpaperWindow.webContents.on('did-finish-load', () => {
        // Windows hack to put the window behind desktop icons
        if (process.platform === 'win32') {
            const hwnd = wallpaperWindow.getNativeWindowHandle().readInt32LE(0);
            const scriptPath = path.join(__dirname, 'set-wallpaper.ps1');
            exec(`powershell -ExecutionPolicy Bypass -File "${scriptPath}" ${hwnd}`, (err) => {
                if (err) console.error("[Main] Wallpaper attach failed", err);
                else console.log("[Main] Wallpaper attached successfully");
            });
        }
    });
}

function createMiniTimerWindow() {
    if (miniTimerWindow && !miniTimerWindow.isDestroyed()) {
        miniTimerWindow.show();
        miniTimerWindow.focus();
        return;
    }

    const { screen } = require('electron');
    const primaryDisplay = screen.getPrimaryDisplay();
    const workArea = primaryDisplay.workArea || { x: 0, y: 0, width: 1920, height: 1080 };
    const winWidth = 142;
    const winHeight = 52;
    const x = Math.round((workArea.x || 0) + workArea.width - winWidth - 24);
    const y = Math.round((workArea.y || 0) + 28);

    miniTimerWindow = new BrowserWindow({
        width: winWidth,
        height: winHeight,
        minWidth: 100,
        minHeight: 40,
        maxWidth: 320,
        maxHeight: 160,
        icon: getAppIcon(),
        x,
        y,
        transparent: true,
        backgroundColor: '#00000000',
        frame: false,
        alwaysOnTop: true,
        skipTaskbar: true,
        resizable: true,
        hasShadow: false,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            nodeIntegration: false,
            contextIsolation: true,
            backgroundThrottling: false,
        },
    });

    miniTimerWindow.setAlwaysOnTop(true, 'screen-saver');
    miniTimerWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

    const isDev = process.env.NODE_ENV === 'development';
    const url = isDev
        ? 'http://localhost:3005/?mode=mini-timer'
        : `file://${path.join(__dirname, '../dist/index.html')}?mode=mini-timer`;

    console.log(`[Main] Loading Mini Timer Window: ${url}`);
    miniTimerWindow.loadURL(url).catch(() => {
        if (fs.existsSync(path.join(__dirname, '../dist/index.html'))) {
            miniTimerWindow.loadFile(path.join(__dirname, '../dist/index.html'), { query: { mode: 'mini-timer' } });
        }
    });

    miniTimerWindow.webContents.on('did-fail-load', () => {
        if (fs.existsSync(path.join(__dirname, '../dist/index.html'))) {
            miniTimerWindow.loadFile(path.join(__dirname, '../dist/index.html'), { query: { mode: 'mini-timer' } });
        }
    });

    miniTimerWindow.on('closed', () => {
        miniTimerWindow = null;
    });
}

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

    // Position Goal at bottom right, Habit to the left or above Goal
    let x, y, windowHeight, windowWidth = 360;
    if (type === 'goal') {
        x = width - 380;
        y = height - 200;
        windowHeight = 180;
    } else if (type === 'objective') {
        x = width - 380;
        y = height - 480;
        windowHeight = 260;
    } else {
        // Habit Widget: Wider and comfortable default size
        windowWidth = 360;
        windowHeight = 480;
        x = width - 380; 
        y = height - windowHeight - 220; 
    }

    const newWin = new BrowserWindow({
        width: windowWidth,
        height: windowHeight,
        icon: getAppIcon(),
        x,
        y,
        transparent: true,
        backgroundColor: '#00000000',
        frame: false,
        alwaysOnTop: false,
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

function createSingleHabitWidgetWindow(habitId = 'default') {
    const existing = habitWidgetWindows.get(habitId);
    if (existing && !existing.isDestroyed()) {
        existing.show();
        existing.focus();
        return existing;
    }

    const { screen } = require('electron');
    const primaryDisplay = screen.getPrimaryDisplay();
    const { width, height } = primaryDisplay.workAreaSize;

    const openCount = habitWidgetWindows.size;
    const windowWidth = 340;
    const windowHeight = 118;
    const padding = 10;

    const x = width - windowWidth - 24;
    // Stack cards vertically with spacing
    const y = Math.max(24, height - 160 - (openCount * (windowHeight + padding)));

    const newWin = new BrowserWindow({
        width: windowWidth,
        height: windowHeight,
        minWidth: 260,
        minHeight: 100,
        maxWidth: 460,
        maxHeight: 200,
        icon: getAppIcon(),
        x,
        y,
        transparent: true,
        backgroundColor: '#00000000',
        frame: false,
        alwaysOnTop: false,
        skipTaskbar: true,
        resizable: true,
        hasShadow: false,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            nodeIntegration: false,
            contextIsolation: true,
            backgroundThrottling: false,
        },
    });

    habitWidgetWindows.set(habitId, newWin);

    const isDev = process.env.NODE_ENV === 'development';
    const url = isDev
        ? `http://localhost:3005/?mode=habit&habitId=${encodeURIComponent(habitId)}`
        : `file://${path.join(__dirname, '../dist/index.html')}?mode=habit&habitId=${encodeURIComponent(habitId)}`;

    console.log(`[Main] Loading Separate Habit Widget for [${habitId}]: ${url}`);
    newWin.loadURL(url);

    newWin.on('closed', () => {
        habitWidgetWindows.delete(habitId);
    });

    return newWin;
}

function createTray() {
    const appIcon = getAppIcon();

    // Fallback if icon doesn't exist (avoid crash)
    let icon = typeof appIcon === 'string' ? nativeImage.createFromPath(appIcon) : appIcon;
    if (!icon || icon.isEmpty()) {
        console.warn("Tray icon not found, using empty/fallback");
        icon = nativeImage.createEmpty();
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
if (gotTheLock) {
    app.on('second-instance', (event, commandLine, workingDirectory) => {
        if (mainWindow) {
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.show();
            mainWindow.focus();
        }
    });
}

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
                            browserWindow.webContents.send('set-zoom', 0.69);
                        }
                    }
                },
                { 
                    label: 'Zoom In', 
                    accelerator: 'CommandOrControl+=',
                    click: (menuItem, browserWindow) => {
                        if (browserWindow && !browserWindow.isDestroyed()) {
                            browserWindow.webContents.send('set-zoom', 0.69);
                        }
                    }
                },
                { 
                    label: 'Zoom In (Hidden)', 
                    accelerator: 'CommandOrControl+Shift+=',
                    visible: false,
                    click: (menuItem, browserWindow) => {
                        if (browserWindow && !browserWindow.isDestroyed()) {
                            browserWindow.webContents.send('set-zoom', 0.69);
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
    // createWallpaperWindow(); // Migrated to omen-desktop-bundle

    // Automatically allow media and audio capture for speech input
    session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
        if (permission === 'media' || permission === 'audio' || permission === 'notifications') {
            callback(true);
        } else {
            callback(true);
        }
    });

    session.defaultSession.setPermissionCheckHandler((webContents, permission) => {
        return true;
    });

    createWindow();

    // Enable auto-startup on login
    app.setLoginItemSettings({
        openAtLogin: true,
        path: app.getPath('exe'),
    });

    // --- Silent Background Auto-Updater Configuration ---
    // Uses differential blockmap downloads so only modified code is fetched, not the whole installer.
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.allowPrerelease = false;

    autoUpdater.on('checking-for-update', () => {
        console.log('[AutoUpdater] Checking for updates in background...');
    });

    autoUpdater.on('update-available', (info) => {
        console.log('[AutoUpdater] Update available:', info.version, '- Downloading silently in background...');
        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('update-status', { status: 'available', version: info.version });
        }
    });

    autoUpdater.on('update-not-available', () => {
        console.log('[AutoUpdater] App is up to date.');
        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('update-status', { status: 'up-to-date' });
        }
    });

    autoUpdater.on('download-progress', (progressObj) => {
        console.log(`[AutoUpdater] Download speed: ${progressObj.bytesPerSecond} - Downloaded ${progressObj.percent.toFixed(1)}%`);
        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('update-status', { 
                status: 'downloading', 
                percent: progressObj.percent, 
                bytesPerSecond: progressObj.bytesPerSecond 
            });
        }
    });

    autoUpdater.on('update-downloaded', (info) => {
        console.log('[AutoUpdater] Update downloaded successfully. Will apply silently on restart.');
        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('update-status', { status: 'downloaded', version: info.version });
        }
    });

    autoUpdater.on('error', (err) => {
        console.warn('[AutoUpdater] Error checking/downloading update:', err?.message || err);
    });

    // Check for updates automatically in the background on startup (production only)
    if (app.isPackaged) {
        setTimeout(() => {
            autoUpdater.checkForUpdates().catch(e => console.warn('[AutoUpdater] Initial check error:', e?.message));
        }, 3000);
    }

    // Manual or scheduled IPC check trigger
    ipcMain.handle('check-for-updates', async () => {
        if (!app.isPackaged) {
            return { status: 'dev-mode', message: 'Auto-updates are active in packaged production builds.' };
        }
        try {
            const res = await autoUpdater.checkForUpdates();
            return { status: 'checked', updateInfo: res?.updateInfo };
        } catch (err) {
            return { status: 'error', error: err?.message };
        }
    });

    ipcMain.handle('install-update', () => {
        autoUpdater.quitAndInstall(false, true); // silent restart
    });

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

    ipcMain.handle('window-minimize', () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.minimize();
        }
    });

    ipcMain.handle('window-maximize', () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
            if (mainWindow.isMaximized()) {
                mainWindow.unmaximize();
            } else {
                mainWindow.maximize();
            }
            return mainWindow.isMaximized();
        }
        return false;
    });

    ipcMain.handle('window-close', () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.close();
        }
    });

    ipcMain.handle('is-window-maximized', () => {
        return mainWindow && !mainWindow.isDestroyed() ? mainWindow.isMaximized() : false;
    });

    ipcMain.handle('focus-app', () => {
        if (miniTimerWindow && !miniTimerWindow.isDestroyed()) {
            miniTimerWindow.destroy();
            miniTimerWindow = null;
        }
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

    ipcMain.handle('trigger-schedule-alert', (event, { title, description, time }) => {
        try {
            console.log(`[Main] Schedule Alert Triggered: ${title} at ${time}`);
            // 1. Show OS Native Notification if supported
            if (Notification.isSupported()) {
                const notif = new Notification({
                    title: `🎯 SCHEDULE ALERT: ${title}`,
                    body: description ? `${description} (Time: ${time})` : `Time to execute: ${time}. Zero excuses.`,
                    icon: getAppIcon(),
                    urgency: 'critical',
                    sound: true
                });
                notif.on('click', () => {
                    if (mainWindow) {
                        if (mainWindow.isMinimized()) mainWindow.restore();
                        mainWindow.show();
                        mainWindow.focus();
                    }
                });
                notif.show();
            }

            // 2. Bring window to front
            if (mainWindow) {
                if (mainWindow.isMinimized()) mainWindow.restore();
                mainWindow.show();
                mainWindow.setAlwaysOnTop(true, 'screen-saver');
                mainWindow.focus();
                mainWindow.flashFrame(true);
                setTimeout(() => {
                    if (mainWindow && !mainWindow.isDestroyed()) {
                        mainWindow.setAlwaysOnTop(false);
                    }
                }, 3000);
            }
            return true;
        } catch (err) {
            console.error('[Main] Failed to trigger schedule alert:', err);
            return false;
        }
    });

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

    ipcMain.handle('toggle-habit-widget', (event, habitId) => {
        console.log("[Main] IPC: toggle-habit-widget received for:", habitId);
        
        if (habitId && typeof habitId === 'string' && habitId !== 'all') {
            const win = habitWidgetWindows.get(habitId);
            if (win && !win.isDestroyed()) {
                win.destroy();
                habitWidgetWindows.delete(habitId);
                return false;
            } else {
                createSingleHabitWidgetWindow(habitId);
                return true;
            }
        }

        // If no habitId or 'all', toggle all open habit windows
        if (habitWidgetWindows.size > 0) {
            for (const [id, win] of habitWidgetWindows.entries()) {
                if (win && !win.isDestroyed()) win.destroy();
            }
            habitWidgetWindows.clear();
            return false;
        }

        createSingleHabitWidgetWindow('default');
        return true;
    });

    ipcMain.handle('toggle-mini-timer', () => {
        console.log("[Main] IPC: toggle-mini-timer received");
        if (miniTimerWindow && !miniTimerWindow.isDestroyed()) {
            miniTimerWindow.destroy();
            miniTimerWindow = null;
            return false;
        } else {
            createMiniTimerWindow();
            return true;
        }
    });

    ipcMain.handle('close-mini-timer', () => {
        if (miniTimerWindow && !miniTimerWindow.isDestroyed()) {
            miniTimerWindow.destroy();
            miniTimerWindow = null;
        }
        return true;
    });

    ipcMain.handle('get-mini-timer-bounds', () => {
        if (miniTimerWindow && !miniTimerWindow.isDestroyed()) {
            return miniTimerWindow.getBounds();
        }
        return null;
    });

    ipcMain.handle('set-mini-timer-bounds', (event, { x, y, width, height }) => {
        if (miniTimerWindow && !miniTimerWindow.isDestroyed()) {
            const current = miniTimerWindow.getBounds();
            const newW = Math.max(90, Math.min(360, Math.round(width !== undefined ? width : current.width)));
            const newH = Math.max(36, Math.min(180, Math.round(height !== undefined ? height : current.height)));
            const newX = Math.round(x !== undefined ? x : current.x);
            const newY = Math.round(y !== undefined ? y : current.y);
            miniTimerWindow.setBounds({
                x: newX,
                y: newY,
                width: newW,
                height: newH
            });
            return true;
        }
        return false;
    });

    ipcMain.handle('timer-command', (event, cmd) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('timer-command', cmd);
        }
        return true;
    });

    ipcMain.handle('resize-widget-window', (event, { type, height }) => {
        let targetWin = type === 'habit' ? habitWidgetWindow : type === 'objective' ? objectiveWidgetWindow : goalWidgetWindow;
        if (targetWin && !targetWin.isDestroyed()) {
            const bounds = targetWin.getBounds();
            const newHeight = Math.max(120, Math.min(600, height));
            // Keep window anchored at top-left or bottom-left nicely
            targetWin.setBounds({
                x: bounds.x,
                y: bounds.y + (bounds.height - newHeight),
                width: bounds.width,
                height: newHeight
            });
        }
        return true;
    });

    ipcMain.handle('cohere-chat', async (event, { message, preamble, apiKey, chatHistory }) => {
        const key = apiKey || 'gyBVExmGXvTtNVK0FXkqmAelIdlbxj52FKt5hKJu';
        // High instruction-following models prioritized
        const models = ['command-r-08-2024', 'command-r7b-12-2024', 'c4ai-aya-23'];
        
        for (const model of models) {
            try {
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 6000); // 6s per model

                const payload = {
                    message,
                    preamble,
                    model,
                    temperature: 0.7,
                    max_tokens: 160
                };
                if (Array.isArray(chatHistory) && chatHistory.length > 0) {
                    payload.chat_history = chatHistory;
                }

                const response = await fetch('https://api.cohere.com/v1/chat', {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${key}`,
                        'Content-Type': 'application/json',
                        'Accept': 'application/json'
                    },
                    body: JSON.stringify(payload),
                    signal: controller.signal
                });
                clearTimeout(timeoutId);

                if (response.ok) {
                    const data = await response.json();
                    const text = data.text || data.response?.text;
                    if (text) return { success: true, text };
                }
            } catch (err) {
                console.warn(`[Cohere Main IPC] Model ${model} skipped:`, err?.message || err);
            }
        }
        return { success: false, error: 'Cohere models unreachable or API key invalid.' };
    });

    ipcMain.handle('get-google-tts', async (event, { text, lang }) => {
        try {
            const cleanText = (text || '')
                .replace(/[\r\n]+/g, '. ')
                .replace(/[*_#`~—–•]/g, ' ')
                .replace(/["'“”‘’]/g, '')
                .replace(/\s+/g, ' ')
                .trim();
            if (!cleanText) return { success: false, error: 'Empty text' };

            const targetLang = lang || 'en-GB';

            // Split text into chunks <= 140 chars to bypass Google TTS query limit
            const splitTextIntoTTSChunks = (rawText, maxLength = 140) => {
                const rawSentences = rawText.split(/(?<=[.!?])\s+/);
                const chunks = [];
                let currentChunk = '';

                for (const sentence of rawSentences) {
                    const trimmed = sentence.trim();
                    if (!trimmed) continue;

                    if ((currentChunk + ' ' + trimmed).length <= maxLength) {
                        currentChunk = currentChunk ? `${currentChunk} ${trimmed}` : trimmed;
                    } else {
                        if (currentChunk) chunks.push(currentChunk);
                        if (trimmed.length > maxLength) {
                            const words = trimmed.split(' ');
                            let subChunk = '';
                            for (const word of words) {
                                if ((subChunk + ' ' + word).length <= maxLength) {
                                    subChunk = subChunk ? `${subChunk} ${word}` : word;
                                } else {
                                    if (subChunk) chunks.push(subChunk);
                                    subChunk = word;
                                }
                            }
                            currentChunk = subChunk;
                        } else {
                            currentChunk = trimmed;
                        }
                    }
                }
                if (currentChunk) chunks.push(currentChunk);
                return chunks;
            };

            const chunks = splitTextIntoTTSChunks(cleanText, 140);

            // Fetch all chunks in parallel for near-instant latency
            const fetchChunk = async (chunk) => {
                const gapisUrl = `https://translate.googleapis.com/translate_tts?client=gtx&ie=UTF-8&tl=${targetLang}&q=${encodeURIComponent(chunk)}`;
                let res = await fetch(gapisUrl, {
                    headers: {
                        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
                    }
                }).catch(() => null);

                if (!res || !res.ok) {
                    const fallbackUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(chunk)}&tl=${targetLang}&client=tw-ob`;
                    res = await fetch(fallbackUrl, {
                        headers: {
                            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                            'Referer': 'https://translate.google.com/'
                        }
                    }).catch(() => null);
                }

                if (res && res.ok) {
                    const arrayBuffer = await res.arrayBuffer();
                    const base64Audio = Buffer.from(arrayBuffer).toString('base64');
                    return `data:audio/mp3;base64,${base64Audio}`;
                }
                return null;
            };

            const chunkResults = await Promise.all(chunks.map(chunk => fetchChunk(chunk)));
            const audioUrls = chunkResults.filter(Boolean);

            if (audioUrls.length === 0) {
                return { success: false, error: 'Failed to synthesize Google voice chunks' };
            }

            return { success: true, audioUrls, audioDataUrl: audioUrls[0] };
        } catch (err) {
            console.error('[Google TTS Main Error]', err);
            return { success: false, error: err.message };
        }
    });

    // Native Speech Recognition bridge using audio buffer to speech API fallback
    ipcMain.handle('speech-recognize', async (event, { audioBase64, mimeType }) => {
        try {
            if (!audioBase64) return { success: false, error: 'No audio data' };
            const audioBuffer = Buffer.from(audioBase64, 'base64');

            // Send to Google Chrome Speech Recognition endpoint
            const response = await fetch('https://www.google.com/speech-api/v2/recognize?output=json&lang=en-US&key=AIzaSyA_placeholder', {
                method: 'POST',
                headers: {
                    'Content-Type': mimeType || 'audio/webm;codecs=opus',
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
                },
                body: audioBuffer
            }).catch(() => null);

            if (response && response.ok) {
                const text = await response.text();
                const lines = text.split('\n').filter(Boolean);
                for (const line of lines) {
                    try {
                        const json = JSON.parse(line);
                        if (json.result && json.result[0]?.alternative[0]?.transcript) {
                            return { success: true, transcript: json.result[0].alternative[0].transcript };
                        }
                    } catch (_) {}
                }
            }
            return { success: false, error: 'Could not transcribe speech' };
        } catch (e) {
            console.error('[Speech Recognize IPC Error]', e);
            return { success: false, error: e.message };
        }
    });

    ipcMain.handle('show-alert', async (event, { appName, remaining }) => {
        console.log(`[Main] Suppressed Show Alert Request for ${appName}`);
        if (alertWindow && !alertWindow.isDestroyed()) {
            alertWindow.destroy();
            alertWindow = null;
        }
        return { success: true };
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
    }, 5000); // 5s interval to save massive CPU cycles (was 1.5s)
});

    // ── Payment: open checkout URL in system browser ──────────────────────
    const { shell } = require('electron');

    ipcMain.handle('open-external', async (event, url) => {
        // Whitelist only trusted domains for security
        const allowedHosts = [
            'checkout.stripe.com',
            'razorpay.com',
            'api.razorpay.com',
            'github.com',
            'zenithfocus.app',
            'localhost'
        ];
        try {
            const parsed = new URL(url);
            const isAllowed = allowedHosts.some(host => parsed.hostname === host || parsed.hostname.endsWith('.' + host));
            if (!isAllowed) {
                console.warn('[Main] Blocked external URL (not whitelisted):', url);
                return { success: false, error: 'URL not in whitelist' };
            }
            await shell.openExternal(url);
            return { success: true };
        } catch (e) {
            console.error('[Main] Failed to open external URL:', e);
            return { success: false, error: e.message };
        }
    });

    // ── Subscription status refresh IPC ───────────────────────────────────
    ipcMain.handle('subscription-updated', async () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('subscription-updated');
        }
        return { success: true };
    });
    // ─────────────────────────────────────────────────────────────────────

    app.on('window-all-closed', () => {
        if (process.platform !== 'darwin' && !goalWidgetWindow && !objectiveWidgetWindow && !habitWidgetWindow) {
            app.quit();
        }
    });
