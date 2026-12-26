import React from 'react';
import { Target, CheckCircle2, Clock, Zap } from 'lucide-react';
import { getGlassStyles } from '../utils/glass';

interface FocusGoalProps {
  targetSeconds: number;
  completedSeconds: number;
  isBlackText?: boolean;
  glassLevel?: number;
}

export const FocusGoal: React.FC<FocusGoalProps> = ({
  targetSeconds,
  completedSeconds,
  isBlackText = false,
  glassLevel = 1,
}) => {
  const remainingSeconds = Math.max(0, targetSeconds - completedSeconds);
  const percent = targetSeconds > 0 ? Math.min(100, Math.round((completedSeconds / targetSeconds) * 100)) : 0;

  const { cardStyle, activeCardStyle } = getGlassStyles(glassLevel, isBlackText);

  const formatTime = (totalSeconds: number) => {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    return `${hours}h ${minutes}m`;
  };

  return (
    <div className="flex flex-col gap-3 w-full animate-fadeIn select-none font-content">
      {/* PROGRESS TRACK (DYNAMIC 1-10 GLASS & OPACITY) */}
      <div
        style={cardStyle}
        className="p-4 rounded-2xl border transition-all"
      >
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <span className={`w-6 h-6 rounded-full flex items-center justify-center ${
              isBlackText ? 'bg-orange-500/10 text-orange-600' : 'bg-[#FF5B1F]/15 text-[#FF5B1F]'
            }`}>
              <Zap size={12} />
            </span>
            <span className={`font-heading text-[17px] leading-none uppercase ${isBlackText ? 'text-slate-900' : 'text-zinc-100'}`}>
              Target Completion
            </span>
          </div>
          <span className={`text-xs font-mono font-semibold ${isBlackText ? 'text-orange-600' : 'text-[#FF8A5B]'}`}>
            {percent}%
          </span>
        </div>

        {/* Progress Bar */}
        <div className={`h-2 w-full rounded-full overflow-hidden ${isBlackText ? 'bg-black/[0.08]' : 'bg-white/[0.08]'}`}>
          <div
            className={`h-full rounded-full transition-all duration-700 ease-out ${isBlackText ? 'bg-orange-600' : 'bg-gradient-to-r from-[#FF9B6A] to-[#FF5B1F] shadow-[0_0_10px_rgba(255,91,31,0.45)]'}`}
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      {/* 3 STATS CARDS */}
      <div className="grid grid-cols-3 gap-2.5">
        {/* TARGET */}
        <div
          style={cardStyle}
          className="p-3.5 rounded-2xl border flex flex-col justify-between transition-all"
        >
          <div className="flex items-center gap-1.5 mb-1.5">
            <Target size={12} className={isBlackText ? 'text-orange-600/70' : 'text-[#FF7A45]/75'} />
            <span className={`font-heading text-[14px] leading-none uppercase ${isBlackText ? 'text-slate-600' : 'text-zinc-300'}`}>
              Target
            </span>
          </div>
          <span className={`text-sm font-semibold tracking-tight ${isBlackText ? 'text-slate-900 font-bold' : 'text-zinc-100'}`}>
            {formatTime(targetSeconds)}
          </span>
        </div>

        {/* COMPLETED */}
        <div
          style={activeCardStyle}
          className="p-3.5 rounded-2xl border flex flex-col justify-between transition-all"
        >
          <div className="flex items-center gap-1.5 mb-1.5">
            <CheckCircle2 size={12} className={isBlackText ? 'text-orange-600' : 'text-[#FF5B1F]'} />
            <span className={`font-heading text-[14px] leading-none uppercase ${isBlackText ? 'text-orange-700' : 'text-[#FF8A5B]'}`}>
              Done
            </span>
          </div>
          <span className={`text-sm font-semibold tracking-tight font-bold ${isBlackText ? 'text-slate-900' : 'text-white'}`}>
            {formatTime(completedSeconds)}
          </span>
        </div>

        {/* REMAINING */}
        <div
          style={cardStyle}
          className="p-3.5 rounded-2xl border flex flex-col justify-between transition-all"
        >
          <div className="flex items-center gap-1.5 mb-1.5">
            <Clock size={12} className={isBlackText ? 'text-orange-600/70' : 'text-[#FF7A45]/75'} />
            <span className={`font-heading text-[14px] leading-none uppercase ${isBlackText ? 'text-slate-600' : 'text-zinc-300'}`}>
              Left
            </span>
          </div>
          <span className={`text-sm font-semibold tracking-tight ${isBlackText ? 'text-slate-700' : 'text-zinc-200'}`}>
            {formatTime(remainingSeconds)}
          </span>
        </div>
      </div>
    </div>
  );
};
