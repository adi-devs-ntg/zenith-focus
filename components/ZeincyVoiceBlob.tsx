import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mic, MicOff, Volume2, VolumeX, Sparkles, Square } from 'lucide-react';

export type BlobState = 'idle' | 'listening' | 'thinking' | 'speaking';

interface ZeincyVoiceBlobProps {
    state: BlobState;
    isVoiceLoopActive: boolean;
    isVoiceEnabled: boolean;
    liveTranscript: string;
    lastZeincyText: string;
    externalAudioLevel?: number;
    onToggleVoiceLoop: () => void;
    onInterruptSpeech: () => void;
    onToggleMute: () => void;
    onSwitchToChat: () => void;
    quickChips: { label: string; text: string; icon: any }[];
    onQuickChip: (text: string) => void;
}

/**
 * Interactive organic voice blob for hands-free spoken conversations with Zeincy.
 * Reacts to real-time microphone audio levels when listening and animates fluidly
 * across idle, listening, thinking, and speaking states.
 */
export const ZeincyVoiceBlob: React.FC<ZeincyVoiceBlobProps> = ({
    state,
    isVoiceLoopActive,
    isVoiceEnabled,
    liveTranscript,
    lastZeincyText,
    externalAudioLevel,
    onToggleVoiceLoop,
    onInterruptSpeech,
    onToggleMute,
    onSwitchToChat,
    quickChips,
    onQuickChip,
}) => {
    const [audioLevel, setAudioLevel] = useState(0);
    const audioContextRef = useRef<AudioContext | null>(null);
    const analyserRef = useRef<AnalyserNode | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const rafRef = useRef<number | null>(null);

    // Optional real-time Web Audio microphone amplitude meter for reactive blob scaling
    useEffect(() => {
        const stopMeter = () => {
            if (rafRef.current) {
                cancelAnimationFrame(rafRef.current);
                rafRef.current = null;
            }
            if (streamRef.current) {
                streamRef.current.getTracks().forEach((t) => t.stop());
                streamRef.current = null;
            }
            if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
                audioContextRef.current.close().catch(() => {});
                audioContextRef.current = null;
            }
        };

        if (typeof externalAudioLevel === 'number') {
            setAudioLevel(state === 'listening' ? externalAudioLevel : 0);
            stopMeter();
            return;
        }
        if (state !== 'listening') {
            setAudioLevel(0);
            stopMeter();
            return;
        }

        let cancelled = false;
        const startMeter = async () => {
            try {
                if (!navigator.mediaDevices?.getUserMedia) return;
                const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                if (cancelled) {
                    stream.getTracks().forEach((t) => t.stop());
                    return;
                }
                streamRef.current = stream;

                const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
                if (!AudioCtx) return;
                const ctx = new AudioCtx();
                audioContextRef.current = ctx;

                const source = ctx.createMediaStreamSource(stream);
                const analyser = ctx.createAnalyser();
                analyser.fftSize = 128;
                analyser.smoothingTimeConstant = 0.75;
                source.connect(analyser);
                analyserRef.current = analyser;

                const dataArray = new Uint8Array(analyser.frequencyBinCount);
                let lastEmit = 0;
                let lastLevel = 0;
                const tick = (now: number) => {
                    if (cancelled || !analyserRef.current) return;
                    if (now - lastEmit >= 66) {
                        lastEmit = now;
                        analyserRef.current.getByteFrequencyData(dataArray);
                        let sum = 0;
                        for (let i = 0; i < dataArray.length; i++) {
                            sum += dataArray[i];
                        }
                        const avg = sum / dataArray.length;
                        const normalized = Math.min(1, avg / 55);
                        if (Math.abs(normalized - lastLevel) > 0.03) {
                            lastLevel = normalized;
                            setAudioLevel(normalized);
                        }
                    }
                    rafRef.current = requestAnimationFrame(tick);
                };
                rafRef.current = requestAnimationFrame(tick);
            } catch {
                // Gracefully fall back to breathing animation if mic stream is unavailable
            }
        };

        startMeter();

        return () => {
            cancelled = true;
            stopMeter();
        };
    }, [state, externalAudioLevel]);

    const handleBlobClick = () => {
        if (state === 'speaking') {
            onInterruptSpeech();
            return;
        }
        onToggleVoiceLoop();
    };

    const statusConfig: Record<
        BlobState,
        {
            label: string;
            sublabel: string;
            glowColor: string;
            ringColor: string;
            coreGradient: string;
            accentText: string;
        }
    > = {
        idle: {
            label: 'Tap the orb to speak',
            sublabel: 'Hands-free voice mode — no typing needed',
            glowColor: 'rgb(var(--accent-rgb) / 0.22)',
            ringColor: 'rgb(var(--accent-rgb) / 0.34)',
            coreGradient:
                'radial-gradient(circle at 32% 30%, rgb(var(--accent-rgb) / 0.36), rgb(var(--accent-rgb) / 0.48) 46%, rgba(16,16,20,0.94) 84%)',
            accentText: 'text-[#FF7A45]',
        },
        listening: {
            label: 'Listening...',
            sublabel: 'Speak naturally — Zeincy will respond when you pause',
            glowColor: 'rgb(var(--accent-rgb) / 0.42)',
            ringColor: 'rgb(var(--accent-rgb) / 0.65)',
            coreGradient:
                'radial-gradient(circle at 35% 28%, rgb(var(--accent-rgb) / 0.62), rgb(var(--accent-rgb) / 0.80) 45%, rgba(20,20,24,0.94) 85%)',
            accentText: 'text-[#FF7A45]',
        },
        thinking: {
            label: 'Processing...',
            sublabel: 'Analyzing your directive',
            glowColor: 'rgb(var(--accent-rgb) / 0.32)',
            ringColor: 'rgb(var(--accent-rgb) / 0.50)',
            coreGradient:
                'radial-gradient(circle at 35% 28%, rgb(var(--accent-rgb) / 0.52), rgb(var(--accent-rgb) / 0.68) 48%, rgba(18,18,22,0.94) 85%)',
            accentText: 'text-[#FF7A45]',
        },
        speaking: {
            label: 'Zeincy is speaking',
            sublabel: 'Tap orb to interrupt',
            glowColor: 'rgb(var(--accent-rgb) / 0.46)',
            ringColor: 'rgb(var(--accent-rgb) / 0.72)',
            coreGradient:
                'radial-gradient(circle at 32% 28%, rgb(var(--accent-rgb) / 0.68), rgb(var(--accent-rgb) / 0.82) 45%, rgba(18,18,22,0.94) 85%)',
            accentText: 'text-[#FF7A45]',
        },
    };

    const cfg = statusConfig[state];
    const reactiveScale =
        state === 'listening'
            ? 1 + audioLevel * 0.24
            : state === 'speaking'
            ? 1.06
            : state === 'thinking'
            ? 0.98
            : 1;

    return (
        <div className="flex-1 flex flex-col items-center justify-between py-4 px-4 relative overflow-hidden">
            {/* Top Live Status Pill */}
            <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.04] border border-white/[0.08] backdrop-blur-xl z-10">
                <span
                    className={`w-2 h-2 rounded-full ${
                        state === 'listening'
                            ? 'bg-[#FF5B1F] animate-ping'
                            : state === 'thinking'
                            ? 'bg-amber-400 animate-pulse'
                            : state === 'speaking'
                            ? 'bg-[#FF7A45] animate-pulse'
                            : 'bg-[#FF5B1F]/60'
                    }`}
                />
                <span className={`text-xs font-medium tracking-wide ${cfg.accentText}`}>
                    {cfg.label}
                </span>
            </div>

            {/* Central Organic Morphing Voice Blob */}
            <div className="relative flex items-center justify-center my-auto py-6">
                {/* Ambient Outer Aura */}
                <motion.div
                    className="absolute rounded-full pointer-events-none blur-3xl"
                    animate={{
                        scale:
                            state === 'listening'
                                ? [1.15 + audioLevel * 0.4, 1.3 + audioLevel * 0.45, 1.15 + audioLevel * 0.4]
                                : state === 'speaking'
                                ? [1.2, 1.45, 1.2]
                                : state === 'thinking'
                                ? [1.1, 1.25, 1.1]
                                : [1.0, 1.12, 1.0],
                        opacity: state === 'idle' ? 0.45 : 0.85,
                    }}
                    transition={{
                        duration: state === 'speaking' ? 1.4 : state === 'listening' ? 0.9 : 3.2,
                        repeat: Infinity,
                        ease: 'easeInOut',
                    }}
                    style={{
                        width: 260,
                        height: 260,
                        background: cfg.glowColor,
                    }}
                />

                {/* Pulsing Ripple Rings when Listening / Speaking */}
                {(state === 'listening' || state === 'speaking') && (
                    <>
                        <motion.div
                            className="absolute rounded-full border pointer-events-none"
                            style={{ width: 210, height: 210, borderColor: cfg.ringColor }}
                            animate={{ scale: [1, 1.45], opacity: [0.55, 0] }}
                            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }}
                        />
                        <motion.div
                            className="absolute rounded-full border pointer-events-none"
                            style={{ width: 210, height: 210, borderColor: cfg.ringColor }}
                            animate={{ scale: [1, 1.45], opacity: [0.55, 0] }}
                            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut', delay: 0.9 }}
                        />
                    </>
                )}

                {/* Secondary Morphing Layer */}
                <motion.div
                    className="absolute pointer-events-none"
                    animate={{
                        rotate: state === 'thinking' ? 360 : 180,
                        scale: reactiveScale * 1.06,
                        borderRadius:
                            state === 'listening'
                                ? [
                                      '46% 54% 58% 42% / 44% 52% 48% 56%',
                                      '56% 44% 42% 58% / 54% 46% 58% 42%',
                                      '46% 54% 58% 42% / 44% 52% 48% 56%',
                                  ]
                                : state === 'speaking'
                                ? [
                                      '52% 48% 44% 56% / 48% 56% 44% 52%',
                                      '42% 58% 54% 46% / 56% 42% 58% 44%',
                                      '52% 48% 44% 56% / 48% 56% 44% 52%',
                                  ]
                                : [
                                      '50% 50% 48% 52% / 52% 48% 50% 50%',
                                      '48% 52% 52% 48% / 48% 52% 48% 52%',
                                      '50% 50% 48% 52% / 52% 48% 50% 50%',
                                  ],
                    }}
                    transition={{
                        rotate: { duration: state === 'thinking' ? 3.5 : 14, repeat: Infinity, ease: 'linear' },
                        borderRadius: { duration: state === 'speaking' ? 1.6 : 3.2, repeat: Infinity, ease: 'easeInOut' },
                        scale: { duration: 0.14, ease: 'easeOut' },
                    }}
                    style={{
                        width: 204,
                        height: 204,
                        background: cfg.glowColor,
                        border: `1px solid ${cfg.ringColor}`,
                    }}
                />

                {/* Primary Interactive Blob Button */}
                <motion.button
                    type="button"
                    onClick={handleBlobClick}
                    whileHover={{ scale: 1.04 }}
                    whileTap={{ scale: 0.95 }}
                    animate={{
                        scale:
                            state === 'speaking'
                                ? [1.0, 1.09, 0.98, 1.07, 1.0]
                                : state === 'thinking'
                                ? [0.96, 1.02, 0.96]
                                : reactiveScale,
                        borderRadius:
                            state === 'idle'
                                ? [
                                      '48% 52% 50% 50% / 50% 48% 52% 50%',
                                      '52% 48% 48% 52% / 48% 52% 50% 50%',
                                      '48% 52% 50% 50% / 50% 48% 52% 50%',
                                  ]
                                : [
                                      '44% 56% 52% 48% / 54% 46% 54% 46%',
                                      '56% 44% 46% 54% / 46% 54% 44% 56%',
                                      '48% 52% 58% 42% / 52% 48% 42% 58%',
                                      '44% 56% 52% 48% / 54% 46% 54% 46%',
                                  ],
                    }}
                    transition={{
                        scale:
                            state === 'speaking'
                                ? { duration: 1.1, repeat: Infinity, ease: 'easeInOut' }
                                : state === 'thinking'
                                ? { duration: 1.5, repeat: Infinity, ease: 'easeInOut' }
                                : { duration: 0.1, ease: 'easeOut' },
                        borderRadius: {
                            duration: state === 'listening' ? 2.4 : state === 'speaking' ? 1.5 : 4.5,
                            repeat: Infinity,
                            ease: 'easeInOut',
                        },
                    }}
                    className="relative w-44 h-44 flex items-center justify-center cursor-pointer shadow-2xl focus:outline-none overflow-hidden"
                    style={{
                        background: cfg.coreGradient,
                        boxShadow: `0 0 50px ${cfg.glowColor}, inset 0 0 28px rgba(255,255,255,0.16)`,
                        border: `1.5px solid ${cfg.ringColor}`,
                    }}
                    title={
                        state === 'speaking'
                            ? 'Tap to interrupt Zeincy'
                            : isVoiceLoopActive
                            ? 'Tap to pause voice mode'
                            : 'Tap to start speaking'
                    }
                >
                    {/* Inner specular highlight */}
                    <div
                        className="absolute inset-3 rounded-full pointer-events-none opacity-40"
                        style={{
                            background:
                                'radial-gradient(circle at 30% 25%, rgba(255,255,255,0.65), transparent 55%)',
                        }}
                    />

                    {/* Center Icon / Waveform */}
                    <div className="relative z-10 flex flex-col items-center justify-center gap-1.5 text-white">
                        {state === 'listening' ? (
                            <div className="flex items-center gap-1.5 h-8">
                                {[0.55, 0.95, 1.2, 0.85, 0.5].map((mult, idx) => (
                                    <motion.span
                                        key={idx}
                                        className="w-1.5 rounded-full bg-white"
                                        animate={{
                                            height: [
                                                8 + audioLevel * 14 * mult,
                                                16 + audioLevel * 24 * mult,
                                                8 + audioLevel * 14 * mult,
                                            ],
                                        }}
                                        transition={{
                                            duration: 0.45,
                                            repeat: Infinity,
                                            delay: idx * 0.08,
                                            ease: 'easeInOut',
                                        }}
                                    />
                                ))}
                            </div>
                        ) : state === 'speaking' ? (
                            <div className="flex items-center gap-1.5 h-8">
                                {[0.6, 1.0, 1.3, 0.9, 0.6].map((_, idx) => (
                                    <motion.span
                                        key={idx}
                                        className="w-1.5 rounded-full bg-white"
                                        animate={{ height: [10, 28, 12] }}
                                        transition={{
                                            duration: 0.65,
                                            repeat: Infinity,
                                            delay: idx * 0.1,
                                            ease: 'easeInOut',
                                        }}
                                    />
                                ))}
                            </div>
                        ) : state === 'thinking' ? (
                            <Sparkles size={28} className="text-white animate-spin" style={{ animationDuration: '3s' }} />
                        ) : (
                            <Mic size={28} className="text-zinc-100 opacity-90" />
                        )}
                    </div>
                </motion.button>
            </div>

            {/* Live Transcript / Zeincy Response Caption */}
            <div className="w-full max-w-xl text-center space-y-2 z-10 min-h-[76px] flex flex-col items-center justify-center">
                <AnimatePresence mode="wait">
                    {liveTranscript ? (
                        <motion.p
                            key="transcript"
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            className="text-sm sm:text-base text-white font-medium bg-white/[0.05] border border-white/10 rounded-2xl px-4 py-2.5 backdrop-blur-md max-w-full line-clamp-3"
                        >
                            “{liveTranscript}”
                        </motion.p>
                    ) : lastZeincyText ? (
                        <motion.p
                            key="zeincy-caption"
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            className="text-xs sm:text-sm text-zinc-300/90 leading-relaxed line-clamp-3 px-4"
                        >
                            {lastZeincyText}
                        </motion.p>
                    ) : (
                        <motion.p
                            key="hint"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className="text-xs text-zinc-500"
                        >
                            {cfg.sublabel}
                        </motion.p>
                    )}
                </AnimatePresence>
                {(liveTranscript || lastZeincyText) && (
                    <span className="text-[11px] text-zinc-500">{cfg.sublabel}</span>
                )}
            </div>

            {/* Bottom Controls & Quick Voice Prompts */}
            <div className="w-full flex flex-col items-center gap-3 pt-2 z-10">
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar max-w-full py-1">
                    {quickChips.map((item, idx) => {
                        const Icon = item.icon;
                        return (
                            <button
                                key={idx}
                                onClick={() => onQuickChip(item.text)}
                                className="px-3 py-1.5 rounded-full bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.08] hover:border-white/20 text-xs text-zinc-300 hover:text-white whitespace-nowrap transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer"
                            >
                                <Icon size={12} className="text-zinc-400" />
                                <span>{item.label}</span>
                            </button>
                        );
                    })}
                </div>

                <div className="flex items-center gap-3">
                    <button
                        type="button"
                        onClick={onToggleVoiceLoop}
                        className={`px-4 py-2.5 rounded-2xl border text-xs font-semibold flex items-center gap-2 transition-all active:scale-95 cursor-pointer ${
                            isVoiceLoopActive
                                ? 'bg-[#FF5B1F]/20 hover:bg-[#FF5B1F]/30 border-[#FF5B1F]/45 text-[#FF8A5B]'
                                : 'bg-[#FF5B1F] hover:bg-[#FF7138] border-transparent text-white shadow-lg shadow-[#FF5B1F]/35'
                        }`}
                    >
                        {isVoiceLoopActive ? (
                            <>
                                <MicOff size={15} />
                                <span>Stop Voice</span>
                            </>
                        ) : (
                            <>
                                <Mic size={15} />
                                <span>Start Talking</span>
                            </>
                        )}
                    </button>

                    {state === 'speaking' && (
                        <button
                            type="button"
                            onClick={onInterruptSpeech}
                            className="px-3.5 py-2.5 rounded-2xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-zinc-200 flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                        >
                            <Square size={12} className="fill-current" />
                            <span>Interrupt</span>
                        </button>
                    )}

                    <button
                        type="button"
                        onClick={onToggleMute}
                        className="p-2.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-300 hover:text-white transition-all active:scale-95 cursor-pointer"
                        title={isVoiceEnabled ? 'Mute Zeincy voice' : 'Unmute Zeincy voice'}
                    >
                        {isVoiceEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
                    </button>

                    <button
                        type="button"
                        onClick={onSwitchToChat}
                        className="px-3.5 py-2.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-zinc-300 hover:text-white transition-all active:scale-95 cursor-pointer"
                    >
                        Switch to Chat
                    </button>
                </div>
            </div>
        </div>
    );
};
