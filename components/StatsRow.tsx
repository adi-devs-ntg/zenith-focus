import React from 'react';
import { Flame, BrainCircuit } from 'lucide-react';

interface StatsRowProps {
  streak: number;
  totalSessions: number;
}

export const StatsRow: React.FC<StatsRowProps> = ({ streak, totalSessions }) => {
  return (
    <div className="flex items-center justify-center gap-12 w-full mb-8">
      <div className="flex flex-col items-center">
        <div className="flex items-center gap-2 mb-1 text-gray-400 text-xs font-medium uppercase tracking-wider">
          <Flame size={12} className={streak > 0 ? "text-orange-500" : ""} />
          <span>Streak</span>
        </div>
        <span className="text-2xl font-mono font-bold text-white">
          {streak} <span className="text-sm text-gray-600 font-sans">days</span>
        </span>
      </div>

      {/* Divider */}
      <div className="h-8 w-px bg-surface-800" />

      <div className="flex flex-col items-center">
        <div className="flex items-center gap-2 mb-1 text-gray-400 text-xs font-medium uppercase tracking-wider">
          <BrainCircuit size={12} className={totalSessions > 0 ? "text-neon" : ""} />
          <span>Sessions</span>
        </div>
        <span className="text-2xl font-mono font-bold text-white">
          {totalSessions} <span className="text-sm text-gray-600 font-sans">total</span>
        </span>
      </div>
    </div>
  );
};
