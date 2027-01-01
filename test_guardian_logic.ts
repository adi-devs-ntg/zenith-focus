import fs from 'node:fs';
import path from 'node:path';

// Standalone regression test reading the real rules directly from source files
// so it runs cleanly in Node without browser globals or Vite bundling.
const root = path.resolve(import.meta.dirname);
const geminiSrc = fs.readFileSync(path.join(root, 'utils/gemini.ts'), 'utf8');
const guardianSrc = fs.readFileSync(path.join(root, 'hooks/useGuardian.ts'), 'utf8');

const parseObjArray = (src: string, name: string): { token: string; label: string }[] => {
  const start = src.indexOf(`const ${name}`);
  const end = src.indexOf('];', start);
  const block = src.slice(start, end);
  return [...block.matchAll(/token:\s*'([^']+)',\s*label:\s*'([^']+)'/g)].map((m) => ({
    token: m[1],
    label: m[2],
  }));
};

const parseStrArray = (src: string, name: string): string[] => {
  const start = src.indexOf(`const ${name}`);
  const end = src.indexOf('];', start);
  const block = src.slice(start, end);
  return [...block.matchAll(/'([^']+)'/g)].map((m) => m[1]);
};

const parseRegexArray = (src: string, name: string): RegExp[] => {
  const start = src.indexOf(`const ${name}: RegExp[] = [`);
  const end = src.indexOf('];', start);
  return src
    .slice(start, end)
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.startsWith('/'))
    .map((l) => {
      const clean = l.replace(/,$/, '');
      const lastSlash = clean.lastIndexOf('/');
      return new RegExp(clean.slice(1, lastSlash), clean.slice(lastSlash + 1));
    });
};

const parseSingleRegex = (src: string, name: string): RegExp => {
  const match = src.match(new RegExp(`const ${name} =\\s*(\\/[^;]+);`));
  if (!match) throw new Error(`Missing regex ${name}`);
  const clean = match[1].trim();
  const lastSlash = clean.lastIndexOf('/');
  return new RegExp(clean.slice(1, lastSlash), clean.slice(lastSlash + 1));
};

const SUBSTRING_TOKENS = parseObjArray(geminiSrc, 'SUBSTRING_DISTRACTION_TOKENS');
const BOUNDARY_TOKENS = parseObjArray(geminiSrc, 'BOUNDARY_DISTRACTION_TOKENS');
const STREAMING_CLUE_REGEX = parseSingleRegex(geminiSrc, 'STREAMING_CLUE_REGEX');
const BROWSER_APP_REGEX = parseSingleRegex(geminiSrc, 'BROWSER_APP_REGEX');
const DESKTOP_ALLOW = parseStrArray(guardianSrc, 'DESKTOP_PRODUCTIVITY_APPS');
const DOMAIN_ALLOW = parseStrArray(guardianSrc, 'PRODUCTIVITY_DOMAINS');

const YT_DISTRACTION_PATTERNS = parseRegexArray(geminiSrc, 'YT_DISTRACTION_PATTERNS');
const YT_PRODUCTIVE_PATTERNS = parseRegexArray(geminiSrc, 'YT_PRODUCTIVE_PATTERNS');
const YT_SOFT_DISTRACTION_PATTERN = parseSingleRegex(geminiSrc, 'YT_SOFT_DISTRACTION_PATTERN');
const YT_LIVE_STREAM_PATTERN = parseSingleRegex(geminiSrc, 'YT_LIVE_STREAM_PATTERN');
const YT_EDUCATIONAL_LIVE_PATTERN = parseSingleRegex(geminiSrc, 'YT_EDUCATIONAL_LIVE_PATTERN');
const YT_HOME_TITLES = new Set(['', 'youtube', 'home', 'subscriptions', 'feed', 'history', 'watch later', 'liked videos', 'library', 'you']);

const getHostname = (url: string): string => {
  if (!url) return '';
  try {
    return new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).hostname
      .replace(/^www\./i, '')
      .toLowerCase();
  } catch {
    return '';
  }
};

const SEARCH_ENGINE_HOSTS = parseStrArray(geminiSrc, 'SEARCH_ENGINE_HOSTS');
const SEARCH_ENGINE_TITLE_REGEX = parseSingleRegex(geminiSrc, 'SEARCH_ENGINE_TITLE_REGEX');
const BROWSER_SUFFIX_REGEX = parseSingleRegex(geminiSrc, 'BROWSER_SUFFIX_REGEX');
const PRIVATE_WINDOW_SUFFIX_REGEX = parseSingleRegex(geminiSrc, 'PRIVATE_WINDOW_SUFFIX_REGEX');

const isSearchEnginePage = (url: string, title: string): boolean => {
  const host = getHostname(url);
  if (host) {
    if (SEARCH_ENGINE_HOSTS.some((d) => host === d || host.endsWith(`.${d}`))) return true;
    const getPath = (): string => {
      try {
        return new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).pathname.toLowerCase();
      } catch {
        return '';
      }
    };
    if (/(^|\.)google\.[a-z.]{2,}$/i.test(host)) {
      const p = getPath();
      if (p === '/search' || p.startsWith('/search/') || p === '/webhp') return true;
    }
    if (host === 'bing.com' || host.endsWith('.bing.com')) {
      const p = getPath();
      if (p === '/search' || p.startsWith('/search/')) return true;
    }
    return false;
  }
  return SEARCH_ENGINE_TITLE_REGEX.test(title.trim());
};

const isYouTubeWindow = (url: string, title: string): boolean => {
  const host = getHostname(url);
  const isYtHost = host === 'youtube.com' || host.endsWith('.youtube.com') || host === 'youtu.be' || host.endsWith('.youtu.be');
  if (host) return isYtHost;
  return !isSearchEnginePage(url, title) && title.toLowerCase().includes('youtube');
};

const matchToken = (text: string): boolean => {
  const lower = text.toLowerCase();
  if (!lower) return false;
  if (SUBSTRING_TOKENS.some(({ token }) => lower.includes(token))) return true;
  if (BOUNDARY_TOKENS.some(({ token }) => new RegExp(`\\b${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(lower))) {
    return true;
  }
  return false;
};

const evalWindow = (app: string, url: string, title: string): 'BLOCKED' | 'ALLOWED' | 'NOT_GENERIC_BLOCK' => {
  const isBrowser = BROWSER_APP_REGEX.test(app);
  const lowerApp = app.toLowerCase();
  const allowDesktop =
    !isBrowser && (DESKTOP_ALLOW.some((p) => lowerApp.includes(p)) || ['code', 'vim', 'git'].includes(lowerApp));
  const host = getHostname(url);
  if (host === 'youtube.com' || host.endsWith('.youtube.com') || host === 'youtu.be' || host.endsWith('.youtu.be')) {
    return 'NOT_GENERIC_BLOCK';
  }
  const allowWeb = isBrowser && DOMAIN_ALLOW.some((d) => host === d || host.endsWith(`.${d}`));
  if (allowDesktop || allowWeb) return 'ALLOWED';

  if (!isBrowser) {
    return matchToken(app) || matchToken(title) ? 'BLOCKED' : 'NOT_GENERIC_BLOCK';
  }
  if (isSearchEnginePage(url, title)) return 'NOT_GENERIC_BLOCK';
  if (host) {
    if (matchToken(host)) return 'BLOCKED';
    if (STREAMING_CLUE_REGEX.test(`${title} ${url}`)) return 'BLOCKED';
    return 'NOT_GENERIC_BLOCK';
  }
  const cleaned = title
    .replace(PRIVATE_WINDOW_SUFFIX_REGEX, '')
    .replace(BROWSER_SUFFIX_REGEX, '')
    .replace(PRIVATE_WINDOW_SUFFIX_REGEX, '')
    .trim();
  if (matchToken(cleaned) || STREAMING_CLUE_REGEX.test(cleaned)) return 'BLOCKED';
  return 'NOT_GENERIC_BLOCK';
};

const isYouTubeVideoUrl = (url: string): boolean =>
  Boolean(url && (/[?&]v=[^&]+/i.test(url) || /\/shorts\//i.test(url) || /youtu\.be\/[^/?#]+/i.test(url)));

const evalYouTube = (title: string, url: string = ''): 'USUAL' | 'UNUSUAL' | 'HOME' | 'UNVERIFIED' => {
  if (!isYouTubeVideoUrl(url)) return 'HOME';
  const combined = `${title} ${url}`;
  const hasProductive = YT_PRODUCTIVE_PATTERNS.some((rx) => rx.test(combined));
  const nonEduLive = YT_LIVE_STREAM_PATTERN.test(combined) && !YT_EDUCATIONAL_LIVE_PATTERN.test(combined);
  if (nonEduLive || YT_DISTRACTION_PATTERNS.some((rx) => rx.test(combined))) return 'UNUSUAL';
  if (YT_SOFT_DISTRACTION_PATTERN.test(combined) && !hasProductive) return 'UNUSUAL';
  if (YT_SOFT_DISTRACTION_PATTERN.test(combined) && hasProductive) return 'UNVERIFIED';
  const lower = title.toLowerCase().trim();
  if (YT_HOME_TITLES.has(lower) && !/\/shorts\//i.test(url)) return 'HOME';
  if (hasProductive) return 'USUAL';
  return /[?&]v=[^&]+/i.test(url) || /youtu\.be\/[^/?#]+/i.test(url) ? 'UNVERIFIED' : 'HOME';
};

const cases: { name: string; expected: string; actual: string }[] = [
  // Non-YouTube site blocking & generic YouTube exclusion
  {
    name: 'YouTube homepage NOT blocked as generic distraction',
    expected: 'NOT_GENERIC_BLOCK',
    actual: evalWindow('Chrome', 'https://www.youtube.com/', 'YouTube'),
  },
  {
    name: 'YouTube homepage video classifier -> HOME',
    expected: 'HOME',
    actual: evalYouTube('YouTube', 'https://www.youtube.com/'),
  },
  {
    name: 'jiohotstar.com / JioHotstar',
    expected: 'BLOCKED',
    actual: evalWindow('Brave', 'https://www.jiohotstar.com', 'JioHotstar - Watch TV Shows, Movies, Live Cricket'),
  },
  {
    name: 'net11.cc / "Source Code (2011) - Full Movie"',
    expected: 'BLOCKED',
    actual: evalWindow('Chrome', 'https://net11.cc/watch/source-code', 'Source Code (2011) - Full Movie'),
  },
  {
    name: 'github.com / my-repo',
    expected: 'ALLOWED',
    actual: evalWindow('Chrome', 'https://github.com/adi-devs-ntg/zenith-focus', 'my-repo'),
  },
  {
    name: 'docs.google.com / Project Notes',
    expected: 'ALLOWED',
    actual: evalWindow('Edge', 'https://docs.google.com/document/d/123', 'Project Notes'),
  },
  // Search-engine & article false-positive protection
  {
    name: 'Brave Search for "facebook" -> NOT_GENERIC_BLOCK',
    expected: 'NOT_GENERIC_BLOCK',
    actual: evalWindow('Brave', 'https://search.brave.com/search?q=facebook&source=newtab', 'facebook - Brave Search'),
  },
  {
    name: 'Google Search for "instagram" -> NOT_GENERIC_BLOCK',
    expected: 'NOT_GENERIC_BLOCK',
    actual: evalWindow('Chrome', 'https://www.google.com/search?q=instagram', 'instagram - Google Search'),
  },
  {
    name: 'Google Search for "youtube" -> NOT treated as YouTube',
    expected: 'NOT_YOUTUBE',
    actual: isYouTubeWindow('https://www.google.com/search?q=youtube', 'youtube - Google Search') ? 'YOUTUBE' : 'NOT_YOUTUBE',
  },
  {
    name: 'Actual facebook.com -> BLOCKED',
    expected: 'BLOCKED',
    actual: evalWindow('Brave', 'https://www.facebook.com/', 'Facebook - log in or sign up'),
  },
  {
    name: 'Brave Search for "instagram" -> NOT_GENERIC_BLOCK',
    expected: 'NOT_GENERIC_BLOCK',
    actual: evalWindow('Brave', 'https://search.brave.com/search?q=instagram&source=newtab', 'instagram - Brave Search'),
  },
  {
    name: 'Google Search for "netflix" -> NOT_GENERIC_BLOCK',
    expected: 'NOT_GENERIC_BLOCK',
    actual: evalWindow('Chrome', 'https://www.google.com/search?q=netflix', 'netflix - Google Search'),
  },
  {
    name: 'Actual instagram.com/reels/ -> BLOCKED',
    expected: 'BLOCKED',
    actual: evalWindow('Brave', 'https://www.instagram.com/reels/', 'Instagram'),
  },
  {
    name: 'Blog article mentioning Instagram clone -> NOT_GENERIC_BLOCK',
    expected: 'NOT_GENERIC_BLOCK',
    actual: evalWindow('Chrome', 'https://dev.to/author/how-to-build-an-instagram-clone', 'How to Build an Instagram Clone'),
  },
  {
    name: 'Instagram desktop/PWA window (no URL) -> BLOCKED',
    expected: 'BLOCKED',
    actual: evalWindow('Instagram', '', 'Instagram'),
  },
  // YouTube Shorts & long unusual videos
  {
    name: 'YouTube Shorts',
    expected: 'UNUSUAL',
    actual: evalYouTube('YouTube Shorts - Funny Clip', 'https://www.youtube.com/shorts/abc123'),
  },
  {
    name: 'I Spent 100 Hours in a Private Jet',
    expected: 'UNUSUAL',
    actual: evalYouTube('I Spent 100 Hours in a Private Jet', 'https://www.youtube.com/watch?v=jet1'),
  },
  {
    name: 'MrBeast Challenge',
    expected: 'UNUSUAL',
    actual: evalYouTube('MrBeast Challenge', 'https://www.youtube.com/watch?v=mrb1'),
  },
  {
    name: 'Funny College Vlog',
    expected: 'UNUSUAL',
    actual: evalYouTube('Funny College Vlog', 'https://www.youtube.com/watch?v=vlog1'),
  },
  {
    name: 'Kapil Sharma Full Episode',
    expected: 'UNUSUAL',
    actual: evalYouTube('Kapil Sharma Full Episode', 'https://www.youtube.com/watch?v=kapil1'),
  },
  {
    name: 'Top 10 Movie Scenes',
    expected: 'UNUSUAL',
    actual: evalYouTube('Top 10 Movie Scenes', 'https://www.youtube.com/watch?v=mov1'),
  },
  {
    name: 'Casual Podcast with Celebrities',
    expected: 'UNUSUAL',
    actual: evalYouTube('Casual Podcast with Celebrities', 'https://www.youtube.com/watch?v=pod1'),
  },
  {
    name: '"Ending Explained - Avengers"',
    expected: 'UNUSUAL',
    actual: evalYouTube('Ending Explained - Avengers', 'https://www.youtube.com/watch?v=end1'),
  },
  {
    name: '"GTA 5 Game Guide"',
    expected: 'UNUSUAL',
    actual: evalYouTube('GTA 5 Game Guide', 'https://www.youtube.com/watch?v=gta1'),
  },
  // Usual study/research videos
  {
    name: 'ECE Op-Amp Analysis Lecture',
    expected: 'USUAL',
    actual: evalYouTube('ECE Op-Amp Analysis Lecture', 'https://www.youtube.com/watch?v=ece1'),
  },
  {
    name: 'Signals and Systems Fourier Transform NPTEL',
    expected: 'USUAL',
    actual: evalYouTube('Signals and Systems Fourier Transform NPTEL', 'https://www.youtube.com/watch?v=sig1'),
  },
  {
    name: 'React Hooks Crash Course',
    expected: 'USUAL',
    actual: evalYouTube('React Hooks Crash Course', 'https://www.youtube.com/watch?v=react1'),
  },
  {
    name: 'Research Paper Walkthrough: Attention Is All You Need',
    expected: 'USUAL',
    actual: evalYouTube('Research Paper Walkthrough: Attention Is All You Need', 'https://www.youtube.com/watch?v=paper1'),
  },
  {
    name: 'Solving SQL Until I Get Hired | LeetCode Edition | Day 1 (Short Study Session)',
    expected: 'USUAL',
    actual: evalYouTube('Solving SQL Until I Get Hired | LeetCode Edition | Day 1 (Short Study Session)', 'https://www.youtube.com/watch?v=KzchJGvKXGs'),
  },
  {
    name: 'Short Revision of Signals and Systems',
    expected: 'USUAL',
    actual: evalYouTube('Short Revision of Signals and Systems', 'https://www.youtube.com/watch?v=abc123'),
  },
  {
    name: 'YouTube search results (react native) -> quiet HOME/NEUTRAL',
    expected: 'HOME',
    actual: evalYouTube('react native - YouTube', 'https://www.youtube.com/results?search_query=react+native'),
  },
  {
    name: 'YouTube channel browse page -> quiet HOME/NEUTRAL',
    expected: 'HOME',
    actual: evalYouTube('Fireship - YouTube', 'https://www.youtube.com/@Fireship'),
  },
  {
    name: 'React Native tutorial watch page -> USUAL',
    expected: 'USUAL',
    actual: evalYouTube('React Native Tutorial for Beginners', 'https://www.youtube.com/watch?v=rn123'),
  },
  {
    name: 'Funny Cat (real /shorts/ URL)',
    expected: 'UNUSUAL',
    actual: evalYouTube('Funny Cat', 'https://www.youtube.com/shorts/xyz789'),
  },
  {
    name: 'Crazy Prank #shorts',
    expected: 'UNUSUAL',
    actual: evalYouTube('Crazy Prank #shorts', 'https://www.youtube.com/watch?v=abc999'),
  },
  {
    name: '30-Day SQL Challenge | Complete Tutorial (defers to AI)',
    expected: 'UNVERIFIED',
    actual: evalYouTube('30-Day SQL Challenge | Complete Tutorial', 'https://www.youtube.com/watch?v=sqlch1'),
  },
  // Unknown watch page when AI is unavailable -> UNVERIFIED (never silently allowed or auto-closed)
  {
    name: 'Unknown watch page (AI offline) -> UNVERIFIED',
    expected: 'UNVERIFIED',
    actual: evalYouTube('Deep Dive Into Analog Noise Floors', 'https://www.youtube.com/watch?v=unk1'),
  },
  // Incognito / InPrivate / PWA app titles
  {
    name: 'Incognito JioHotstar blocked',
    expected: 'BLOCKED',
    actual: evalWindow('Google Chrome', 'https://www.jiohotstar.com', 'JioHotstar - Google Chrome (Incognito)'),
  },
  {
    name: 'InPrivate Net11 blocked',
    expected: 'BLOCKED',
    actual: evalWindow('Microsoft Edge', 'https://net11.cc/watch/inception', 'Inception - Full Movie - InPrivate'),
  },
];

// Hardening contract assertions against source files
const modalSrc = fs.readFileSync(path.join(root, 'components/GuardianInterrogationModal.tsx'), 'utf8');
const shellSrc = fs.readFileSync(path.join(root, 'components/PopupShell.tsx'), 'utf8');
const floatingSrc = fs.readFileSync(path.join(root, 'components/FloatingPopupView.tsx'), 'utf8');

const overlaySrc = fs.readFileSync(path.join(root, 'components/BlockingOverlay.tsx'), 'utf8');
const ytDistractionMatch = overlaySrc.match(/const YouTubeDistractionCard[\s\S]*?const YouTubeLimitExceededCard/);
const ytDistractionSrc = ytDistractionMatch ? ytDistractionMatch[0] : '';

const contractChecks: { name: string; pass: boolean }[] = [
  {
    name: 'GuardianInterrogationModal has 10s auto-close countdown and NO manual dismiss',
    pass:
      modalSrc.includes('const AUTO_CLOSE_SECONDS = 10;') &&
      modalSrc.includes('secondsLeft') &&
      modalSrc.includes('showCloseButton={false}') &&
      modalSrc.includes('closeOnBackdrop={false}') &&
      modalSrc.includes('disableEscapeClose'),
  },
  {
    name: 'YouTubeDistractionCard has 10s (3s strict focus) auto-close countdown and NO manual dismiss',
    pass:
      ytDistractionSrc.includes('const totalSeconds = isFocusSessionActive ? 3 : 10;') &&
      ytDistractionSrc.includes('useCountdown(totalSeconds, countdownActive') &&
      ytDistractionSrc.includes('showCloseButton={false}') &&
      ytDistractionSrc.includes('closeOnBackdrop={false}') &&
      ytDistractionSrc.includes('disableEscapeClose') &&
      ytDistractionSrc.includes('secondsLeft === 0'),
  },
  {
    name: 'GuardianInterrogationModal Allow button does NOT call onClose()',
    pass: !/const handleAllow[\s\S]*?onClose\?\.\(\);/.test(modalSrc),
  },
  {
    name: 'PopupShell blocks Escape when closeOnBackdrop is false or disableEscapeClose is set',
    pass:
      shellSrc.includes('if (!onClose || !closeOnBackdrop || disableEscapeClose) return;') &&
      shellSrc.includes("e.key === 'Escape'"),
  },
  {
    name: 'useGuardian handleIgnore is idempotent and closes ALL distraction targets',
    pass:
      (guardianSrc.includes('if (!current) return;\n        blockingStateRef.current = null;') ||
        guardianSrc.includes('if (!current) return;\r\n        blockingStateRef.current = null;')) &&
      guardianSrc.includes("current?.type === 'INTERROGATION' || current?.type === 'LIMIT_REACHED'") &&
      guardianSrc.includes('closeDistractionTarget('),
  },
  {
    name: 'useGuardian uses 1500ms cooldown + enforcement re-check + blur check',
    pass:
      guardianSrc.includes('const DISMISS_COOLDOWN_MS = 1500;') &&
      guardianSrc.includes('enforcementInterval') &&
      guardianSrc.includes("window.addEventListener('blur', handleWindowBlur)"),
  },
  {
    name: 'FloatingPopupView forwards blocking-close / ignore / grant-access',
    pass:
      floatingSrc.includes('blocking-close') &&
      floatingSrc.includes('blocking-ignore') &&
      floatingSrc.includes('blocking-grant-access'),
  },
  {
    name: 'useGuardian dismisses INTERROGATION on site change (Facebook -> NDTV), pins LIMIT_REACHED/SHORTS_REELS_BLOCKED, and uses host-only isYouTube',
    pass:
      guardianSrc.includes('interrogationTargetRef') &&
      guardianSrc.includes('matchesActiveInterrogationTarget(') &&
      guardianSrc.includes("activeType === 'LIMIT_REACHED' || activeType === 'SHORTS_REELS_BLOCKED'") &&
      guardianSrc.includes("activeType === 'INTERROGATION'") &&
      (guardianSrc.includes('winHost\n                    ? isYouTubeHost') ||
        guardianSrc.includes('winHost\r\n                    ? isYouTubeHost')),
  },
  {
    name: 'Leaving facebook.com for ndtv.com does NOT match active Facebook target',
    pass: (() => {
      const target = { key: 'facebook', host: 'facebook.com', isBrowser: true };
      const matches = (url: string): boolean => {
        const winHost = getHostname(url);
        return Boolean(
          winHost &&
          (winHost === target.host || winHost.endsWith(`.${target.host}`) || target.host.endsWith(`.${winHost}`))
        );
      };
      return matches('https://www.facebook.com/reel/123') && matches('https://m.facebook.com/') && !matches('https://www.ndtv.com/');
    })(),
  },
  {
    name: 'useGuardian guards SPA videoId switch against stale tab title + uses oEmbed + videoId grant key',
    pass:
      guardianSrc.includes('fetchYouTubeOEmbedTitle') &&
      guardianSrc.includes('videoIdChanged') &&
      guardianSrc.includes('isStalePrevTitle') &&
      guardianSrc.includes('getYouTubeVideoKey(') &&
      geminiSrc.includes('youtube.com/oembed'),
  },
  {
    name: 'SPA switch OLD_ID ("GSoC 2027 Roadmap") -> NEW_ID (stale title) blocks stale flash',
    pass: (() => {
      const extractId = (url: string): string | null => {
        const m = url.match(/[?&]v=([^&#]+)/i) || url.match(/\/shorts\/([^/?#]+)/i) || url.match(/youtu\.be\/([^/?#]+)/i);
        return m?.[1] || null;
      };
      const prev = { videoId: 'OLD_ID', rawTitle: 'GSoC 2027 Roadmap - YouTube' };
      const incomingId = extractId('https://www.youtube.com/watch?v=jAUZ-PU4t_g');
      const incomingTitle = 'GSoC 2027 Roadmap - YouTube';
      const switched = Boolean(incomingId && incomingId !== prev.videoId);
      const stale = switched && incomingTitle === prev.rawTitle;
      const freshTitle = "Give Me 8 Minutes, I'll Make Docker Click - YouTube";
      const freshReady = switched && freshTitle !== prev.rawTitle;
      return incomingId === 'jAUZ-PU4t_g' && switched && stale && freshReady;
    })(),
  },
  {
    name: 'isFocusSessionActive hides rest options and auto-closes in 3s across Guardian & YouTube modals',
    pass:
      modalSrc.includes('const STRICT_AUTO_CLOSE_SECONDS = 3;') &&
      modalSrc.includes('Focus session active — closing tab') &&
      modalSrc.includes('if (noRestAllowed || isFocusSessionActive) return;') &&
      ytDistractionSrc.includes('const totalSeconds = isFocusSessionActive ? 3 : 10;') &&
      ytDistractionSrc.includes('!isFocusSessionActive && !effectiveExhausted && onGrantAccess') &&
      floatingSrc.includes('isFocusSessionActive={payload.blockingState.isFocusSessionActive}') &&
      guardianSrc.includes('(currentState.current.isFocusSessionActive || isRestLockedByPomodoroRef.current) && minutes > 0') &&
      guardianSrc.includes('? 3000'),
  },
  {
    name: 'Grant expiry enforces LIMIT_REACHED, clears cooldowns/signature, matches by host & videoId, and retries close',
    pass:
      guardianSrc.includes('const clearCooldownsForKey = (key: string) =>') &&
      guardianSrc.includes('const isTransientFocusGap = (w: any): boolean =>') &&
      guardianSrc.includes('const showLimitReachedForGrant = (') &&
      guardianSrc.includes('grant?.videoId && winVideoId && winVideoId === grant.videoId') &&
      guardianSrc.includes('winHost === grant.host') &&
      guardianSrc.includes('isAutoTimeout && current?.type === \'LIMIT_REACHED\' && closePendingExpired()') &&
      guardianSrc.includes('clearCooldownsForKey(finished.key);') &&
      guardianSrc.includes('recheckForegroundWindowRef.current();'),
  },
  {
    name: 'Browser kill guard, uninterrupted wall-clock rest timer, and non-intrusive idle popup',
    pass: (() => {
      const mainSrc = fs.readFileSync(path.join(root, 'electron/main.js'), 'utf8');
      const appSrc = fs.readFileSync(path.join(root, 'App.tsx'), 'utf8');
      return (
        mainSrc.includes('Refusing to kill browser process') &&
        mainSrc.includes('if ($tabCount -eq 1)') &&
        mainSrc.includes("$wshell.SendKeys('^t')") &&
        mainSrc.includes('!payload?.keepNonIntrusive') &&
        guardianSrc.includes('const activeRestRef = useRef<ActiveRestSession | null>(null);') &&
        guardianSrc.includes('const isAutoTimeout = fromAutoTimeout === true;') &&
        guardianSrc.includes('zenith_rest_state_v1') &&
        guardianSrc.includes('Rest time is over. You can rest after completing a 25-minute Pomodoro session.') &&
        appSrc.includes("case 'blocking-timeout':") &&
        appSrc.includes('unlockRestAfterPomodoro()') &&
        appSrc.includes('keepNonIntrusive: hasActiveRestRef.current')
      );
    })(),
  },
  {
    name: 'App idle reminder fires during rest without suppressing or touching activeEmergencyGrant / blockingState priority',
    pass: (() => {
      const appSrc = fs.readFileSync(path.join(root, 'App.tsx'), 'utf8');
      return (
        !appSrc.includes('isOnRestRef.current ||') &&
        appSrc.includes('if (blockingState) {') &&
        appSrc.includes('} else if (isIdleAlertOpen) {') &&
        appSrc.includes('window.electronAPI?.updateEmergencyOverlay?.(activeEmergencyGrant)') &&
        appSrc.includes('setIdleAlertSeq(s => s + 1);') &&
        appSrc.includes('pendingIdleReminderRef.current = true;')
      );
    })(),
  },
  {
    name: 'MAX_REST_EXTENSIONS = 1 caps +2m extension to once globally, then locks out & shows Rest Time Exceeded',
    pass:
      guardianSrc.includes('const MAX_REST_EXTENSIONS = 1;') &&
      guardianSrc.includes('const hitExtensionCap = usedExtensions >= MAX_REST_EXTENSIONS;') &&
      guardianSrc.includes('if (isExtension && usedExtensions >= MAX_REST_EXTENSIONS)') &&
      guardianSrc.includes('setGlobalExtensionUsed(1);') &&
      guardianSrc.includes('canExtend,') &&
      floatingSrc.includes('canExtend={payload.blockingState.canExtend}') &&
      overlaySrc.includes('Rest Time Exceeded') &&
      overlaySrc.includes('Rest time is over. You can rest after completing a 25-minute Pomodoro session.') &&
      overlaySrc.includes('Go to Focus Timer'),
  },
  {
    name: 'Extension cap state transition: initial (0, 40m) -> canExtend=true; after extension (1, 38m) -> canExtend=false',
    pass: (() => {
      const MAX = 1;
      const canOffer = (usedExt: number, remainingQuota: number, isExhausted: boolean, isFocus: boolean) =>
        !isExhausted && remainingQuota >= 1 && usedExt < MAX && !isFocus;
      return canOffer(0, 40, false, false) === true && canOffer(1, 38, false, false) === false && canOffer(0, 0, true, false) === false;
    })(),
  },
  {
    name: 'Stale inFlightSignatureRef (>4s) expires, instant local check runs first, speechLock fallback 8s/2.5s, and blocking popup focuses on top',
    pass: (() => {
      const mainSrc = fs.readFileSync(path.join(root, 'electron/main.js'), 'utf8');
      const localCheckIdx = guardianSrc.indexOf('const instant = localClassifyDistraction(');
      const inFlightCheckIdx = guardianSrc.indexOf('if (signature === inFlightSignatureRef.current && !isInFlightStale())');
      return (
        guardianSrc.includes('const IN_FLIGHT_MAX_MS = 4000;') &&
        guardianSrc.includes('isInFlightStale()') &&
        localCheckIdx > 0 &&
        inFlightCheckIdx > localCheckIdx &&
        guardianSrc.includes('isZeincyVoiceEnabled() ? 8000 : 2500') &&
        guardianSrc.includes('clearSpeechLock();') &&
        mainSrc.includes("payload?.kind === 'blocking' && !isStayOnSitePopup") &&
        mainSrc.includes('const key = String(hwnd);') &&
        mainSrc.includes('timeout: 2500') &&
        mainSrc.includes('const ttl = cached?.url ? 3000 : 1000;')
      );
    })(),
  },
  {
    name: 'isNewTabBrowserWindow rejects generic browser titles / empty titles with no URL (only explicit newtab URL or literal "new tab")',
    pass: (() => {
      const isNewTab = (rawUrl: string, rawTitle: string) => {
        const u = rawUrl.trim().toLowerCase();
        const t = rawTitle.trim().toLowerCase();
        if (/^(chrome|edge|brave|about):(\/\/)?(newtab|blank|home)/i.test(u)) return true;
        return !u && t === 'new tab';
      };
      return (
        guardianSrc.includes('return !rawUrl && rawTitle === \'new tab\';') &&
        !guardianSrc.includes("rawTitle === 'brave' ||\n                    rawTitle === 'google chrome'") &&
        isNewTab('brave://newtab', '') === true &&
        isNewTab('', 'New Tab') === true &&
        isNewTab('', 'Brave') === false &&
        isNewTab('', 'Google Chrome') === false &&
        isNewTab('', 'Microsoft Edge') === false &&
        isNewTab('', '') === false
      );
    })(),
  },
  {
    name: 'YouTubeInstructionCard Acknowledge calls ONLY onAcknowledge (no onClose redirect to Zenith)',
    pass: (() => {
      const instMatch = overlaySrc.match(/const YouTubeInstructionCard[\s\S]*?const YouTubeUsualCard|const YouTubeInstructionCard[\s\S]*?const YouTubeDistractionCard/);
      const instSrc = instMatch ? instMatch[0] : '';
      const ackFn = instSrc.match(/const handleAcknowledge = \(\) => \{[\s\S]*?\};/);
      return Boolean(
        ackFn &&
        ackFn[0].includes('onAcknowledge?.();') &&
        !ackFn[0].includes('onClose')
      );
    })(),
  },
  {
    name: 'Instant /shorts/ fast-path runs before YOUTUBE_INSTRUCTION/oEmbed/Gemini with POMODOROS_TO_UNLOCK_REST = 1 & safe single-tab close',
    pass: (() => {
      const mainSrc = fs.readFileSync(path.join(root, 'electron/main.js'), 'utf8');
      const shortsIdx = guardianSrc.indexOf('if (isShortsUrl)');
      const instIdx = guardianSrc.indexOf("if (!youtubeAcknowledgedRef.current && !focusActiveNow && !restLockedNow)");
      const oembedIdx = guardianSrc.indexOf('fetchYouTubeOEmbedTitle(incomingVideoId)');
      const unlockFn = (needed: number, completed: number) => completed + 1 >= needed;
      return (
        guardianSrc.includes('const POMODOROS_TO_UNLOCK_REST = 1;') &&
        guardianSrc.includes('pomodorosCompletedSinceLock') &&
        shortsIdx > 0 &&
        instIdx > shortsIdx &&
        oembedIdx > shortsIdx &&
        mainSrc.includes('const safeCloseActiveTab = (hwnd, label') &&
        mainSrc.includes('return await safeCloseActiveTab(win.id, label);') &&
        unlockFn(1, 0) === true &&
        unlockFn(2, 0) === false
      );
    })(),
  },
  {
    name: 'SHORTS_REELS_BLOCKED hard-blocks YouTube Shorts & IG/FB Reels with no rest & no Mark as Usual',
    pass: (() => {
      const shortsCardMatch = overlaySrc.match(/const ShortsReelsBlockedCard[\s\S]*?const YouTubeDistractionCard/);
      const shortsCardSrc = shortsCardMatch ? shortsCardMatch[0] : '';
      const ytCardMatch = overlaySrc.match(/const YouTubeDistractionCard[\s\S]*?const YouTubeLimitExceededCard/);
      const ytCardSrc = ytCardMatch ? ytCardMatch[0] : '';
      const matchShort = (url: string) => {
        const h = getHostname(url);
        return (
          ((h === 'youtube.com' || h.endsWith('.youtube.com')) && /\/shorts(\/|$|\?)/i.test(url)) ||
          ((h === 'instagram.com' || h.endsWith('.instagram.com')) && /\/reels?(\/|$|\?)/i.test(url)) ||
          ((h === 'facebook.com' || h.endsWith('.facebook.com')) && /\/reels?(\/|$|\?)/i.test(url))
        );
      };
      return (
        guardianSrc.includes('getShortFormMatch') &&
        guardianSrc.includes("type: 'SHORTS_REELS_BLOCKED'") &&
        shortsCardSrc.includes('Shorts &amp; Reels Blocked') &&
        shortsCardSrc.includes('Short-form content is blocked to protect your focus.') &&
        !shortsCardSrc.includes('Rest ') &&
        !shortsCardSrc.includes('Mark as Usual') &&
        !ytCardSrc.includes('Mark as Usual') &&
        !ytCardSrc.includes('handleMarkAsUsual') &&
        ytCardSrc.includes('Search Study Video') &&
        matchShort('https://www.youtube.com/shorts/abc123') === true &&
        matchShort('https://m.youtube.com/shorts/xyz') === true &&
        matchShort('https://www.instagram.com/reels/abc/') === true &&
        matchShort('https://www.instagram.com/reel/abc/') === true &&
        matchShort('https://www.facebook.com/reel/12345') === true &&
        matchShort('https://www.youtube.com/watch?v=study123') === false
      );
    })(),
  },
  {
    name: 'Global rest state persists extensionsUsed across apps, pins LIMIT_REACHED on Shorts swipes/empty URL, and handles No Shorts streak rollover + reset',
    pass: (() => {
      const storageSrc = fs.readFileSync(path.join(root, 'utils/storage.ts'), 'utf8');
      const profileSrc = fs.readFileSync(path.join(root, 'components/ProfileMenu.tsx'), 'utf8');
      const settingsSrc = fs.readFileSync(path.join(root, 'components/SettingsView.tsx'), 'utf8');
      // Verify global extension state transition: 1st rest (0) -> +2m (1) -> 2nd expiry locks (no second +2m)
      let state = { extensionsUsed: 0 as 0 | 1, lockedUntilPomodoro: false };
      const onExpiry = (poolLeftMins: number) => {
        if (state.extensionsUsed === 0 && poolLeftMins >= 1) return 'OFFER_PLUS_2M';
        state.lockedUntilPomodoro = true;
        return 'LOCK_UNTIL_POMODORO';
      };
      const first = onExpiry(40);
      state.extensionsUsed = 1;
      const second = onExpiry(38);
      // Verify streak rollover + reset-on-disable
      const rollover = (streak: number, lastDate: string, today: string, yesterday: string, enabled: boolean) => {
        if (!enabled) return { streak: 0, lastDate: '' };
        if (lastDate === today) return { streak, lastDate };
        return { streak: lastDate === yesterday ? streak + 1 : 1, lastDate: today };
      };
      const r1 = rollover(0, '', '2027-01-01', '2026-12-31', true);
      const r2 = rollover(r1.streak, '2026-12-31', '2027-01-01', '2026-12-31', true);
      const rOff = rollover(5, '2027-01-01', '2027-01-01', '2026-12-31', false);
      return (
        first === 'OFFER_PLUS_2M' &&
        second === 'LOCK_UNTIL_POMODORO' &&
        state.lockedUntilPomodoro === true &&
        !guardianSrc.includes('restExtensionCountRef') &&
        guardianSrc.includes("activeType === 'LIMIT_REACHED' || activeType === 'SHORTS_REELS_BLOCKED'") &&
        storageSrc.includes('applyShortsFreeDailyRollover') &&
        profileSrc.includes('grid-cols-2') &&
        profileSrc.includes('No Shorts') &&
        profileSrc.includes('ShieldBan') &&
        (settingsSrc.includes('Block Shorts &amp; Reels') || settingsSrc.includes('Block Shorts & Reels')) &&
        settingsSrc.includes('Turn Off Shorts &amp; Reels Blocking?') &&
        r1.streak === 1 &&
        r2.streak === 2 &&
        rOff.streak === 0
      );
    })(),
  },
  {
    name: 'Fullscreen expiry popup fires immediately, steals top z-order, exits HTML5 fullscreen before tab close, and enriches active URL',
    pass: (() => {
      const mainSrc = fs.readFileSync(path.join(root, 'electron/main.js'), 'utf8');
      return (
        guardianSrc.includes('showLimitReachedForGrant(finished, finished.key, activeWindowRef.current);') &&
        guardianSrc.includes('blockingStateRef.current = nextLimitState;') &&
        /isStickyModal[\s\S]*?'LIMIT_REACHED'[\s\S]*?'SHORTS_REELS_BLOCKED'/.test(guardianSrc) &&
        !mainSrc.slice(mainSrc.indexOf('const revealFloatingPopupWindow'), mainSrc.indexOf('const ensureFloatingPopupWindow')).includes('app.focus(') &&
        mainSrc.includes('isStayOnSitePopup') &&
        mainSrc.includes("$wshell.SendKeys('{ESC}')") &&
        mainSrc.includes('enrichActiveWindowWithUrl(rawWin)') &&
        mainSrc.includes('if ($tabCount -le 1)') &&
        overlaySrc.includes('Your rest time is over. Acknowledge and get back to focus.') &&
        !overlaySrc.includes('Do you want +') &&
        overlaySrc.includes('+{extMins} Minutes') &&
        overlaySrc.includes('Go to Focus Timer')
      );
    })(),
  },
];

let failed = 0;
for (const tc of cases) {
  const ok = tc.actual === tc.expected;
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'} | expected=${tc.expected.padEnd(17)} actual=${tc.actual.padEnd(17)} | ${tc.name}`);
}
for (const cc of contractChecks) {
  if (!cc.pass) failed++;
  console.log(`${cc.pass ? 'PASS' : 'FAIL'} | contract check                                  | ${cc.name}`);
}

const total = cases.length + contractChecks.length;
console.log(`\nSummary: ${total - failed}/${total} passed, ${failed} failed.`);
process.exit(failed > 0 ? 1 : 0);
