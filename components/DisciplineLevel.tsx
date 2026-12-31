import React from 'react';
import { ShieldCheck, Flame, Award, Clock } from 'lucide-react';
import { Rank } from '../types';
import { XP_THRESHOLDS, RANK_ORDER, MAX_XP } from '../utils/xp';
import { getGlassStyles } from '../utils/glass';

interface DisciplineLevelProps {
  trustScore: number;
  streak: number;
  totalSeconds: number;
  fcr: number;
  rankLevel: string;
  xp: number;
  rank: Rank;
  dailyGoalSeconds: number;
  isRanked: boolean;
  isBlackText?: boolean;
  glassLevel?: number;
}

export const DisciplineLevel: React.FC<DisciplineLevelProps> = ({
  streak,
  totalSeconds,
  xp,
  rank,
  isBlackText = false,
  glassLevel = 1,
}) => {
  const { cardStyle } = getGlassStyles(glassLevel, isBlackText);

  const getRankColor = (r: Rank) => {
    switch (r) {
      case Rank.STABLE: return isBlackText ? 'text-orange-600 font-bold' : 'text-[#FF8A5B]';
      case Rank.DRIFTER: return isBlackText ? 'text-amber-600 font-bold' : 'text-orange-300';
      case Rank.SEEKER: return isBlackText ? 'text-orange-700 font-bold' : 'text-[#FF6E38]';
      case Rank.BUILDER: return isBlackText ? 'text-amber-600 font-bold' : 'text-amber-400';
      case Rank.MONK: return isBlackText ? 'text-orange-600 font-bold' : 'text-orange-400';
      case Rank.SHADOW: return isBlackText ? 'text-rose-600 font-bold' : 'text-rose-400';
      case Rank.VANGUARD: return isBlackText ? 'text-teal-700 font-bold' : 'text-teal-300';
      default: return isBlackText ? 'text-slate-600 font-bold' : 'text-zinc-400';
    }
  };

  const rankColor = getRankColor(rank || Rank.STABLE);
  const displayRank = rank || 'Stable';

  const currentRankIndex = RANK_ORDER.indexOf(rank || Rank.STABLE);
  const nextRank = RANK_ORDER[currentRankIndex + 1];
  const isMaxRank = !nextRank;

  const floorXP = XP_THRESHOLDS[rank || Rank.STABLE];
  const ceilingXP = isMaxRank ? MAX_XP : XP_THRESHOLDS[nextRank];
  const range = ceilingXP - floorXP;

  const relativeXP = Math.max(0, xp - floorXP);
  const progressPercent = isMaxRank ? 100 : Math.min(100, Math.max(0, (relativeXP / range) * 100));

  const progressLabel = isMaxRank ? "MAX RANK" : `Next: ${nextRank}`;
  const xpDisplay = isMaxRank ? `${xp} XP` : `${relativeXP} / ${range} XP`;

  const formatGoalTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    return `${h}h ${m}m`;
  };

  return (
    <div className="flex flex-col gap-3 w-full font-content select-none animate-fadeIn">
      {/* HEADER CARD - XP & STREAK (DYNAMIC 1-10 GLASS & OPACITY) */}
      <div
        style={cardStyle}
        className="p-4 rounded-2xl border transition-all"
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className={`w-6 h-6 rounded-full flex items-center justify-center ${
              isBlackText ? 'bg-orange-500/10 text-orange-600' : 'bg-[#FF5B1F]/15 text-[#FF5B1F]'
            }`}>
              <ShieldCheck size={13} />
            </span>
            <span className={`font-heading text-[17px] leading-none uppercase ${isBlackText ? 'text-slate-900' : 'text-zinc-100'}`}>
              Level Progress
            </span>
          </div>

          <div className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border ${
            isBlackText
              ? 'bg-orange-500/10 border-orange-500/25 text-orange-700 font-bold'
              : 'bg-[#FF5B1F]/15 border-[#FF5B1F]/35 text-[#FF8A5B]'
          }`}>
            <Flame size={12} className={isBlackText ? 'text-orange-600' : 'text-[#FF5B1F]'} fill="rgb(var(--accent-rgb) / 0.35)" />
            <span className="text-[11px] font-mono font-semibold">
              {streak} {streak === 1 ? 'day' : 'days'}
            </span>
          </div>
        </div>

        {/* Progress bar */}
        <div className="space-y-1.5">
          <div className="flex justify-between items-baseline text-[11px]">
            <span className={`font-medium ${isBlackText ? 'text-slate-700 font-semibold' : 'text-zinc-400'}`}>
              {progressLabel}
            </span>
            <span className={`font-mono font-medium ${isBlackText ? 'text-slate-950 font-bold' : 'text-zinc-200'}`}>
              {xpDisplay}
            </span>
          </div>

          <div className={`h-2 w-full rounded-full overflow-hidden ${isBlackText ? 'bg-black/[0.06]' : 'bg-white/[0.08]'}`}>
            <div
              className={`h-full rounded-full transition-all duration-700 ease-out ${
                isBlackText
                  ? 'bg-orange-600'
                  : 'bg-gradient-to-r from-[#FF9B6A] to-[#FF5B1F] shadow-[0_0_10px_rgba(255,91,31,0.45)]'
              }`}
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* 2 STAT CARDS */}
      <div className="grid grid-cols-2 gap-2.5">
        {/* RANK LEVEL */}
        <div
          style={cardStyle}
          className="p-3 rounded-2xl border flex flex-col justify-between transition-all"
        >
          <div className="flex items-center gap-1.5 mb-1.5">
            <Award size={12} className={isBlackText ? 'text-orange-600/80' : 'text-[#FF7A45]/80'} />
            <span className={`font-heading text-[14px] leading-none uppercase ${isBlackText ? 'text-slate-700' : 'text-zinc-300'}`}>
              Rank Tier
            </span>
          </div>
          <span className={`text-base font-semibold tracking-tight uppercase ${rankColor}`}>
            {displayRank}
          </span>
        </div>

        {/* TOTAL FOCUS */}
        <div
          style={cardStyle}
          className="p-3 rounded-2xl border flex flex-col justify-between transition-all"
        >
          <div className="flex items-center gap-1.5 mb-1.5">
            <Clock size={12} className={isBlackText ? 'text-orange-600/80' : 'text-[#FF7A45]/80'} />
            <span className={`font-heading text-[14px] leading-none uppercase ${isBlackText ? 'text-slate-700' : 'text-zinc-300'}`}>
              Total Focus
            </span>
          </div>
          <span className={`text-base font-mono font-semibold tracking-tight ${isBlackText ? 'text-slate-950 font-bold' : 'text-zinc-100'}`}>
            {formatGoalTime(totalSeconds)}
          </span>
        </div>
      </div>
    </div>
  );
};
