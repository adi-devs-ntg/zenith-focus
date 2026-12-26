import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Lock } from 'lucide-react';
import { PopupShell, POPUP_BADGE_CLASSES } from './PopupShell';

interface TypingChallengeProps {
    onSuccess: () => void;
    onFailure: () => void;
}

const PARAGRAPHS = [
    "You are not tired. You are distracted. Every time you escape into social media, you are choosing comfort over progress. The version of you that wins is built in moments like this. Decide who you are right now.",
    "This is the only life you get. Every minute you scroll is a minute you will never get back. Nobody is coming to save you from your own laziness. Act like your future matters.",
    "Discipline is doing what must be done even when you don't feel like it. You opened this app because your mind wanted escape. Ask yourself honestly — is this helping your goals? Choose strength over weakness.",
    "You say you want success, but your habits say otherwise. Scrolling will not build your body, your skills, or your future. Small weaknesses repeated daily become permanent regret. Prove yourself wrong.",
    "Focus is rare. Distraction is everywhere. Weak minds follow impulses. Strong minds build futures.",
    "Nobody who achieved something meaningful did it by checking notifications every five minutes. If you keep interrupting yourself, don't complain about slow progress. Control your attention. Or it will control you.",
    "You are being watched by your future self. They are either proud of this decision or disappointed. This moment looks small, but it is not. Make it count.",
    "Comfort now creates struggle later. Discipline now creates freedom later. You already know this. Stop pretending you don't.",
    "You don't need more motivation. You need fewer excuses. Action beats intention every single time. Close the distraction or earn it.",
    "The difference between average and elite is simple. Average people negotiate with distraction. Elite people eliminate it. Decide your level."
];

export const TypingChallenge: React.FC<TypingChallengeProps> = ({ onSuccess, onFailure }) => {
    const [targetText, setTargetText] = useState('');
    const [userInput, setUserInput] = useState('');
    const [errorCount, setErrorCount] = useState(0);
    const [isShake, setIsShake] = useState(false);

    useEffect(() => {
        // Select random paragraph on mount
        const randomIndex = Math.floor(Math.random() * PARAGRAPHS.length);
        setTargetText(PARAGRAPHS[randomIndex]);
    }, []);

    const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        const newVal = e.target.value;

        // Strict Input Validation
        // Prevent pasting? handled by onPaste
        // Check if new char matches target at that index
        if (newVal.length > targetText.length) return; // Can't satisfy length check if longer? actually we just truncate or block?

        // Check last char typed
        const lastCharIndex = newVal.length - 1;
        if (lastCharIndex >= 0) {
            if (newVal[lastCharIndex] !== targetText[lastCharIndex]) {
                // Error!
                setIsShake(true);
                setTimeout(() => setIsShake(false), 400);
                // Don't update input? Or update and show red?
                // User requirements: "Exact character-by-character match required."
                // "If typing is incorrect -> how error and block access." 
                // Let's block the *input* of the wrong character for better UX, or allow it and visually flag it?
                // "show error and block access" might mean "fail the challenge"?
                // Typically "typo blocks input" is standard for these strict guards. 
                // Let's allows typing but showing it as wrong immediately? No, blocking incorrect input is stricter.
                // Actually, user said: "If typing is incorrect -> show error and block access."
                // AND "Exit: If user... Fails repeatedly -> Do not grant access."

                // Let's implement: Block incorrect char, shake screen.
                return;
            }
        }

        setUserInput(newVal);

        if (newVal === targetText) {
            // Success!
            setTimeout(() => {
                onSuccess();
            }, 500);
        }
    };

    const handlePaste = (e: React.ClipboardEvent) => {
        e.preventDefault();
        setIsShake(true);
        setTimeout(() => setIsShake(false), 400);
    };

    return (
        <PopupShell size="lg" accent="danger" zIndexClass="z-[10001]" onClose={onFailure} showCloseButton className="max-w-2xl font-mono">
            <motion.div
                initial={{ scale: 0.96, opacity: 0 }}
                animate={{ scale: 1, opacity: 1, x: isShake ? [0, -10, 10, -10, 10, 0] : 0 }}
                className="flex flex-col"
            >
                {/* Header */}
                <div className="flex items-center gap-3 mb-5 border-b border-white/10 pb-4 pr-8">
                    <div className={`w-9 h-9 rounded-xl border flex items-center justify-center ${POPUP_BADGE_CLASSES.danger}`}>
                        <Lock size={16} />
                    </div>
                    <div>
                        <h2 className="text-base font-black popup-title uppercase tracking-wider">Intentional Check</h2>
                        <p className="popup-muted text-[10px] uppercase tracking-widest">Type exactly to proceed</p>
                    </div>
                </div>

                {/* Target Text */}
                <div className="mb-5 p-4 rounded-2xl popup-surface">
                    <div className="text-sm font-medium leading-relaxed select-none pointer-events-none tracking-wide">
                        {targetText.split('').map((char, i) => {
                            const info = userInput[i];
                            return (
                                <span
                                    key={i}
                                    className={`transition-colors duration-100 ${
                                        info === char ? 'text-neon font-bold' : 'popup-muted'
                                    }`}
                                >
                                    {char}
                                </span>
                            );
                        })}
                    </div>
                </div>

                {/* Input Area */}
                <div className="relative">
                    <textarea
                        value={userInput}
                        onChange={handleChange}
                        onPaste={handlePaste}
                        className="w-full popup-surface rounded-2xl p-4 text-sm popup-title font-medium focus:outline-none focus:border-rose-500/50 transition-all resize-none h-28 tracking-wide"
                        placeholder="Type the text above..."
                        autoFocus
                        spellCheck={false}
                        autoComplete="off"
                    />

                    <div className="absolute bottom-3 right-3 text-[10px] font-bold popup-muted uppercase tracking-widest">
                        {userInput.length} / {targetText.length}
                    </div>
                </div>

                <div className="mt-4 flex justify-between items-center text-[10px] popup-muted font-bold uppercase tracking-widest">
                    <span>Errors: {errorCount}</span>
                    <span>Strict Mode</span>
                </div>
            </motion.div>
        </PopupShell>
    );
};
