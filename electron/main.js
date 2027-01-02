const { app, BrowserWindow, ipcMain, Menu, Tray, nativeImage, Notification, session, powerMonitor, screen, net } = require('electron');
const { exec, execFile } = require('child_process');
const http = require('http');
const https = require('https');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const { autoUpdater } = require('electron-updater');
let GoogleGenAIClass = null;
try {
    ({ GoogleGenAI: GoogleGenAIClass } = require('@google/genai'));
} catch (err) {
    console.warn('[Main] @google/genai module load deferred/unavailable:', err?.message || err);
}

const RENDERER_PORT = 17845;
const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.webmanifest': 'application/manifest+json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.wav': 'audio/wav',
    '.mp3': 'audio/mpeg',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.ttf': 'font/ttf',
    '.wasm': 'application/wasm',
    '.bin': 'application/octet-stream',
};

const BUNDLED_DIST_DIR = path.resolve(__dirname, '../dist');
const HOT_UPDATE_MANIFEST_URL = 'https://github.com/adi-devs-ntg/zenith-focus/releases/latest/download/hot-update.json';
const ALLOWED_UPDATE_HOSTS = new Set([
    'github.com',
    'objects.githubusercontent.com',
    'release-assets.githubusercontent.com',
    'github-releases.githubusercontent.com',
]);

let rendererServer = null;
let rendererBaseUrl = 'http://localhost:3005';
let activeDistDir = BUNDLED_DIST_DIR;
let pendingUpdateMode = null; // 'instant' | 'full' | null
let pendingHotVersion = null;
let updateReadyToInstall = false;
let hotUpdateInFlight = false;

function compareVersions(a, b) {
    const pa = String(a || '0.0.0').replace(/^v/, '').split('.').map(n => parseInt(n, 10) || 0);
    const pb = String(b || '0.0.0').replace(/^v/, '').split('.').map(n => parseInt(n, 10) || 0);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
        const diff = (pa[i] || 0) - (pb[i] || 0);
        if (diff !== 0) return diff;
    }
    return 0;
}

function getHotUpdateRoot() {
    return path.join(app.getPath('userData'), 'hot-update');
}

function readHotMeta() {
    try {
        const metaPath = path.join(getHotUpdateRoot(), 'meta.json');
        if (!fs.existsSync(metaPath)) return null;
        return JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    } catch {
        return null;
    }
}

function getActiveVersion() {
    const baseVersion = app.getVersion();
    const meta = readHotMeta();
    if (
        meta &&
        meta.baseVersion === baseVersion &&
        compareVersions(meta.version, baseVersion) > 0 &&
        fs.existsSync(path.join(getHotUpdateRoot(), 'dist', 'index.html'))
    ) {
        return meta.version;
    }
    return baseVersion;
}

function initActiveDistDir() {
    const baseVersion = app.getVersion();
    const root = getHotUpdateRoot();
    const hotDist = path.join(root, 'dist');
    const meta = readHotMeta();
    if (
        meta &&
        meta.baseVersion === baseVersion &&
        compareVersions(meta.version, baseVersion) > 0 &&
        fs.existsSync(path.join(hotDist, 'index.html'))
    ) {
        activeDistDir = hotDist;
        console.log(`[HotUpdate] Serving hot-updated bundle v${meta.version} (base v${baseVersion})`);
        return;
    }
    activeDistDir = BUNDLED_DIST_DIR;
    if (meta && meta.baseVersion !== baseVersion) {
        // Newer native installer superseded the old hot-update; clean up stale files.
        try { fs.rmSync(root, { recursive: true, force: true }); } catch {}
    }
}

function isAllowedUpdateUrl(rawUrl) {
    try {
        const u = new URL(rawUrl);
        if (u.protocol !== 'https:') return false;
        return ALLOWED_UPDATE_HOSTS.has(u.hostname) || u.hostname.endsWith('.githubusercontent.com');
    } catch {
        return false;
    }
}

async function fetchUpdateWithRedirects(url) {
    if (!isAllowedUpdateUrl(url)) throw new Error('Blocked untrusted update URL');

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    try {
        return await net.fetch(url, {
            method: 'GET',
            headers: {
                'User-Agent': 'ZenithFocus-Updater',
                'Cache-Control': 'no-cache',
            },
            redirect: 'follow',
            signal: controller.signal,
        });
    } finally {
        clearTimeout(timer);
    }
}

async function fetchUpdateRetry(url) {
    let lastErr;
    for (let attempt = 0; attempt < 2; attempt++) {
        try {
            return await fetchUpdateWithRedirects(url);
        } catch (err) {
            lastErr = err;
            if (attempt === 0) {
                await new Promise((r) => setTimeout(r, 500));
            }
        }
    }
    throw lastErr;
}

async function fetchJson(url) {
    const res = await fetchUpdateRetry(url);
    if (res.status === 404) {
        return null;
    }
    if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
}

async function downloadFileWithProgress(url, destPath, onProgress) {
    const res = await fetchUpdateRetry(url);
    if (!res.ok) {
        throw new Error(`Download failed (HTTP ${res.status})`);
    }
    const total = parseInt(res.headers.get('content-length') || '0', 10) || 0;
    let received = 0;
    let lastEmit = 0;
    const hash = crypto.createHash('sha256');
    const out = fs.createWriteStream(destPath);

    try {
        if (res.body && typeof res.body[Symbol.asyncIterator] === 'function') {
            for await (const rawChunk of res.body) {
                const chunk = Buffer.isBuffer(rawChunk) ? rawChunk : Buffer.from(rawChunk);
                received += chunk.length;
                hash.update(chunk);
                if (!out.write(chunk)) {
                    await new Promise((resolve) => out.once('drain', resolve));
                }
                const now = Date.now();
                if (total > 0 && (now - lastEmit > 120 || received >= total)) {
                    lastEmit = now;
                    onProgress?.((received / total) * 100);
                }
            }
        } else {
            const buf = Buffer.from(await res.arrayBuffer());
            hash.update(buf);
            out.write(buf);
            onProgress?.(100);
        }
        await new Promise((resolve, reject) => {
            out.on('error', reject);
            out.end(resolve);
        });
    } catch (err) {
        out.destroy();
        throw err;
    }

    return hash.digest('hex');
}

function extractZip(zipPath, targetDir) {
    return new Promise((resolve, reject) => {
        fs.rmSync(targetDir, { recursive: true, force: true });
        fs.mkdirSync(targetDir, { recursive: true });
        execFile(
            'powershell.exe',
            ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', `Expand-Archive -LiteralPath '${zipPath.replace(/'/g, "''")}' -DestinationPath '${targetDir.replace(/'/g, "''")}' -Force`],
            { windowsHide: true, timeout: 60000 },
            (err) => err ? reject(err) : resolve()
        );
    });
}

function startRendererServer() {
    if (rendererServer) return Promise.resolve(rendererBaseUrl);
    initActiveDistDir();

    const server = http.createServer((req, res) => {
        let reqPath = '/';
        try {
            reqPath = decodeURIComponent((req.url || '/').split('?')[0]);
        } catch {
            res.writeHead(400);
            res.end();
            return;
        }
        const relPath = reqPath.replace(/^\/+/, '');
        const roots = activeDistDir !== BUNDLED_DIST_DIR ? [activeDistDir, BUNDLED_DIST_DIR] : [BUNDLED_DIST_DIR];

        const serveFile = (target) => {
            fs.readFile(target, (err, data) => {
                if (err) {
                    res.writeHead(err.code === 'ENOENT' ? 404 : 500);
                    res.end();
                    return;
                }
                const ext = path.extname(target).toLowerCase();
                const baseName = path.basename(target).toLowerCase();
                const headers = { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' };
                if (ext === '.html' || baseName === 'sw.js' || baseName.startsWith('workbox-')) {
                    headers['Cache-Control'] = 'no-store';
                }
                if (ext === '.html') {
                    headers['Cross-Origin-Opener-Policy'] = 'same-origin-allow-popups';
                }
                res.writeHead(200, headers);
                res.end(data);
            });
        };

        const tryRoot = (idx) => {
            const root = roots[idx];
            const filePath = path.resolve(root, relPath || 'index.html');
            if (filePath !== root && !filePath.startsWith(root + path.sep)) {
                res.writeHead(403);
                res.end();
                return;
            }
            fs.stat(filePath, (err, stat) => {
                if (!err && stat.isFile()) {
                    serveFile(filePath);
                } else if (idx + 1 < roots.length) {
                    tryRoot(idx + 1);
                } else if (!path.extname(relPath)) {
                    serveFile(path.join(activeDistDir, 'index.html'));
                } else {
                    res.writeHead(404);
                    res.end();
                }
            });
        };

        tryRoot(0);
    });

    const listenOn = (port) => new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, '127.0.0.1', () => {
            server.removeListener('error', reject);
            resolve(server.address().port);
        });
    });

    return listenOn(RENDERER_PORT)
        .catch(() => listenOn(0))
        .then((port) => {
            rendererServer = server;
            rendererBaseUrl = `http://localhost:${port}`;
            console.log(`[Main] Serving renderer from ${rendererBaseUrl}`);
            return rendererBaseUrl;
        });
}

function getRendererUrl(query = {}) {
    const base = process.env.NODE_ENV === 'development' ? 'http://localhost:3005' : rendererBaseUrl;
    const params = new URLSearchParams(query).toString();
    return params ? `${base}/?${params}` : base;
}

const GEMINI_DEFAULT_MODELS = ['gemini-3.5-flash-lite', 'gemini-3-flash-preview'];
const GEMINI_STT_MODELS = ['gemini-transcribe-1', 'gemini-3.5-transcribe'];
let cachedWorkingSttModel = null;

function extractGeminiResponseText(response) {
    const parts = response?.candidates?.[0]?.content?.parts;
    if (Array.isArray(parts)) {
        const joined = parts
            .map(part => (typeof part?.text === 'string' ? part.text : ''))
            .join('')
            .trim();
        if (joined) return joined;
    }
    return typeof response?.text === 'string' ? response.text.trim() : '';
}

function getGeminiClient(apiKey) {
    if (!GoogleGenAIClass || !apiKey) return null;
    return new GoogleGenAIClass({ apiKey: String(apiKey).trim() });
}

function buildGeminiConfig(model, { systemInstruction, maxOutputTokens, temperature, responseMimeType }) {
    const config = {
        maxOutputTokens: maxOutputTokens || 180,
        temperature: typeof temperature === 'number' ? temperature : 0.9,
    };
    if (systemInstruction) config.systemInstruction = systemInstruction;
    if (responseMimeType) config.responseMimeType = responseMimeType;
    if (!model.includes('transcribe')) {
        config.thinkingConfig = { thinkingLevel: 'MINIMAL' };
    }
    return config;
}

async function generateWithGeminiFallback({ models, apiKey, contents, systemInstruction, maxOutputTokens, temperature, responseMimeType, allowEmptyText = false, timeoutMs = 10000 }) {
    const key = String(apiKey || process.env.GEMINI_API_KEY || '').trim();
    if (!key) return { success: false, error: 'Gemini API key missing.' };

    const ai = getGeminiClient(key);
    let lastError = 'Gemini models unreachable or API key invalid.';

    for (const model of models) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
            const config = buildGeminiConfig(model, { systemInstruction, maxOutputTokens, temperature, responseMimeType });
            config.abortSignal = controller.signal;
            if (ai) {
                const response = await ai.models.generateContent({ model, contents, config });
                const text = extractGeminiResponseText(response);
                if (text || allowEmptyText) {
                    return { success: true, text, model, usage: response?.usageMetadata };
                }
            } else {
                const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
                    method: 'POST',
                    headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        contents,
                        ...(systemInstruction ? { systemInstruction: { parts: [{ text: systemInstruction }] } } : {}),
                        generationConfig: {
                            maxOutputTokens: config.maxOutputTokens,
                            temperature: config.temperature,
                            ...(responseMimeType ? { responseMimeType } : {}),
                            ...(config.thinkingConfig ? { thinkingConfig: config.thinkingConfig } : {})
                        }
                    }),
                    signal: controller.signal
                });

                if (response.ok) {
                    const data = await response.json();
                    const text = extractGeminiResponseText(data);
                    if (text || allowEmptyText) {
                        return { success: true, text, model, usage: data?.usageMetadata };
                    }
                } else {
                    lastError = await response.text();
                }
            }
        } catch (err) {
            lastError = err?.message || String(err);
            console.warn(`[Gemini Main IPC] Model ${model} skipped:`, lastError.slice(0, 180));
        } finally {
            clearTimeout(timer);
        }
    }
    return { success: false, error: lastError };
}

// Balanced memory flags (low footprint without starving WebAudio / renderer animations)
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=384');
app.commandLine.appendSwitch('disk-cache-size', '10485760'); // 10MB cache cap
app.commandLine.appendSwitch('media-cache-size', '10485760');
app.commandLine.appendSwitch('renderer-process-limit', '2');
app.commandLine.appendSwitch('disable-gpu-shader-disk-cache');
app.commandLine.appendSwitch('disable-background-networking');
app.commandLine.appendSwitch('disable-sync');
app.commandLine.appendSwitch('disable-translate');
app.commandLine.appendSwitch('metrics-recording-only');
app.commandLine.appendSwitch('no-default-browser-check');
app.commandLine.appendSwitch('enable-speech-dispatcher');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('enable-features', 'AudioServiceOutOfProcess');
app.commandLine.appendSwitch('disable-features', 'TranslateUI,MediaRouter,OptimizationHints,AutofillServerCommunication');

if (process.platform === 'win32') {
    app.setAppUserModelId(process.execPath);
}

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

const BROWSER_NAMES = ['chrome', 'brave', 'msedge', 'edge', 'firefox', 'opera', 'vivaldi', 'arc', 'chromium', 'waterfox', 'librewolf', 'thorium', 'zen'];
const BROWSER_PROCESS_REGEX = new RegExp(`\\b(google chrome|microsoft edge|mozilla firefox|${BROWSER_NAMES.join('|')})\\b`, 'i');
const browserUrlCache = new Map();
const inFlightUrlLookups = new Map();
let consecutiveNullActiveWinCount = 0;

function getPlatformCapabilities() {
    const isWin = process.platform === 'win32';
    return {
        isElectron: true,
        platform: process.platform,
        activeWindowMonitoring: true,
        urlInspection: isWin,
        tabClose: isWin,
        processKill: isWin,
        reason: isWin
            ? null
            : `OS-level URL inspection, tab closing, and process termination require Windows (current: ${process.platform}).`
    };
}

ipcMain.handle('get-capabilities', () => getPlatformCapabilities());

function getBrowserUrlFromHwnd(hwnd, titleHint = '') {
    if (!hwnd || process.platform !== 'win32') return Promise.resolve('');
    const key = String(hwnd);
    const existing = inFlightUrlLookups.get(key);
    if (existing) return existing;

    const lookup = new Promise((resolve) => {
        const psScript = [
            'Add-Type -AssemblyName UIAutomationClient',
            `$el = [System.Windows.Automation.AutomationElement]::FromHandle([IntPtr]${Number(hwnd)})`,
            'if ($null -eq $el) { exit 0 }',
            '$cond = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Edit)',
            '$edits = $el.FindAll([System.Windows.Automation.TreeScope]::Descendants, $cond)',
            'foreach ($e in $edits) {',
            '  $vp = $null',
            '  if ($e.TryGetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern, [ref]$vp)) {',
            '    $val = $vp.Current.Value',
            '    if ($val -match "^(https?://)?([a-zA-Z0-9-]+\\.)+[a-zA-Z]{2,}(/|$)" -or $val -match "youtube\\.com|youtu\\.be") {',
            '      Write-Output $val; break',
            '    }',
            '  }',
            '}',
        ].join('; ');
        execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psScript], { timeout: 2500, windowsHide: true }, (err, stdout) => {
            inFlightUrlLookups.delete(key);
            if (err || !stdout) return resolve('');
            const raw = String(stdout).trim().split(/\r?\n/)[0]?.trim() || '';
            if (!raw) return resolve('');
            resolve(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
        });
    });

    inFlightUrlLookups.set(key, lookup);
    return lookup;
}

async function enrichActiveWindowWithUrl(result) {
    if (!result || result.url) return result;
    const appName = (result.owner?.name || '').toLowerCase();
    const isBrowser = BROWSER_NAMES.some((b) => appName.includes(b));
    if (!isBrowser) {
        return result;
    }
    const title = result.title || '';
    const cacheKey = `${result.owner?.processId || 0}|${result.id || 0}|${title}`;
    const cached = browserUrlCache.get(cacheKey);
    // Cache real URLs for 3s, and empty '' for 1000ms so loading tabs re-check without starving CPU.
    const ttl = cached?.url ? 3000 : 1000;
    if (cached && Date.now() - cached.ts < ttl) {
        return cached.url ? { ...result, url: cached.url } : result;
    }
    const url = await getBrowserUrlFromHwnd(result.id, title);
    if (browserUrlCache.size > 80) browserUrlCache.clear();
    browserUrlCache.set(cacheKey, { url, ts: Date.now() });
    return url ? { ...result, url } : result;
}

// Handle Active Window Check
ipcMain.handle('get-active-window', async () => {
    try {
        const activeWinFunc = await getActiveWinModule();
        if (!activeWinFunc) return null;
        const fn = typeof activeWinFunc.default === 'function' ? activeWinFunc.default : (typeof activeWinFunc === 'function' ? activeWinFunc : null);
        if (!fn) return null;
        const result = await fn();
        return await enrichActiveWindowWithUrl(result);
    } catch (e) {
        console.error("[Main] Error in get-active-window handler:", e);
        return null;
    }
});

// Handle Process Kill (The "Bite") — NEVER terminate browser processes
ipcMain.handle('kill-process', async (event, pid) => {
    if (process.platform !== 'win32') return false;
    const numericPid = Number(pid);
    if (!Number.isInteger(numericPid) || numericPid <= 0) return false;
    return new Promise((resolve) => {
        // Fast check via tasklist (~15ms, no PowerShell spawn) to guarantee we never taskkill a browser
        execFile('tasklist', ['/FI', `PID eq ${numericPid}`, '/FO', 'CSV', '/NH'], { windowsHide: true, timeout: 2000 }, (listErr, stdout) => {
            if (!listErr && stdout) {
                const firstLine = String(stdout).trim().split(/\r?\n/)[0] || '';
                const match = firstLine.match(/^"([^"]+)"/);
                const imageName = (match?.[1] || '').toLowerCase();
                const isBrowserProc = BROWSER_NAMES.some((b) =>
                    imageName === b || imageName === `${b}.exe` || imageName.startsWith(`${b}-`)
                );
                if (isBrowserProc) {
                    console.warn(`[Main] Refusing to kill browser process "${imageName}" (PID ${numericPid})`);
                    resolve(false);
                    return;
                }
            }
            execFile('taskkill', ['/F', '/PID', String(numericPid)], { windowsHide: true }, (error) => {
                if (error) {
                    console.error('Failed to kill process:', error);
                    resolve(false);
                } else {
                    console.log('Distraction eliminated:', numericPid);
                    resolve(true);
                }
            });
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
let miniTimerBlurTimer = null;
let miniTimerDismissedForLeave = false;
let floatingPopupWindow = null;
let pendingFloatingPopupPayload = null;
const statePath = path.join(app.getPath('userData'), 'window-state.json');
const displaySettingsPath = path.join(app.getPath('userData'), 'display-settings.json');

function getSavedZoomFactor() {
    try {
        if (fs.existsSync(displaySettingsPath)) {
            const parsed = JSON.parse(fs.readFileSync(displaySettingsPath, 'utf8'));
            const factor = Number(parsed?.zoomFactor);
            if (Number.isFinite(factor) && factor > 0.3 && factor <= 2) {
                return factor;
            }
        }
    } catch (e) {
        console.error('Failed to load display settings', e);
    }
    return 0.69;
}

function saveZoomFactor(factor) {
    const numeric = Number(factor);
    if (!Number.isFinite(numeric) || numeric <= 0.3 || numeric > 2) return;
    try {
        fs.writeFileSync(displaySettingsPath, JSON.stringify({ zoomFactor: numeric }));
    } catch (e) {
        console.error('Failed to save display settings', e);
    }
}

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

let hasShownMainWindowOnce = false;

function showMainWindowMaximized() {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    if (!mainWindow.isMaximized()) mainWindow.maximize();
    mainWindow.moveTop();
    mainWindow.focus();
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
            backgroundThrottling: false, // Keep timer sync & distraction monitor active when hidden to tray
            zoomFactor: getSavedZoomFactor(),
        },
    });

    hasShownMainWindowOnce = false;
    mainWindow.maximize();

    mainWindow.webContents.on('did-finish-load', () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
            const savedZoom = getSavedZoomFactor();
            mainWindow.webContents.setZoomFactor(savedZoom);
            mainWindow.webContents.send('set-zoom', savedZoom);
            if (!hasShownMainWindowOnce) {
                hasShownMainWindowOnce = true;
                showMainWindowMaximized();
            }
        }
    });

    mainWindow.once('ready-to-show', () => {
        hasShownMainWindowOnce = true;
        showMainWindowMaximized();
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
    mainWindow.on('blur', () => {
        saveWindowState();
        // Reset dedup so switching straight to a pre-opened distracting window always emits immediately.
        lastActiveWindow = null;
        scheduleBlurMiniTimer();
    });

    mainWindow.on('minimize', () => {
        console.log('[Main] Main window minimized - showing mini timer');
        clearMiniTimerBlurTimer();
        miniTimerDismissedForLeave = false;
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
        clearMiniTimerBlurTimer();
        if (!isQuitting) {
            miniTimerDismissedForLeave = false;
            createMiniTimerWindow();
        }
    });

    mainWindow.on('restore', () => {
        console.log('[Main] Main window restored - hiding mini timer');
        clearMiniTimerBlurTimer();
        miniTimerDismissedForLeave = false;
        hideMiniTimerWindow();
    });

    mainWindow.on('show', () => {
        console.log('[Main] Main window shown - hiding mini timer');
        clearMiniTimerBlurTimer();
        miniTimerDismissedForLeave = false;
        hideMiniTimerWindow();
    });

    mainWindow.on('focus', () => {
        clearMiniTimerBlurTimer();
        miniTimerDismissedForLeave = false;
        if (mainWindow && !mainWindow.isMinimized() && mainWindow.isVisible()) {
            hideMiniTimerWindow();
        }
    });

    const isDev = process.env.NODE_ENV === 'development';
    const prodUrl = getRendererUrl();
    let retriedMainLoad = false;

    mainWindow.webContents.on('console-message', (_event, level, message, line, sourceId) => {
        if (level >= 2) {
            console.warn(`[MainRenderer console:${level}] ${message} (${sourceId}:${line})`);
        }
    });

    if (isDev) {
        mainWindow.loadURL('http://localhost:3005').catch(() => {
            if (fs.existsSync(path.join(__dirname, '../dist/index.html'))) {
                mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
            }
        });
        mainWindow.webContents.openDevTools();

        mainWindow.webContents.on('did-fail-load', (_e, _errorCode, errorDescription) => {
            if (retriedMainLoad) return;
            retriedMainLoad = true;
            console.log('Dev server not ready yet, loading local build...', errorDescription);
            if (fs.existsSync(path.join(__dirname, '../dist/index.html'))) {
                mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
            }
        });
    } else {
        mainWindow.loadURL(prodUrl).catch((err) => {
            console.warn('[Main] prodUrl load failed, falling back to local index.html:', err?.message || err);
            const localIndex = path.join(activeDistDir, 'index.html');
            if (fs.existsSync(localIndex)) {
                mainWindow.loadFile(localIndex);
            }
        });
        mainWindow.webContents.on('did-fail-load', (_e, errorCode, errorDescription, validatedURL) => {
            if (retriedMainLoad || errorCode === -3) return; // -3 = ERR_ABORTED (harmless redirect/cancel)
            retriedMainLoad = true;
            console.error(`[Main] did-fail-load (${errorCode}): ${errorDescription} -> ${validatedURL}`);
            const localIndex = path.join(activeDistDir, 'index.html');
            if (fs.existsSync(localIndex) && mainWindow && !mainWindow.isDestroyed()) {
                mainWindow.loadFile(localIndex);
            }
        });
    }

    mainWindow.webContents.on('render-process-gone', (_event, details) => {
        console.error('[Main] Renderer process gone:', details.reason, details.exitCode);
        if (mainWindow && !mainWindow.isDestroyed() && details.reason !== 'clean-exit') {
            mainWindow.reload();
        }
    });

    app.on('child-process-gone', (_event, details) => {
        console.warn('[Main] Child process gone:', details.type, details.reason, details.exitCode);
    });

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

    const url = getRendererUrl({ mode: 'wallpaper' });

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

function clearMiniTimerBlurTimer() {
    if (miniTimerBlurTimer) {
        clearTimeout(miniTimerBlurTimer);
        miniTimerBlurTimer = null;
    }
}

function hideMiniTimerWindow() {
    if (miniTimerWindow && !miniTimerWindow.isDestroyed()) {
        miniTimerWindow.destroy();
        miniTimerWindow = null;
    }
}

function isAnyZenithWindowFocused() {
    const focused = BrowserWindow.getFocusedWindow();
    if (!focused || focused.isDestroyed()) return false;
    return (
        focused === mainWindow ||
        focused === miniTimerWindow ||
        focused === floatingPopupWindow ||
        focused === goalWidgetWindow ||
        focused === objectiveWidgetWindow ||
        focused === habitWidgetWindow ||
        Array.from(habitWidgetWindows.values()).includes(focused)
    );
}

function scheduleBlurMiniTimer() {
    clearMiniTimerBlurTimer();
    miniTimerBlurTimer = setTimeout(() => {
        miniTimerBlurTimer = null;
        if (isQuitting || miniTimerDismissedForLeave) return;
        if (!mainWindow || mainWindow.isDestroyed()) return;
        if (mainWindow.isFocused() || isAnyZenithWindowFocused()) return;
        console.log('[Main] Main window blurred to external app - showing mini timer');
        createMiniTimerWindow();
    }, 150);
}

function revealMiniTimerWindow(win) {
    if (!win || win.isDestroyed() || isQuitting) return;
    win.setAlwaysOnTop(true, 'screen-saver');
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    win.showInactive();
}

function createMiniTimerWindow() {
    if (isQuitting) return;
    if (miniTimerWindow && !miniTimerWindow.isDestroyed()) {
        if (!miniTimerWindow.webContents.isLoading()) {
            revealMiniTimerWindow(miniTimerWindow);
        }
        return;
    }

    const { screen } = require('electron');
    const primaryDisplay = screen.getPrimaryDisplay();
    const workArea = primaryDisplay.workArea || { x: 0, y: 0, width: 1920, height: 1080 };
    const winWidth = 212;
    const winHeight = 58;
    const x = Math.max(workArea.x || 0, Math.round((workArea.x || 0) + workArea.width - winWidth - 20));
    const y = Math.max(workArea.y || 0, Math.round((workArea.y || 0) + 24));

    miniTimerWindow = new BrowserWindow({
        width: winWidth,
        height: winHeight,
        minWidth: 180,
        minHeight: 54,
        maxWidth: 320,
        maxHeight: 96,
        icon: getAppIcon(),
        x,
        y,
        show: false,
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

    const currentWin = miniTimerWindow;
    let revealed = false;
    const safeReveal = () => {
        if (revealed || isQuitting || currentWin.isDestroyed()) return;
        revealed = true;
        // Double-check user didn't already come back to Zenith while loading.
        if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isFocused() && mainWindow.isVisible() && !mainWindow.isMinimized()) {
            hideMiniTimerWindow();
            return;
        }
        revealMiniTimerWindow(currentWin);
    };

    const url = getRendererUrl({ mode: 'mini-timer' });

    console.log(`[Main] Loading Mini Timer Window: ${url}`);
    currentWin.webContents.once('did-finish-load', safeReveal);
    currentWin.loadURL(url).catch(() => {
        const localIndex = path.join(activeDistDir, 'index.html');
        if (fs.existsSync(localIndex) && !currentWin.isDestroyed()) {
            currentWin.loadFile(localIndex, { query: { mode: 'mini-timer' } });
        }
    });

    currentWin.webContents.on('did-fail-load', (_e, errorCode) => {
        if (errorCode === -3) return;
        const localIndex = path.join(activeDistDir, 'index.html');
        if (fs.existsSync(localIndex) && !currentWin.isDestroyed()) {
            currentWin.loadFile(localIndex, { query: { mode: 'mini-timer' } });
        }
    });

    currentWin.on('closed', () => {
        if (miniTimerWindow === currentWin) {
            miniTimerWindow = null;
        }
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

    const mode = type === 'goal' ? 'widget' : type; // 'widget', 'objective', 'habit'
    const url = getRendererUrl({ mode });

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

    const url = getRendererUrl({ mode: 'habit', habitId });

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
                if (mainWindow && !mainWindow.isDestroyed()) {
                    showMainWindowMaximized();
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
        if (mainWindow && !mainWindow.isDestroyed()) {
            if (mainWindow.isVisible() && mainWindow.isFocused()) {
                mainWindow.hide();
            } else {
                showMainWindowMaximized();
            }
        } else {
            createWindow();
        }
    });
}

const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
    app.quit();
} else {
    app.on('second-instance', () => {
        showMainWindowMaximized();
    });
}

    app.whenReady().then(async () => {
    if (!gotTheLock) return;
    if (process.env.NODE_ENV !== 'development') {
        try {
            await startRendererServer();
            // Electron serves dist/ locally, so stale PWA Service Workers must never serve old index.html chunks after an update.
            await session.defaultSession.clearStorageData({ storages: ['serviceworkers', 'cachestorage'] }).catch(() => {});
            await session.defaultSession.clearCache().catch(() => {});
        } catch (err) {
            console.error('[Main] Failed to start local renderer server:', err);
        }
    }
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

    // --- Hybrid Auto-Updater (Instant ~1-2 MB hot-updates + reliable full NSIS fallback) ---
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.allowPrerelease = false;
    // Stream one clean download instead of stalling on thousands of GitHub range requests.
    autoUpdater.disableDifferentialDownload = true;

    const sendUpdateStatus = (payload) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('update-status', payload);
        }
    };

    autoUpdater.on('checking-for-update', () => {
        console.log('[AutoUpdater] Checking for full update...');
        sendUpdateStatus({ status: 'checking', mode: 'full' });
    });

    autoUpdater.on('update-available', (info) => {
        console.log('[AutoUpdater] Full update available:', info.version);
        pendingUpdateMode = 'full';
        pendingHotVersion = null;
        sendUpdateStatus({
            status: 'available',
            version: info.version,
            mode: 'full',
            size: info.files?.[0]?.size,
        });
    });

    autoUpdater.on('update-not-available', () => {
        console.log('[AutoUpdater] App is up to date.');
        sendUpdateStatus({ status: 'up-to-date' });
    });

    autoUpdater.on('download-progress', (progressObj) => {
        console.log(`[AutoUpdater] Full update downloaded ${progressObj.percent.toFixed(1)}%`);
        sendUpdateStatus({
            status: 'downloading',
            mode: 'full',
            percent: progressObj.percent,
            bytesPerSecond: progressObj.bytesPerSecond,
            size: progressObj.total,
        });
    });

    autoUpdater.on('update-downloaded', (info) => {
        console.log('[AutoUpdater] Full update downloaded. Ready to install.');
        pendingUpdateMode = 'full';
        pendingHotVersion = null;
        updateReadyToInstall = true;
        sendUpdateStatus({ status: 'downloaded', version: info.version, mode: 'full' });
    });

    autoUpdater.on('error', (err) => {
        const message = err?.message || String(err);
        if (/ENOTFOUND|ERR_INTERNET_DISCONNECTED|ECONNREFUSED|ETIMEDOUT|timed out|net::/i.test(message)) {
            console.log('[AutoUpdater] Offline — skipping update check silently.');
            return;
        }
        console.warn('[AutoUpdater] Error checking/downloading update:', message);
        sendUpdateStatus({ status: 'error', message });
    });

    async function runHybridUpdateCheck() {
        if (!app.isPackaged) {
            return { status: 'dev-mode', message: 'Auto-updates run only in the installed app.' };
        }
        if (hotUpdateInFlight) {
            return { status: 'checking' };
        }

        const currentActive = getActiveVersion();
        const baseVersion = app.getVersion();
        sendUpdateStatus({ status: 'checking' });

        // 1. Try instant (~1-2 MB) renderer hot-update first.
        let needsFullInstaller = false;
        try {
            const manifest = await fetchJson(`${HOT_UPDATE_MANIFEST_URL}?t=${Date.now()}`);
            if (manifest && manifest.version) {
                if (compareVersions(manifest.version, currentActive) <= 0) {
                    sendUpdateStatus({ status: 'up-to-date' });
                    return { status: 'checked', updateInfo: { version: currentActive } };
                }

                const baseMeetsMin = compareVersions(baseVersion, manifest.minAppVersion || baseVersion) >= 0;
                if (baseMeetsMin && manifest.url && manifest.sha256) {
                    if (!isAllowedUpdateUrl(manifest.url)) {
                        throw new Error('Blocked untrusted update package URL');
                    }
                    hotUpdateInFlight = true;
                    try {
                        const root = getHotUpdateRoot();
                        const zipPath = path.join(root, 'update.zip');
                        const stagingDir = path.join(root, 'staging');
                        const targetDist = path.join(root, 'dist');
                        fs.mkdirSync(root, { recursive: true });

                        sendUpdateStatus({
                            status: 'available',
                            version: manifest.version,
                            mode: 'instant',
                            size: manifest.size,
                        });

                        const digest = await downloadFileWithProgress(manifest.url, zipPath, (percent) => {
                            sendUpdateStatus({
                                status: 'downloading',
                                version: manifest.version,
                                mode: 'instant',
                                percent,
                                size: manifest.size,
                            });
                        });

                        if (digest.toLowerCase() !== String(manifest.sha256).toLowerCase()) {
                            throw new Error('Integrity check failed (SHA-256 mismatch).');
                        }

                        await extractZip(zipPath, stagingDir);
                        if (!fs.existsSync(path.join(stagingDir, 'index.html'))) {
                            throw new Error('Hot-update bundle is missing index.html.');
                        }

                        fs.rmSync(targetDist, { recursive: true, force: true });
                        fs.renameSync(stagingDir, targetDist);
                        fs.writeFileSync(path.join(root, 'meta.json'), JSON.stringify({
                            version: manifest.version,
                            baseVersion,
                            appliedAt: new Date().toISOString(),
                        }, null, 2));
                        try { fs.unlinkSync(zipPath); } catch {}

                        pendingUpdateMode = 'instant';
                        pendingHotVersion = manifest.version;
                        updateReadyToInstall = true;
                        sendUpdateStatus({
                            status: 'downloaded',
                            version: manifest.version,
                            mode: 'instant',
                            size: manifest.size,
                        });
                        return { status: 'checked', mode: 'instant', updateInfo: { version: manifest.version } };
                    } finally {
                        hotUpdateInFlight = false;
                    }
                } else {
                    needsFullInstaller = true;
                }
            } else {
                needsFullInstaller = true;
            }
        } catch (err) {
            const msg = err?.message || String(err);
            console.warn('[HotUpdate] Hot update check/apply failed:', msg);
            if (!needsFullInstaller) {
                if (/ENOTFOUND|ERR_INTERNET_DISCONNECTED|ECONNREFUSED|ETIMEDOUT|aborted|net::/i.test(msg)) {
                    sendUpdateStatus({ status: 'up-to-date' });
                    return { status: 'offline', error: msg };
                }
                sendUpdateStatus({ status: 'error', message: msg });
                return { status: 'error', error: msg };
            }
        }

        if (!needsFullInstaller) {
            sendUpdateStatus({ status: 'up-to-date' });
            return { status: 'checked', updateInfo: { version: currentActive } };
        }

        // 2. Fallback to full NSIS installer update (required for icon/main/native changes).
        try {
            const res = await autoUpdater.checkForUpdates();
            return { status: 'checked', mode: 'full', updateInfo: res?.updateInfo };
        } catch (err) {
            const message = err?.message || String(err);
            sendUpdateStatus({ status: 'error', message });
            return { status: 'error', error: message };
        }
    }

    // Check automatically 3s after startup and every 30 min while running in background.
    if (app.isPackaged) {
        setTimeout(() => {
            runHybridUpdateCheck().catch(e => console.warn('[Update] Initial check error:', e?.message));
        }, 3000);
        setInterval(() => {
            if (!updateReadyToInstall) {
                runHybridUpdateCheck().catch(() => {});
            }
        }, 30 * 60 * 1000);
    }

    ipcMain.handle('get-app-version', () => getActiveVersion());

    ipcMain.handle('check-for-updates', () => runHybridUpdateCheck());

    ipcMain.handle('install-update', async () => {
        if (pendingUpdateMode === 'instant' && pendingHotVersion) {
            activeDistDir = path.join(getHotUpdateRoot(), 'dist');
            pendingUpdateMode = null;
            pendingHotVersion = null;
            updateReadyToInstall = false;
            // Clear only HTTP/SW caches; localStorage, auth, and user data remain untouched.
            try {
                await session.defaultSession.clearCache();
                await session.defaultSession.clearStorageData({ storages: ['serviceworkers', 'cachestorage'] });
            } catch {}
            if (miniTimerWindow && !miniTimerWindow.isDestroyed()) {
                miniTimerWindow.destroy();
                miniTimerWindow = null;
            }
            if (floatingPopupWindow && !floatingPopupWindow.isDestroyed()) {
                floatingPopupWindow.destroy();
                floatingPopupWindow = null;
            }
            if (mainWindow && !mainWindow.isDestroyed()) {
                mainWindow.webContents.reloadIgnoringCache();
            }
            return;
        }
        isQuitting = true;
        autoUpdater.quitAndInstall(true, true); // silent install + automatic relaunch
    });

    app.on('before-quit', () => {
        isQuitting = true;
        clearMiniTimerBlurTimer();
        hideMiniTimerWindow();
        if (rendererServer) {
            rendererServer.close();
            rendererServer = null;
        }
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
            mainWindow.moveTop();
            app.focus({ steal: true });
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
                    if (mainWindow && !mainWindow.isDestroyed()) {
                        if (mainWindow.isMinimized()) mainWindow.restore();
                        mainWindow.show();
                        mainWindow.setAlwaysOnTop(true, 'screen-saver');
                        mainWindow.moveTop();
                        mainWindow.focus();
                    }
                });
                notif.show();
            }

            // 2. Force window to foreground so pop-up appears even if out of app
            if (mainWindow && !mainWindow.isDestroyed()) {
                if (mainWindow.isMinimized()) mainWindow.restore();
                mainWindow.show();
                mainWindow.setAlwaysOnTop(true, 'screen-saver');
                mainWindow.moveTop();
                mainWindow.focus();
                mainWindow.flashFrame(true);
            }
            return true;
        } catch (err) {
            console.error('[Main] Failed to trigger schedule alert:', err);
            return false;
        }
    });

    ipcMain.handle('trigger-idle-alert', (event, { title, description, idleMinutes, keepNonIntrusive } = {}) => {
        try {
            const mins = idleMinutes || 5;
            const hasActiveOverlay = Boolean(emergencyOverlayWindow && !emergencyOverlayWindow.isDestroyed());
            const nonIntrusive = Boolean(keepNonIntrusive || hasActiveOverlay);
            console.log(`[Main] Idle Alert Triggered (${mins} mins idle, nonIntrusive=${nonIntrusive})`);
            // 1. Show OS Native Notification
            if (Notification.isSupported()) {
                const notif = new Notification({
                    title: title || `⏳ IDLE WARNING: ${mins} MINUTES IN STANDBY`,
                    body: description || `You've been sitting idle for ${mins} minutes without an active focus session. Choose a session now.`,
                    icon: getAppIcon(),
                    urgency: 'critical',
                    sound: true
                });
                notif.on('click', () => {
                    if (mainWindow && !mainWindow.isDestroyed()) {
                        if (mainWindow.isMinimized()) mainWindow.restore();
                        mainWindow.show();
                        mainWindow.setAlwaysOnTop(true, 'screen-saver');
                        mainWindow.moveTop();
                        mainWindow.focus();
                    }
                });
                notif.show();
            }

            // 2. Show floating popup without stealing focus when a rest timer / overlay is active
            if (floatingPopupWindow && !floatingPopupWindow.isDestroyed() && !floatingPopupWindow.webContents.isLoading()) {
                revealFloatingPopupWindow(floatingPopupWindow, !nonIntrusive);
            }
            return true;
        } catch (err) {
            console.error('[Main] Failed to trigger idle alert:', err);
            return false;
        }
    });

    ipcMain.handle('set-always-on-top', (event, flag) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.setAlwaysOnTop(Boolean(flag), flag ? 'screen-saver' : 'normal');
            if (flag) {
                mainWindow.moveTop();
            }
        }
        return true;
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
        miniTimerDismissedForLeave = true;
        hideMiniTimerWindow();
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
            const newW = Math.max(180, Math.min(320, Math.round(width !== undefined ? width : current.width)));
            const newH = Math.max(54, Math.min(96, Math.round(height !== undefined ? height : current.height)));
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

    let emergencyOverlayWindow = null;
    const ensureEmergencyOverlay = () => {
        if (emergencyOverlayWindow && !emergencyOverlayWindow.isDestroyed()) return emergencyOverlayWindow;
        const { width } = screen.getPrimaryDisplay().workAreaSize;
        const pillW = 320;
        const pillH = 44;
        emergencyOverlayWindow = new BrowserWindow({
            width: pillW,
            height: pillH,
            x: Math.round((width - pillW) / 2),
            y: 6,
            frame: false,
            transparent: true,
            resizable: false,
            movable: false,
            focusable: false,
            skipTaskbar: true,
            alwaysOnTop: true,
            hasShadow: false,
            webPreferences: { contextIsolation: true, nodeIntegration: false },
        });
        emergencyOverlayWindow.setAlwaysOnTop(true, 'screen-saver');
        emergencyOverlayWindow.setIgnoreMouseEvents(true, { forward: true });
        const html = `<!doctype html><html><head><meta charset="utf-8"><style>
          html,body{margin:0;padding:0;background:transparent;overflow:hidden;font-family:"Segoe UI",system-ui,sans-serif;display:flex;align-items:center;justify-content:center;height:100%;}
          .pill{display:inline-flex;align-items:center;gap:10px;padding:6px 14px;border-radius:999px;background:rgba(18,15,13,0.92);border:1px solid rgba(255,91,31,0.55);box-shadow:0 4px 18px rgba(0,0,0,0.45),0 0 18px rgba(255,91,31,0.28);color:#fff;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;white-space:nowrap;}
          .dot{width:7px;height:7px;border-radius:50%;background:#FF5B1F;box-shadow:0 0 8px #FF5B1F;}
          .time{font-family:Consolas,monospace;font-size:12px;color:#fff;background:rgba(255,91,31,0.2);border:1px solid rgba(255,91,31,0.45);padding:2px 8px;border-radius:999px;}
        </style></head><body><div class="pill"><span class="dot"></span><span id="label"></span><span class="time" id="time">0:00</span></div></body></html>`;
        emergencyOverlayWindow.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
        emergencyOverlayWindow.on('closed', () => { emergencyOverlayWindow = null; });
        return emergencyOverlayWindow;
    };

    ipcMain.handle('update-emergency-overlay', (event, payload) => {
        if (!payload || typeof payload.remainingSeconds !== 'number' || payload.remainingSeconds <= 0) {
            if (emergencyOverlayWindow && !emergencyOverlayWindow.isDestroyed()) {
                emergencyOverlayWindow.destroy();
                emergencyOverlayWindow = null;
            }
            return true;
        }
        const win = ensureEmergencyOverlay();
        const mins = Math.floor(payload.remainingSeconds / 60);
        const secs = String(payload.remainingSeconds % 60).padStart(2, '0');
        const safeLabel = JSON.stringify(String(payload.appName || 'Distraction').slice(0, 22));
        const safeTime = JSON.stringify(`${mins}:${secs}`);
        const apply = () => {
            if (!win.isDestroyed()) {
                win.setAlwaysOnTop(true, 'screen-saver');
                win.webContents.executeJavaScript(
                    `var l=document.getElementById('label'),t=document.getElementById('time');if(l)l.textContent=${safeLabel};if(t)t.textContent=${safeTime};`
                ).catch(() => {});
            }
        };
        if (win.webContents.isLoading()) {
            win.webContents.once('did-finish-load', apply);
        } else {
            apply();
        }
        return true;
    });

    const getFloatingPopupBounds = (textSize, zoomFactor) => {
        const cursor = screen.getCursorScreenPoint ? screen.getCursorScreenPoint() : { x: 0, y: 0 };
        const display = (screen.getDisplayNearestPoint && screen.getDisplayNearestPoint(cursor)) || screen.getPrimaryDisplay();
        const workArea = display?.workArea || { x: 0, y: 0, width: 1920, height: 1080 };
        const sizeScale = textSize === 'xl' ? 1.28 : textSize === 'large' ? 1.14 : 1;
        const zoomScale = Math.max(1, (Number(zoomFactor) || 0.69) / 0.69);
        const winWidth = Math.min(workArea.width - 32, Math.round(600 * sizeScale * zoomScale));
        const winHeight = Math.min(workArea.height - 32, Math.round(680 * sizeScale * zoomScale));
        const x = Math.round((workArea.x || 0) + (workArea.width - winWidth) / 2);
        const y = Math.round((workArea.y || 0) + (workArea.height - winHeight) / 2);
        return { x, y, width: winWidth, height: winHeight };
    };

    const revealFloatingPopupWindow = (win, focusIt = false) => {
        if (!win || win.isDestroyed()) return;
        win.setAlwaysOnTop(true, 'screen-saver');
        win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
        if (focusIt) {
            win.show();
            win.moveTop();
            win.focus();
        } else {
            win.showInactive();
            win.moveTop();
        }
        // Re-assert ONLY the floating popup's z-order after Chromium's fullscreen compositor settles
        // (never pull mainWindow up behind the popup).
        setTimeout(() => {
            if (win && !win.isDestroyed()) {
                win.setAlwaysOnTop(true, 'screen-saver');
                win.moveTop();
            }
        }, 150);
    };

    const ensureFloatingPopupWindow = () => {
        if (floatingPopupWindow && !floatingPopupWindow.isDestroyed()) return floatingPopupWindow;
        const { x, y, width: winWidth, height: winHeight } = getFloatingPopupBounds(
            pendingFloatingPopupPayload?.textSize,
            pendingFloatingPopupPayload?.zoomFactor
        );

        floatingPopupWindow = new BrowserWindow({
            width: winWidth,
            height: winHeight,
            x,
            y,
            show: false,
            transparent: true,
            backgroundColor: '#00000000',
            frame: false,
            alwaysOnTop: true,
            skipTaskbar: true,
            resizable: false,
            hasShadow: false,
            icon: getAppIcon(),
            webPreferences: {
                preload: path.join(__dirname, 'preload.js'),
                nodeIntegration: false,
                contextIsolation: true,
                backgroundThrottling: false,
            },
        });

        floatingPopupWindow.setAlwaysOnTop(true, 'screen-saver');
        floatingPopupWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

        // Forward renderer errors/warnings from mode=popup so silent crashes are always visible
        floatingPopupWindow.webContents.on('console-message', (event, level, message, line, sourceId) => {
            if (level >= 2) {
                console.warn(`[FloatingPopup console:${level}] ${message} (${sourceId}:${line})`);
            }
        });
        floatingPopupWindow.webContents.on('render-process-gone', (event, details) => {
            console.error('[FloatingPopup] render-process-gone:', details);
            if (floatingPopupWindow && !floatingPopupWindow.isDestroyed()) {
                floatingPopupWindow.destroy();
            }
            floatingPopupWindow = null;
        });

        floatingPopupWindow.loadURL(getRendererUrl({ mode: 'popup' })).catch((err) => {
            console.warn('[FloatingPopup] loadURL failed, falling back to dist/index.html:', err?.message || err);
            if (fs.existsSync(path.join(__dirname, '../dist/index.html')) && floatingPopupWindow && !floatingPopupWindow.isDestroyed()) {
                floatingPopupWindow.loadFile(path.join(__dirname, '../dist/index.html'), { query: { mode: 'popup' } });
            }
        });

        floatingPopupWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription, validatedURL) => {
            console.error(`[FloatingPopup] did-fail-load (${errorCode}): ${errorDescription} -> ${validatedURL}`);
            if (fs.existsSync(path.join(__dirname, '../dist/index.html')) && floatingPopupWindow && !floatingPopupWindow.isDestroyed()) {
                floatingPopupWindow.loadFile(path.join(__dirname, '../dist/index.html'), { query: { mode: 'popup' } });
            }
        });

        floatingPopupWindow.webContents.on('did-finish-load', () => {
            if (floatingPopupWindow && !floatingPopupWindow.isDestroyed() && pendingFloatingPopupPayload) {
                const payload = pendingFloatingPopupPayload;
                floatingPopupWindow.setBounds(getFloatingPopupBounds(payload?.textSize, payload?.zoomFactor));
                floatingPopupWindow.webContents.send('floating-popup-data', payload);
                // Re-send once on next frame so React's mounted listener never misses the initial payload
                setTimeout(() => {
                    if (floatingPopupWindow && !floatingPopupWindow.isDestroyed() && pendingFloatingPopupPayload) {
                        floatingPopupWindow.webContents.send('floating-popup-data', pendingFloatingPopupPayload);
                    }
                }, 60);
                const isStayOnSitePopup =
                    payload?.blockingState?.type === 'YOUTUBE_INSTRUCTION' ||
                    payload?.blockingState?.type === 'YOUTUBE_USUAL';
                const shouldFocusPopup =
                    (payload?.kind === 'blocking' && !isStayOnSitePopup) ||
                    (payload?.kind === 'idle' &&
                        !payload?.keepNonIntrusive &&
                        !(emergencyOverlayWindow && !emergencyOverlayWindow.isDestroyed()));
                revealFloatingPopupWindow(floatingPopupWindow, shouldFocusPopup);
            }
        });

        floatingPopupWindow.on('closed', () => {
            floatingPopupWindow = null;
        });

        return floatingPopupWindow;
    };

    ipcMain.handle('show-floating-popup', (event, payload) => {
        try {
            console.log(
                '[Main] show-floating-popup:',
                payload?.kind,
                payload?.blockingState?.type || `seq=${payload?.seq ?? 0}`,
                `tasks=${Array.isArray(payload?.pendingTasks) ? payload.pendingTasks.length : 0}`
            );
            pendingFloatingPopupPayload = payload || null;
            const win = ensureFloatingPopupWindow();
            win.setBounds(getFloatingPopupBounds(payload?.textSize, payload?.zoomFactor));
            if (!win.webContents.isLoading() && pendingFloatingPopupPayload) {
                win.webContents.send('floating-popup-data', pendingFloatingPopupPayload);
                const isStayOnSitePopup =
                    payload?.blockingState?.type === 'YOUTUBE_INSTRUCTION' ||
                    payload?.blockingState?.type === 'YOUTUBE_USUAL';
                const shouldFocusPopup =
                    (payload?.kind === 'blocking' && !isStayOnSitePopup) ||
                    (payload?.kind === 'idle' &&
                        !payload?.keepNonIntrusive &&
                        !(emergencyOverlayWindow && !emergencyOverlayWindow.isDestroyed()));
                revealFloatingPopupWindow(win, shouldFocusPopup);
            }
            return { ok: true };
        } catch (err) {
            console.error('[Main] show-floating-popup failed:', err);
            return { ok: false, error: err?.message || String(err) };
        }
    });

    ipcMain.handle('sync-zoom-factor', (event, factor) => {
        const numeric = Number(factor);
        if (!Number.isFinite(numeric) || numeric <= 0.3 || numeric > 2) return false;
        saveZoomFactor(numeric);
        if (mainWindow && !mainWindow.isDestroyed() && event.sender !== mainWindow.webContents) {
            mainWindow.webContents.setZoomFactor(numeric);
            mainWindow.webContents.send('set-zoom', numeric);
        }
        if (floatingPopupWindow && !floatingPopupWindow.isDestroyed() && event.sender !== floatingPopupWindow.webContents) {
            floatingPopupWindow.webContents.send('set-zoom', numeric);
        }
        return true;
    });

    ipcMain.handle('get-floating-popup-data', () => pendingFloatingPopupPayload);

    ipcMain.handle('close-floating-popup', () => {
        pendingFloatingPopupPayload = null;
        if (floatingPopupWindow && !floatingPopupWindow.isDestroyed()) {
            floatingPopupWindow.destroy();
            floatingPopupWindow = null;
        }
        return true;
    });

    ipcMain.handle('is-youtube-open', async () => {
        if (process.platform !== 'win32') return false;
        return new Promise((resolve) => {
            const psScript = [
                '$procs = Get-Process -Name chrome,brave,msedge,firefox,opera,vivaldi,arc,chromium,waterfox,librewolf,thorium,zen -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 }',
                'if (-not $procs) { Write-Output "0"; exit 0 }',
                'if ($procs | Where-Object { $_.MainWindowTitle -match "YouTube" }) { Write-Output "1"; exit 0 }',
                'Add-Type -AssemblyName UIAutomationClient',
                '$cond = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::TabItem)',
                'foreach ($p in $procs) {',
                '  $el = [System.Windows.Automation.AutomationElement]::FromHandle($p.MainWindowHandle)',
                '  if ($null -eq $el) { continue }',
                '  $tabs = $el.FindAll([System.Windows.Automation.TreeScope]::Descendants, $cond)',
                '  foreach ($t in $tabs) {',
                '    if ($t.Current.Name -match "YouTube") { Write-Output "1"; exit 0 }',
                '  }',
                '}',
                'Write-Output "0"'
            ].join('; ');
            execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psScript], { timeout: 2000, windowsHide: true }, (err, stdout) => {
                if (err) return resolve(true); // Fail-safe: assume still open on transient timeout so we don't spam popup
                resolve(String(stdout || '').trim() === '1');
            });
        });
    });

    const sendCloseTabShortcut = (label = 'tab') => {
        if (process.platform !== 'win32') return false;
        execFile(
            'powershell.exe',
            [
                '-NoProfile',
                '-NonInteractive',
                '-WindowStyle',
                'Hidden',
                '-Command',
                "(New-Object -ComObject WScript.Shell).SendKeys('^w')"
            ],
            (err) => {
                if (err) console.error('[Main] Failed to send Ctrl+W:', err);
                else console.log(`[Main] Sent Ctrl+W to close ${label}`);
            }
        );
        return true;
    };

    const escapePsSingleQuoted = (value) => String(value || '').replace(/'/g, "''");

    const closeMatchingBrowserTabs = (matchPattern, label = 'tab') => {
        if (process.platform !== 'win32') return Promise.resolve(false);
        const safePattern = escapePsSingleQuoted(matchPattern);
        const psScript = [
            "Add-Type -AssemblyName UIAutomationClient",
            "Add-Type -AssemblyName System.Windows.Forms",
            "Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public struct RECT { public int Left, Top, Right, Bottom; } public static class WinFocus { [DllImport(\"user32.dll\")] public static extern IntPtr GetForegroundWindow(); [DllImport(\"user32.dll\")] public static extern bool SetForegroundWindow(IntPtr hWnd); [DllImport(\"user32.dll\")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow); [DllImport(\"user32.dll\")] public static extern bool IsIconic(IntPtr hWnd); [DllImport(\"user32.dll\")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect); }'",
            "$prevHwnd = [WinFocus]::GetForegroundWindow()",
            "$wshell = New-Object -ComObject WScript.Shell",
            "$procs = Get-Process -Name chrome,brave,msedge,firefox,opera,vivaldi,arc,chromium,waterfox,librewolf,thorium,zen -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 }",
            "if (-not $procs) { Write-Output '0'; exit 0 }",
            `$pattern = '${safePattern}'`,
            "$tabCond = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::TabItem)",
            "$closed = 0",
            "foreach ($p in $procs) {",
            "  $hwnd = $p.MainWindowHandle",
            "  if ($hwnd -eq [IntPtr]::Zero) { continue }",
            "  for ($iter = 0; $iter -lt 3; $iter++) {",
            "    $el = [System.Windows.Automation.AutomationElement]::FromHandle($hwnd)",
            "    if ($null -eq $el) { break }",
            "    $matchedTab = $null",
            "    $tabCount = 0",
            "    try {",
            "      $tabs = $el.FindAll([System.Windows.Automation.TreeScope]::Descendants, $tabCond)",
            "      $tabCount = $tabs.Count",
            "      foreach ($t in $tabs) {",
            "        if ($t.Current.Name -match $pattern) { $matchedTab = $t; break }",
            "      }",
            "    } catch { break }",
            "    $titleMatch = $p.MainWindowTitle -match $pattern",
            "    if ($null -eq $matchedTab -and -not $titleMatch) { break }",
            "    if ([WinFocus]::IsIconic($hwnd)) { [void][WinFocus]::ShowWindow($hwnd, 9); Start-Sleep -Milliseconds 120 }",
            "    [void][WinFocus]::SetForegroundWindow($hwnd)",
            "    Start-Sleep -Milliseconds 120",
            "    $wr = New-Object RECT",
            "    if ([WinFocus]::GetWindowRect($hwnd, [ref]$wr)) {",
            "      $sb = [System.Windows.Forms.Screen]::FromHandle($hwnd).Bounds",
            "      if ([Math]::Abs(($wr.Right - $wr.Left) - $sb.Width) -le 8 -and [Math]::Abs(($wr.Bottom - $wr.Top) - $sb.Height) -le 8) {",
            "        $wshell.SendKeys('{ESC}')",
            "        Start-Sleep -Milliseconds 180",
            "      }",
            "    }",
            "    if ($null -ne $matchedTab) {",
            "      $selPattern = $null",
            "      if ($matchedTab.TryGetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern, [ref]$selPattern)) {",
            "        try { $selPattern.Select(); Start-Sleep -Milliseconds 120 } catch {}",
            "      } else {",
            "        $invPattern = $null",
            "        if ($matchedTab.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern, [ref]$invPattern)) {",
            "          try { $invPattern.Invoke(); Start-Sleep -Milliseconds 120 } catch {}",
            "        }",
            "      }",
            "    }",
            "    if ($tabCount -eq 1) {",
            "      # Only tab in window: open a safe blank New Tab first, switch back, then close the distracting tab",
            "      $wshell.SendKeys('^t')",
            "      Start-Sleep -Milliseconds 140",
            "      $wshell.SendKeys('^+{TAB}')",
            "      Start-Sleep -Milliseconds 100",
            "      $wshell.SendKeys('^w')",
            "      $closed++",
            "      break",
            "    }",
            "    $wshell.SendKeys('^w')",
            "    $closed++",
            "    Start-Sleep -Milliseconds 180",
            "    try { $p.Refresh() } catch {}",
            "    if ($null -eq $matchedTab -or $tabCount -eq 0) { break }",
            "  }",
            "}",
            "if ($prevHwnd -ne [IntPtr]::Zero -and $prevHwnd -ne [WinFocus]::GetForegroundWindow()) { [void][WinFocus]::SetForegroundWindow($prevHwnd) }",
            "Write-Output $closed"
        ].join('\n');

        return new Promise((resolve) => {
            execFile(
                'powershell.exe',
                ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', psScript],
                { timeout: 6000, windowsHide: true },
                (err, stdout) => {
                    if (err) {
                        console.warn(`[Main] UIA closeMatchingBrowserTabs(${label}) failed:`, err?.message || err);
                        resolve(false);
                        return;
                    }
                    const closedCount = parseInt(String(stdout || '0').trim().split(/\r?\n/).pop() || '0', 10) || 0;
                    console.log(`[Main] Closed ${closedCount} matching ${label}(s)`);
                    resolve(closedCount > 0);
                }
            );
        });
    };

    const safeCloseActiveTab = (hwnd, label = 'tab') => {
        if (process.platform !== 'win32') return Promise.resolve(false);
        const numericHwnd = Number(hwnd);
        if (!Number.isFinite(numericHwnd) || numericHwnd <= 0) {
            return sendCloseTabShortcut(label);
        }
        const psScript = [
            "Add-Type -AssemblyName UIAutomationClient",
            "Add-Type -AssemblyName System.Windows.Forms",
            "Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public struct RECT { public int Left, Top, Right, Bottom; } public static class WinSafe { [DllImport(\"user32.dll\")] public static extern bool SetForegroundWindow(IntPtr hWnd); [DllImport(\"user32.dll\")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow); [DllImport(\"user32.dll\")] public static extern bool IsIconic(IntPtr hWnd); [DllImport(\"user32.dll\")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect); }'",
            `$hwnd = [IntPtr]${numericHwnd}`,
            "if ([WinSafe]::IsIconic($hwnd)) { [void][WinSafe]::ShowWindow($hwnd, 9); Start-Sleep -Milliseconds 120 }",
            "[void][WinSafe]::SetForegroundWindow($hwnd)",
            "Start-Sleep -Milliseconds 100",
            "$wshell = New-Object -ComObject WScript.Shell",
            // Exit HTML5 fullscreen (e.g. YouTube) ONLY if the window covers full display bounds (not normal maximized)
            "$wr = New-Object RECT",
            "if ([WinSafe]::GetWindowRect($hwnd, [ref]$wr)) {",
            "  $sb = [System.Windows.Forms.Screen]::FromHandle($hwnd).Bounds",
            "  if ([Math]::Abs(($wr.Right - $wr.Left) - $sb.Width) -le 8 -and [Math]::Abs(($wr.Bottom - $wr.Top) - $sb.Height) -le 8) {",
            "    $wshell.SendKeys('{ESC}')",
            "    Start-Sleep -Milliseconds 180",
            "  }",
            "}",
            "$el = [System.Windows.Automation.AutomationElement]::FromHandle($hwnd)",
            "$tabCount = 0",
            "if ($null -ne $el) {",
            "  try {",
            "    $tabCond = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::TabItem)",
            "    $tabs = $el.FindAll([System.Windows.Automation.TreeScope]::Descendants, $tabCond)",
            "    $tabCount = $tabs.Count",
            "  } catch {}",
            "}",
            "if ($tabCount -le 1) {",
            "  $wshell.SendKeys('^t')",
            "  Start-Sleep -Milliseconds 150",
            "  $wshell.SendKeys('^+{TAB}')",
            "  Start-Sleep -Milliseconds 100",
            "  $wshell.SendKeys('^w')",
            "} else {",
            "  $wshell.SendKeys('^w')",
            "}",
            "Write-Output $tabCount"
        ].join('\n');
        return new Promise((resolve) => {
            execFile(
                'powershell.exe',
                ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', psScript],
                { timeout: 4500, windowsHide: true },
                (err, stdout) => {
                    if (err) {
                        console.warn(`[Main] safeCloseActiveTab(${label}) failed:`, err?.message || err);
                        resolve(false);
                        return;
                    }
                    const count = parseInt(String(stdout || '0').trim().split(/\r?\n/).pop() || '0', 10) || 0;
                    console.log(`[Main] Safely closed ${label} (tabCount=${count})`);
                    resolve(true);
                }
            );
        });
    };

    const closeActiveBrowserTabIfMatches = async (predicate, label, fallbackPattern = '') => {
        if (floatingPopupWindow && !floatingPopupWindow.isDestroyed()) {
            floatingPopupWindow.destroy();
            floatingPopupWindow = null;
        }
        await new Promise(resolve => setTimeout(resolve, 200));

        const activeWinFunc = await getActiveWinModule();
        const fn = typeof activeWinFunc?.default === 'function'
            ? activeWinFunc.default
            : (typeof activeWinFunc === 'function' ? activeWinFunc : null);
        if (fn) {
            const rawWin = await fn();
            const win = await enrichActiveWindowWithUrl(rawWin);
            const title = (win?.title || '').toLowerCase();
            const url = (win?.url || '').toLowerCase();
            const appName = (win?.owner?.name || '').toLowerCase();
            const isZenith = title.includes('zenith') || appName.includes('electron');
            if (!isZenith && predicate({ appName, title, url })) {
                return await safeCloseActiveTab(win.id, label);
            }
        }
        if (fallbackPattern) {
            return await closeMatchingBrowserTabs(fallbackPattern, label);
        }
        return false;
    };

    ipcMain.handle('close-youtube-tab', async () => {
        try {
            return await closeActiveBrowserTabIfMatches(
                ({ title, url }) => title.includes('youtube') || url.includes('youtube.com') || url.includes('youtu.be'),
                'YouTube tab',
                'YouTube'
            );
        } catch (err) {
            console.error('[Main] close-youtube-tab failed:', err);
            return false;
        }
    });

    ipcMain.handle('close-browser-tab', async (event, payload) => {
        try {
            const matchTerm = String(payload?.matchTerm || '').trim().toLowerCase();
            const rawWinUrl = String(payload?.winUrl || '').trim();
            const rawWinTitle = String(payload?.winTitle || '').trim().toLowerCase();
            let hostTerm = '';
            if (rawWinUrl) {
                try {
                    hostTerm = new URL(/^https?:\/\//i.test(rawWinUrl) ? rawWinUrl : `https://${rawWinUrl}`).hostname.replace(/^www\./i, '').toLowerCase();
                } catch {}
            }
            const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const patternParts = [];
            if (matchTerm && matchTerm !== 'website' && matchTerm !== 'distraction') patternParts.push(escapeRe(matchTerm));
            if (hostTerm) patternParts.push(escapeRe(hostTerm));
            if (rawWinTitle && rawWinTitle.length >= 4) patternParts.push(escapeRe(rawWinTitle.slice(0, 40)));
            const combinedPattern = patternParts.join('|');
            return await closeActiveBrowserTabIfMatches(
                ({ appName, title, url }) => {
                    if (!BROWSER_PROCESS_REGEX.test(appName)) return false;
                    if (!patternParts.length) return true;
                    if (matchTerm && (title.includes(matchTerm) || url.includes(matchTerm))) return true;
                    if (hostTerm && (url.includes(hostTerm) || title.includes(hostTerm))) return true;
                    if (rawWinTitle && rawWinTitle.length >= 4 && title.includes(rawWinTitle.slice(0, 40))) return true;
                    return false;
                },
                matchTerm ? `${matchTerm} tab` : 'browser tab',
                combinedPattern
            );
        } catch (err) {
            console.error('[Main] close-browser-tab failed:', err);
            return false;
        }
    });

    ipcMain.handle('floating-popup-action', (event, action) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('floating-popup-action', action);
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

    ipcMain.handle('gemini-chat', async (event, { message, systemInstruction, apiKey, chatHistory, maxOutputTokens, temperature, responseMimeType }) => {
        const contents = [];
        if (Array.isArray(chatHistory)) {
            for (const item of chatHistory) {
                if (!item?.message) continue;
                contents.push({
                    role: item.role === 'USER' || item.role === 'user' ? 'user' : 'model',
                    parts: [{ text: String(item.message) }]
                });
            }
        }
        contents.push({ role: 'user', parts: [{ text: String(message || '') }] });

        return generateWithGeminiFallback({
            models: GEMINI_DEFAULT_MODELS,
            apiKey,
            contents,
            systemInstruction,
            maxOutputTokens,
            temperature,
            responseMimeType
        });
    });

    ipcMain.handle('gemini-transcribe', async (event, { audioBase64, mimeType, apiKey }) => {
        if (!audioBase64) return { success: false, error: 'No audio data.' };
        const orderedModels = cachedWorkingSttModel
            ? [cachedWorkingSttModel, ...GEMINI_STT_MODELS.filter((m) => m !== cachedWorkingSttModel)]
            : GEMINI_STT_MODELS;
        const result = await generateWithGeminiFallback({
            models: orderedModels,
            apiKey,
            contents: [{
                role: 'user',
                parts: [
                    { inlineData: { data: audioBase64, mimeType: mimeType || 'audio/wav' } },
                    { text: 'Transcribe spoken words verbatim. Output text only. If silent or noise only, output nothing.' }
                ]
            }],
            maxOutputTokens: 300,
            temperature: 0,
            allowEmptyText: true,
            timeoutMs: 8000
        });
        if (!result.success) return result;
        if (result.model) cachedWorkingSttModel = result.model;
        return { success: true, transcript: result.text || '', model: result.model, usage: result.usage };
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
                    max_tokens: 950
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

    // Native Windows SAPI fallback so reminders/alerts always speak even if renderer audio or Google TTS fails
    let nativeSpeechProc = null;
    const stopNativeSpeech = () => {
        if (!nativeSpeechProc) return;
        try { nativeSpeechProc.kill(); } catch (_) {}
        nativeSpeechProc = null;
    };

    ipcMain.handle('stop-native-speech', () => {
        stopNativeSpeech();
        return true;
    });

    ipcMain.handle('speak-native', async (event, { text, preferBritish, voiceName }) => {
        if (process.platform !== 'win32') return { success: false, error: 'Not Windows' };
        const clean = String(text || '').replace(/[\r\n]+/g, '. ').trim();
        if (!clean) return { success: false, error: 'Empty text' };
        stopNativeSpeech();
        const safeText = clean.replace(/'/g, "''");
        const safeVoiceName = typeof voiceName === 'string' ? voiceName.trim().replace(/'/g, "''") : '';
        const fallbackOrder = preferBritish
            ? "'Microsoft Hazel Desktop','Microsoft Zira Desktop'"
            : "'Microsoft Zira Desktop','Microsoft Hazel Desktop'";
        const wantedList = safeVoiceName
            ? `'${safeVoiceName}',${fallbackOrder}`
            : fallbackOrder;
        const psScript = [
            'Add-Type -AssemblyName System.Speech',
            '$s = New-Object System.Speech.Synthesis.SpeechSynthesizer',
            '$s.Rate = 1',
            '$s.Volume = 100',
            `$wanted = @(${wantedList})`,
            '$installed = @($s.GetInstalledVoices() | Where-Object { $_.Enabled } | ForEach-Object { $_.VoiceInfo.Name })',
            '$picked = $false',
            'foreach ($v in $wanted) { if ($v -and ($installed -contains $v)) { $s.SelectVoice($v); $picked = $true; break } }',
            'if (-not $picked) { $en = $s.GetInstalledVoices() | Where-Object { $_.Enabled -and $_.VoiceInfo.Culture.Name.StartsWith("en") } | Select-Object -First 1; if ($en) { $s.SelectVoice($en.VoiceInfo.Name) } }',
            `$s.Speak('${safeText}')`
        ].join('; ');

        return new Promise((resolve) => {
            try {
                const { spawn } = require('child_process');
                const proc = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', psScript], { windowsHide: true });
                nativeSpeechProc = proc;
                proc.on('exit', (code) => {
                    if (nativeSpeechProc === proc) nativeSpeechProc = null;
                    resolve({ success: code === 0 });
                });
                proc.on('error', (err) => {
                    if (nativeSpeechProc === proc) nativeSpeechProc = null;
                    resolve({ success: false, error: err.message });
                });
            } catch (err) {
                resolve({ success: false, error: err.message });
            }
        });
    });

    const googleTtsCache = new Map();
    const GOOGLE_TTS_CACHE_MAX = 60;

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
            const cacheKey = `${targetLang}|${cleanText}`;
            const cachedUrls = googleTtsCache.get(cacheKey);
            if (cachedUrls && cachedUrls.length > 0) {
                // Refresh LRU recency
                googleTtsCache.delete(cacheKey);
                googleTtsCache.set(cacheKey, cachedUrls);
                return { success: true, audioUrls: cachedUrls, audioDataUrl: cachedUrls[0], cached: true };
            }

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

            // Fetch with timeout and race both Google TTS endpoints in parallel so the fastest wins
            const fetchAudioBytes = async (url, headers, timeoutMs = 6500) => {
                const controller = new AbortController();
                const timer = setTimeout(() => controller.abort(), timeoutMs);
                try {
                    const res = await fetch(url, { headers, signal: controller.signal });
                    if (!res || !res.ok) throw new Error(`HTTP ${res?.status || 0}`);
                    const arrayBuffer = await res.arrayBuffer();
                    if (!arrayBuffer || arrayBuffer.byteLength < 100) throw new Error('Empty TTS audio');
                    return `data:audio/mp3;base64,${Buffer.from(arrayBuffer).toString('base64')}`;
                } finally {
                    clearTimeout(timer);
                }
            };

            const formatAggError = (err) => {
                if (err?.errors && Array.isArray(err.errors)) {
                    return err.errors.map((e) => e?.message || String(e)).join(' / ');
                }
                return err?.message || String(err);
            };

            const fetchChunkOnce = (chunk) => {
                const encoded = encodeURIComponent(chunk);
                const gtxUrl = `https://translate.googleapis.com/translate_tts?client=gtx&ie=UTF-8&tl=${targetLang}&q=${encoded}`;
                const twUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encoded}&tl=${targetLang}&client=tw-ob`;
                return Promise.any([
                    fetchAudioBytes(gtxUrl, {
                        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
                    }),
                    fetchAudioBytes(twUrl, {
                        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                        'Referer': 'https://translate.google.com/'
                    })
                ]);
            };

            const fetchChunk = async (chunk) => {
                try {
                    return await fetchChunkOnce(chunk);
                } catch (firstErr) {
                    console.warn(`[Google TTS] First attempt failed (${targetLang}): ${formatAggError(firstErr)} — retrying in 300ms`);
                    await new Promise((r) => setTimeout(r, 300));
                    try {
                        return await fetchChunkOnce(chunk);
                    } catch (retryErr) {
                        console.warn(`[Google TTS] Retry failed (${targetLang}): ${formatAggError(retryErr)}`);
                        return null;
                    }
                }
            };

            const chunkResults = await Promise.all(chunks.map((chunk) => fetchChunk(chunk)));
            const audioUrls = chunkResults.filter(Boolean);

            if (audioUrls.length !== chunks.length) {
                console.warn(`[Google TTS] Incomplete synthesis (${audioUrls.length}/${chunks.length} chunks) — falling back to complete local voice`);
                return { success: false, error: `Incomplete Google voice chunks (${audioUrls.length}/${chunks.length})` };
            }

            if (googleTtsCache.size >= GOOGLE_TTS_CACHE_MAX) {
                const oldestKey = googleTtsCache.keys().next().value;
                if (oldestKey) googleTtsCache.delete(oldestKey);
            }
            googleTtsCache.set(cacheKey, audioUrls);

            return { success: true, audioUrls, audioDataUrl: audioUrls[0] };
        } catch (err) {
            console.warn('[Google TTS] Handler error:', err?.message || err);
            return { success: false, error: err.message };
        }
    });

    // Python SpeechRecognition Process Instance
    let speechProcess = null;

    const sendVoiceEvent = (channel, payload) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send(channel, payload);
        }
    };

    const killSpeechProcess = (proc) => {
        if (!proc) return;
        if (speechProcess === proc) {
            speechProcess = null;
        }
        try { proc.kill(); } catch (_) {}
    };

    const resolveSpeechCommand = () => {
        const scriptPath = [
            path.join(__dirname, 'speech_listener.py'),
            path.join(process.resourcesPath || '', 'app.asar.unpacked', 'electron', 'speech_listener.py'),
            path.join(process.resourcesPath || '', 'electron', 'speech_listener.py')
        ].find((p) => p && fs.existsSync(p));

        if (scriptPath) {
            return { command: process.env.PYTHON_PATH || 'python', args: ['-u', scriptPath] };
        }

        const exePath = [
            path.join(__dirname, 'SpeechListener.exe'),
            path.join(process.resourcesPath || '', 'app.asar.unpacked', 'electron', 'SpeechListener.exe')
        ].find((p) => p && fs.existsSync(p));

        return exePath ? { command: exePath, args: [] } : null;
    };

    ipcMain.handle('start-voice-input', async () => {
        killSpeechProcess(speechProcess);

        const target = resolveSpeechCommand();
        if (!target) {
            console.error('[Voice Input] Neither speech_listener.py nor SpeechListener.exe found');
            return { success: false, error: 'Speech listener not found' };
        }

        try {
            const { spawn } = require('child_process');
            const proc = spawn(target.command, target.args, {
                windowsHide: true,
                env: { ...process.env, PYTHONUNBUFFERED: '1' }
            });
            speechProcess = proc;

            let stdoutBuffer = '';
            proc.stdout.on('data', (data) => {
                if (speechProcess !== proc) return;
                stdoutBuffer += data.toString('utf8');
                const lines = stdoutBuffer.split(/\r?\n/);
                stdoutBuffer = lines.pop() || '';

                for (const line of lines) {
                    if (line.startsWith('SPEECH:')) {
                        const text = line.slice('SPEECH:'.length).trim();
                        if (text) sendVoiceEvent('voice-text', { text, isFinal: true });
                    } else if (line.startsWith('INTERIM:')) {
                        const text = line.slice('INTERIM:'.length).trim();
                        if (text) sendVoiceEvent('voice-text', { text, isFinal: false });
                    } else if (line.startsWith('ERROR:')) {
                        const errMsg = line.slice('ERROR:'.length).trim();
                        console.error('[Voice Input Error]', errMsg);
                        sendVoiceEvent('voice-state', { listening: false, error: errMsg });
                    } else if (line.startsWith('READY')) {
                        sendVoiceEvent('voice-state', { listening: true });
                    }
                }
            });

            proc.stderr.on('data', (data) => {
                const errText = data.toString('utf8').trim();
                if (errText) console.error('[Voice Input stderr]', errText);
            });

            proc.on('exit', () => {
                if (speechProcess === proc) {
                    speechProcess = null;
                    sendVoiceEvent('voice-state', { listening: false });
                }
            });

            proc.on('error', (err) => {
                console.error('[Voice Input Process Error]', err);
                if (speechProcess === proc) {
                    speechProcess = null;
                    sendVoiceEvent('voice-state', { listening: false, error: err.message });
                }
            });

            return { success: true };
        } catch (err) {
            console.error('[Voice Input Start Error]', err);
            return { success: false, error: err.message };
        }
    });

    ipcMain.handle('stop-voice-input', async () => {
        const proc = speechProcess;
        if (proc) {
            speechProcess = null;
            try {
                proc.stdin.write('\n');
                setTimeout(() => killSpeechProcess(proc), 300);
            } catch (_) {
                killSpeechProcess(proc);
            }
        }
        return { success: true };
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

    let isSystemIdleOrLocked = false;
    powerMonitor.on('lock-screen', () => { isSystemIdleOrLocked = true; });
    powerMonitor.on('unlock-screen', () => { isSystemIdleOrLocked = false; });
    powerMonitor.on('suspend', () => { isSystemIdleOrLocked = true; });
    powerMonitor.on('resume', () => { isSystemIdleOrLocked = false; });

    setInterval(async () => {
        if (isSystemIdleOrLocked) {
            consecutiveNullActiveWinCount = 0;
            return;
        }
        try {
            const activeWinFunc = await getActiveWinModule();
            if (!activeWinFunc) return;
            
            const fn = typeof activeWinFunc.default === 'function' ? activeWinFunc.default : (typeof activeWinFunc === 'function' ? activeWinFunc : null);
            if (!fn) return;

            const rawResult = await fn();
            if (!rawResult) {
                consecutiveNullActiveWinCount += 1;
                if (consecutiveNullActiveWinCount === 6 || consecutiveNullActiveWinCount % 30 === 0) {
                    console.warn(`[Main] active-win returned null for ${consecutiveNullActiveWinCount} consecutive polls.`);
                }
                return;
            }
            consecutiveNullActiveWinCount = 0;
            const result = await enrichActiveWindowWithUrl(rawResult);
            
            if (result && (!lastActiveWindow || lastActiveWindow.id !== result.id || lastActiveWindow.title !== result.title || (lastActiveWindow.url || '') !== (result.url || '') || lastActiveWindow.owner?.processId !== result.owner?.processId)) {
                lastActiveWindow = result;
                if (mainWindow && !mainWindow.isDestroyed()) {
                    mainWindow.webContents.send('window-changed', result);
                }
            }
        } catch (e) {
            console.error("[Main] Error in background window monitor:", e);
        }
    }, 1000); // Single 1s main-process monitor (replaces duplicate renderer polling)
});

    // ── Payment: open checkout URL in system browser ──────────────────────
    const { shell } = require('electron');

    let activeGoogleAuthCleanup = null;

    function buildGoogleLoopbackLoginHtml({ expectedState, firebaseConfig }) {
        const safeConfigJson = JSON.stringify(firebaseConfig).replace(/</g, '\\u003c');
        const safeStateJson = JSON.stringify(expectedState).replace(/</g, '\\u003c');
        return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Zenith Focus — Google Sign-In</title>
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      background: radial-gradient(circle at top, #1b1715 0%, #09090b 65%);
      color: #f4f4f5;
      font-family: "Inter", "Segoe UI", system-ui, -apple-system, sans-serif;
    }
    .card {
      width: 100%;
      max-width: 400px;
      padding: 32px 28px;
      border-radius: 24px;
      background: rgba(24, 24, 27, 0.88);
      border: 1px solid rgba(255, 255, 255, 0.1);
      box-shadow: 0 24px 64px rgba(0, 0, 0, 0.55);
      text-align: center;
    }
    .badge {
      width: 52px;
      height: 52px;
      margin: 0 auto 18px;
      border-radius: 16px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(255, 91, 31, 0.14);
      border: 1px solid rgba(255, 91, 31, 0.35);
      color: #ff6b35;
      font-weight: 800;
      font-size: 18px;
      letter-spacing: 0.08em;
    }
    h1 {
      margin: 0 0 8px;
      font-size: 22px;
      font-weight: 700;
      letter-spacing: -0.02em;
    }
    p {
      margin: 0 0 22px;
      font-size: 13.5px;
      line-height: 1.5;
      color: #a1a1aa;
    }
    button {
      width: 100%;
      height: 46px;
      border: 0;
      border-radius: 14px;
      background: #ff5b1f;
      color: #ffffff;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      transition: transform 0.15s ease, background 0.15s ease, opacity 0.15s ease;
    }
    button:hover:not(:disabled) { background: #ff7138; transform: translateY(-1px); }
    button:disabled { opacity: 0.65; cursor: wait; }
    .status {
      margin-top: 16px;
      min-height: 20px;
      font-size: 12.5px;
      color: #a1a1aa;
    }
    .status.error { color: #fca5a5; }
    .status.ok { color: #86efac; }
  </style>
</head>
<body>
  <main class="card">
    <div class="badge">ZF</div>
    <h1 id="heading">Sign in to Zenith Focus</h1>
    <p id="subtext">Choose your Google account in this browser to sign back into the desktop app.</p>
    <button id="auth-btn" type="button">
      <span>Choose Google Account</span>
    </button>
    <div id="status" class="status"></div>
  </main>
  <script type="module">
    import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js';
    import { getAuth, GoogleAuthProvider, signInWithPopup } from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js';

    const firebaseConfig = ${safeConfigJson};
    const expectedState = ${safeStateJson};
    const app = initializeApp(firebaseConfig);
    const auth = getAuth(app);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    const btn = document.getElementById('auth-btn');
    const statusEl = document.getElementById('status');
    const headingEl = document.getElementById('heading');
    const subtextEl = document.getElementById('subtext');

    function setStatus(msg, cls = '') {
      statusEl.textContent = msg;
      statusEl.className = cls ? 'status ' + cls : 'status';
    }

    btn.addEventListener('click', async () => {
      btn.disabled = true;
      setStatus('Waiting for Google account selection...');
      try {
        const result = await signInWithPopup(auth, provider);
        const credential = GoogleAuthProvider.credentialFromResult(result);
        const idToken = credential?.idToken || '';
        const accessToken = credential?.accessToken || '';
        if (!idToken && !accessToken) {
          throw new Error('Google did not return a credential token.');
        }

        setStatus('Completing sign-in in Zenith Focus...');
        const resp = await fetch('/callback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ state: expectedState, idToken, accessToken })
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data.ok) {
          throw new Error(data.error || 'Failed to hand off session to Zenith Focus.');
        }

        btn.style.display = 'none';
        headingEl.textContent = 'Signed in to Zenith Focus';
        subtextEl.textContent = 'You can close this browser tab and return to Zenith Focus.';
        setStatus('Session verified. Switching back to app...', 'ok');
        setTimeout(() => { try { window.close(); } catch {} }, 400);
      } catch (err) {
        btn.disabled = false;
        const code = err?.code || '';
        if (code === 'auth/popup-closed-by-user') {
          setStatus('Google popup closed. Click above to try again.', 'error');
        } else {
          setStatus(err?.message || 'Sign-in failed. Please try again.', 'error');
        }
      }
    });
  </script>
</body>
</html>`;
    }

    ipcMain.handle('cancel-google-sign-in', async () => {
        if (typeof activeGoogleAuthCleanup === 'function') {
            activeGoogleAuthCleanup({ success: false, cancelled: true, error: 'Sign-in cancelled.' });
            return { cancelled: true };
        }
        return { cancelled: false };
    });

    ipcMain.handle('google-sign-in-browser', async (_event, clientConfig) => {
        if (typeof activeGoogleAuthCleanup === 'function') {
            activeGoogleAuthCleanup({ success: false, cancelled: true, error: 'Replaced by a new sign-in request.' });
        }

        const pickStr = (val, fallback) => (typeof val === 'string' && val.trim().length > 0 ? val.trim() : fallback);
        const firebaseConfig = {
            apiKey: pickStr(clientConfig?.apiKey, process.env.VITE_FIREBASE_API_KEY || 'AIzaSyDlflbltX1vQ9IKAtzrNkBE1F0wR5j6434'),
            authDomain: pickStr(clientConfig?.authDomain, process.env.VITE_FIREBASE_AUTH_DOMAIN || 'arc1-1b970.firebaseapp.com'),
            projectId: pickStr(clientConfig?.projectId, process.env.VITE_FIREBASE_PROJECT_ID || 'arc1-1b970'),
            storageBucket: pickStr(clientConfig?.storageBucket, process.env.VITE_FIREBASE_STORAGE_BUCKET || 'arc1-1b970.firebasestorage.app'),
            messagingSenderId: pickStr(clientConfig?.messagingSenderId, process.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '434045112781'),
            appId: pickStr(clientConfig?.appId, process.env.VITE_FIREBASE_APP_ID || '1:434045112781:web:8225646184fa67fe003484'),
        };

        const expectedState = crypto.randomBytes(24).toString('hex');

        return new Promise((resolve) => {
            let settled = false;
            let timeoutId = null;
            const sockets = new Set();

            const server = http.createServer((req, res) => {
                let reqUrl;
                try {
                    reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
                } catch {
                    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
                    res.end('Bad request');
                    return;
                }

                if (req.method === 'GET' && reqUrl.pathname === '/login') {
                    const reqState = reqUrl.searchParams.get('state') || '';
                    if (reqState !== expectedState) {
                        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
                        res.end('Invalid authentication state.');
                        return;
                    }
                    const html = buildGoogleLoopbackLoginHtml({ expectedState, firebaseConfig });
                    res.writeHead(200, {
                        'Content-Type': 'text/html; charset=utf-8',
                        'Cache-Control': 'no-store',
                    });
                    res.end(html);
                    return;
                }

                if (req.method === 'POST' && reqUrl.pathname === '/callback') {
                    let bodyRaw = '';
                    let exceeded = false;
                    req.on('data', (chunk) => {
                        bodyRaw += chunk.toString('utf8');
                        if (bodyRaw.length > 64 * 1024) {
                            exceeded = true;
                            res.writeHead(413, { 'Content-Type': 'application/json; charset=utf-8' });
                            res.end(JSON.stringify({ ok: false, error: 'Payload too large' }));
                            req.destroy();
                        }
                    });
                    req.on('end', () => {
                        if (exceeded) return;
                        let parsed = null;
                        try {
                            parsed = JSON.parse(bodyRaw || '{}');
                        } catch {
                            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                            res.end(JSON.stringify({ ok: false, error: 'Invalid JSON body' }));
                            return;
                        }

                        if (!parsed || parsed.state !== expectedState) {
                            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
                            res.end(JSON.stringify({ ok: false, error: 'Invalid CSRF state' }));
                            return;
                        }

                        const idToken = typeof parsed.idToken === 'string' ? parsed.idToken.trim() : '';
                        const accessToken = typeof parsed.accessToken === 'string' ? parsed.accessToken.trim() : '';
                        if (!idToken && !accessToken) {
                            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                            res.end(JSON.stringify({ ok: false, error: 'Missing Google credential token' }));
                            return;
                        }

                        res.writeHead(200, {
                            'Content-Type': 'application/json; charset=utf-8',
                            'Connection': 'close',
                            'Cache-Control': 'no-store',
                        });
                        res.end(JSON.stringify({ ok: true }), () => {
                            setTimeout(() => {
                                cleanup({ success: true, idToken, accessToken });
                                showMainWindowMaximized();
                            }, 60);
                        });
                    });
                    return;
                }

                res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
                res.end('Not found');
            });

            server.on('connection', (socket) => {
                sockets.add(socket);
                socket.on('close', () => sockets.delete(socket));
            });

            const cleanup = (outcome) => {
                if (settled) return;
                settled = true;
                if (timeoutId) {
                    clearTimeout(timeoutId);
                    timeoutId = null;
                }
                if (activeGoogleAuthCleanup === cleanup) {
                    activeGoogleAuthCleanup = null;
                }
                try {
                    server.close();
                } catch {}
                for (const s of sockets) {
                    try { s.destroy(); } catch {}
                }
                resolve(outcome);
            };

            activeGoogleAuthCleanup = cleanup;

            server.on('error', (err) => {
                console.error('[GoogleAuth] Loopback server error:', err?.message || err);
                cleanup({ success: false, error: err?.message || 'Failed to start local sign-in server.' });
            });

            server.listen(0, '127.0.0.1', async () => {
                const address = server.address();
                const port = typeof address === 'object' && address ? address.port : 0;
                if (!port) {
                    cleanup({ success: false, error: 'Failed to allocate loopback port.' });
                    return;
                }

                timeoutId = setTimeout(() => {
                    cleanup({ success: false, cancelled: true, error: 'Browser sign-in timed out after 3 minutes.' });
                }, 3 * 60 * 1000);

                const loginUrl = `http://localhost:${port}/login?state=${encodeURIComponent(expectedState)}`;
                try {
                    await shell.openExternal(loginUrl);
                } catch (err) {
                    console.error('[GoogleAuth] shell.openExternal failed:', err?.message || err);
                    cleanup({ success: false, error: 'Could not open your system browser.' });
                }
            });
        });
    });

    ipcMain.handle('open-external', async (event, url) => {
        // Whitelist only trusted domains for security
        const allowedHosts = [
            'checkout.stripe.com',
            'razorpay.com',
            'api.razorpay.com',
            'github.com',
            'zenithfocus.app',
            'localhost',
            'youtube.com',
            'youtu.be'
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
