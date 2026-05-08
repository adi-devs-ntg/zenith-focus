import React, { useState } from 'react';
import { Timer, Watch, X, Play, Minus, Plus } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { TimerMode } from '../types';

interface ModeSelectionModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: (mode: TimerMode, customDuration?: number) => void;
    taskTitle: string;
    defaultDuration: number;
}

export const ModeSelectionModal: React.FC<ModeSelectionModalProps> = ({
    isOpen, onClose, onConfirm, taskTitle, defaultDuration
}) => {
    const [selectedMode, setSelectedMode] = useState<TimerMode>(TimerMode.TIMER);
    const [customMinutes, setCustomMinutes] = useState(defaultDuration);

    if (!isOpen) return null;

    const handleConfirm = () => {
        // If Custom Timer, use the custom minutes. 
        const duration = selectedMode === TimerMode.TIMER ? customMinutes * 60 : undefined;
        onConfirm(selectedMode, duration);
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-[fadeIn_0.2s_ease-out]">
            <div
                className="bg-[#0a0a0a] border border-white/10 rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl animate-[scaleIn_0.2s_ease-out]"
            >
                {/* Header */}
                <div className="p-6 border-b border-white/5 flex justify-between items-center bg-white/[0.02]">
                    <div>
                        <h3 className="text-white font-bold text-lg tracking-tight uppercase line-clamp-1">{taskTitle}</h3>
                        <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest mt-1">Select Engagement Protocol</p>
                    </div>
                    <button onClick={onClose} className="text-gray-500 hover:text-white transition-colors">
                        <X size={20} />
                    </button>
                </div>

                {/* Content */}
                <div className="p-6 flex flex-col items-center">
                    {/* Custom Option */}
                    <button
                        onClick={() => {
                            setSelectedMode(TimerMode.TIMER);
                            setCustomMinutes(defaultDuration);
                        }}
                        className={`w-full p-8 border rounded-xl flex flex-col items-center gap-4 transition-all group relative ${selectedMode === TimerMode.TIMER
                                ? 'bg-white/10 border-blue-400 text-white shadow-[0_0_20px_rgba(96,165,250,0.1)]'
                                : 'bg-black border-white/10 text-gray-500 hover:border-white/30 hover:bg-white/5'
                            }`}
                    >
                        <Watch size={32} className={`${selectedMode === TimerMode.TIMER ? 'text-blue-400' : 'text-gray-600 group-hover:text-gray-400'}`} />
                        <div className="text-center">
                            <span className="block text-xs font-black uppercase tracking-widest mb-1">Custom Timer</span>
                            <span className="block text-[10px] opacity-60">Continuous Session</span>
                        </div>
                    </button>
                </div>

                {/* Custom Time Input (Only if Custom selected) */}
                <AnimatePresence>
                    {selectedMode === TimerMode.TIMER && (
                        <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="px-6 pb-6 overflow-hidden"
                        >
                            <div className="bg-white/5 rounded-lg p-4 flex items-center justify-between border border-white/10">
                                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Session Duration (Min)</span>

                                <div className="flex items-center gap-4">
                                    <button
                                        onClick={() => setCustomMinutes(Math.max(5, customMinutes - 5))}
                                        className="w-8 h-8 flex items-center justify-center border border-white/10 hover:bg-white/10 text-gray-400 hover:text-white transition-all rounded-full"
                                    >
                                        <Minus size={14} />
                                    </button>

                                    <div className="relative">
                                        <input
                                            type="number"
                                            value={customMinutes}
                                            onChange={(e) => setCustomMinutes(Math.max(1, parseInt(e.target.value) || 0))}
                                            className="w-20 bg-transparent text-center text-2xl font-mono font-bold text-white outline-none border-b border-white/20 focus:border-white py-1"
                                        />
                                    </div>

                                    <button
                                        onClick={() => setCustomMinutes(customMinutes + 5)}
                                        className="w-8 h-8 flex items-center justify-center border border-white/10 hover:bg-white/10 text-gray-400 hover:text-white transition-all rounded-full"
                                    >
                                        <Plus size={14} />
                                    </button>
                                </div>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* Footer */}
                <div className="p-6 border-t border-white/10 flex justify-end gap-4 bg-white/[0.02]">
                    <button
                        onClick={onClose}
                        className="px-6 py-3 text-[10px] font-bold uppercase tracking-widest text-gray-500 hover:text-white transition-colors"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleConfirm}
                        disabled={!selectedMode}
                        className={`px-8 py-3 rounded-lg text-xs font-black uppercase tracking-[0.2em] flex items-center gap-2 transition-all shadow-lg ${selectedMode
                                ? 'bg-white text-black hover:bg-gray-200 transform hover:scale-105 active:scale-95'
                                : 'bg-white/5 text-gray-600 cursor-not-allowed'
                            }`}
                    >
                        <Play size={12} fill="currentColor" /> Initiate
                    </button>
                </div>
            </div>
        </div>
    );
};
