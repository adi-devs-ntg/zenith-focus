import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, Lock, Timer, XCircle, CheckCircle2 } from 'lucide-react';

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
        <div className="fixed inset-0 z-[10001] bg-black bg-opacity-95 backdrop-blur-3xl flex items-center justify-center p-8 font-mono">
            <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1, x: isShake ? [0, -10, 10, -10, 10, 0] : 0 }}
                className="max-w-3xl w-full bg-[#0a0a0a] border border-red-500/20 rounded-2xl p-12 relative overflow-hidden shadow-[0_0_100px_rgba(220,38,38,0.2)]"
            >
                {/* Header */}
                <div className="flex items-center gap-4 mb-10 border-b border-white/5 pb-6">
                    <Lock className="text-red-500" size={32} />
                    <div>
                        <h2 className="text-2xl font-black text-white uppercase tracking-wider">Intentional Access Check</h2>
                        <p className="text-gray-500 text-xs uppercase tracking-[0.2em] mt-1">Proof of Focus Required</p>
                    </div>
                    <div className="ml-auto">
                        <button onClick={onFailure} className="text-gray-600 hover:text-white transition-colors">
                            <XCircle size={24} />
                        </button>
                    </div>
                </div>

                {/* Target Text */}
                <div className="mb-10 relative">
                    <div className="text-lg md:text-xl text-gray-400 font-medium leading-relaxed select-none pointer-events-none tracking-wide text-justify">
                        {targetText.split('').map((char, i) => {
                            const info = userInput[i];
                            let colorClass = 'text-gray-500';
                            if (info) {
                                colorClass = info === char ? 'text-neon' : 'text-red-500';
                            }
                            return (
                                <span key={i} className={`transition-colors duration-100 ${info === char ? 'text-[#a3e635] drop-shadow-[0_0_8px_rgba(163,230,53,0.5)]' : 'text-gray-600'}`}>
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
                        className="w-full bg-black/50 border border-white/10 rounded-xl p-6 text-lg md:text-xl text-white font-medium focus:outline-none focus:border-red-500/50 transition-all resize-none h-40 tracking-wide placeholder-gray-800"
                        placeholder="Type the paragraph above exactly to proceed..."
                        autoFocus
                        spellCheck={false}
                        autoComplete="off"
                    />

                    <div className="absolute bottom-4 right-4 text-xs font-bold text-gray-600 uppercase tracking-widest">
                        {userInput.length} / {targetText.length} CHARS
                    </div>
                </div>

                <div className="mt-8 flex justify-between items-center text-xs text-gray-500 font-bold uppercase tracking-widest">
                    <span> Attempts: {errorCount}</span>
                    <span> Security Level: STRICT</span>
                </div>

            </motion.div>
        </div>
    );
};
