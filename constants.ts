import { TimerMode, BlockedApp } from './types';

export const DEFAULT_WORK_TIME = 25 * 60; // 25 minutes
export const DEFAULT_BREAK_TIME = 5 * 60; // 5 minutes
export const DEFAULT_TIMER_TIME = 10 * 60; // 10 minutes

// 🌐 Whitelisted domains that should NEVER be blocked by adult filter
export const WHITELISTED_DOMAINS = [
  'cohere.com', 'cohere.ai', 'github.com', 'google.com', 'stackoverflow.com', 
  'developer.mozilla.org', 'npmjs.com', 'openai.com', 'anthropic.com', 
  'huggingface.co', 'wikipedia.org', 'docs.google.com', 'youtube.com', 
  'microsoft.com', 'apple.com', 'medium.com', 'dev.to', 'replit.com',
  'leetcode.com', 'hackerrank.com', 'kaggle.com', 'arxiv.org', 'zenithfocus.app'
];

// Specific adult domains
export const ADULT_DOMAINS = [
  'pornhub.com', 'xvideos.com', 'xnxx.com', 'xhamster.com', 'youporn.com', 
  'redtube.com', 'chaturbate.com', 'onlyfans.com', 'stripchat.com', 'livejasmin.com', 
  'spankbang.com', 'brazzers.com', 'eporner.com', 'tube8.com', 'beeg.com', 
  'myfreecams.com', 'bongacams.com', 'cam4.com', 'hentai.net', 'rule34.xxx', 
  'erome.com', 'hqporner.com', 'faphouse.com', 'camfans.vip', 'camsoda.com', 
  'flirt4free.com', 'xhamsterlive.com', 'heavy-r.com', 'vporn.com', 'adultwork.com'
];

// Distinct adult brand / explicit keywords
export const ADULT_BRAND_KEYWORDS = [
  'pornhub', 'xvideos', 'xnxx', 'xhamster', 'redtube', 'youporn', 'brazzers', 
  'chaturbate', 'onlyfans', 'stripchat', 'livejasmin', 'spankbang', 'hentai', 
  'rule34', 'eporner', 'tnaflix', 'heavy-r', 'beeg', 'tube8', 'vporn', 
  'spankwire', 'myfreecams', 'bongacams', 'faphouse', 'erome', 'hqporner', 
  'xhamsterlive', 'camsoda', 'flirt4free', 'adultwork'
];

// Short words that MUST match exact word boundaries to avoid false positives (e.g. 'jav' in javascript, 'ass' in asset, 'cum' in documentation)
export const ADULT_WHOLE_WORDS = [
  'porn', 'xxx', 'xvideo', 'nude', 'nsfw', 'dirty', 'naughty', 'lust', 'playboy', 
  'sex', 'escort', 'naked', 'tits', 'boobs', 'vagina', 'penis', 'cock', 'pussy', 
  'ass', 'babe', 'blowjob', 'cum', 'dildo', 'masturbate', 'orgasm', '18+'
];

/**
 * Smart adult content detector that prevents false positives on tech sites (e.g., Cohere, JavaScript, Assets)
 */
export const isAdultContentDetected = (text: string, url: string = ''): boolean => {
  const lowerText = (text || '').toLowerCase();
  const lowerUrl = (url || '').toLowerCase();

  // 1. If URL or title contains a whitelisted tech domain, skip adult check
  if (WHITELISTED_DOMAINS.some(domain => lowerUrl.includes(domain) || lowerText.includes(domain))) {
    return false;
  }

  // 2. Check direct adult domain matches
  if (ADULT_DOMAINS.some(domain => lowerUrl.includes(domain) || lowerText.includes(domain))) {
    return true;
  }

  // 3. Check adult brand names (unique substrings)
  if (ADULT_BRAND_KEYWORDS.some(brand => lowerText.includes(brand) || lowerUrl.includes(brand))) {
    return true;
  }

  // 4. Check whole-word regex patterns for short words (to avoid 'jav' matching 'javascript', 'cum' matching 'documentation', etc.)
  for (const word of ADULT_WHOLE_WORDS) {
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'i');
    if (regex.test(lowerText) || regex.test(lowerUrl)) {
      return true;
    }
  }

  return false;
};

export const SHARED_DISTRACTION_LIMIT_MINUTES = 45;

export const BLOCKED_APPS: BlockedApp[] = [
  { id: '1', name: 'Instagram', icon: 'Instagram', tier: 'SOFT', limit: SHARED_DISTRACTION_LIMIT_MINUTES, used: 0, weekStartDate: Date.now(), isLocked: false },
  { id: '2', name: 'Facebook', icon: 'Facebook', tier: 'SOFT', limit: SHARED_DISTRACTION_LIMIT_MINUTES, used: 0, weekStartDate: Date.now(), isLocked: false },
  { id: '3', name: 'YouTube', icon: 'Youtube', tier: 'SOFT', limit: SHARED_DISTRACTION_LIMIT_MINUTES, used: 0, weekStartDate: Date.now(), isLocked: false },
  { id: '4', name: 'Netflix', icon: 'Film', tier: 'SOFT', limit: SHARED_DISTRACTION_LIMIT_MINUTES, used: 0, weekStartDate: Date.now(), isLocked: false },
  { id: '5', name: 'Disney+', icon: 'Tv', tier: 'SOFT', limit: SHARED_DISTRACTION_LIMIT_MINUTES, used: 0, weekStartDate: Date.now(), isLocked: false },
  { id: '6', name: 'Amazon Prime', icon: 'Video', tier: 'SOFT', limit: SHARED_DISTRACTION_LIMIT_MINUTES, used: 0, weekStartDate: Date.now(), isLocked: false },
  { id: '7', name: 'Twitter', icon: 'Twitter', tier: 'SOFT', limit: SHARED_DISTRACTION_LIMIT_MINUTES, used: 0, weekStartDate: Date.now(), isLocked: false },
  { id: '8', name: 'TikTok', icon: 'Zap', tier: 'SOFT', limit: SHARED_DISTRACTION_LIMIT_MINUTES, used: 0, weekStartDate: Date.now(), isLocked: false },
  { id: '9', name: 'Pinterest', icon: 'Image', tier: 'SOFT', limit: SHARED_DISTRACTION_LIMIT_MINUTES, used: 0, weekStartDate: Date.now(), isLocked: false },
  { id: '10', name: 'Reddit', icon: 'MessageSquare', tier: 'SOFT', limit: SHARED_DISTRACTION_LIMIT_MINUTES, used: 0, weekStartDate: Date.now(), isLocked: false },
  { id: '11', name: 'Adult Content', icon: 'AlertTriangle', tier: 'HARD', limit: 0, used: 0, weekStartDate: Date.now(), isLocked: false },
  { id: '12', name: '18+ Sites', icon: 'Skull', tier: 'HARD', limit: 0, used: 0, weekStartDate: Date.now(), isLocked: false },
];

export const BLOCKED_PROCESSES = ['steam', 'discord', 'vlc', 'game', 'riot', 'valorant', 'minecraft', 'epicgames', 'spotify'];
export const BLOCKED_TITLES = [
    'instagram', 'facebook', 'twitter', 'reddit', 'youtube', 'netflix', 'tiktok', 'twitch', 
    'disney', 'hulu', 'amazon', 'hbo', 'apple tv', 'paramount', 'peacock', 
    'crunchroll', 'jiocinema', 'hotstar', 'threads', 'snapchat', 'pinterest', 'tumblr', 
    'linkedin', 'quora', 'mastodon', 'vimeo', 'patreon', 'onlyfans', 'tubi', 'vudu', 
    'plex', 'kanopy', 'stremio', 'popcorntime', 'dailymotion', 'x.com', 'youtube.com', 'facebook.com', 'instagram.com'
];

export const MODE_LABELS: Record<TimerMode, string> = {
  [TimerMode.POMODORO]: 'Pomodoro',
  [TimerMode.TIMER]: 'Timer',
  [TimerMode.STOPWATCH]: 'Stopwatch',
};
