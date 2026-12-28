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
const YT_LIVE_STREAM_PATTERN = parseSingleRegex(geminiSrc, 'YT_LIVE_STREAM_PATTERN');
const YT_EDUCATIONAL_LIVE_PATTERN = parseSingleRegex(geminiSrc, 'YT_EDUCATIONAL_LIVE_PATTERN');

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

const evalWindow = (app: string, url: string, title: string): 'BLOCKED' | 'ALLOWED' | 'AI_FALLBACK' => {
  const isBrowser = BROWSER_APP_REGEX.test(app);
  const lowerApp = app.toLowerCase();
  const allowDesktop =
    !isBrowser && (DESKTOP_ALLOW.some((p) => lowerApp.includes(p)) || ['code', 'vim', 'git'].includes(lowerApp));
  const host = getHostname(url);
  const allowWeb = isBrowser && DOMAIN_ALLOW.some((d) => host === d || host.endsWith(`.${d}`));
  if (allowDesktop || allowWeb) return 'ALLOWED';

  const target = `${app} ${title} ${url}`.toLowerCase();
  if (SUBSTRING_TOKENS.some(({ token }) => target.includes(token))) return 'BLOCKED';
  if (BOUNDARY_TOKENS.some(({ token }) => new RegExp(`\\b${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(target))) {
    return 'BLOCKED';
  }
  if (isBrowser && STREAMING_CLUE_REGEX.test(`${title} ${url}`)) return 'BLOCKED';
  return 'AI_FALLBACK';
};

const evalYouTube = (title: string, url: string = ''): 'USUAL' | 'UNUSUAL' | 'NEUTRAL' => {
  const combined = `${title} ${url}`;
  const nonEduLive = YT_LIVE_STREAM_PATTERN.test(combined) && !YT_EDUCATIONAL_LIVE_PATTERN.test(combined);
  if (nonEduLive || YT_DISTRACTION_PATTERNS.some((rx) => rx.test(combined))) return 'UNUSUAL';
  if (YT_PRODUCTIVE_PATTERNS.some((rx) => rx.test(combined))) return 'USUAL';
  return 'NEUTRAL';
};

const cases: { name: string; expected: string; actual: string }[] = [
  // Window / Website cases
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
  // YouTube UNUSUAL cases
  {
    name: 'YouTube Shorts',
    expected: 'UNUSUAL',
    actual: evalYouTube('YouTube Shorts - Funny Clip', 'https://www.youtube.com/shorts/abc123'),
  },
  {
    name: 'Movie Review',
    expected: 'UNUSUAL',
    actual: evalYouTube('Interstellar Movie Review', 'https://www.youtube.com/watch?v=1'),
  },
  {
    name: 'Gaming Stream',
    expected: 'UNUSUAL',
    actual: evalYouTube('Valorant Live Stream Ranked', 'https://www.youtube.com/watch?v=2'),
  },
  {
    name: 'Prank Video',
    expected: 'UNUSUAL',
    actual: evalYouTube('Public Prank Gone Wrong', 'https://www.youtube.com/watch?v=3'),
  },
  {
    name: 'Vlog Video',
    expected: 'UNUSUAL',
    actual: evalYouTube('Daily Travel Vlog Tokyo', 'https://www.youtube.com/watch?v=4'),
  },
  {
    name: '"Ending Explained - Avengers"',
    expected: 'UNUSUAL',
    actual: evalYouTube('Ending Explained - Avengers', 'https://www.youtube.com/watch?v=5'),
  },
  {
    name: '"GTA 5 Game Guide"',
    expected: 'UNUSUAL',
    actual: evalYouTube('GTA 5 Game Guide', 'https://www.youtube.com/watch?v=6'),
  },
  // YouTube USUAL cases
  {
    name: 'ECE Lecture',
    expected: 'USUAL',
    actual: evalYouTube('Signals and Systems Lecture 4 - ECE', 'https://www.youtube.com/watch?v=7'),
  },
  {
    name: 'Circuit Analysis',
    expected: 'USUAL',
    actual: evalYouTube('Short-Circuit & Network Analysis', 'https://www.youtube.com/watch?v=8'),
  },
  {
    name: 'Op-Amp Tutorial',
    expected: 'USUAL',
    actual: evalYouTube('Op-Amp Inverter Tutorial', 'https://www.youtube.com/watch?v=9'),
  },
  {
    name: 'React Tutorial',
    expected: 'USUAL',
    actual: evalYouTube('React Hooks Tutorial for Beginners', 'https://www.youtube.com/watch?v=10'),
  },
  // Tightened broad words must NOT falsely whitelist
  {
    name: 'Casual "Mystery Explained" -> NEUTRAL (not USUAL)',
    expected: 'NEUTRAL',
    actual: evalYouTube('Ancient Mystery Explained', 'https://www.youtube.com/watch?v=11'),
  },
  {
    name: 'Casual "Chemistry Between Stars" -> NEUTRAL (not USUAL)',
    expected: 'NEUTRAL',
    actual: evalYouTube('On-Screen Chemistry Between Co-Stars', 'https://www.youtube.com/watch?v=12'),
  },
];

let failed = 0;
for (const tc of cases) {
  const ok = tc.actual === tc.expected;
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'} | expected=${tc.expected.padEnd(7)} actual=${tc.actual.padEnd(7)} | ${tc.name}`);
}

console.log(`\nSummary: ${cases.length - failed}/${cases.length} passed, ${failed} failed.`);
process.exit(failed > 0 ? 1 : 0);
