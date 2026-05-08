import { TimerMode, BlockedApp } from './types';

export const DEFAULT_WORK_TIME = 25 * 60; // 25 minutes
export const DEFAULT_BREAK_TIME = 5 * 60; // 5 minutes
export const DEFAULT_TIMER_TIME = 10 * 60; // 10 minutes

export const BLOCKED_APPS: BlockedApp[] = [
  { id: '1', name: 'Instagram', icon: 'Instagram', tier: 'SOFT', limit: 30, used: 0, weekStartDate: Date.now(), isLocked: false },
  { id: '2', name: 'Facebook', icon: 'Facebook', tier: 'SOFT', limit: 30, used: 0, weekStartDate: Date.now(), isLocked: false },
  { id: '3', name: 'YouTube', icon: 'Youtube', tier: 'SOFT', limit: 30, used: 0, weekStartDate: Date.now(), isLocked: false },
  { id: '4', name: 'Netflix', icon: 'Film', tier: 'SOFT', limit: 30, used: 0, weekStartDate: Date.now(), isLocked: false },
  { id: '5', name: 'Disney+', icon: 'Tv', tier: 'SOFT', limit: 30, used: 0, weekStartDate: Date.now(), isLocked: false },
  { id: '6', name: 'Amazon Prime', icon: 'Video', tier: 'SOFT', limit: 30, used: 0, weekStartDate: Date.now(), isLocked: false },
  { id: '7', name: 'Twitter', icon: 'Twitter', tier: 'SOFT', limit: 30, used: 0, weekStartDate: Date.now(), isLocked: false },
  { id: '8', name: 'TikTok', icon: 'Zap', tier: 'SOFT', limit: 30, used: 0, weekStartDate: Date.now(), isLocked: false },
  { id: '9', name: 'Adult Content', icon: 'AlertTriangle', tier: 'HARD', limit: 0, used: 0, weekStartDate: Date.now(), isLocked: false },
  { id: '10', name: '18+ Sites', icon: 'Skull', tier: 'HARD', limit: 0, used: 0, weekStartDate: Date.now(), isLocked: false },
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
