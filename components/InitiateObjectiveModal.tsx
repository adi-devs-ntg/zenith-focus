import React, { useEffect, useState } from 'react';
import { Clock, Play, Sparkles, Target, Check } from 'lucide-react';
import { Task, TimerMode } from '../types';
import { PopupShell, POPUP_BADGE_CLASSES, POPUP_PRIMARY_BTN_CLASSES } from './PopupShell';
import { usePopupSpeech } from '../hooks/usePopupSpeech';

interface InitiateObjectiveModalProps {
  isOpen: boolean;
  onClose: () => void;
  objectives: Task[];
  currentMode: TimerMode;
  currentTimeLeft: number;
  defaultFocusTitle?: string | null;
  onSelectObjective: (task: Task) => void;
  onStartDefaultTimer: () => void;
}

const formatClockPreview = (seconds: number): string => {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safeSeconds / 60).toString().padStart(2, '0');
  const secs = (safeSeconds % 60).toString().padStart(2, '0');
  return `${mins}:${secs}`;
};

const getDefaultTimerSummary = (mode: TimerMode, timeLeft: number): string => {
  if (mode === TimerMode.STOPWATCH) return 'Stopwatch • Count up from 00:00';
  if (mode === TimerMode.TIMER) return `Custom Timer • ${formatClockPreview(timeLeft)}`;
  return `Pomodoro • ${formatClockPreview(timeLeft || 25 * 60)}`;
};

export const InitiateObjectiveModal: React.FC<InitiateObjectiveModalProps> = ({
  isOpen,
  onClose,
  objectives,
  currentMode,
  currentTimeLeft,
  defaultFocusTitle,
  onSelectObjective,
  onStartDefaultTimer,
}) => {
  // 'none' starts the default timer; a task ID proceeds to ModeSelectionModal for that objective.
  const [selectedChoice, setSelectedChoice] = useState<string>('none');
  usePopupSpeech('Choose your focus objective or start the default timer.', isOpen, 'initiate-obj');

  useEffect(() => {
    if (!isOpen) return;
    setSelectedChoice('none');
  }, [isOpen]);

  const handleConfirm = () => {
    if (selectedChoice === 'none') {
      onStartDefaultTimer();
      return;
    }

    const chosenTask = objectives.find(task => task.id === selectedChoice);
    if (chosenTask) {
      onSelectObjective(chosenTask);
    } else {
      onStartDefaultTimer();
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleConfirm();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  if (!isOpen) return null;

  const selectedObjective = objectives.find(task => task.id === selectedChoice);
  const timerSummary = getDefaultTimerSummary(currentMode, currentTimeLeft);

  return (
    <PopupShell
      size="md"
      accent="neon"
      zIndexClass="z-[100000]"
      onClose={onClose}
      showCloseButton
      className="p-0 font-sans select-none"
    >
      {/* Header */}
      <div className="p-5 sm:p-6 border-b border-white/10 pr-14 shrink-0">
        <div className="flex items-center gap-2.5 mb-2">
          <div className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${POPUP_BADGE_CLASSES.neon}`}>
            <Target size={16} />
          </div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#FF7A45]">
            Focus Initiation
          </span>
        </div>
        <h3 className="popup-title font-bold text-lg tracking-tight">
          Pick an objective
        </h3>
      </div>

      {/* Body */}
      <div className="p-5 sm:p-6 flex flex-col gap-3 flex-1 min-h-0 max-h-[60vh] overflow-y-auto custom-scrollbar">
        {/* Default Timer Option (No Objective) */}
        <button
          type="button"
          onClick={() => setSelectedChoice('none')}
          onDoubleClick={onStartDefaultTimer}
          aria-pressed={selectedChoice === 'none'}
          className={`w-full p-3.5 rounded-2xl border text-left transition-all duration-150 cursor-pointer flex items-center justify-between gap-3 ${
            selectedChoice === 'none'
              ? 'border-[#FF5B1F] bg-[#FF5B1F]/10 ring-1 ring-[#FF5B1F] shadow-[0_0_20px_rgba(255,91,31,0.16)]'
              : 'popup-surface popup-surface-hover'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                selectedChoice === 'none'
                  ? 'bg-[#FF5B1F]/20 text-[#FF7A45] border-[#FF5B1F]/35'
                  : 'popup-surface popup-muted'
              }`}
            >
              <Sparkles size={16} />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold uppercase tracking-wider popup-title flex items-center gap-2 flex-wrap">
                <span>No Objective (Default Timer)</span>
                {defaultFocusTitle && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-[#FF5B1F]/15 text-[#FF7A45] border border-[#FF5B1F]/30 normal-case">
                    Plan: {defaultFocusTitle}
                  </span>
                )}
              </div>
              <div className="text-[11px] font-mono popup-muted mt-0.5 truncate">
                {timerSummary}
              </div>
            </div>
          </div>

          <div
            className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
              selectedChoice === 'none'
                ? 'border-[#FF5B1F] bg-[#FF5B1F] text-white'
                : 'border-zinc-500/60'
            }`}
          >
            {selectedChoice === 'none' && <Check size={10} strokeWidth={3} />}
          </div>
        </button>

        {/* Active Objectives Divider */}
        <div className="flex items-center gap-2 pt-1">
          <span className="text-[10px] font-mono uppercase tracking-widest popup-muted font-semibold">
            Active Objectives ({objectives.length})
          </span>
          <div className="flex-1 h-px bg-white/10" />
        </div>

        {objectives.length > 0 ? (
          <div className="flex flex-col gap-2">
            {objectives.map(task => {
              const isSelected = selectedChoice === task.id;
              const durationMins = task.defaultDuration || 45;
              return (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => setSelectedChoice(task.id)}
                  onDoubleClick={() => onSelectObjective(task)}
                  aria-pressed={isSelected}
                  className={`w-full p-3.5 rounded-2xl border text-left transition-all duration-150 cursor-pointer flex items-center justify-between gap-3 ${
                    isSelected
                      ? 'border-[#FF5B1F] bg-[#FF5B1F]/10 ring-1 ring-[#FF5B1F] shadow-[0_0_20px_rgba(255,91,31,0.16)]'
                      : 'popup-surface popup-surface-hover'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                        isSelected
                          ? 'bg-[#FF5B1F]/20 text-[#FF7A45] border-[#FF5B1F]/35'
                          : 'popup-surface popup-muted'
                      }`}
                    >
                      <Target size={16} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold popup-title truncate">
                        {task.title}
                      </div>
                      <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full border font-medium uppercase ${
                            task.priority === 'high'
                              ? 'bg-rose-500/10 border-rose-500/25 text-rose-400'
                              : task.priority === 'medium'
                                ? 'bg-[#FF5B1F]/12 border-[#FF5B1F]/30 text-[#FF7A45]'
                                : 'popup-surface popup-muted'
                          }`}
                        >
                          {task.priority || 'medium'}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full border popup-surface popup-muted font-mono">
                          {durationMins}m
                        </span>
                        {task.scheduledTime && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full border popup-surface popup-muted font-mono flex items-center gap-1">
                            <Clock size={10} />
                            {task.scheduledTime}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div
                    className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                      isSelected
                        ? 'border-[#FF5B1F] bg-[#FF5B1F] text-white'
                        : 'border-zinc-500/60'
                    }`}
                  >
                    {isSelected && <Check size={10} strokeWidth={3} />}
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="p-4 rounded-2xl border border-dashed border-white/15 text-center">
            <p className="text-xs popup-muted">
              No active objectives.
            </p>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="p-5 sm:p-6 border-t border-white/10 flex items-center justify-between gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2.5 text-xs font-semibold popup-muted popup-surface popup-surface-hover rounded-2xl transition-colors cursor-pointer"
        >
          Cancel
        </button>

        <div className="flex items-center gap-2">
          {selectedObjective && (
            <button
              type="button"
              onClick={onStartDefaultTimer}
              className="px-4 py-2.5 text-xs font-semibold popup-surface popup-surface-hover rounded-2xl transition-colors cursor-pointer"
            >
              No Objective
            </button>
          )}
          <button
            type="button"
            onClick={handleConfirm}
            className={`py-2.5 px-5 rounded-2xl font-black text-xs tracking-wider uppercase transition-all flex items-center gap-2 cursor-pointer active:scale-[0.98] ${POPUP_PRIMARY_BTN_CLASSES.neon}`}
          >
            <Play size={13} fill="currentColor" />
            <span>{selectedObjective ? 'Continue' : 'Start Default Timer'}</span>
          </button>
        </div>
      </div>
    </PopupShell>
  );
};
