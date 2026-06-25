import React from 'react';
import { Shield, ShieldCheck, Medal, Award, Star, Zap } from 'lucide-react';
import { Rank } from '../types';
import { XP_THRESHOLDS, RANK_ORDER } from '../utils/xp';

interface DisciplineLevelProps {
  trustScore: number;
  streak: number;
  totalSeconds: number;
  fcr: number;
  rankLevel: string;
  xp: number;
  rank: Rank;
  dailyGoalSeconds: number; // Used for "Today's Goal" but refactored to show Total Hours
  // totalSeconds is already declared above at line 9
  isRanked: boolean;
}

export const DisciplineLevel: React.FC<DisciplineLevelProps> = ({ streak, totalSeconds, xp, rank, dailyGoalSeconds, isRanked }) => {
  const getRankColor = (r: Rank) => {
    switch (r) {
      case Rank.STABLE: return 'text-blue-500';
      case Rank.DRIFTER: return 'text-cyan-400';
      case Rank.SEEKER: return 'text-emerald-400';
      case Rank.BUILDER: return 'text-yellow-400';
      case Rank.MONK: return 'text-orange-500';
      case Rank.SHADOW: return 'text-red-600';
      case Rank.VANGUARD: return 'text-neon shadow-glow';
      default: return 'text-gray-500';
    }
  };

  const rankColor = getRankColor(rank || Rank.STABLE);
  const displayRank = rank || 'Stable';
  const displayHeader = 'Experience';

  // Relative Progress Logic
  const currentRankIndex = RANK_ORDER.indexOf(rank || Rank.STABLE);
  const nextRank = RANK_ORDER[currentRankIndex + 1];
  const isMaxRank = !nextRank; // Vanguard has no next rank

  const floorXP = XP_THRESHOLDS[rank || Rank.STABLE];
  const ceilingXP = isMaxRank ? 1100 : XP_THRESHOLDS[nextRank];
  const range = ceilingXP - floorXP;

  // XP Calculation
  const relativeXP = Math.max(0, xp - floorXP); // XP earned *within* this rank
  const progressPercent = isMaxRank ? 100 : Math.min(100, Math.max(0, (relativeXP / range) * 100));

  // Display text strings
  const progressLabel = isMaxRank ? "MAX RANK ACHIEVED" : `Progress to ${nextRank}`;
  const xpDisplay = isMaxRank ? `${xp} / 1100 XP` : `${relativeXP} / ${range} XP`;

  // Unified Time Formatter (Matches DailyGoalPanel)
  const formatGoalTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = (seconds % 3600) / 60;
    const mDisplay = m % 1 === 0 ? m.toString() : m.toFixed(1);
    return `${h}h ${mDisplay}m`;
  };

  return (
    <div className="flex flex-col gap-4 w-full">
      <div className="flex items-center gap-2 text-sm font-bold tracking-[0.2em] text-gray-400 uppercase pl-1">
        <ShieldCheck size={12} />
        <span>Discipline Tier</span>
      </div>
      <div className="flex items-end justify-between">
        <div className="flex flex-col">
          <span className="text-xs text-gray-400 font-bold uppercase tracking-[0.2em] mb-2">{displayHeader}</span>
          <div className="flex items-baseline gap-2">
            <span className="text-5xl font-black tracking-tighter leading-none text-white">{xpDisplay.split(' /')[0]}</span>
            <span className="text-xs text-gray-500 font-bold uppercase tracking-widest">/ {xpDisplay.split('/ ')[1]}</span>
          </div>
        </div>

        <div className="flex flex-col items-end pr-1">
          <span className="text-xs text-gray-400 font-bold uppercase tracking-[0.2em] mb-2">Streak Day</span>
          <span className="text-4xl font-black text-white leading-tight tracking-tight">{streak}</span>
        </div>
      </div>

      <div className="space-y-4">
        <div>
          <div className="flex justify-between text-xs font-bold uppercase tracking-widest text-gray-400 mb-2">
            <span>{progressLabel}</span>
            <span>{isMaxRank ? 'MAX' : `${Math.floor(progressPercent)}%`}</span>
          </div>
          <div className="h-[2px] bg-white/10 w-full relative">
            <div
              className={`h-full transition-all duration-1000 ease-out shadow-[0_0_20px_currentColor] ${rankColor} ${rankColor.replace('text', 'bg').replace('shadow-glow', '')}`}
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col">
            <span className="text-xs text-gray-400 font-bold uppercase tracking-[0.2em] mb-1">
              Rank Level
            </span>
            <span className={`text-xl font-mono font-bold tracking-tight uppercase ${rankColor}`}>
              {displayRank}
            </span>
          </div>
          <div className="flex flex-col items-end">
            <span className="text-xs text-gray-400 font-bold uppercase tracking-[0.2em] mb-1">Total Focus</span>
            <span className="text-xl text-white font-mono font-bold tracking-tight">
              {formatGoalTime(totalSeconds)}
            </span>
          </div>
        </div>
      </div>

      <div className="border-t border-white/10 pt-2" />
    </div>
  );
};
