import { UserStats, Rank } from '../types';
import { getTodayDateString } from './storage';

// Achievable, consistent XP rates (0.5 XP per focused minute across every rank)
export const BASE_XP_PER_HOUR = 30;
export const DAILY_GOAL_MULTIPLIER = 1.25;
export const VISION_GUARD_MULTIPLIER = 1.5;
export const PARTIAL_VERDICT_MULTIPLIER = 0.5;
export const STREAK_BONUS_PER_DAY = 0.03; // +3% per streak day, up to +30%
export const MAX_STREAK_BONUS_DAYS = 10;
export const MAX_XP = 1100;

// Achievable Rank Thresholds (0 -> Vanguard in ~32h base, ~17-25h with bonuses)
export const XP_THRESHOLDS: Record<Rank, number> = {
    [Rank.STABLE]: 0,
    [Rank.DRIFTER]: 60,
    [Rank.SEEKER]: 150,
    [Rank.BUILDER]: 280,
    [Rank.MONK]: 450,
    [Rank.SHADOW]: 680,
    [Rank.VANGUARD]: 950
};

export const RANK_ORDER = [
    Rank.STABLE, Rank.DRIFTER, Rank.SEEKER, Rank.BUILDER,
    Rank.MONK, Rank.SHADOW, Rank.VANGUARD
];

export const calculateSessionXP = (
    sessionDuration: number, // in seconds
    isDailyGoalMet: boolean,
    options?: {
        isVisionEnabled?: boolean;
        streak?: number;
        isPartial?: boolean;
    }
): number => {
    if (sessionDuration <= 0) return 0;

    let rawXp = (sessionDuration / 3600) * BASE_XP_PER_HOUR;

    if (isDailyGoalMet) {
        rawXp *= DAILY_GOAL_MULTIPLIER;
    }
    if (options?.isVisionEnabled) {
        rawXp *= VISION_GUARD_MULTIPLIER;
    }
    const streakDays = Math.min(MAX_STREAK_BONUS_DAYS, Math.max(0, options?.streak || 0));
    if (streakDays > 0) {
        rawXp *= 1 + streakDays * STREAK_BONUS_PER_DAY;
    }
    if (options?.isPartial) {
        rawXp *= PARTIAL_VERDICT_MULTIPLIER;
    }

    return Math.round(rawXp);
};

export const determineRank = (xp: number): Rank => {
    for (let i = RANK_ORDER.length - 1; i >= 0; i--) {
        const rank = RANK_ORDER[i];
        if (xp >= XP_THRESHOLDS[rank]) return rank;
    }
    return Rank.STABLE;
};

export const processDailyUpdates = (stats: UserStats): UserStats => {
    const today = getTodayDateString();

    // 1. Guard: Check if already processed
    if (stats.lastProcessedDate === today) {
        return stats;
    }

    let currentStats = { ...stats };
    if (!currentStats.currentGoalMinutes) currentStats.currentGoalMinutes = currentStats.dailyGoalSeconds / 60;
    if (!currentStats.rank) currentStats.rank = Rank.STABLE;
    if (currentStats.xp === undefined) currentStats.xp = 0;
    if (!currentStats.seasonStartDate) currentStats.seasonStartDate = today; // Start season if missing

    // --- SEASON CHECK ---
    const daysIntoSeason = getDaysDiff(currentStats.seasonStartDate, today);
    let seasonResetOccurred = false;

    if (daysIntoSeason >= 30) {
        // Soft season reset: step down 1 rank instead of wiping all progress
        const rankIndex = RANK_ORDER.indexOf(currentStats.rank);
        const nextSeasonRank = RANK_ORDER[Math.max(0, rankIndex - 1)];
        currentStats.rank = nextSeasonRank;
        currentStats.xp = XP_THRESHOLDS[nextSeasonRank];
        currentStats.seasonStartDate = today;
        seasonResetOccurred = true;
    }

    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
    const yesterdaySessions = (stats.sessions || []).filter(s => s.date === yesterday);

    // 2. Aggregate Yesterday's Data
    const totalActualFocusSeconds = yesterdaySessions.reduce((acc, s) => acc + s.duration, 0);
    const totalActualFocusMinutes = totalActualFocusSeconds / 60;
    const dailyTargetMinutes = currentStats.currentGoalMinutes;

    // 3. Determine Success (Target Hit)
    const isTargetHit = totalActualFocusMinutes >= dailyTargetMinutes;

    // 4. XP Calculation (MOVED TO REAL-TIME)
    // We no longer calculate XP here for yesterday.
    // XP is awarded per session in App.tsx.

    // 6. Strict Streak Logic (Based on 'lastStreakUpdateDate')
    // 🔴 1️⃣ REQUIRED STATE VARIABLES are tracked in UserStats

    const lastStreakDate = currentStats.lastStreakUpdateDate;

    // 🔴 3️⃣ EXECUTION TIMING: Only run if date has changed
    if (lastStreakDate !== today) {
        if (!lastStreakDate) {
            // First run initialization
            currentStats.streak = 0;
        } else {
            const daysDiff = getDaysDiff(lastStreakDate, today);

            // 🔴 4️⃣ DAILY RESET FLOW
            if (daysDiff === 1) {
                // Consecutive day: Check if target was already awarded live via the 4-criteria dashboard rule
                const checkDate = lastStreakDate;
                let awardedMap: Record<string, boolean> = {};
                try {
                    if (typeof localStorage !== 'undefined') {
                        awardedMap = JSON.parse(localStorage.getItem('zenith_streak_days_v1') || '{}') || {};
                    }
                } catch {}

                if (awardedMap[checkDate]) {
                    // Already incremented live when all 4 criteria were completed on checkDate
                } else {
                    const dailyFocus = (currentStats.sessions || [])
                        .filter(s => s.date === checkDate && s.verdict !== 'INVALID')
                        .reduce((acc, s) => acc + s.duration, 0);

                    if (dailyFocus >= currentStats.dailyGoalSeconds) {
                        currentStats.streak += 1;
                    } else {
                        currentStats.streak = 0;
                    }
                }
            } else {
                // 🔴 6️⃣ OPTIONAL HARD MODE (Implicit): Missed a day entirely -> Reset
                // Gap > 1 day means we missed at least one full day
                currentStats.streak = 0;
            }
        }
        currentStats.lastStreakUpdateDate = today;
    }

    // 7. Daily Target Growth (Strict Unconditional)
    // "At start of new day... dailyTargetSeconds = dailyTargetSeconds * (1 + growthRate)"
    // "Apply growth once per day... if today !== lastGrowthDate"
    const growthRate = stats.growthRate || 0.01;
    const baselineSeconds = stats.baselineDailyGoal || (75 * 60); // Default 75m if missing

    // We check lastGrowthDate specifically for growth application
    if (stats.lastGrowthDate !== today) {
        // Growth Logic
        let nextGoalSeconds = stats.dailyGoalSeconds * (1 + growthRate);

        // "nextDayTargetSeconds = roundToNearestMinute(nextDayTargetSeconds)"
        // "Never store decimals"
        nextGoalSeconds = Math.round(nextGoalSeconds / 60) * 60;

        currentStats.dailyGoalSeconds = nextGoalSeconds;
        currentStats.currentGoalMinutes = nextGoalSeconds / 60;
        currentStats.lastGrowthDate = today;

        // Reset Today's Focus (though App.tsx handles live session, this resets stored accumulator if any)
        // stats.totalFocusSeconds is LIFETIME, so we don't reset that.
        // We do strictly ensure we track "today's focus" separately in UI via session filtering.
    }

    // Update processed date
    currentStats.lastProcessedDate = today;

    return currentStats;
};

// determineRank moved to export


const getDaysDiff = (d1: string, d2: string): number => {
    const date1 = new Date(d1);
    const date2 = new Date(d2);
    const diffTime = Math.abs(date2.getTime() - date1.getTime());
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
};
