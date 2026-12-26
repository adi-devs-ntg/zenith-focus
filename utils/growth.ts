import { UserStats } from '../types';
import { getTodayDateString } from './storage';

export const GROWTH_RATES = [0.01, 0.015, 0.02] as const;

export const formatGoalDuration = (minutes: number): string => {
    const totalMins = Math.max(0, Math.round(minutes));
    const h = Math.floor(totalMins / 60);
    const m = totalMins % 60;
    if (h === 0) return `${m}m`;
    if (m === 0) return `${h}h`;
    return `${h}h ${m}m`;
};

/**
 * Calculates the next daily goal based on strict compound growth.
 * Formula: next = current * (1 + rate)
 * Constraints:
 * - Rounded to nearest whole number (minute or second depending on input unit, assuming input is seconds to match strictness, but prompt says store in minutes. 
 *   Actually, prompt says "Store daily goal in minutes (integer)". 
 *   However, the app uses `dailyGoalSeconds`. Let's stick to seconds for internal precision but round to nearest minute (60s).
 * - Capped at `dreamGoal`
 * - Floor at `baseline`
 */
export const calculateNextGoalStrict = (
    currentGoalSeconds: number,
    rate: number,
    baselineSeconds: number,
    dreamGoalSeconds: number
): number => {
    // Current goal in minutes
    const currentMin = currentGoalSeconds / 60;

    // Growth
    const nextMinRaw = currentMin * (1 + rate);

    // Round to nearest whole minute
    const nextMin = Math.round(nextMinRaw);

    // Bounds Check
    const baselineMin = baselineSeconds / 60;
    const dreamMin = dreamGoalSeconds / 60;

    const constrainedMin = Math.min(dreamMin, Math.max(baselineMin, nextMin));

    return constrainedMin * 60;
};

/**
 * Calculates the penalty for a failed day.
 * Formula: next = max(current - penalty, baseline)
 */
export const calculatePenalty = (
    currentGoalSeconds: number,
    penaltyMinutes: number = 10,
    baselineSeconds: number
): number => {
    const currentMin = currentGoalSeconds / 60;
    const nextMin = Math.max(currentMin - penaltyMinutes, baselineSeconds / 60);
    return Math.round(nextMin) * 60;
};

/**
 * Project goal for a specific future day (n).
 * Formula: goal_n = start * (1 + rate)^(n - 1)
 */
export const calculateProjection = (
    startMinutes: number,
    rate: number,
    day: number
): number => {
    if (day <= 1) return startMinutes;
    // goal_n = start * (1 + rate)^(n - 1)
    const val = startMinutes * Math.pow(1 + rate, day - 1);
    return Math.round(val);
};

// Deprecated or Legacy Wrapper (to avoid breaking other imports immediately if any)
export const calculateNextGoal = (currentGoal: number, rate: number): number => {
    // Fallback using average params if called without context, but prefer explicit strict call
    return Math.round((currentGoal / 60) * (1 + rate)) * 60;
};

export const checkDailyGrowth = (stats: UserStats): UserStats => {
    // This function is likely being replaced/handled by processDailyUpdates in xp.ts
    // But we keep it for now or return safely. ADAPTING TO NEW LOGIC:
    // We strictly use processDailyUpdates in xp.ts as the single source of truth for daily updates.
    return stats;
};
