import React from 'react';

interface FocusGoalProps {
    targetSeconds: number;
    completedSeconds: number;
}

export const FocusGoal: React.FC<FocusGoalProps> = ({ targetSeconds, completedSeconds }) => {
    // 🔴 4️⃣ REMAINING LOGIC: Never go negative
    const remainingSeconds = Math.max(0, targetSeconds - completedSeconds);

    // 🔴 2️⃣ DISPLAY FORMAT RULE: Xh Ym
    const formatTime = (totalSeconds: number) => {
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        return `${hours}h ${minutes}m`;
    };

    return (
        <div className="flex flex-col w-full animate-fadeIn">
            {/* Box Header outside the box */}
            <span className="text-sm tracking-[0.2em] text-gray-400 font-bold uppercase mb-4 block">
                TODAY'S FOCUS GOAL
            </span>

            {/* Boxed Content */}
            <div className="border border-white/5 bg-surface/50 p-6 flex flex-col relative overflow-hidden group">
                <div className="w-full grid grid-cols-3 gap-4 text-center">
                    {/* Headers */}
                    <div className="text-sm font-black text-gray-600 uppercase tracking-widest">TARGET</div>
                    <div className="text-sm font-black text-gray-600 uppercase tracking-widest">COMPLETED</div>
                    <div className="text-sm font-black text-gray-600 uppercase tracking-widest">REMAINING</div>

                    {/* Values */}
                    <div className="text-xl font-black text-white uppercase tracking-tighter">
                        {formatTime(targetSeconds)}
                    </div>
                    <div className="text-xl font-black text-[#a3e635] uppercase tracking-tighter shadow-glow-sm">
                        {formatTime(completedSeconds)}
                    </div>
                    <div className="text-xl font-black text-gray-400 uppercase tracking-tighter">
                        {formatTime(remainingSeconds)}
                    </div>
                </div>
            </div>
        </div>
    );
};
