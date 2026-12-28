import React, { useState } from 'react';
import { ShieldAlert, Zap, Timer } from 'lucide-react';
import { AnimatePresence } from 'framer-motion';
import { TypingChallenge } from './TypingChallenge';
import { PopupShell, POPUP_BADGE_CLASSES, POPUP_PRIMARY_BTN_CLASSES } from './PopupShell';
import { usePopupSpeech } from '../hooks/usePopupSpeech';

interface BackgroundAlertProps {
    appName: string;
    remainingSeconds: number;
    onAcknowledge: () => void;
}

export const BackgroundAlert: React.FC<BackgroundAlertProps> = ({ appName, remainingSeconds, onAcknowledge }) => {
    const [showChallenge, setShowChallenge] = useState(false);
    usePopupSpeech(`Focus breach. Distraction detected: ${appName}. Return to focus.`, true, appName);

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
        <>
            <AnimatePresence>
                {showChallenge && (
                    <TypingChallenge
                        onSuccess={handleChallengeSuccess}
                        onFailure={handleChallengeFailure}
                    />
                )}
            </AnimatePresence>

            <PopupShell size="md" accent="danger" zIndexClass="z-[10000]">
                <div className="flex flex-col items-center text-center">
                    <div className={`w-16 h-16 rounded-2xl border flex items-center justify-center mb-5 ${POPUP_BADGE_CLASSES.danger}`}>
                        <ShieldAlert size={30} />
                    </div>

                    <h2 className="text-2xl font-black popup-title mb-1 tracking-tight uppercase">
                        Focus <span className="text-rose-500">Breach</span>
                    </h2>

                    <p className="text-[11px] popup-muted font-mono uppercase tracking-widest mb-4">
                        Distraction: {appName}
                    </p>

                    <p className="popup-title text-xs font-mono leading-relaxed max-w-sm mb-6">
                        {Math.ceil(remainingSeconds / 60)}m left in your focus block.
                    </p>

                    <div className="flex flex-col sm:flex-row gap-2.5 w-full">
                        <button
                            onClick={onAcknowledge}
                            className={`flex-1 py-3.5 px-5 rounded-2xl font-black text-xs uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-all ${POPUP_PRIMARY_BTN_CLASSES.neon}`}
                        >
                            <Zap size={14} fill="currentColor" />
                            Return to Focus
                        </button>

                        <button
                            onClick={handleTakeBreak}
                            className="flex-1 py-3.5 px-5 rounded-2xl popup-surface popup-surface-hover font-bold text-xs uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-all"
                        >
                            <Timer size={14} />
                            Need 5 Min
                        </button>
                    </div>
                </div>
            </PopupShell>
        </>
    );
};
