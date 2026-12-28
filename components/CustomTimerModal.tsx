import React, { useState, useEffect } from 'react';
import { Timer } from 'lucide-react';
import { PopupShell, POPUP_BADGE_CLASSES, POPUP_PRIMARY_BTN_CLASSES } from './PopupShell';
import { usePopupSpeech } from '../hooks/usePopupSpeech';

interface CustomTimerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSetTime: (totalSeconds: number) => void;
  initialSeconds: number;
}

export const CustomTimerModal: React.FC<CustomTimerModalProps> = ({ isOpen, onClose, onSetTime, initialSeconds }) => {
  const [minutes, setMinutes] = useState(Math.floor(initialSeconds / 60));
  const [seconds, setSeconds] = useState(initialSeconds % 60);
  usePopupSpeech('Set your custom focus duration.', isOpen, 'custom-timer');

  // Reset local state when modal opens with new props
  useEffect(() => {
    if (isOpen) {
      setMinutes(Math.floor(initialSeconds / 60));
      setSeconds(initialSeconds % 60);
    }
  }, [isOpen, initialSeconds]);

  if (!isOpen) return null;

  const handleSave = () => {
    const total = (minutes * 60) + seconds;
    if (total > 0) {
      onSetTime(total);
    }
    onClose();
  };

  return (
    <PopupShell size="xs" accent="neutral" zIndexClass="z-50" onClose={onClose} showCloseButton>
      <div className="flex items-center gap-2.5 mb-6 pr-8">
        <div className={`w-9 h-9 rounded-xl border flex items-center justify-center ${POPUP_BADGE_CLASSES.neon}`}>
          <Timer size={16} />
        </div>
        <div>
          <h3 className="popup-title font-bold text-sm uppercase tracking-wider">Custom Timer</h3>
          <p className="text-[10px] popup-muted font-mono">Set focus duration</p>
        </div>
      </div>

      <div className="flex items-center justify-center gap-3 mb-7">
        <div className="flex flex-col items-center">
          <label className="text-[10px] popup-muted uppercase font-bold tracking-widest mb-2">Minutes</label>
          <input
            type="number"
            min="0"
            max="999"
            value={minutes || ''}
            onChange={(e) => setMinutes(Math.max(0, parseInt(e.target.value) || 0))}
            placeholder="0"
            className="w-24 h-20 popup-surface rounded-2xl text-center text-3xl font-mono popup-title focus:border-[#FF5B1F] focus:outline-none transition-all"
          />
        </div>
        <span className="text-2xl popup-muted font-mono font-bold mt-6">:</span>
        <div className="flex flex-col items-center">
          <label className="text-[10px] popup-muted uppercase font-bold tracking-widest mb-2">Seconds</label>
          <input
            type="number"
            min="0"
            max="59"
            value={seconds || ''}
            onChange={(e) => setSeconds(Math.max(0, Math.min(59, parseInt(e.target.value) || 0)))}
            placeholder="00"
            className="w-24 h-20 popup-surface rounded-2xl text-center text-3xl font-mono popup-title focus:border-[#FF5B1F] focus:outline-none transition-all"
          />
        </div>
      </div>

      <button
        onClick={handleSave}
        className={`w-full py-3.5 rounded-2xl text-xs font-black tracking-[0.2em] uppercase transition-all active:scale-95 ${POPUP_PRIMARY_BTN_CLASSES.neon}`}
      >
        Set Duration
      </button>
    </PopupShell>
  );
};