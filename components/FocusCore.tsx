
import React from 'react';
import { motion } from 'framer-motion';

export type TimerFontStyle = 'architectural' | 'geometric' | 'editorial' | 'mono' | 'classic';

export const TIMER_FONT_MAP: Record<TimerFontStyle, { label: string; family: string }> = {
    architectural: { label: 'Condensed', family: "'Barlow Condensed', sans-serif" },
    geometric: { label: 'Geometric', family: "'Outfit', sans-serif" },
    editorial: { label: 'Display', family: "'Bebas Neue', sans-serif" },
    mono: { label: 'Mono', family: "'JetBrains Mono', monospace" },
    classic: { label: 'Classic', family: "'Inter', sans-serif" },
};

interface FocusCoreProps {
    isActive: boolean;
    progress: number; // 0 to 1
    timeDisplay: string;
    onFastForward?: () => void;
    onRewind?: () => void;
    statusText?: string;
    size?: 'normal' | 'large' | 'xl' | 'huge';
    fontStyle?: TimerFontStyle;
}

export const FocusCore: React.FC<FocusCoreProps> = React.memo(({ 
    isActive, 
    progress, 
    timeDisplay, 
    onFastForward, 
    onRewind, 
    statusText,
    size = 'normal',
    fontStyle = 'architectural'
}) => {
    // Split MM:SS for custom layout
    const [mins, secs] = timeDisplay.split(':');

    const sizeConfig = {
        normal: {
            digitClass: "text-[130px] sm:text-[155px] md:text-[170px]",
            colonHeight: "h-[80px] sm:h-[95px]",
            colonGap: "gap-6 sm:gap-7",
            dotSize: "w-3 h-3 sm:w-3.5 sm:h-3.5",
            wrapperGap: "gap-6 sm:gap-10",
            minHeight: "min-h-[300px] sm:min-h-[360px]"
        },
        large: {
            digitClass: "text-[160px] sm:text-[195px] md:text-[210px]",
            colonHeight: "h-[95px] sm:h-[115px]",
            colonGap: "gap-7 sm:gap-9",
            dotSize: "w-3.5 h-3.5 sm:w-4 sm:h-4",
            wrapperGap: "gap-8 sm:gap-12",
            minHeight: "min-h-[360px] sm:min-h-[420px]"
        },
        xl: {
            digitClass: "text-[195px] sm:text-[235px] md:text-[255px]",
            colonHeight: "h-[115px] sm:h-[135px]",
            colonGap: "gap-9 sm:gap-11",
            dotSize: "w-4 h-4 sm:w-4.5 sm:h-4.5",
            wrapperGap: "gap-10 sm:gap-14",
            minHeight: "min-h-[420px] sm:min-h-[480px]"
        },
        huge: {
            digitClass: "text-[235px] sm:text-[280px] md:text-[310px]",
            colonHeight: "h-[135px] sm:h-[160px]",
            colonGap: "gap-10 sm:gap-13",
            dotSize: "w-4.5 h-4.5 sm:w-5.5 sm:h-5.5",
            wrapperGap: "gap-12 sm:gap-16",
            minHeight: "min-h-[480px] sm:min-h-[560px]"
        }
    };

    const currentSize = sizeConfig[size] || sizeConfig.normal;
    const digitFontFamily = (TIMER_FONT_MAP[fontStyle] || TIMER_FONT_MAP.architectural).family;
    const digitClass = `${currentSize.digitClass} leading-none font-bold tracking-tight tabular-nums bg-clip-text text-transparent bg-gradient-to-b from-white via-gray-200 to-gray-500 drop-shadow-[0_0_30px_rgba(255,255,255,0.1)]`;

    return (
        <div className={`relative w-full max-w-4xl flex items-center justify-center transition-all duration-300 py-2 ${currentSize.minHeight}`}>
            {/* Inner Content */}
            <div className="flex flex-col items-center z-10 w-full">
                {/* Status Indicator */}
                <motion.div
                    className="mb-8 text-[12px] tracking-[0.5em] uppercase text-gray-400 flex items-center gap-4 font-content"
                    animate={{ opacity: isActive ? [0.5, 1, 0.5] : 0.5 }}
                    transition={{ duration: 2, repeat: Infinity }}
                >
                    <span>PHASE</span>
                    <div className={`w-1 h-1 rounded-full ${isActive ? 'bg-[#FF5B1F] shadow-[0_0_10px_rgba(255,91,31,0.85)]' : 'bg-gray-600'}`} />
                    <span>{isActive ? (statusText === 'BREAK' ? 'REST' : 'READY') : 'STANDBY'}</span>
                </motion.div>

                {/* Main Timer Display */}
                <div className="flex flex-col items-center">
                    <div className={`flex items-center justify-center ${currentSize.wrapperGap}`}>
                        {/* Minutes */}
                        <div className={digitClass} style={{ fontFamily: digitFontFamily }}>
                            {mins || "00"}
                        </div>

                        {/* Custom Colon Separator */}
                        <div className={`flex flex-col ${currentSize.colonGap} ${currentSize.colonHeight} justify-center opacity-80`}>
                            <div className={`${currentSize.dotSize} rounded-full bg-gradient-to-b from-white to-gray-400 shadow-[0_0_10px_rgba(255,255,255,0.5)]`} />
                            <div className={`${currentSize.dotSize} rounded-full bg-gradient-to-b from-white to-gray-400 shadow-[0_0_10px_rgba(255,255,255,0.5)]`} />
                        </div>

                        {/* Seconds */}
                        <div className={digitClass} style={{ fontFamily: digitFontFamily }}>
                            {secs || "00"}
                        </div>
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
        </div>
    );
});
