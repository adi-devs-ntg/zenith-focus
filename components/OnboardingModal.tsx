import React, { useState } from 'react';
import { Target, TrendingUp, CheckCircle } from 'lucide-react';

interface OnboardingModalProps {
  onComplete: (goal: number, autoIncrement: boolean) => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({ onComplete }) => {
  const [step, setStep] = useState(1);
  const [goalType, setGoalType] = useState<'30m' | '1h' | 'custom'>('1h');
  const [customMinutes, setCustomMinutes] = useState(90);
  const [autoIncrement, setAutoIncrement] = useState(false);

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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/90 backdrop-blur-xl animate-[fadeIn_0.5s_ease-out]">
      <div className="w-full max-w-md bg-surface-900 border border-surface-800 rounded-3xl p-8 shadow-2xl relative overflow-hidden">
        {/* Background decorative elements */}
        <div className="absolute top-0 right-0 w-32 h-32 bg-neon/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none" />
        
        {step === 1 ? (
          <div className="animate-[slideIn_0.3s_ease-out]">
            <div className="flex justify-center mb-6">
               <div className="w-16 h-16 rounded-full bg-surface-800 flex items-center justify-center border border-surface-700">
                  <Target size={32} className="text-neon" />
               </div>
            </div>
            <h2 className="text-2xl font-bold text-white text-center mb-2">Daily Focus Goal</h2>
            <p className="text-gray-400 text-center text-sm mb-8">
              To start, how much time are you willing to dedicate to deep work today?
            </p>

            <div className="space-y-3 mb-8">
              <button 
                onClick={() => setGoalType('30m')}
                className={`w-full p-4 rounded-xl border flex items-center justify-between transition-all ${goalType === '30m' ? 'bg-neon/10 border-neon text-white' : 'bg-surface-950 border-surface-800 text-gray-400 hover:border-gray-600'}`}
              >
                <span className="font-medium">30 Minutes</span>
                {goalType === '30m' && <CheckCircle size={18} className="text-neon" />}
              </button>
              
              <button 
                onClick={() => setGoalType('1h')}
                className={`w-full p-4 rounded-xl border flex items-center justify-between transition-all ${goalType === '1h' ? 'bg-neon/10 border-neon text-white' : 'bg-surface-950 border-surface-800 text-gray-400 hover:border-gray-600'}`}
              >
                <span className="font-medium">1 Hour</span>
                {goalType === '1h' && <CheckCircle size={18} className="text-neon" />}
              </button>

              <div className={`w-full p-4 rounded-xl border transition-all ${goalType === 'custom' ? 'bg-neon/10 border-neon' : 'bg-surface-950 border-surface-800'}`}>
                 <button 
                  onClick={() => setGoalType('custom')}
                  className="flex items-center justify-between w-full text-left"
                 >
                    <span className={`font-medium ${goalType === 'custom' ? 'text-white' : 'text-gray-400'}`}>Custom Duration</span>
                    {goalType === 'custom' && <CheckCircle size={18} className="text-neon" />}
                 </button>
                 {goalType === 'custom' && (
                   <div className="mt-4 flex items-center gap-2">
                      <input 
                        type="range" 
                        min="10" 
                        max="300" 
                        step="5"
                        value={customMinutes}
                        onChange={(e) => setCustomMinutes(parseInt(e.target.value))}
                        className="w-full accent-neon h-2 bg-surface-800 rounded-lg appearance-none cursor-pointer"
                      />
                      <span className="text-neon font-mono font-bold w-16 text-right">{customMinutes}m</span>
                   </div>
                 )}
              </div>
            </div>

            <button onClick={handleNext} className="w-full py-4 bg-white text-black font-bold rounded-xl hover:bg-gray-200 transition-colors">
              Continue
            </button>
          </div>
        ) : (
          <div className="animate-[slideIn_0.3s_ease-out]">
            <div className="flex justify-center mb-6">
               <div className="w-16 h-16 rounded-full bg-surface-800 flex items-center justify-center border border-surface-700">
                  <TrendingUp size={32} className="text-neon" />
               </div>
            </div>
            <h2 className="text-2xl font-bold text-white text-center mb-2">The 1% Rule</h2>
            <p className="text-gray-400 text-center text-sm mb-8">
              Do you want to automatically increase your daily goal by 1% each day you succeed, until you reach your Dream Goal?
            </p>

            <div className="bg-surface-950 border border-surface-800 rounded-xl p-4 mb-8">
               <div className="flex items-start gap-3 mb-3">
                  <div className="mt-1 w-2 h-2 rounded-full bg-neon" />
                  <p className="text-xs text-gray-300">Small, invisible increments build massive discipline over time.</p>
               </div>
               <div className="flex items-start gap-3">
                  <div className="mt-1 w-2 h-2 rounded-full bg-neon" />
                  <p className="text-xs text-gray-300">If you miss a day, the goal stays the same. It never decreases.</p>
               </div>
            </div>

            <div className="space-y-3">
              <button 
                onClick={() => { setAutoIncrement(true); setTimeout(() => onComplete(goalType === '1h' ? 3600 : goalType === '30m' ? 1800 : customMinutes * 60, true), 100); }}
                className="w-full py-4 bg-neon text-black font-bold rounded-xl hover:bg-neon-glow transition-colors shadow-[0_0_20px_-5px_rgba(163,230,53,0.3)]"
              >
                Yes, Challenge Me
              </button>
              <button 
                onClick={() => { setAutoIncrement(false); setTimeout(() => onComplete(goalType === '1h' ? 3600 : goalType === '30m' ? 1800 : customMinutes * 60, false), 100); }}
                className="w-full py-4 bg-transparent border border-surface-700 text-gray-400 font-bold rounded-xl hover:bg-surface-800 hover:text-white transition-colors"
              >
                No, I'll Set It Manually
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};