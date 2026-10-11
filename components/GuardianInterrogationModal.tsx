import React, { useState, useEffect, useRef } from 'react';
import { 
    Shield, CheckCircle2, ArrowRight, ExternalLink, RefreshCw, 
    X, ShieldAlert, Clock, AlertTriangle, Send, Film, 
    Bookmark, BookOpen, AlertCircle, Sparkles
} from 'lucide-react';
import { evaluateAccessIntent, IntentEvaluationResult, speakZeincy } from '../utils/cohere';

interface GuardianInterrogationModalProps {
    appName: string;
    processId?: number;
    winTitle?: string;
    remainingQuota?: number;
    appLimit?: number;
    appUsed?: number;
    isQuotaExhausted?: boolean;
    hasCompletedAllObjectives?: boolean;
    dailyGoalMet?: boolean;
    onClose?: () => void;
    onGrantAccess?: (appName: string, reminderMinutes?: number, reason?: string) => void;
    onNavigateSafeViewer?: () => void;
}

export const GuardianInterrogationModal: React.FC<GuardianInterrogationModalProps> = ({
    appName,
    processId,
    winTitle,
    remainingQuota = 30,
    appLimit = 30,
    appUsed = 0,
    isQuotaExhausted = false,
    hasCompletedAllObjectives,
    dailyGoalMet = false,
    onClose,
    onGrantAccess,
    onNavigateSafeViewer
}) => {
    const isInstagram = appName.toLowerCase().includes('instagram');
    const [reasonInput, setReasonInput] = useState('');
    const [selectedDuration, setSelectedDuration] = useState<number>(isInstagram ? 2 : 5);
    const [isEvaluating, setIsEvaluating] = useState(false);
    const [evaluationResult, setEvaluationResult] = useState<IntentEvaluationResult | null>(null);
    const [isEmergencyOverrideActive, setIsEmergencyOverrideActive] = useState(false);
    const hasPromptedVoiceRef = useRef(false);

    // Initial voice prompt from Zeincy
    useEffect(() => {
        if (!hasPromptedVoiceRef.current) {
            hasPromptedVoiceRef.current = true;
            if (isQuotaExhausted && !isEmergencyOverrideActive) {
                speakZeincy(`Your daily allocation for ${appName} is fully consumed. State if you have an urgent 2-minute study reference to extract.`);
            } else if (dailyGoalMet) {
                speakZeincy(`Today's focus session goal is met. State your operational intent for ${appName}.`);
            } else {
                speakZeincy(`Why are you opening ${appName}? State your intent.`);
            }
        }
    }, [appName, isQuotaExhausted, dailyGoalMet, isEmergencyOverrideActive]);

    const handleEvaluateIntent = async (overrideReason?: string, overrideDuration?: number) => {
        const textToEvaluate = overrideReason || reasonInput;
        const durationToUse = overrideDuration || selectedDuration;
        if (!textToEvaluate.trim() || isEvaluating) return;

        setIsEvaluating(true);
        try {
            const result = await evaluateAccessIntent(
                appName, 
                textToEvaluate.trim(), 
                winTitle, 
                hasCompletedAllObjectives,
                remainingQuota,
                appLimit,
                appUsed,
                dailyGoalMet,
                durationToUse
            );
            setEvaluationResult(result);
            speakZeincy(result.message);

            // If denied or redirected to safe viewer, terminate external process
            if ((result.verdict === 'DENIED' || result.verdict === 'USE_SAFE_VIEWER') && processId && window.electronAPI?.killProcess) {
                window.electronAPI.killProcess(processId);
            }
        } catch (err) {
            console.error('[Interrogation Error]', err);
        } finally {
            setIsEvaluating(false);
        }
    };

    // Refined presets with tasteful, subtle color badges and clean icons
    const presetChips = [
        { 
            label: 'Study Notes & Reel Reference (2m)', 
            icon: Bookmark,
            color: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20 group-hover:border-indigo-500/40',
            iconColor: 'text-indigo-400',
            text: 'I need 2 minutes to extract notes from my saved study reels on Instagram for my study session',
            duration: 2
        },
        { 
            label: 'Video & Editing Assets (5m)', 
            icon: Film,
            color: 'text-sky-400 bg-sky-500/10 border-sky-500/20 group-hover:border-sky-500/40',
            iconColor: 'text-sky-400',
            text: 'For my editing, I need to download video and design assets and references',
            duration: 5
        },
        { 
            label: 'Study & Tutorials (Safe Portal)', 
            icon: BookOpen,
            color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20 group-hover:border-emerald-500/40',
            iconColor: 'text-emerald-400',
            text: 'I need to study tutorials, educational research, and course materials',
            duration: 5
        },
        { 
            label: 'Urgent Direct Message (2m)', 
            icon: AlertCircle,
            color: 'text-rose-400 bg-rose-500/10 border-rose-500/20 group-hover:border-rose-500/40',
            iconColor: 'text-rose-400',
            text: 'Critical urgent emergency communication and direct message reply',
            duration: 2
        }
    ];

    const quotaPercent = Math.min(100, Math.round((appUsed / (appLimit || 30)) * 100));
    const effectiveExhausted = isQuotaExhausted && !isEmergencyOverrideActive;

    return (
        <div className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 font-sans select-none">
            {/* Modal Card with crisp border and clean contrast */}
            <div className="max-w-2xl w-full bg-[#0e0e13] border border-zinc-800 rounded-3xl p-6 sm:p-8 relative shadow-2xl">
                
                {/* Fixed Clean Close Button in Top-Right Corner */}
                {onClose && (
                    <button
                        onClick={onClose}
                        className="absolute top-5 right-5 w-8 h-8 rounded-full bg-zinc-900/90 border border-zinc-700/80 hover:border-zinc-500 hover:bg-zinc-800 flex items-center justify-center text-zinc-400 hover:text-white transition-all cursor-pointer shadow-sm z-20"
                        title="Close / Return to Focus"
                    >
                        <X size={15} />
                    </button>
                )}

                {/* Header Section */}
                <div className="flex items-start justify-between pb-5 mb-5 border-b border-zinc-800/80 pr-10">
                    <div className="flex items-center gap-3.5">
                        <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/25 flex items-center justify-center text-indigo-400 shrink-0">
                            <Shield size={20} />
                        </div>

                        <div>
                            <div className="flex items-center gap-2 flex-wrap">
                                <span className="px-2.5 py-0.5 rounded-md bg-indigo-500/10 border border-indigo-500/20 text-[10px] font-mono font-medium tracking-wider text-indigo-300 uppercase">
                                    Guardian AI // Intent Audit
                                </span>
                                {dailyGoalMet && (
                                    <span className="px-2.5 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-mono text-emerald-300 uppercase font-medium flex items-center gap-1">
                                        <Sparkles size={11} className="text-emerald-400" />
                                        Goal Met
                                    </span>
                                )}
                            </div>
                            <h2 className="text-base font-bold text-white tracking-wide mt-1 flex items-center gap-2 truncate">
                                Target: <span className="text-indigo-200">{appName}</span>
                                {winTitle && winTitle.toLowerCase() !== appName.toLowerCase() && (
                                    <span className="text-xs text-zinc-500 font-normal truncate max-w-[200px]">
                                        ({winTitle})
                                    </span>
                                )}
                            </h2>
                        </div>
                    </div>

                    {/* Quota Telemetry */}
                    <div className="hidden sm:flex flex-col items-end shrink-0">
                        <div className="flex items-center gap-1.5 text-xs font-mono font-semibold text-zinc-300">
                            <Clock size={13} className="text-amber-400" />
                            <span className="text-amber-300/90">{remainingQuota}m Available</span>
                            <span className="text-zinc-600">/</span>
                            <span className="text-zinc-500">{appLimit}m</span>
                        </div>
                        <div className="w-28 h-1.5 bg-zinc-800 rounded-full mt-1.5 overflow-hidden">
                            <div 
                                className={`h-full transition-all duration-500 ${effectiveExhausted ? 'bg-rose-500' : 'bg-indigo-400'}`}
                                style={{ width: `${quotaPercent}%` }}
                            />
                        </div>
                        <span className="text-[9px] font-mono text-zinc-500 mt-1 uppercase">
                            {appUsed}m consumed
                        </span>
                    </div>
                </div>

                {/* Quota Exhausted Intercept Screen */}
                {effectiveExhausted ? (
                    <div className="p-6 rounded-2xl bg-zinc-900/60 border border-zinc-800 space-y-4 text-center">
                        <div className="w-12 h-12 rounded-full bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400 mx-auto">
                            <AlertTriangle size={20} />
                        </div>
                        <div className="space-y-1.5">
                            <h3 className="text-sm font-semibold uppercase tracking-wider text-rose-300">
                                Daily Allocation Exhausted ({appUsed}/{appLimit}m Used)
                            </h3>
                            <p className="text-xs text-zinc-400 max-w-md mx-auto">
                                You have consumed your allocated daily time for {appName}. Return to focus or request an emergency 2-minute note extraction.
                            </p>
                        </div>
                        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                            <button
                                onClick={() => setIsEmergencyOverrideActive(true)}
                                className="px-4 py-2.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-medium uppercase tracking-wider transition-all cursor-pointer"
                            >
                                2-Min Emergency Note Extraction
                            </button>
                            <button
                                onClick={onClose}
                                className="px-5 py-2.5 bg-white hover:bg-zinc-200 text-black font-semibold text-xs uppercase tracking-wider rounded-xl transition-all cursor-pointer"
                            >
                                Return to Focus
                            </button>
                        </div>
                    </div>
                ) : !evaluationResult ? (
                    /* Inquiry Form */
                    <div className="space-y-5">
                        {/* Context Header */}
                        <div className="p-4 rounded-2xl bg-zinc-900/60 border border-zinc-800 space-y-1.5">
                            <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
                                <span className="text-indigo-400 font-medium">
                                    {dailyGoalMet ? "Goal Completed • Intent Check" : "Active Focus Shield"}
                                </span>
                                <span className="font-semibold text-zinc-300">{selectedDuration} Min Countdown</span>
                            </div>
                            <h3 className="text-base font-semibold text-white tracking-tight">
                                State your operational intent for <span className="text-indigo-300 font-bold">{appName}</span>
                            </h3>
                            <p className="text-xs text-zinc-400 leading-relaxed">
                                {dailyGoalMet 
                                    ? "State if you need a specific study reference or editing asset before continuing."
                                    : "Feed consumption is blocked. State what specific resource or asset you need to retrieve."}
                            </p>
                        </div>

                        {/* Duration Selector Tabs with Tasteful Accent Highlights */}
                        <div className="flex items-center gap-2">
                            <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500 mr-1">
                                Duration:
                            </span>
                            {[
                                { min: 1, label: '1 Min Quick Check', activeClass: 'bg-amber-500/15 border-amber-500/40 text-amber-300' },
                                { min: 2, label: '2 Min Study Reel / Notes', activeClass: 'bg-indigo-500/15 border-indigo-500/40 text-indigo-300' },
                                { min: 5, label: '5 Min Emergency Window', activeClass: 'bg-rose-500/15 border-rose-500/40 text-rose-300' }
                            ].map((d) => (
                                <button
                                    key={d.min}
                                    type="button"
                                    onClick={() => setSelectedDuration(d.min)}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                                        selectedDuration === d.min
                                            ? `${d.activeClass} border shadow-sm font-semibold`
                                            : 'bg-zinc-900/70 border border-zinc-800 text-zinc-400 hover:text-white'
                                    }`}
                                >
                                    {d.label}
                                </button>
                            ))}
                        </div>

                        {/* Quick Presets with Tasteful Icons and Subtle Accents */}
                        <div className="space-y-2">
                            <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-widest text-zinc-500">
                                <span>Quick Presets</span>
                                <span>Auto-Audited</span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {presetChips.map((chip, idx) => {
                                    const Icon = chip.icon;
                                    return (
                                        <button
                                            key={idx}
                                            disabled={isEvaluating}
                                            onClick={() => {
                                                setReasonInput(chip.text);
                                                setSelectedDuration(chip.duration);
                                                handleEvaluateIntent(chip.text, chip.duration);
                                            }}
                                            className="p-3 text-left rounded-xl bg-zinc-900/70 border border-zinc-800 hover:border-zinc-700 hover:bg-zinc-850 transition-all text-xs text-zinc-300 group flex items-center justify-between cursor-pointer"
                                        >
                                            <span className="font-medium group-hover:text-white truncate pr-2 flex items-center gap-2">
                                                <div className={`w-6 h-6 rounded-lg flex items-center justify-center border ${chip.color}`}>
                                                    <Icon size={12} className={chip.iconColor} />
                                                </div>
                                                <span className="truncate">{chip.label}</span>
                                            </span>
                                            <ArrowRight size={13} className="text-zinc-600 group-hover:text-zinc-300 transition-colors shrink-0" />
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Input Area */}
                        <form 
                            onSubmit={(e) => {
                                e.preventDefault();
                                handleEvaluateIntent();
                            }}
                            className="space-y-3"
                        >
                            <div className="relative">
                                <textarea
                                    rows={3}
                                    value={reasonInput}
                                    onChange={(e) => setReasonInput(e.target.value)}
                                    placeholder="e.g. I need 2 minutes to open saved study reels and take notes on the algorithm tutorial..."
                                    className="w-full bg-zinc-900/90 border border-zinc-800 focus:border-indigo-500/50 rounded-2xl p-3.5 text-xs text-white placeholder:text-zinc-600 outline-none resize-none transition-all font-sans leading-relaxed"
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' && !e.shiftKey) {
                                            e.preventDefault();
                                            handleEvaluateIntent();
                                        }
                                    }}
                                />
                            </div>

                            <div className="flex items-center justify-between gap-3 pt-1">
                                <span className="text-[10px] font-mono text-zinc-500">
                                    Press Enter to submit intent
                                </span>

                                <button
                                    type="submit"
                                    disabled={!reasonInput.trim() || isEvaluating}
                                    className="px-6 py-2.5 rounded-xl bg-white text-black hover:bg-zinc-200 disabled:opacity-30 disabled:cursor-not-allowed font-semibold text-xs uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer shadow-sm"
                                >
                                    {isEvaluating ? (
                                        <>
                                            <RefreshCw size={13} className="animate-spin text-black" />
                                            <span>Auditing...</span>
                                        </>
                                    ) : (
                                        <>
                                            <Send size={13} />
                                            <span>Verify {selectedDuration}m Intent</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                ) : (
                    /* Evaluation Result View */
                    <div className="space-y-5">
                        {evaluationResult.verdict === 'APPROVED' && (
                            <div className="p-5 rounded-2xl bg-zinc-900 border border-emerald-500/30 space-y-4">
                                <div className="flex items-center justify-between flex-wrap gap-2">
                                    <div className="flex items-center gap-2 text-emerald-300 text-xs font-semibold uppercase tracking-wider">
                                        <CheckCircle2 size={16} className="text-emerald-400" />
                                        <span>{evaluationResult.reminderMinutes || selectedDuration}-Minute Window Authorized</span>
                                    </div>
                                    <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-mono text-emerald-300 font-medium">
                                        -{evaluationResult.reminderMinutes || selectedDuration}M DEDUCTED
                                    </span>
                                </div>

                                <p className="text-xs text-zinc-200 leading-relaxed italic border-l-2 border-emerald-500/60 pl-3 py-0.5">
                                    "{evaluationResult.message}"
                                </p>

                                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between text-[11px] font-mono text-emerald-300">
                                    <span>Lockout engages when timer expires.</span>
                                    <span className="font-semibold">{Math.max(0, remainingQuota - (evaluationResult.reminderMinutes || selectedDuration))}m quota left</span>
                                </div>

                                <div className="pt-2 flex justify-end">
                                    <button
                                        onClick={() => {
                                            const finalDuration = evaluationResult.reminderMinutes || selectedDuration;
                                            if (onGrantAccess) {
                                                onGrantAccess(appName, finalDuration, reasonInput);
                                            }
                                            if (onClose) onClose();
                                        }}
                                        className="w-full sm:w-auto px-6 py-2.5 bg-emerald-400 hover:bg-emerald-300 text-black font-semibold text-xs uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                                    >
                                        <span>Proceed to {appName}</span>
                                        <ArrowRight size={13} />
                                    </button>
                                </div>
                            </div>
                        )}

                        {evaluationResult.verdict === 'USE_SAFE_VIEWER' && (
                            <div className="p-5 rounded-2xl bg-zinc-900 border border-sky-500/30 space-y-3">
                                <div className="flex items-center gap-2 text-sky-300 text-xs font-semibold uppercase tracking-wider">
                                    <BookOpen size={16} className="text-sky-400" />
                                    <span>Safe Study Portal Recommended</span>
                                </div>
                                <p className="text-xs text-zinc-200 leading-relaxed border-l-2 border-sky-500/60 pl-3 py-0.5">
                                    "{evaluationResult.message}"
                                </p>
                                <p className="text-xs text-zinc-400 leading-relaxed">
                                    Zenith Focus has a built-in distraction-free viewer with zero feed recommendations.
                                </p>
                                <div className="pt-2 flex flex-col sm:flex-row items-center gap-3">
                                    <button
                                        onClick={() => {
                                            if (onNavigateSafeViewer) onNavigateSafeViewer();
                                            if (onClose) onClose();
                                        }}
                                        className="w-full sm:w-auto flex-1 px-6 py-2.5 bg-sky-400 hover:bg-sky-300 text-black font-semibold text-xs uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
                                    >
                                        <span>Open Safe Study Portal</span>
                                        <ExternalLink size={13} />
                                    </button>
                                    <button
                                        onClick={onClose}
                                        className="w-full sm:w-auto px-4 py-2.5 border border-zinc-700 text-zinc-400 hover:text-white rounded-xl text-xs uppercase transition-colors cursor-pointer"
                                    >
                                        Return to Focus
                                    </button>
                                </div>
                            </div>
                        )}

                        {evaluationResult.verdict === 'DENIED' && (
                            <div className="p-5 rounded-2xl bg-zinc-900 border border-rose-500/30 space-y-4">
                                <div className="flex items-center gap-2 text-rose-300 text-xs font-semibold uppercase tracking-wider">
                                    <ShieldAlert size={16} className="text-rose-400" />
                                    <span>Intent Rejected</span>
                                </div>
                                <p className="text-xs text-zinc-200 leading-relaxed italic border-l-2 border-rose-500/60 pl-3 py-0.5">
                                    "{evaluationResult.message}"
                                </p>
                                <div className="pt-2 flex items-center justify-between gap-3">
                                    <button
                                        onClick={() => {
                                            setEvaluationResult(null);
                                            setReasonInput('');
                                        }}
                                        className="text-xs text-zinc-400 hover:text-white underline underline-offset-4 cursor-pointer"
                                    >
                                        Re-state Intent
                                    </button>
                                    <button
                                        onClick={onClose}
                                        className="px-6 py-2.5 bg-rose-500 hover:bg-rose-400 text-white font-semibold text-xs uppercase tracking-wider rounded-xl transition-all cursor-pointer shadow-sm"
                                    >
                                        Return to Focus
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};
