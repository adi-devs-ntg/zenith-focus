
// Mock Enums and State
enum Rank {
    STABLE = 'Stable',
    DRIFTER = 'Drifter',
    SEEKER = 'Seeker',
    BUILDER = 'Builder',
    MONK = 'Monk',
    SHADOW = 'Shadow',
    VANGUARD = 'Vanguard'
}

// THE EXACT LOGIC FROM App.tsx (Wrapped in a function for testing)
function calculateXP(sessionSecondsElapsed: number, currentRank: Rank, dailyGoalMet: boolean, isVisionEnabled: boolean, verdict: string) {
    let xp = 0;

    // 3. XP Calculation (Strict & Transparent - REBUILT)
    // Step 1: Convert to Hours
    // focusMinutes = sessionDuration / 60
    const focusMinutes = sessionSecondsElapsed / 60;
    const hours = focusMinutes / 60;

    // Step 2: Base XP
    // Ensure we have a valid rank
    const effectiveRank = currentRank || Rank.STABLE;

    // HARD BASE CONSTANTS (Strictly enforced)
    const STRICT_BASE_XP: Record<string, number> = {
        'Stable': 12, 'Drifter': 9, 'Seeker': 8, 'Builder': 6,
        'Monk': 5, 'Shadow': 4, 'Vanguard': 3
    };

    // DAILY BONUS MULTIPLIERS (Strictly enforced from previous logic/user implication)
    const DAILY_BONUS_MULTIPLIERS: Record<string, number> = {
        'Stable': 1.5, 'Drifter': 1.4, 'Seeker': 1.3, 'Builder': 1.25,
        'Monk': 1.2, 'Shadow': 1.1, 'Vanguard': 1.05
    };

    const rankBaseXP = STRICT_BASE_XP[effectiveRank] || 12;
    let baseXP = hours * rankBaseXP;

    // Step 3: Apply Bonuses Sequentially
    console.log(`[XP_DEBUG] Minutes: ${focusMinutes.toFixed(2)}`);
    console.log(`[XP_DEBUG] Rank Base: ${rankBaseXP}`);
    console.log(`[XP_DEBUG] Hours: ${hours.toFixed(4)}`);
    console.log(`[XP_DEBUG] Base XP (Pre-Bonus): ${baseXP.toFixed(4)}`);

    if (dailyGoalMet) {
        const dailyMultiplier = DAILY_BONUS_MULTIPLIERS[effectiveRank] || 1.0;
        baseXP *= dailyMultiplier;
        console.log(`[XP_DEBUG] Daily Goal Met. Multiplier: ${dailyMultiplier}. New Base XP: ${baseXP.toFixed(4)}`);
    }

    if (isVisionEnabled) {
        baseXP *= 1.5;
        console.log(`[XP_DEBUG] Vision Guard Enabled. Multiplier: 1.5. New Base XP: ${baseXP.toFixed(4)}`);
    }

    if (verdict === 'PARTIAL') {
        baseXP *= 0.5;
        console.log(`[XP_DEBUG] Session Stopped Early (PARTIAL). Multiplier: 0.5. New Base XP: ${baseXP.toFixed(4)}`);
    }

    // Step 4: Final Rounding
    xp = Math.round(baseXP);
    console.log(`[XP_DEBUG] Final XP: ${xp}`);
    return xp;
}

// TEST CASES
console.log("--- TEST 1: Stable, 10 min, No Bonuses ---");
const t1 = calculateXP(10 * 60, Rank.STABLE, false, false, 'VERIFIED');
if (t1 === 2) console.log("PASS"); else console.error(`FAIL: Expected 2, got ${t1}`);

console.log("\n--- TEST 2: Stable, 30 min, No Bonuses ---");
const t2 = calculateXP(30 * 60, Rank.STABLE, false, false, 'VERIFIED');
if (t2 === 6) console.log("PASS"); else console.error(`FAIL: Expected 6, got ${t2}`);

console.log("\n--- TEST 3: Stable, 60 min, No Bonuses ---");
const t3 = calculateXP(60 * 60, Rank.STABLE, false, false, 'VERIFIED');
if (t3 === 12) console.log("PASS"); else console.error(`FAIL: Expected 12, got ${t3}`);

console.log("\n--- TEST 4: Stable, 60 min, Daily + Vision ---");
// Stable Daily = 1.5. Vision = 1.5. Base = 12.
// 12 * 1.5 * 1.5 = 27.
const t4 = calculateXP(60 * 60, Rank.STABLE, true, true, 'VERIFIED');
if (t4 === 27) console.log("PASS"); else console.error(`FAIL: Expected 27, got ${t4}`);

console.log("\n--- TEST 5: Stable, 10 min, Is 9 XP? (Regression Check) ---");
// 10 mins = 2 XP base. 
// If Daily+Vision: 2 * 1.5 * 1.5 = 4.5 -> Round to 5.
// If code returns 9, it's wrong.
const t5 = calculateXP(10 * 60, Rank.STABLE, true, true, 'VERIFIED');
console.log(`Result: ${t5} (Expect 5, definitely NOT 9)`);
if (t5 !== 9) console.log("PASS: Not 9."); else console.error("FAIL: Result is 9!");
