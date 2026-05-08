import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';

interface CustomTimerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSetTime: (totalSeconds: number) => void;
  initialSeconds: number;
}

export const CustomTimerModal: React.FC<CustomTimerModalProps> = ({ isOpen, onClose, onSetTime, initialSeconds }) => {
  const [minutes, setMinutes] = useState(Math.floor(initialSeconds / 60));
  const [seconds, setSeconds] = useState(initialSeconds % 60);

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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-[fadeIn_0.2s_ease-out]">
      <div className="bg-[#0a0a0a] border border-[#1a1a1a] rounded-3xl w-full max-w-xs p-6 shadow-[0_0_50px_rgba(0,0,0,0.8)] transform scale-100 animate-[scaleIn_0.2s_ease-out]">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-white font-bold text-lg tracking-tight">Set Custom Timer</h3>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full bg-white/5 text-gray-400 hover:text-white hover:bg-white/10 transition-all"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex items-center justify-center gap-3 mb-8">
          <div className="flex flex-col items-center">
            <label className="text-[10px] text-gray-500 uppercase font-bold tracking-widest mb-2">Minutes</label>
            <input
              type="number"
              min="0"
              max="999"
              value={minutes || ''}
              onChange={(e) => setMinutes(Math.max(0, parseInt(e.target.value) || 0))}
              placeholder="0"
              className="w-24 h-24 bg-black border border-white/20 rounded-2xl text-center text-4xl font-mono text-white focus:border-white focus:ring-1 focus:ring-white focus:outline-none transition-all placeholder-gray-800"
            />
          </div>
          <span className="text-2xl text-gray-600 font-mono font-bold mt-6">:</span>
          <div className="flex flex-col items-center">
            <label className="text-[10px] text-gray-500 uppercase font-bold tracking-widest mb-2">Seconds</label>
            <input
              type="number"
              min="0"
              max="59"
              value={seconds || ''}
              onChange={(e) => setSeconds(Math.max(0, Math.min(59, parseInt(e.target.value) || 0)))}
              placeholder="00"
              className="w-24 h-24 bg-black border border-white/20 rounded-2xl text-center text-4xl font-mono text-white focus:border-white focus:ring-1 focus:ring-white focus:outline-none transition-all placeholder-gray-800"
            />
          </div>
        </div>

        <button
          onClick={handleSave}
          className="w-full py-5 bg-white text-black font-black text-xs tracking-[0.3em] uppercase rounded-xl hover:bg-gray-200 transform active:scale-95 transition-all shadow-[0_0_20px_-5px_rgba(255,255,255,0.4)]"
        >
          Set Duration
        </button>
      </div>
    </div>
  );
};