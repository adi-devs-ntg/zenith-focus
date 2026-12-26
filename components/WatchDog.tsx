import React from 'react';
import { ShieldCheck, ShieldAlert, Cpu, Radio } from 'lucide-react';

interface WatchDogProps {
  isActive: boolean;
  violations: number;
  threat: string | null;
  isBlackText?: boolean;
}

export const WatchDog: React.FC<WatchDogProps> = ({ isActive, violations, threat, isBlackText }) => {
  return (
    <div className="w-full flex flex-col gap-3 font-sans select-none">
      {/* STATUS OVERVIEW CARD (ZEINCY MINDSET GUARD STYLE) */}
      <div className={`p-4 rounded-2xl border transition-all ${
        threat
          ? 'bg-rose-500/10 border-rose-500/30'
          : isBlackText
            ? 'bg-white/20 border-white/50 shadow-xs'
            : 'bg-white/[0.02] border-white/[0.06] shadow-sm'
      }`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {threat ? (
              <ShieldAlert size={16} className="text-rose-400 animate-pulse" />
            ) : (
              <ShieldCheck size={16} className={isActive ? (isBlackText ? 'text-[#4d7c0f]' : 'text-[#a3e635]') : 'text-zinc-500'} />
            )}
            <div>
              <h4 className={`text-[10px] font-bold uppercase tracking-wider ${isBlackText ? 'text-slate-900' : 'text-zinc-300'}`}>
                Active Protocol
              </h4>
              <p className={`text-[11px] ${isBlackText ? 'text-slate-700 font-medium' : 'text-zinc-400'} mt-0.5`}>
                {threat
                  ? 'Active distraction intercepted'
                  : isActive
                    ? 'Monitoring focus environment'
                    : 'System standing by for session'}
              </p>
            </div>
          </div>

          <span className={`text-[10px] px-2.5 py-1 rounded-full font-medium border shrink-0 ${
            threat
              ? 'bg-rose-500/20 text-rose-300 border-rose-500/40 animate-pulse'
              : isActive
                ? isBlackText
                  ? 'bg-[#a3e635]/20 text-[#3f6212] border-[#65a30d]/40 font-bold'
                  : 'bg-[#a3e635]/10 text-[#a3e635] border-[#a3e635]/20'
                : isBlackText
                  ? 'bg-black/[0.04] text-slate-700 border-black/[0.06]'
                  : 'bg-white/[0.05] text-zinc-400 border-white/10'
          }`}>
            {threat ? 'INTERCEPTED' : isActive ? 'ARMED' : 'STANDBY'}
          </span>
        </div>
      </div>

      {/* METRICS ROW */}
      <div className="grid grid-cols-2 gap-2.5">
        {/* SYSTEM HOOKS */}
        <div className={`p-3 rounded-2xl border flex flex-col justify-between ${
          isBlackText
            ? 'bg-white/20 border-white/50 shadow-xs'
            : 'bg-black/20 border-white/[0.05]'
        }`}>
          <div className="flex items-center gap-1.5 mb-1.5">
            <Cpu size={12} className={isBlackText ? 'text-slate-600' : 'text-zinc-500'} />
            <span className={`text-[10px] font-bold uppercase tracking-wider ${isBlackText ? 'text-slate-700' : 'text-zinc-400'}`}>
              System Hooks
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className={`w-1.5 h-1.5 rounded-full ${isActive ? (isBlackText ? 'bg-[#a3e635]' : 'bg-[#a3e635] animate-pulse') : 'bg-zinc-600'}`} />
            <span className={`text-xs font-semibold font-mono ${isActive ? (isBlackText ? 'text-[#3f6212] font-bold' : 'text-[#a3e635]') : (isBlackText ? 'text-slate-600' : 'text-zinc-500')}`}>
              {isActive ? 'CONNECTED' : 'OFFLINE'}
            </span>
          </div>
        </div>

        {/* THREAT RESPONSE */}
        <div className={`p-3 rounded-2xl border flex flex-col justify-between ${
          threat
            ? 'bg-rose-500/10 border-rose-500/30'
            : isBlackText
              ? 'bg-white/20 border-white/50 shadow-xs'
              : 'bg-black/20 border-white/[0.05]'
        }`}>
          <div className="flex items-center gap-1.5 mb-1.5">
            <Radio size={12} className={threat ? 'text-rose-400' : isBlackText ? 'text-slate-600' : 'text-zinc-500'} />
            <span className={`text-[10px] font-bold uppercase tracking-wider ${threat ? 'text-rose-300' : isBlackText ? 'text-slate-700' : 'text-zinc-400'}`}>
              Response
            </span>
          </div>
          <span className={`text-xs font-semibold font-mono ${
            threat
              ? 'text-rose-300 font-bold animate-pulse'
              : isBlackText
                ? 'text-slate-700 font-bold'
                : 'text-zinc-400'
          }`}>
            {threat ? 'DEFENDING' : 'WATCHING'}
          </span>
        </div>
      </div>
    </div>
  );
};
