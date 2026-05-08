import React, { useState } from 'react';
import { UserStats } from '../types';
import { calculateProjection } from '../utils/growth';
import { TrendingUp, Target, Clock, Zap, ArrowRight, Check } from 'lucide-react';

interface OnboardingViewProps {
    currentStats: UserStats;
    onComplete: (stats: Partial<UserStats>) => void;
}

export const OnboardingView: React.FC<OnboardingViewProps> = ({ currentStats, onComplete }) => {
    const [step, setStep] = useState(1);
    const [baseline, setBaseline] = useState(currentStats.dailyGoalSeconds / 60); // minutes
    const [target, setTarget] = useState(currentStats.dreamGoalSeconds / 60); // minutes
    const [rate, setRate] = useState<0.01 | 0.015 | 0.02>(0.01);

    const handleNext = () => {
        if (step < 3) setStep(step + 1);
        else {
            onComplete({
                onboardingComplete: true,
                baselineDailyGoal: baseline * 60,
                dailyGoalSeconds: baseline * 60,
                dreamGoalSeconds: target * 60,
                growthRate: rate,
                lastGrowthDate: new Date().toISOString().split('T')[0]
            });
        }
    };

    const projectedGoal = calculateProjection(baseline, rate, 30);

    return (
        <div className="fixed inset-0 z-50 bg-[#050505] flex items-center justify-center p-6 animate-fadeIn text-white font-mono">
            <div className="max-w-xl w-full">
                {/* Progress Bar */}
                <div className="flex gap-2 mb-12">
                    {[1, 2, 3].map(s => (
                        <div key={s} className={`h-1 flex-1 rounded-full transition-all duration-500 ${s <= step ? 'bg-neon shadow-[0_0_10px_#a3e635]' : 'bg-[#1a1a1a]'}`} />
                    ))}
                </div>

                {step === 1 && (
                    <div className="space-y-8 animate-slideUp">
                        <div className="text-center">
                            <TrendingUp size={48} className="text-neon mx-auto mb-6" />
                            <h1 className="text-3xl font-black uppercase tracking-tighter mb-4">Progressive Overload</h1>
                            <p className="text-gray-400 leading-relaxed max-w-md mx-auto">
                                Zenith is not about instant perfection. It operates on the principle of continuous, compound growth.
                                Start where you are. Improve by 1% daily.
                            </p>
                        </div>

                        <div className="bg-[#0a0a0a] border border-[#1a1a1a] p-8 rounded-sm">
                            <label className="block text-xs font-bold uppercase tracking-[0.2em] text-gray-500 mb-4">Current Capacity (Minutes)</label>
                            <div className="flex items-center gap-4">
                                <Clock size={20} className="text-neon" />
                                <input
                                    type="range"
                                    min="15"
                                    max="480"
                                    step="15"
                                    value={baseline}
                                    onChange={(e) => setBaseline(parseInt(e.target.value))}
                                    className="flex-1 accent-neon h-1 bg-gray-800 rounded-lg appearance-none cursor-pointer"
                                />
                                <span className="text-2xl font-black w-24 text-right">{baseline}m</span>
                            </div>
                            <p className="mt-4 text-[10px] text-gray-600 uppercase tracking-widest italic">
                                Be honest. This is your starting line.
                            </p>
                        </div>

                        <button onClick={handleNext} className="w-full bg-white text-black font-black uppercase tracking-[0.3em] py-4 hover:bg-neon transition-colors flex items-center justify-center gap-2">
                            Confirm Baseline <ArrowRight size={16} />
                        </button>
                    </div>
                )}

                {step === 2 && (
                    <div className="space-y-8 animate-slideUp">
                        <div className="text-center">
                            <Target size={48} className="text-neon mx-auto mb-6" />
                            <h1 className="text-3xl font-black uppercase tracking-tighter mb-4">The Horizon</h1>
                            <p className="text-gray-400 leading-relaxed max-w-md mx-auto">
                                Where do you want to be in 6 months? Set your ideal daily focus duration.
                            </p>
                        </div>

                        <div className="bg-[#0a0a0a] border border-[#1a1a1a] p-8 rounded-sm">
                            <label className="block text-xs font-bold uppercase tracking-[0.2em] text-gray-500 mb-4">Dream Target (Minutes)</label>
                            <div className="flex items-center gap-4">
                                <Target size={20} className="text-neon" />
                                <input
                                    type="range"
                                    min={baseline}
                                    max="720"
                                    step="30"
                                    value={target}
                                    onChange={(e) => setTarget(parseInt(e.target.value))}
                                    className="flex-1 accent-neon h-1 bg-gray-800 rounded-lg appearance-none cursor-pointer"
                                />
                                <span className="text-2xl font-black w-24 text-right">{target}m</span>
                            </div>
                        </div>

                        <button onClick={handleNext} className="w-full bg-white text-black font-black uppercase tracking-[0.3em] py-4 hover:bg-neon transition-colors flex items-center justify-center gap-2">
                            Set Target <ArrowRight size={16} />
                        </button>
                    </div>
                )}

                {step === 3 && (
                    <div className="space-y-8 animate-slideUp">
                        <div className="text-center">
                            <Zap size={48} className="text-neon mx-auto mb-6" />
                            <h1 className="text-3xl font-black uppercase tracking-tighter mb-4">Growth Velocity</h1>
                            <p className="text-gray-400 leading-relaxed max-w-md mx-auto">
                                Select your daily compound growth rate. Consistency beats intensity.
                            </p>
                        </div>

                        <div className="grid grid-cols-3 gap-4">
                            {[0.01, 0.015, 0.02].map((r) => (
                                <button
                                    key={r}
                                    onClick={() => setRate(r as any)}
                                    className={`p-6 border rounded-sm flex flex-col items-center gap-3 transition-all ${rate === r ? 'border-neon bg-neon/10 text-white' : 'border-[#1a1a1a] text-gray-600 hover:border-white/30'}`}
                                >
                                    <span className="text-3xl font-black">{(r * 100).toFixed(1)}%</span>
                                    <span className="text-[9px] font-bold uppercase tracking-widest">{r === 0.01 ? 'Safe' : r === 0.015 ? 'Balanced' : 'Aggressive'}</span>
                                </button>
                            ))}
                        </div>

                        <div className="bg-[#0a0a0a] border border-[#1a1a1a] p-6 rounded-sm text-center">
                            <p className="text-xs text-gray-500 uppercase tracking-widest mb-2">Projection</p>
                            <div className="flex items-center justify-center gap-8 text-sm font-bold text-gray-400">
                                <div className="flex flex-col">
                                    <span>Day 1</span>
                                    <span className="text-white">{baseline}m</span>
                                </div>
                                <ArrowRight size={12} className="text-neon" />
                                <div className="flex flex-col">
                                    <span>Day 30</span>
                                    <span className="text-neon">{projectedGoal}m</span>
                                </div>
                            </div>
                        </div>

                        <button onClick={handleNext} className="w-full bg-white text-black font-black uppercase tracking-[0.3em] py-4 hover:bg-neon transition-colors flex items-center justify-center gap-2">
                            Initiate Protocol <Check size={16} />
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};
