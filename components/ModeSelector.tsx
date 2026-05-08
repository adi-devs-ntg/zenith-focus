import React from 'react';
import { TimerMode } from '../types';
import { Timer, Watch, Hourglass } from 'lucide-react';

interface ModeSelectorProps {
  currentMode: TimerMode;
  onModeChange: (mode: TimerMode) => void;
  disabled: boolean;
}

export const ModeSelector: React.FC<ModeSelectorProps> = ({ currentMode, onModeChange, disabled }) => {
  
  const modes = [
    { id: TimerMode.POMODORO, label: 'Focus', icon: Timer },
    { id: TimerMode.TIMER, label: 'Timer', icon: Hourglass },
    { id: TimerMode.STOPWATCH, label: 'Watch', icon: Watch },
  ];

  return (
    <div className="bg-surface-900 p-1.5 rounded-2xl flex items-center justify-between w-full max-w-sm mx-auto mb-6 border border-surface-800">
      {modes.map((mode) => {
        const isActive = currentMode === mode.id;
        return (
          <button
            key={mode.id}
            onClick={() => !disabled && onModeChange(mode.id)}
            disabled={disabled}
            className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-xs font-bold uppercase tracking-wider transition-all duration-300 ${
              isActive 
                ? 'bg-surface-800 text-white shadow-md' 
                : 'text-gray-500 hover:text-gray-300'
            } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            <mode.icon size={14} className={isActive ? 'text-neon' : ''} />
            {mode.label}
          </button>
        );
      })}
    </div>
  );
};
