import React, { useState } from 'react';
import { Target, TrendingUp, CheckCircle } from 'lucide-react';
import { PopupShell, POPUP_BADGE_CLASSES, POPUP_PRIMARY_BTN_CLASSES } from './PopupShell';
import { usePopupSpeech } from '../hooks/usePopupSpeech';

interface OnboardingModalProps {
  onComplete: (goal: number, autoIncrement: boolean) => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({ onComplete }) => {
  const [step, setStep] = useState(1);
  const [goalType, setGoalType] = useState<'30m' | '1h' | 'custom'>('1h');
  const [customMinutes, setCustomMinutes] = useState(90);
  const [autoIncrement, setAutoIncrement] = useState(false);
  usePopupSpeech('Set your daily focus goal.', true, 'onboarding-modal');

  const handleNext = () => {
    if (step === 1) {
      setStep(2);
    } else {
      let finalGoalSeconds = 60 * 60;
      if (goalType === '30m') finalGoalSeconds = 30 * 60;
      if (goalType === 'custom') finalGoalSeconds = customMinutes * 60;
      
      onComplete(finalGoalSeconds, autoIncrement);
    }
  };

  return (
    <PopupShell size="md" accent="neon" zIndexClass="z-50" closeOnBackdrop={false}>
      {step === 1 ? (
        <div className="animate-[slideIn_0.3s_ease-out]">
          <div className="flex justify-center mb-5">
            <div className={`w-14 h-14 rounded-2xl border flex items-center justify-center ${POPUP_BADGE_CLASSES.neon}`}>
              <Target size={26} />
            </div>
          </div>
          <h2 className="text-xl font-black popup-title text-center mb-1 uppercase tracking-tight">Daily Focus Goal</h2>
          <p className="popup-muted text-center text-xs font-mono mb-6">
            Choose your daily deep-work target.
          </p>

          <div className="space-y-2.5 mb-6">
            <button
              onClick={() => setGoalType('30m')}
              className={`w-full p-3.5 rounded-2xl border flex items-center justify-between transition-all ${goalType === '30m' ? 'bg-[#a3e635]/10 border-[#a3e635] popup-title' : 'popup-surface popup-muted'}`}
            >
              <span className="font-bold text-xs uppercase tracking-wider">30 Minutes</span>
              {goalType === '30m' && <CheckCircle size={16} className="text-neon" />}
            </button>

            <button
              onClick={() => setGoalType('1h')}
              className={`w-full p-3.5 rounded-2xl border flex items-center justify-between transition-all ${goalType === '1h' ? 'bg-[#a3e635]/10 border-[#a3e635] popup-title' : 'popup-surface popup-muted'}`}
            >
              <span className="font-bold text-xs uppercase tracking-wider">1 Hour</span>
              {goalType === '1h' && <CheckCircle size={16} className="text-neon" />}
            </button>

            <div className={`w-full p-3.5 rounded-2xl border transition-all ${goalType === 'custom' ? 'bg-[#a3e635]/10 border-[#a3e635]' : 'popup-surface'}`}>
              <button
                onClick={() => setGoalType('custom')}
                className="flex items-center justify-between w-full text-left"
              >
                <span className={`font-bold text-xs uppercase tracking-wider ${goalType === 'custom' ? 'popup-title' : 'popup-muted'}`}>Custom Duration</span>
                {goalType === 'custom' && <CheckCircle size={16} className="text-neon" />}
              </button>
              {goalType === 'custom' && (
                <div className="mt-3 flex items-center gap-2">
                  <input
                    type="range"
                    min="10"
                    max="300"
                    step="5"
                    value={customMinutes}
                    onChange={(e) => setCustomMinutes(parseInt(e.target.value))}
                    className="w-full accent-[#a3e635] h-2 rounded-lg cursor-pointer"
                  />
                  <span className="text-neon font-mono font-bold text-xs w-14 text-right">{customMinutes}m</span>
                </div>
              )}
            </div>
          </div>

          <button onClick={handleNext} className={`w-full py-3.5 rounded-2xl text-xs font-black uppercase tracking-[0.18em] transition-all ${POPUP_PRIMARY_BTN_CLASSES.neon}`}>
            Continue
          </button>
        </div>
      ) : (
        <div className="animate-[slideIn_0.3s_ease-out]">
          <div className="flex justify-center mb-5">
            <div className={`w-14 h-14 rounded-2xl border flex items-center justify-center ${POPUP_BADGE_CLASSES.neon}`}>
              <TrendingUp size={26} />
            </div>
          </div>
          <h2 className="text-xl font-black popup-title text-center mb-1 uppercase tracking-tight">The 1% Rule</h2>
          <p className="popup-muted text-center text-xs font-mono mb-6">
            Auto-increase your goal by 1% on successful days?
          </p>

          <div className="space-y-2.5">
            <button
              onClick={() => { setAutoIncrement(true); setTimeout(() => onComplete(goalType === '1h' ? 3600 : goalType === '30m' ? 1800 : customMinutes * 60, true), 100); }}
              className={`w-full py-3.5 rounded-2xl text-xs font-black uppercase tracking-[0.16em] transition-all ${POPUP_PRIMARY_BTN_CLASSES.neon}`}
            >
              Enable 1% Growth
            </button>
            <button
              onClick={() => { setAutoIncrement(false); setTimeout(() => onComplete(goalType === '1h' ? 3600 : goalType === '30m' ? 1800 : customMinutes * 60, false), 100); }}
              className="w-full py-3.5 rounded-2xl popup-surface popup-surface-hover text-xs font-bold uppercase tracking-[0.14em] transition-colors"
            >
              Keep Manual
            </button>
          </div>
        </div>
      )}
    </PopupShell>
  );
};