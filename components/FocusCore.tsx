
import React from 'react';
import { motion } from 'framer-motion';

interface FocusCoreProps {
    isActive: boolean;
    progress: number; // 0 to 1
    timeDisplay: string;
    onFastForward?: () => void;
    onRewind?: () => void;
    statusText?: string;
}

export const FocusCore: React.FC<FocusCoreProps> = ({ isActive, progress, timeDisplay, onFastForward, onRewind, statusText }) => {
    // Split MM:SS for custom layout
    const [mins, secs] = timeDisplay.split(':');

    return (
        <div className="relative w-[500px] h-[500px] flex items-center justify-center">
            {/* Outer Glow Ring (Subtle Frame) */}
            <motion.div
                className="absolute inset-0 rounded-full border border-white/5"
                animate={{
                    scale: isActive ? [1, 1.02, 1] : 1,
                    opacity: isActive ? [0.3, 0.5, 0.3] : 0.2
                }}
                transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
            />

            {/* Subtle Progress Arc */}
            <svg className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none opacity-20" viewBox="0 0 100 100">
                <motion.circle
                    cx="50"
                    cy="50"
                    r="48"
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth="0.5"
                    strokeDasharray="301.59"
                    strokeDashoffset={301.59 * (1 - progress)}
                    className="drop-shadow-[0_0_10px_rgba(255,255,255,0.3)]"
                />
            </svg>

            {/* Inner Content */}
            <div className="flex flex-col items-center z-10 w-full">
                {/* Status Indicator */}
                <motion.div
                    className="mb-8 text-[10px] tracking-[0.5em] font-bold uppercase text-gray-500 flex items-center gap-4"
                    animate={{ opacity: isActive ? [0.5, 1, 0.5] : 0.5 }}
                    transition={{ duration: 2, repeat: Infinity }}
                >
                    <span>PHASE</span>
                    <div className={`w-1 h-1 rounded-full ${isActive ? 'bg-neon shadow-[0_0_10px_#ccff00]' : 'bg-gray-600'}`} />
                    <span>{isActive ? (statusText === 'BREAK' ? 'REST' : 'READY') : 'STANDBY'}</span>
                </motion.div>

                {/* Main Timer Display */}
                <div className="flex flex-col items-center translate-y-[-20px]">
                    <div className="flex items-center justify-center gap-8">
                        {/* Minutes */}
                        <motion.div
                            className="text-[140px] leading-none font-bold tracking-tighter tabular-nums bg-clip-text text-transparent bg-gradient-to-b from-white via-gray-200 to-gray-500 drop-shadow-[0_0_30px_rgba(255,255,255,0.1)]"
                            style={{ fontFamily: "'Inter', sans-serif" }} // Ensure robust font
                        >
                            {mins || "00"}
                        </motion.div>

                        {/* Custom Colon Separator */}
                        <div className="flex flex-col gap-6 h-[80px] justify-center opacity-80">
                            <div className="w-3 h-3 rounded-full bg-gradient-to-b from-white to-gray-400 shadow-[0_0_10px_rgba(255,255,255,0.5)]" />
                            <div className="w-3 h-3 rounded-full bg-gradient-to-b from-white to-gray-400 shadow-[0_0_10px_rgba(255,255,255,0.5)]" />
                        </div>

                        {/* Seconds */}
                        <motion.div
                            className="text-[140px] leading-none font-bold tracking-tighter tabular-nums bg-clip-text text-transparent bg-gradient-to-b from-white via-gray-200 to-gray-500 drop-shadow-[0_0_30px_rgba(255,255,255,0.1)]"
                            style={{ fontFamily: "'Inter', sans-serif" }}
                        >
                            {secs || "00"}
                        </motion.div>
                    </div>

                    {/* Subtitle */}
                    {statusText && (
                        <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="mt-6 text-sm font-bold uppercase tracking-[0.3em] text-gray-500"
                        >
                            {statusText === 'BREAK' ? 'BREAK SESSION' : ''}
                        </motion.div>
                    )}
                </div>
            </div>

            {/* Debug Controls - Absolute Positioned to right of timer */}
            <div className="absolute -right-16 top-1/2 -translate-y-1/2 flex flex-col gap-4 z-50">
                <button
                    onClick={onRewind}
                    className="p-3 bg-white/10 hover:bg-white/20 rounded-full transition-colors group border border-white/10"
                    title="Rewind 5 min"
                >
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-gray-400 group-hover:text-white">
                        <polygon points="19 20 9 12 19 4 19 20"></polygon>
                        <line x1="5" y1="19" x2="5" y2="5"></line>
                    </svg>
                </button>
                <button
                    onClick={onFastForward}
                    className="p-3 bg-white/10 hover:bg-white/20 rounded-full transition-colors group border border-white/10"
                    title="Forward 1 min"
                >
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-gray-400 group-hover:text-white">
                        <polygon points="5 4 15 12 5 20 5 4"></polygon>
                        <line x1="19" y1="5" x2="19" y2="19"></line>
                    </svg>
                </button>
            </div>
        </div>
    );
};
