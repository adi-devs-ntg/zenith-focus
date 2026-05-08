import { FocusSession } from '../types';

export const calculateFSS = (
    integrityScore: number,
    actualDuration: number,
    plannedDuration: number,
    recoveryEvents: number,
    isEarlyExit: boolean,
    verdict: 'VERIFIED' | 'PARTIAL' | 'INVALID'
): number => {
    if (verdict === 'INVALID') return 0;

    const completionRatio = Math.min(1, actualDuration / (plannedDuration || 1));

    // Base Score Calculation
    // Integrity (60%) + Completion (25%) + Recovery Bonus (15%)
    let score = (integrityScore * 0.6) + (completionRatio * 100 * 0.25);

    // Recovery Bonus (capped at 15 points)
    // Reward regaining focus: e.g., 5 points per recovery event
    const recoveryBonus = Math.min(15, recoveryEvents * 5);
    score += recoveryBonus;

    // Early Exit Penalty cap
    if (isEarlyExit) {
        score = Math.min(score, 40);
    }

    return Math.min(100, Math.floor(score));
};

export const calculateSessionRank = (fss: number): 'S' | 'A' | 'B' | 'C' | 'D' => {
    if (fss >= 90) return 'S';
    if (fss >= 80) return 'A';
    if (fss >= 65) return 'B';
    if (fss >= 50) return 'C';
    return 'D';
};

export const calculateFCR = (sessions: FocusSession[]): number => {
    if (sessions.length === 0) return 0;

    // Rolling average of last 10 sessions
    const last10 = sessions
        .sort((a, b) => b.timestamp - a.timestamp)
        .slice(0, 10);

    const total = last10.reduce((acc, s) => acc + (s.fss || 0), 0);
    return Math.floor(total / last10.length);
};

export const getUserRankLevel = (fcr: number): 'Vanguard' | 'Alpha' | 'Stable' | 'Volatile' | 'Unstable' => {
    if (fcr >= 90) return 'Vanguard';
    if (fcr >= 80) return 'Alpha';
    if (fcr >= 70) return 'Stable';
    if (fcr >= 60) return 'Volatile';
    return 'Unstable';
};
