import React, { useEffect, useState } from 'react';
import { ShieldAlert, Zap, Timer, BrainCircuit } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { TypingChallenge } from './TypingChallenge';

interface BackgroundAlertProps {
    appName: string;
    remainingSeconds: number;
    onAcknowledge: () => void;
}

export const BackgroundAlert: React.FC<BackgroundAlertProps> = ({ appName, remainingSeconds, onAcknowledge }) => {
    const [isHoveringBreak, setIsHoveringBreak] = useState(false);
    const [showChallenge, setShowChallenge] = useState(false);

    useEffect(() => {
        // Optional: Play a subtle alert sound here
    }, []);

    const handleTakeBreak = () => {
        setShowChallenge(true);
    };

    const handleChallengeSuccess = () => {
        if ((window as any).electronAPI?.extendSession) {
            (window as any).electronAPI.extendSession(appName);
        }
        setShowChallenge(false);
    };

    const handleChallengeFailure = () => {
        setShowChallenge(false);
        // Maybe ensure we return to focus / stay on alert? 
        // Default behavior of alert is blocking, so just closing modal keeps alert active.
    };

    return (
        <div className="fixed inset-0 z-[10000] bg-black flex items-center justify-center overflow-hidden font-sans selection:bg-neon selection:text-black">
            <AnimatePresence>
                {showChallenge && (
                    <TypingChallenge
                        onSuccess={handleChallengeSuccess}
                        onFailure={handleChallengeFailure}
                    />
                )}
            </AnimatePresence>

            {/* Ambient Background */}
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-gray-900 via-black to-black opacity-80" />

            {/* Animated Grid/Scanlines */}
            <div className="absolute inset-0 bg-[linear-gradient(rgba(18,18,18,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.06)_1px,transparent_0)] bg-[length:100%_4px,20px_100%] pointer-events-none z-0" />

            {/* Floating Particles/Orb */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-neon/5 blur-[120px] rounded-full animate-pulse z-0" />

            <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.4, ease: "easeOut" }}
                className="relative z-10 max-w-2xl w-full mx-4"
            >
                {/* Main Card */}
                <div className="relative bg-black/40 backdrop-blur-2xl border border-white/10 rounded-3xl p-1 overflow-hidden shadow-[0_0_50px_rgba(0,0,0,0.8)]">

                    {/* Glowing Border Gradient */}
                    <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-white/10 via-transparent to-white/5 pointer-events-none" />
                    <div className="absolute inset-0 rounded-3xl border border-neon/20 pointer-events-none" />

                    <div className="bg-black/60 rounded-[20px] p-10 flex flex-col items-center text-center relative overflow-hidden">

                        {/* Threat Level Indicator */}
                        <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-transparent via-red-500 to-transparent opacity-80" />

                        <motion.div
                            animate={{ rotate: [0, 10, -10, 0] }}
                            transition={{ repeat: Infinity, duration: 2, repeatDelay: 3 }}
                            className="mb-8 relative"
                        >
                            <div className="absolute inset-0 bg-red-500/20 blur-xl rounded-full" />
                            <ShieldAlert size={80} className="text-red-500 relative z-10 drop-shadow-[0_0_15px_rgba(239,68,68,0.6)]" />
                        </motion.div>

                        <h2 className="text-5xl font-black text-white mb-2 tracking-tighter uppercase drop-shadow-xl">
                            Focus <span className="text-red-500">Breach</span>
                        </h2>

                        <div className="flex items-center gap-2 text-white/50 text-sm font-mono uppercase tracking-[0.2em] mb-8">
                            <BrainCircuit size={14} />
                            <span>Distraction Detected: {appName}</span>
                        </div>

                        <p className="text-gray-300 text-lg font-medium leading-relaxed max-w-md mb-10">
                            You are <span className="text-neon font-bold">{Math.ceil(remainingSeconds / 60)} minutes</span> away from your goal.
                            The neural link is fading. Re-engage immediately only if you want to win.
                        </p>

                        <div className="flex flex-col sm:flex-row gap-4 w-full justify-center">
                            {/* Return Button */}
                            <button
                                onClick={onAcknowledge}
                                className="group relative px-8 py-4 bg-white text-black font-bold text-lg uppercase tracking-wider rounded-xl overflow-hidden hover:scale-105 transition-all duration-300 shadow-[0_0_20px_rgba(255,255,255,0.3)]"
                            >
                                <div className="absolute inset-0 bg-neon opacity-0 group-hover:opacity-100 transition-opacity duration-300 mix-blend-difference" />
                                <span className="relative z-10 flex items-center justify-center gap-2">
                                    <Zap size={20} fill="currentColor" />
                                    Return to Focus
                                </span>
                            </button>

                            {/* Break Button */}
                            <button
                                onClick={handleTakeBreak}
                                onMouseEnter={() => setIsHoveringBreak(true)}
                                onMouseLeave={() => setIsHoveringBreak(false)}
                                className="group relative px-8 py-4 bg-transparent border border-white/20 text-white font-bold text-lg uppercase tracking-wider rounded-xl overflow-hidden hover:border-neon/50 hover:bg-neon/10 transition-all duration-300"
                            >
                                <span className="relative z-10 flex items-center justify-center gap-2 text-white/80 group-hover:text-neon transition-colors">
                                    <Timer size={20} />
                                    I Need 5 Min
                                </span>
                            </button>
                        </div>

                        {/* Footer Status */}
                        <div className="mt-8 pt-6 border-t border-white/5 w-full flex justify-between items-center text-[10px] text-white/30 font-mono uppercase">
                            <span>Sys.Guard: Active</span>
                            <span>ID: {Math.random().toString(36).substr(2, 6).toUpperCase()}</span>
                        </div>
                    </div>
                </div>
            </motion.div>
        </div>
    );
};
