
// Mocking dependencies
const getDaysDiff = (d1: string, d2: string): number => {
    const date1 = new Date(d1);
    const date2 = new Date(d2);
    const diffTime = Math.abs(date2.getTime() - date1.getTime());
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
};

// Mock Stats Interface
interface UserStats {
    streak: number;
    lastStreakUpdateDate: string | null;
    dailyGoalSeconds: number;
    sessions: any[];
    [key: string]: any;
}

// The Function to Test (Copy-pasted logic, slightly adapted for injection)
function processDailyUpdates(stats: UserStats, mockToday: string): UserStats {
    const today = mockToday;
    const currentStats = { ...stats };

    // ... logic ...
    const lastStreakDate = currentStats.lastStreakUpdateDate;

    if (lastStreakDate !== today) {
        if (!lastStreakDate) {
            currentStats.streak = 0;
        } else {
            const daysDiff = getDaysDiff(lastStreakDate, today);

            if (daysDiff === 1) {
                const checkDate = lastStreakDate;
                const dailyFocus = (currentStats.sessions || [])
                    .filter((s: any) => s.date === checkDate && s.verdict !== 'INVALID')
                    .reduce((acc: any, s: any) => acc + s.duration, 0);

                if (dailyFocus >= currentStats.dailyGoalSeconds) {
                    currentStats.streak += 1;
                } else {
                    currentStats.streak = 0;
                }
            } else {
                currentStats.streak = 0;
            }
        }
        currentStats.lastStreakUpdateDate = today;
    }

    return currentStats;
}

// Tests
console.log("--- TEST 1: Consec Day Success ---");
const stats1: UserStats = {
    streak: 5,
    lastStreakUpdateDate: '2023-01-01',
    dailyGoalSeconds: 3600, // 1h
    sessions: [{ date: '2023-01-01', duration: 3601, verdict: 'VERIFIED' }]
};
const res1 = processDailyUpdates(stats1, '2023-01-02');
if (res1.streak === 6) console.log("PASS: Streak incremented");
else console.error(`FAIL: Expected 6, got ${res1.streak}`);

console.log("\n--- TEST 2: Consec Day Fail ---");
const stats2: UserStats = {
    streak: 5,
    lastStreakUpdateDate: '2023-01-01',
    dailyGoalSeconds: 3600,
    sessions: [{ date: '2023-01-01', duration: 3599, verdict: 'VERIFIED' }] // 1 sec short
};
const res2 = processDailyUpdates(stats2, '2023-01-02');
if (res2.streak === 0) console.log("PASS: Streak reset due to failure");
else console.error(`FAIL: Expected 0, got ${res2.streak}`);

console.log("\n--- TEST 3: Gap Day (Missed) ---");
const stats3: UserStats = {
    streak: 5,
    lastStreakUpdateDate: '2023-01-01',
    dailyGoalSeconds: 3600,
    sessions: [{ date: '2023-01-01', duration: 3600, verdict: 'VERIFIED' }] // Success on 1st
};
// Today is 3rd. Missed 2nd.
const res3 = processDailyUpdates(stats3, '2023-01-03');
if (res3.streak === 0) console.log("PASS: Streak reset due to gap");
else console.error(`FAIL: Expected 0, got ${res3.streak}`);

console.log("\n--- TEST 4: Initial Run ---");
const stats4: UserStats = {
    streak: 0,
    lastStreakUpdateDate: null,
    dailyGoalSeconds: 3600,
    sessions: []
};
const res4 = processDailyUpdates(stats4, '2023-01-01');
if (res4.streak === 0 && res4.lastStreakUpdateDate === '2023-01-01') console.log("PASS: Initialized");
else console.error(`FAIL: Expected 0 streak, got ${res4.streak}`);
