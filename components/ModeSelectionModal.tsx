import React, { useEffect, useState } from 'react';
import { Timer, X, Play, Minus, Plus, SlidersHorizontal, Zap, Sparkles, Check, Clock } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { TimerMode } from '../types';
import { PopupShell, POPUP_PRIMARY_BTN_CLASSES } from './PopupShell';
import { usePopupSpeech } from '../hooks/usePopupSpeech';

export type EngagementType = 'pomodoro' | 'custom_interval' | 'stretch';

export interface ModeConfirmOptions {
  engagementType: EngagementType;
  workMinutes: number;
  breakMinutes: number;
  totalTargetMinutes: number;
}

interface ModeSelectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (
    mode: TimerMode,
    customDuration?: number,
    options?: ModeConfirmOptions
  ) => void;
  taskTitle: string;
  defaultDuration: number; // In minutes, e.g. 110
}

export const ModeSelectionModal: React.FC<ModeSelectionModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  taskTitle,
  defaultDuration,
}) => {
  const [engagementType, setEngagementType] = useState<EngagementType>('pomodoro');
  
  // Custom Interval settings
  const [customWorkMinutes, setCustomWorkMinutes] = useState<number>(45);
  const [customBreakMinutes, setCustomBreakMinutes] = useState<number>(5);

  // Stretch settings (defaults to full task duration)
  const [stretchMinutes, setStretchMinutes] = useState<number>(defaultDuration || 45);
  usePopupSpeech(`Select your focus mode for ${taskTitle || 'this session'}.`, isOpen, taskTitle);

  useEffect(() => {
    if (isOpen) {
      setStretchMinutes(defaultDuration || 45);
    }
  }, [isOpen, defaultDuration]);

  if (!isOpen) return null;

  // Compute breakdown for Pomodoro (25m / 5m)
  const getPomodoroSummary = () => {
    const total = defaultDuration || 25;
    const full = Math.floor(total / 25);
    const rem = total % 25;
    if (full === 0) return `1 Block of ${rem}m • 5m Rest`;
    if (rem === 0) return `${full} × 25m Cycles • 5m Rest`;
    return `${full} × 25m + ${rem}m wrap-up • 5m Rest`;
  };

  // Compute breakdown for Custom Interval
  const getCustomIntervalSummary = () => {
    const total = defaultDuration || customWorkMinutes;
    const work = Math.max(1, customWorkMinutes);
    const full = Math.floor(total / work);
    const rem = total % work;
    if (full === 0) return `1 Block of ${rem}m • ${customBreakMinutes}m Rest`;
    if (rem === 0) return `${full} × ${work}m Blocks • ${customBreakMinutes}m Rest`;
    return `${full} × ${work}m + ${rem}m wrap-up • ${customBreakMinutes}m Rest`;
  };

  const handleLaunch = () => {
    if (engagementType === 'pomodoro') {
      onConfirm(TimerMode.POMODORO, undefined, {
        engagementType: 'pomodoro',
        workMinutes: 25,
        breakMinutes: 5,
        totalTargetMinutes: defaultDuration || 25,
      });
    } else if (engagementType === 'custom_interval') {
      onConfirm(TimerMode.POMODORO, undefined, {
        engagementType: 'custom_interval',
        workMinutes: customWorkMinutes,
        breakMinutes: customBreakMinutes,
        totalTargetMinutes: defaultDuration || customWorkMinutes,
      });
    } else {
      // Stretch mode (unbroken continuous focus)
      const durationSeconds = stretchMinutes * 60;
      onConfirm(TimerMode.TIMER, durationSeconds, {
        engagementType: 'stretch',
        workMinutes: stretchMinutes,
        breakMinutes: 0,
        totalTargetMinutes: stretchMinutes,
      });
    }
  };

  return (
    <PopupShell size="md" accent="neon" zIndexClass="z-[100000]" onClose={onClose} showCloseButton className="p-0 font-sans select-none">
        {/* Modal Header */}
        <div className="p-5 sm:p-6 border-b border-white/10 flex justify-between items-start pr-14 shrink-0">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-[#FF5B1F]/15 text-[#FF7A45] border border-[#FF5B1F]/35">
                <span className="w-1.5 h-1.5 rounded-full bg-[#FF5B1F] animate-pulse" />
                Objective Protocol
              </span>
              <span className="text-[11px] font-mono popup-muted popup-surface px-2 py-0.5 rounded">
                {defaultDuration}m Target
              </span>
            </div>
            <h3 className="popup-title font-bold text-lg tracking-tight uppercase truncate">
              {taskTitle}
            </h3>
            <p className="text-[11px] popup-muted mt-0.5">
              Choose your execution mode.
            </p>
          </div>
        </div>

        {/* 3 Protocol Option Cards */}
        <div className="p-5 sm:p-6 flex flex-col gap-3 flex-1 min-h-0 max-h-[68vh] overflow-y-auto custom-scrollbar">
          {/* OPTION 1: POMODORO PROTOCOL (25m / 5m) */}
          <div
            onClick={() => setEngagementType('pomodoro')}
            className={`p-3.5 rounded-2xl border text-left transition-all duration-150 cursor-pointer flex flex-col gap-2 relative ${
              engagementType === 'pomodoro'
                ? 'border-[#FF5B1F] bg-[#FF5B1F]/10 ring-1 ring-[#FF5B1F] shadow-[0_0_20px_rgba(255,91,31,0.16)]'
                : 'border-white/10 bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.05]'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                  engagementType === 'pomodoro'
                    ? 'bg-[#FF5B1F]/20 text-[#FF7A45] border border-[#FF5B1F]/35'
                    : 'bg-white/5 text-zinc-400 border border-white/10'
                }`}>
                  <Timer size={18} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-white">
                      Pomodoro Protocol
                    </span>
                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[#FF5B1F]/20 text-[#FF7A45] border border-[#FF5B1F]/35 font-semibold">
                      25m / 5m
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    Structured 25 min work + 5 min rest cycles
                  </p>
                </div>
              </div>

              <div className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                engagementType === 'pomodoro'
                  ? 'border-[#FF5B1F] bg-[#FF5B1F] text-white'
                  : 'border-zinc-600'
              }`}>
                {engagementType === 'pomodoro' && <Check size={10} strokeWidth={3} />}
              </div>
            </div>

            {/* Cycle Projection */}
            <div className="flex items-center gap-2 pt-1 border-t border-white/5 text-[10px] font-mono text-zinc-400">
              <Clock size={11} className="text-[#FF7A45] shrink-0" />
              <span className="truncate">{getPomodoroSummary()}</span>
            </div>
          </div>

          {/* OPTION 2: CUSTOM INTERVAL BLOCKS (e.g. 45m work + 5m rest) */}
          <div
            onClick={() => setEngagementType('custom_interval')}
            className={`p-3.5 rounded-2xl border text-left transition-all duration-150 cursor-pointer flex flex-col gap-2 relative ${
              engagementType === 'custom_interval'
                ? 'border-cyan-400 bg-cyan-500/10 ring-1 ring-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.14)]'
                : 'border-white/10 bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.05]'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                  engagementType === 'custom_interval'
                    ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-400/30'
                    : 'bg-white/5 text-zinc-400 border border-white/10'
                }`}>
                  <SlidersHorizontal size={18} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-white">
                      Custom Interval Blocks
                    </span>
                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 font-semibold">
                      {customWorkMinutes}m / {customBreakMinutes}m
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    Custom focus chunks with scheduled breaks
                  </p>
                </div>
              </div>

              <div className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                engagementType === 'custom_interval'
                  ? 'border-cyan-400 bg-cyan-400 text-black'
                  : 'border-zinc-600'
              }`}>
                {engagementType === 'custom_interval' && <Check size={10} strokeWidth={3} />}
              </div>
            </div>

            {/* Expanded Controls when Custom Interval selected */}
            <AnimatePresence>
              {engagementType === 'custom_interval' && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  onClick={(e) => e.stopPropagation()}
                  className="pt-2 border-t border-cyan-500/20 flex flex-col gap-3 overflow-hidden"
                >
                  {/* Work Duration Controller */}
                  <div className="flex flex-col gap-1.5 bg-black/40 p-2.5 rounded-xl border border-white/5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-zinc-300 font-semibold">Focus Block Duration:</span>
                      <span className="font-mono text-cyan-300 font-bold">{customWorkMinutes} Min</span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {[25, 35, 45, 60].map((presetMins) => (
                          <button
                            key={presetMins}
                            type="button"
                            onClick={() => setCustomWorkMinutes(presetMins)}
                            className={`px-2 py-1 rounded-lg text-[10px] font-mono font-semibold border transition-all cursor-pointer ${
                              customWorkMinutes === presetMins
                                ? 'bg-cyan-500/30 border-cyan-400 text-cyan-200'
                                : 'bg-white/5 border-white/10 text-zinc-400 hover:text-white'
                            }`}
                          >
                            {presetMins}m
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setCustomWorkMinutes(Math.max(5, customWorkMinutes - 5))}
                          className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300 flex items-center justify-center border border-white/10 cursor-pointer"
                        >
                          <Minus size={12} />
                        </button>
                        <span className="w-9 text-center font-mono font-bold text-xs">{customWorkMinutes}m</span>
                        <button
                          type="button"
                          onClick={() => setCustomWorkMinutes(Math.min(180, customWorkMinutes + 5))}
                          className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300 flex items-center justify-center border border-white/10 cursor-pointer"
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Break Duration Controller */}
                  <div className="flex flex-col gap-1.5 bg-black/40 p-2.5 rounded-xl border border-white/5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-zinc-300 font-semibold">Break Rest Duration:</span>
                      <span className="font-mono text-amber-300 font-bold">{customBreakMinutes} Min</span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {[3, 5, 10, 15].map((presetBreak) => (
                          <button
                            key={presetBreak}
                            type="button"
                            onClick={() => setCustomBreakMinutes(presetBreak)}
                            className={`px-2 py-1 rounded-lg text-[10px] font-mono font-semibold border transition-all cursor-pointer ${
                              customBreakMinutes === presetBreak
                                ? 'bg-amber-500/30 border-amber-400 text-amber-200'
                                : 'bg-white/5 border-white/10 text-zinc-400 hover:text-white'
                            }`}
                          >
                            {presetBreak}m
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setCustomBreakMinutes(Math.max(1, customBreakMinutes - 1))}
                          className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300 flex items-center justify-center border border-white/10 cursor-pointer"
                        >
                          <Minus size={12} />
                        </button>
                        <span className="w-9 text-center font-mono font-bold text-xs">{customBreakMinutes}m</span>
                        <button
                          type="button"
                          onClick={() => setCustomBreakMinutes(Math.min(30, customBreakMinutes + 1))}
                          className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300 flex items-center justify-center border border-white/10 cursor-pointer"
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Cycle Projection */}
                  <div className="flex items-center gap-2 text-[10px] font-mono text-cyan-300/80">
                    <Clock size={11} className="text-cyan-400 shrink-0" />
                    <span className="truncate">{getCustomIntervalSummary()}</span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* OPTION 3: STRETCH BLOCK (Unbroken Continuous Deep Work) */}
          <div
            onClick={() => setEngagementType('stretch')}
            className={`p-3.5 rounded-2xl border text-left transition-all duration-150 cursor-pointer flex flex-col gap-2 relative ${
              engagementType === 'stretch'
                ? 'border-indigo-400 bg-indigo-500/10 ring-1 ring-indigo-400 shadow-[0_0_20px_rgba(129,140,248,0.14)]'
                : 'border-white/10 bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.05]'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                  engagementType === 'stretch'
                    ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-400/30'
                    : 'bg-white/5 text-zinc-400 border border-white/10'
                }`}>
                  <Zap size={18} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-white">
                      Stretch Protocol
                    </span>
                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-semibold">
                      Continuous
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    Unbroken single session with zero scheduled breaks
                  </p>
                </div>
              </div>

              <div className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                engagementType === 'stretch'
                  ? 'border-indigo-400 bg-indigo-400 text-black'
                  : 'border-zinc-600'
              }`}>
                {engagementType === 'stretch' && <Check size={10} strokeWidth={3} />}
              </div>
            </div>

            {/* Expanded Controls when Stretch selected */}
            <AnimatePresence>
              {engagementType === 'stretch' && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  onClick={(e) => e.stopPropagation()}
                  className="pt-2 border-t border-indigo-500/20 flex flex-col gap-2.5 overflow-hidden"
                >
                  <div className="flex flex-col gap-1.5 bg-black/40 p-2.5 rounded-xl border border-white/5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-zinc-300 font-semibold">Total Stretch Duration:</span>
                      <span className="font-mono text-indigo-300 font-bold">{stretchMinutes} Min</span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {defaultDuration && (
                          <button
                            type="button"
                            onClick={() => setStretchMinutes(defaultDuration)}
                            className={`px-2 py-1 rounded-lg text-[10px] font-mono font-semibold border transition-all cursor-pointer ${
                              stretchMinutes === defaultDuration
                                ? 'bg-indigo-500/30 border-indigo-400 text-indigo-200'
                                : 'bg-white/5 border-white/10 text-zinc-400 hover:text-white'
                            }`}
                          >
                            Full {defaultDuration}m
                          </button>
                        )}
                        {[60, 90, 120].filter(m => m !== defaultDuration).slice(0, 2).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setStretchMinutes(m)}
                            className={`px-2 py-1 rounded-lg text-[10px] font-mono font-semibold border transition-all cursor-pointer ${
                              stretchMinutes === m
                                ? 'bg-indigo-500/30 border-indigo-400 text-indigo-200'
                                : 'bg-white/5 border-white/10 text-zinc-400 hover:text-white'
                            }`}
                          >
                            {m}m
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setStretchMinutes(Math.max(10, stretchMinutes - 5))}
                          className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300 flex items-center justify-center border border-white/10 cursor-pointer"
                        >
                          <Minus size={12} />
                        </button>
                        <span className="w-10 text-center font-mono font-bold text-xs">{stretchMinutes}m</span>
                        <button
                          type="button"
                          onClick={() => setStretchMinutes(stretchMinutes + 5)}
                          className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300 flex items-center justify-center border border-white/10 cursor-pointer"
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-[10px] font-mono text-indigo-300/80">
                    <Sparkles size={11} className="text-indigo-400 shrink-0" />
                    <span>Complete the whole {stretchMinutes}m in a single deep focus block without pauses</span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-5 sm:p-6 border-t border-white/10 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-xs font-semibold popup-muted popup-surface popup-surface-hover rounded-2xl transition-colors cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleLaunch}
            className={`py-3 px-6 rounded-2xl font-black text-xs tracking-wider uppercase transition-all flex items-center gap-2 cursor-pointer active:scale-[0.98] ${POPUP_PRIMARY_BTN_CLASSES.neon}`}
          >
            <Play size={13} fill="currentColor" />
            <span>Initiate Focus</span>
          </button>
        </div>
    </PopupShell>
  );
};
