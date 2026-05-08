import { UserStats, Rank } from '../types';
import { getTodayDateString } from './storage';

// New Base XP (per hour)
const RANK_BASE_XP: Record<Rank, number> = {
    [Rank.STABLE]: 12,
    [Rank.DRIFTER]: 9,
    [Rank.SEEKER]: 8,
    [Rank.BUILDER]: 6,
    [Rank.MONK]: 5,
    [Rank.SHADOW]: 4,
    [Rank.VANGUARD]: 3
};

// New Bonus Multipliers
const RANK_BONUS_SCALE: Record<Rank, number> = {
    [Rank.STABLE]: 1.5,
    [Rank.DRIFTER]: 1.4,
    [Rank.SEEKER]: 1.3,
    [Rank.BUILDER]: 1.25,
    [Rank.MONK]: 1.2,
    [Rank.SHADOW]: 1.1,
    [Rank.VANGUARD]: 1.05
};

// New Rank Thresholds
export const XP_THRESHOLDS: Record<Rank, number> = {
    [Rank.STABLE]: 0,
    [Rank.DRIFTER]: 100,
    [Rank.SEEKER]: 250,
    [Rank.BUILDER]: 450,
    [Rank.MONK]: 700,
    [Rank.SHADOW]: 850,
    [Rank.VANGUARD]: 950
};

export const RANK_ORDER = [
    Rank.STABLE, Rank.DRIFTER, Rank.SEEKER, Rank.BUILDER,
    Rank.MONK, Rank.SHADOW, Rank.VANGUARD
];

import { calculateNextGoalStrict, calculatePenalty } from './growth';

export const calculateSessionXP = (
    sessionDuration: number, // in seconds
    rank: Rank,
    isDailyGoalMet: boolean
): number => {
    const minutes = sessionDuration / 60;
    if (minutes <= 0) return 0;

    const base = RANK_BASE_XP[rank];
    let rawXp = (minutes / 60) * base;

    if (isDailyGoalMet) {
        rawXp *= RANK_BONUS_SCALE[rank];
    }

    return Math.floor(rawXp);
};

export const determineRank = (xp: number): Rank => {
    if (xp >= 950) return Rank.VANGUARD;
    if (xp >= 850) return Rank.SHADOW;
    if (xp >= 700) return Rank.MONK;
    if (xp >= 450) return Rank.BUILDER;
    if (xp >= 250) return Rank.SEEKER;
    if (xp >= 100) return Rank.DRIFTER;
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
        // Season Reset
        currentStats.xp = 0;
        currentStats.rank = Rank.STABLE;
        currentStats.seasonStartDate = today;
        seasonResetOccurred = true;
        // Note: Rewards/Medals would persist here if we had them implemented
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
                // Consecutive day: Check if target was fully met on the previous valid day
                const checkDate = lastStreakDate;
                const dailyFocus = (currentStats.sessions || [])
                    .filter(s => s.date === checkDate && s.verdict !== 'INVALID')
                    .reduce((acc, s) => acc + s.duration, 0);

                // 🔴 2️⃣ STREAK INCREMENT RULE: Strictly >= Target
                // 🔴 5️⃣ STRICT CONDITIONS: No partial credit
                if (dailyFocus >= currentStats.dailyGoalSeconds) {
                    currentStats.streak += 1;
                } else {
                    currentStats.streak = 0;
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
