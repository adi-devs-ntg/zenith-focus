/**
 * Builds and publishes an instant (~1-2 MB) hot-update bundle to GitHub Releases.
 *
 * Usage:
 *   node scripts/release-hot.js --min-app 1.0.4 --notes "Bug fixes and new feature"
 *   node scripts/release-hot.js --dry-run   (builds zip + hot-update.json without uploading)
 *
 * Only use full `npm run electron:build` + GitHub .exe upload when changing:
 *   - electron/main.js or electron/preload.js
 *   - build/icon.ico
 *   - native npm dependencies or Electron version
 */
const { execFileSync, execSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const OUT = path.join(ROOT, 'release', 'hot');
const REPO = 'adi-devs-ntg/zenith-focus';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const includeMedia = args.includes('--include-media');
const getArg = (flag, fallback) => {
    const idx = args.indexOf(flag);
    return idx !== -1 && args[idx + 1] ? args[idx + 1] : fallback;
};

const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const version = pkg.version;
const minAppVersion = getArg('--min-app', version);
const notes = getArg('--notes', `Instant UI/feature update v${version}`);

console.log(`[release:hot] Building Vite bundle for v${version}...`);
execSync('npm run build', { cwd: ROOT, stdio: 'inherit' });

const stageDir = path.join(OUT, 'stage');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(stageDir, { recursive: true });

// Copy only lightweight web files; unchanged heavy assets (models/, *.wav) fall back to base app.
const skipDirs = includeMedia ? new Set() : new Set(['models']);
const skipExts = includeMedia ? new Set() : new Set(['.wav', '.mp3', '.bin']);

function copyFiltered(src, dest) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
        const srcPath = path.join(src, entry.name);
        const destPath = path.join(dest, entry.name);
        if (entry.isDirectory()) {
            if (skipDirs.has(entry.name)) continue;
            copyFiltered(srcPath, destPath);
        } else {
            if (skipExts.has(path.extname(entry.name).toLowerCase())) continue;
            fs.copyFileSync(srcPath, destPath);
        }
    }
}

copyFiltered(DIST, stageDir);

const zipName = `zenith-dist-${version}.zip`;
const zipPath = path.join(OUT, zipName);
const manifestPath = path.join(OUT, 'hot-update.json');

execFileSync(
    'powershell.exe',
    ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', `Compress-Archive -Path '${path.join(stageDir, '*').replace(/'/g, "''")}' -DestinationPath '${zipPath.replace(/'/g, "''")}' -Force`],
    { stdio: 'inherit' }
);

const zipBytes = fs.readFileSync(zipPath);
const sha256 = crypto.createHash('sha256').update(zipBytes).digest('hex');
const manifest = {
    version,
    minAppVersion,
    url: `https://github.com/${REPO}/releases/download/v${version}/${zipName}`,
    sha256,
    size: zipBytes.length,
    notes,
    releaseDate: new Date().toISOString(),
};
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
fs.rmSync(stageDir, { recursive: true, force: true });

console.log(`[release:hot] Created ${zipName} (${(zipBytes.length / (1024 * 1024)).toFixed(2)} MB)`);
console.log(`[release:hot] SHA-256: ${sha256}`);

if (dryRun) {
    console.log(`[release:hot] Dry run complete. Files saved in ${OUT}`);
    process.exit(0);
}

console.log(`[release:hot] Publishing v${version} to ${REPO}...`);
execFileSync(
    'gh',
    ['release', 'create', `v${version}`, zipPath, manifestPath, '--repo', REPO, '--title', `Zenith Focus v${version}`, '--notes', notes, '--latest'],
    { stdio: 'inherit' }
);
console.log(`[release:hot] Published! Users will receive v${version} instantly.`);
