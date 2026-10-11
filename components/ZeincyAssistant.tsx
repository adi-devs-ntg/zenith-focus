import React, { useState, useEffect, useRef } from 'react';
import { 
    Bot, Sparkles, Send, Volume2, VolumeX, ShieldAlert, 
    Target, Play, Zap, CheckCircle2, Flame, RefreshCw, XCircle, 
    AlertTriangle, Copy, Check, Headphones, Compass, Award, 
    ChevronRight, ArrowUpRight, ShieldCheck, Activity,
    RotateCcw, X, Plus
} from 'lucide-react';
import { askZeincy, speakZeincy, stopZeincySpeech, getCohereApiKey, getAvailableVoices } from '../utils/cohere';
import { UserStats, Task } from '../types';
import { getTodayDateString } from '../utils/storage';

interface ZeincyAssistantProps {
    stats: UserStats;
    onStartSession?: (durationMinutes?: number, taskTitle?: string) => void;
    onSaveStats?: (updatedStats: UserStats) => void;
    onDeleteTask?: (id: string) => void;
    onToggleTask?: (id: string) => void;
    onAddTask?: (taskData: any) => void;
}

interface Message {
    id: string;
    sender: 'user' | 'zeincy';
    text: string;
    timestamp: Date;
}

export const ZeincyAssistant: React.FC<ZeincyAssistantProps> = ({ 
    stats, 
    onStartSession, 
    onSaveStats, 
    onDeleteTask, 
    onToggleTask, 
    onAddTask 
}) => {
    // Determine greeting: First-time intro vs daily friendly check-in
    const getInitialGreeting = (): Message => {
        const hasIntroduced = localStorage.getItem('zenith_has_introduced') === 'true';
        const pendingTasks = stats.tasks?.filter(t => !t.completed && t.title !== 'Primary Directive' && t.category !== 'mission') || [];
        
        const now = new Date();
        const hour = now.getHours();
        const timeGreeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
        const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        if (!hasIntroduced) {
            // First time signup / intro
            localStorage.setItem('zenith_has_introduced', 'true');
            return {
                id: 'init-intro',
                sender: 'zeincy',
                text: "Hey! I'm ZEINCY — your personal focus companion and accountability partner.\n\nI'm here to help you stay on track, cut out distractions, and hit your goals every single day. Let's make today count! What are you planning to work on first?",
                timestamp: new Date()
            };
        }

        // Returning sessions: Friendly, human, contextual greeting
        let greetingText = `${timeGreeting}! The current time is ${timeStr}.`;
        if (pendingTasks.length > 0) {
            const taskTitles = pendingTasks.slice(0, 3).map(t => `"${t.title}"`).join(', ');
            greetingText += ` You have ${pendingTasks.length} objective${pendingTasks.length > 1 ? 's' : ''} on your list: ${taskTitles}. Which one should we focus on right now?`;
        } else {
            greetingText += " All your current objectives are clear. Ready to set a new goal or start a focus session?";
        }

        return {
            id: 'init-daily',
            sender: 'zeincy',
            text: greetingText,
            timestamp: new Date()
        };
    };

    const [messages, setMessages] = useState<Message[]>(() => [getInitialGreeting()]);
    const [input, setInput] = useState('');
    const [newObjectiveInput, setNewObjectiveInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [copiedId, setCopiedId] = useState<string | null>(null);

    const getVoiceSettings = () => {
        const voice = localStorage.getItem('zenith_zeincy_voice') || 'google_uk_female';
        const isVoiceOn = localStorage.getItem('zenith_zeincy_voice_enabled') !== 'false';
        return { voice, isVoiceOn };
    };

    const messagesEndRef = useRef<HTMLDivElement>(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages, isLoading]);

    // Initial greeting voice
    useEffect(() => {
        const { voice, isVoiceOn } = getVoiceSettings();
        if (isVoiceOn && messages.length === 1) {
            speakZeincy(messages[0].text, voice, () => setIsSpeaking(false));
            setIsSpeaking(true);
        }
        return () => stopZeincySpeech();
    }, []);

    // Calculate context stats
    const todayStr = getTodayDateString();
    const todaySessions = stats.sessions?.filter(s => s.date === todayStr && s.verdict !== 'INVALID') || [];
    const completedSeconds = todaySessions.reduce((acc, s) => acc + s.duration, 0);
    const focusMinutes = Math.floor(completedSeconds / 60);

    const pendingTasks = stats.tasks?.filter(t => !t.completed && t.title !== 'Primary Directive' && t.category !== 'mission') || [];
    const habitsCompleted = stats.habits?.filter(h => h.records[todayStr]).length || 0;
    const totalHabits = stats.habits?.length || 0;
    const habitPercent = totalHabits > 0 ? Math.round((habitsCompleted / totalHabits) * 100) : 0;

    const handleSendMessage = async (textToSend?: string) => {
        const text = textToSend || input;
        if (!text.trim() || isLoading) return;

        const userMsg: Message = {
            id: Date.now().toString(),
            sender: 'user',
            text: text.trim(),
            timestamp: new Date()
        };

        const updatedMessages = [...messages, userMsg];
        setMessages(updatedMessages);
        if (!textToSend) setInput('');
        setIsLoading(true);

        // Command shortcuts detection
        const lower = text.toLowerCase();
        if (lower.includes('start') && (lower.includes('session') || lower.includes('timer') || lower.includes('focus') || lower.includes('deep work'))) {
            if (onStartSession) {
                onStartSession(25, pendingTasks[0]?.title || 'Focus Session');
            }
        }

        // Pass conversation history so Zeincy remembers the back-and-forth context
        const history = updatedMessages.slice(-8).map(m => ({
            role: m.sender,
            text: m.text
        }));

        const zeincyResponse = await askZeincy(text, {
            todayFocusMinutes: focusMinutes,
            pendingObjectives: pendingTasks.map(t => t.title),
            habitsCompleted: habitsCompleted,
            totalHabits: totalHabits
        }, history);

        const zeincyMsg: Message = {
            id: (Date.now() + 1).toString(),
            sender: 'zeincy',
            text: zeincyResponse,
            timestamp: new Date()
        };

        setMessages(prev => [...prev, zeincyMsg]);
        setIsLoading(false);

        const { voice, isVoiceOn } = getVoiceSettings();
        if (isVoiceOn) {
            setIsSpeaking(true);
            speakZeincy(zeincyResponse, voice, () => setIsSpeaking(false));
        }
    };

    const handleClearChat = () => {
        stopZeincySpeech();
        setIsSpeaking(false);
        setMessages([getInitialGreeting()]);
    };

    const handleCopy = (id: string, text: string) => {
        navigator.clipboard.writeText(text);
        setCopiedId(id);
        setTimeout(() => setCopiedId(null), 2000);
    };

    const handleSpeakAgain = (text: string) => {
        const { voice } = getVoiceSettings();
        setIsSpeaking(true);
        speakZeincy(text, voice, () => setIsSpeaking(false));
    };

    const starterProtocols = [
        {
            title: "The 15-Minute Trap",
            subtitle: "Reverse-psychology wager: bet you can't lock in for 15m unbroken",
            icon: Zap,
            badge: "PSYCH WAGER",
            query: "Propose a 15-minute high-stakes focus bet. Dare me to execute without looking away."
        },
        {
            title: "Subconscious Audit",
            subtitle: "Expose the exact psychological excuse I'm entertaining right now",
            icon: Flame,
            badge: "REALITY CHECK",
            query: "Analyze my behavior and dismantle the rationalization I'm currently using to procrastinate."
        },
        {
            title: "Machiavellian Leverage",
            subtitle: "Pinpoint the single objective yielding disproportionate power",
            icon: Target,
            badge: "LEVERAGE",
            query: "Look at my pending objectives. Which single task gives me the most unfair advantage if executed right now?"
        },
        {
            title: "Dopamine Baseline Reset",
            subtitle: "Diagnose my attention span and break my cheap dopamine cycle",
            icon: CheckCircle2,
            badge: "NEURO AUDIT",
            query: "Audit my attention discipline and give me a psychological protocol to reset my dopamine receptors."
        },
    ];

    const quickChips = [
        { label: "Call My Bluff", icon: Flame, text: "Call my bluff. Tell me what uncomfortable truth about my discipline I'm avoiding." },
        { label: "15-Min Focus Bet", icon: Zap, text: "Challenge me to a 15-minute focus bet. I claim I'm ready." },
        { label: "Machiavellian Strike", icon: Target, text: "Which pending objective gives me maximum strategic leverage right now?" },
        { label: "Dopamine Audit", icon: AlertTriangle, text: "Diagnose my cheap dopamine consumption today and give me an intellectual reset." },
        { label: "Hypothetical Surrender", icon: RotateCcw, text: "Give me permission to quit right now, but make me feel the exact cost of doing so." }
    ];

    return (
        <div className="w-full h-full flex flex-col bg-transparent text-zinc-100 font-sans p-6 overflow-hidden select-none">
            
            {/* TOP HEADER */}
            <header className="flex items-center justify-between p-3.5 px-5 bg-black/30 border border-white/10 rounded-2xl backdrop-blur-xl shrink-0 mb-4 shadow-lg shadow-black/40">
                <div className="flex items-center gap-3.5">
                    <div className="relative group">
                        <div className="w-10 h-10 rounded-xl bg-white/[0.06] border border-white/15 text-zinc-100 flex items-center justify-center shadow-md">
                            <Bot size={20} className="text-zinc-200" />
                        </div>
                        {isSpeaking ? (
                            <div className="absolute -bottom-1 -right-1 flex items-center gap-0.5 bg-black/90 border border-emerald-500/50 px-1 py-0.5 rounded-full">
                                <span className="w-1 h-2 bg-emerald-400 rounded-full animate-pulse" />
                                <span className="w-1 h-3.5 bg-emerald-400 rounded-full animate-pulse delay-75" />
                                <span className="w-1 h-2 bg-emerald-400 rounded-full animate-pulse delay-150" />
                            </div>
                        ) : (
                            <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-500/80 border-2 border-black rounded-full" />
                        )}
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h2 className="text-sm font-mono font-bold tracking-wider text-white">ZEINCY AI</h2>
                            <span className="px-2 py-0.5 rounded-md bg-white/[0.08] border border-white/10 text-[9px] font-mono font-semibold text-zinc-300 tracking-wider">
                                COGNITIVE STRATEGIST
                            </span>
                        </div>
                        <p className="text-[10px] text-zinc-400 flex items-center gap-1.5 mt-0.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                            <span>Neural Leverage • Active</span>
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    {/* Reset / Clear Conversation */}
                    <button
                        onClick={handleClearChat}
                        className="px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-zinc-300 hover:text-white text-xs font-mono flex items-center gap-1.5 transition-colors"
                        title="Clear & Reset Conversation"
                    >
                        <RotateCcw size={13} />
                        <span>Reset</span>
                    </button>
                </div>
            </header>

            {/* MAIN WORKSPACE GRID */}
            <main className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-4 min-h-0 overflow-hidden">

                {/* CHAT CONSOLE (2 COLS) */}
                <section className="lg:col-span-2 flex flex-col bg-black/30 border border-white/10 rounded-2xl p-4 md:p-5 overflow-hidden shadow-xl backdrop-blur-xl">
                    
                    {/* Message Stream */}
                    <div className="flex-1 overflow-y-auto space-y-4 pr-2 custom-scrollbar">
                        {messages.map((msg) => {
                            const isZeincy = msg.sender === 'zeincy';
                            return (
                                <div
                                    key={msg.id}
                                    className={`flex gap-3 group ${isZeincy ? 'justify-start' : 'justify-end'}`}
                                >
                                    {isZeincy && (
                                        <div className="w-7 h-7 rounded-lg bg-white/[0.08] border border-white/15 text-zinc-300 shrink-0 flex items-center justify-center font-mono font-bold text-[11px] shadow-sm mt-0.5">
                                            Z
                                        </div>
                                    )}

                                    <div className={`flex flex-col ${isZeincy ? 'items-start' : 'items-end'} max-w-[84%]`}>
                                        <div className="flex items-center gap-2 mb-1 px-1">
                                            <span className="text-[10px] font-mono tracking-wider text-zinc-400 font-semibold uppercase">
                                                {isZeincy ? 'Zeincy' : 'You'}
                                            </span>
                                            <span className="text-[10px] font-mono text-zinc-500">
                                                {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                            </span>
                                        </div>

                                        <div
                                            className={`p-3.5 md:p-4 rounded-2xl text-xs md:text-sm leading-relaxed transition-all relative ${
                                                isZeincy
                                                    ? 'bg-black/50 border border-white/10 text-zinc-200 rounded-tl-sm shadow-md backdrop-blur-md'
                                                    : 'bg-white/[0.12] border border-white/20 text-white rounded-tr-sm shadow-md backdrop-blur-md'
                                            }`}
                                        >
                                            <p className="whitespace-pre-wrap">{msg.text}</p>

                                            {isZeincy && (
                                                <div className="flex items-center gap-1.5 mt-3 pt-2 border-t border-white/10">
                                                    <button
                                                        onClick={() => handleCopy(msg.id, msg.text)}
                                                        className="p-1 px-2 rounded-md bg-black/40 hover:bg-white/10 border border-white/10 text-zinc-400 hover:text-zinc-200 text-[10px] font-mono flex items-center gap-1 transition-colors"
                                                        title="Copy text"
                                                    >
                                                        {copiedId === msg.id ? (
                                                            <>
                                                                <Check size={11} className="text-emerald-400" />
                                                                <span className="text-emerald-400">Copied</span>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <Copy size={11} />
                                                                <span>Copy</span>
                                                            </>
                                                        )}
                                                    </button>
                                                    <button
                                                        onClick={() => handleSpeakAgain(msg.text)}
                                                        className="p-1 px-2 rounded-md bg-black/40 hover:bg-white/10 border border-white/10 text-zinc-400 hover:text-zinc-200 text-[10px] font-mono flex items-center gap-1 transition-colors"
                                                        title="Speak aloud"
                                                    >
                                                        <Headphones size={11} />
                                                        <span>Listen</span>
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}

                        {/* STARTER PROTOCOL CARDS */}
                        {messages.length <= 1 && (
                            <div className="pt-2 pb-1 animate-fadeIn">
                                <div className="flex items-center gap-2 mb-3">
                                    <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-400 font-bold">
                                        Operational Protocols
                                    </span>
                                    <div className="flex-1 h-px bg-white/10" />
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    {starterProtocols.map((protocol, idx) => {
                                        const Icon = protocol.icon;
                                        return (
                                            <button
                                                key={idx}
                                                onClick={() => handleSendMessage(protocol.query)}
                                                className="p-3.5 rounded-xl bg-black/40 hover:bg-white/[0.06] border border-white/10 hover:border-white/20 text-left transition-all duration-200 group flex flex-col justify-between shadow-sm active:scale-[0.99] backdrop-blur-md"
                                            >
                                                <div className="flex items-start justify-between gap-2 mb-2">
                                                    <div className="p-2 rounded-lg bg-white/[0.05] border border-white/10 text-zinc-300 group-hover:text-white transition-colors">
                                                        <Icon size={16} />
                                                    </div>
                                                    <span className="text-[9px] font-mono px-2 py-0.5 rounded bg-white/[0.05] border border-white/10 text-zinc-400 group-hover:text-zinc-200">
                                                        {protocol.badge}
                                                    </span>
                                                </div>
                                                <div>
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-xs font-bold text-zinc-200 group-hover:text-white transition-colors">
                                                            {protocol.title}
                                                        </span>
                                                        <ArrowUpRight size={12} className="text-zinc-500 group-hover:text-zinc-300 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                                                    </div>
                                                    <p className="text-[10px] text-zinc-400 mt-1 line-clamp-1">
                                                        {protocol.subtitle}
                                                    </p>
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {isLoading && (
                            <div className="flex gap-3 items-center text-zinc-400 text-xs font-mono py-2">
                                <div className="w-7 h-7 rounded-lg bg-white/[0.08] border border-white/10 shrink-0 flex items-center justify-center">
                                    <Sparkles size={13} className="animate-spin text-zinc-400" />
                                </div>
                                <div className="flex items-center gap-1 bg-black/50 border border-white/10 px-3 py-2 rounded-xl backdrop-blur-md">
                                    <span className="text-zinc-400 text-xs font-medium">Analyzing state</span>
                                    <span className="flex gap-1 ml-2">
                                        <span className="w-1.5 h-1.5 bg-zinc-400 rounded-full animate-bounce [animation-delay:-0.3s]" />
                                        <span className="w-1.5 h-1.5 bg-zinc-400 rounded-full animate-bounce [animation-delay:-0.15s]" />
                                        <span className="w-1.5 h-1.5 bg-zinc-400 rounded-full animate-bounce" />
                                    </span>
                                </div>
                            </div>
                        )}
                        <div ref={messagesEndRef} />
                    </div>

                    {/* Quick Command Suggestion Chips */}
                    <div className="flex items-center gap-2 py-2.5 overflow-x-auto no-scrollbar shrink-0 border-t border-white/10">
                        {quickChips.map((item, idx) => {
                            const Icon = item.icon;
                            return (
                                <button
                                    key={idx}
                                    onClick={() => handleSendMessage(item.text)}
                                    className="px-3 py-1.5 rounded-full bg-black/40 hover:bg-white/[0.08] border border-white/10 hover:border-white/20 text-xs text-zinc-300 hover:text-white whitespace-nowrap transition-all duration-150 flex items-center gap-1.5 shadow-sm active:scale-95 backdrop-blur-md"
                                >
                                    <Icon size={12} className="text-zinc-400" />
                                    <span>{item.label}</span>
                                </button>
                            );
                        })}
                    </div>

                    {/* Input Bar */}
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            handleSendMessage();
                        }}
                        className="flex items-center gap-2 pt-1 shrink-0"
                    >
                        <div className="flex-1 relative flex items-center bg-black/50 border border-white/10 focus-within:border-white/30 rounded-xl transition-all shadow-inner backdrop-blur-md">
                            <input
                                type="text"
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                placeholder="Provoke Zeincy: confess an excuse, request an audit, or accept a focus bet..."
                                className="w-full bg-transparent px-4 py-2.5 text-xs md:text-sm text-zinc-100 placeholder:text-zinc-500 outline-none font-sans"
                            />
                            <span className="hidden md:inline-block pr-3 text-[10px] font-mono text-zinc-500">
                                ↵ Enter
                            </span>
                        </div>
                        <button
                            type="submit"
                            disabled={!input.trim() || isLoading}
                            className="p-2.5 px-3.5 bg-white hover:bg-zinc-200 disabled:opacity-30 disabled:hover:bg-white text-black rounded-xl font-bold transition-all shadow-md active:scale-95 shrink-0 flex items-center gap-1.5 text-xs font-mono"
                            title="Send Command"
                        >
                            <Send size={14} />
                            <span className="hidden sm:inline">Execute</span>
                        </button>
                    </form>
                </section>

                {/* RIGHT SIDEBAR: STATS & ACTIVE EXECUTION */}
                <aside className="flex flex-col gap-3.5 overflow-y-auto pr-0.5 custom-scrollbar">

                    {/* DAILY FOCUS & HABIT STATS */}
                    <div className="bg-black/30 border border-white/10 rounded-2xl p-4 space-y-3 shadow-lg backdrop-blur-xl">
                        <div className="flex items-center justify-between pb-2 border-b border-white/10">
                            <span className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-200 flex items-center gap-1.5">
                                <Zap size={14} className="text-amber-400/90" />
                                <span>Daily Execution</span>
                            </span>
                            <span className="text-[10px] font-mono text-zinc-400">TODAY</span>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                            <div className="p-3 bg-black/40 border border-white/5 rounded-xl">
                                <span className="text-[10px] font-mono text-zinc-400 uppercase block mb-1">Focus Time</span>
                                <div className="flex items-baseline gap-1">
                                    <span className="text-lg font-bold font-mono text-zinc-100">{focusMinutes}</span>
                                    <span className="text-xs font-mono text-zinc-400">min</span>
                                </div>
                            </div>
                            <div className="p-3 bg-black/40 border border-white/5 rounded-xl">
                                <span className="text-[10px] font-mono text-zinc-400 uppercase block mb-1">Habit Purity</span>
                                <div className="flex items-baseline justify-between">
                                    <span className="text-lg font-bold font-mono text-zinc-100">{habitsCompleted}/{totalHabits}</span>
                                    <span className="text-[10px] font-mono text-zinc-300">{habitPercent}%</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* COGNITIVE SHIELD CARD */}
                    <div className="bg-black/30 border border-white/10 rounded-2xl p-3.5 space-y-2 shadow-lg backdrop-blur-xl">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5">
                                <ShieldCheck size={14} className="text-emerald-400" />
                                <span className="text-xs font-mono font-bold text-zinc-200 uppercase tracking-wider">
                                    Mindset Guard
                                </span>
                            </div>
                            <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-emerald-950/40 border border-emerald-800/50 text-emerald-300 uppercase">
                                Active
                            </span>
                        </div>
                        <p className="text-[11px] text-zinc-400 leading-relaxed">
                            "You don't lack discipline. You keep giving distractions permission. Direct your next move."
                        </p>
                    </div>

                    {/* PENDING OBJECTIVES */}
                    <div className="bg-black/30 border border-white/10 rounded-2xl p-4 flex-1 flex flex-col space-y-2.5 min-h-[240px] shadow-lg backdrop-blur-xl">
                        <div className="flex items-center justify-between pb-2 border-b border-white/10">
                            <div className="flex items-center gap-1.5">
                                <Target size={14} className="text-zinc-400" />
                                <span className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-200">
                                    Pending Objectives
                                </span>
                            </div>
                            <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-md bg-white/10 text-zinc-300">
                                {pendingTasks.length}
                            </span>
                        </div>

                        <div className="flex-1 overflow-y-auto space-y-2 custom-scrollbar pr-0.5">
                            {pendingTasks.length > 0 ? (
                                pendingTasks.map((task) => {
                                    const isHigh = task.priority === 'high';
                                    return (
                                        <div 
                                            key={task.id} 
                                            className="p-2.5 rounded-xl bg-black/40 border border-white/5 hover:border-white/20 flex items-center justify-between gap-2 transition-all group"
                                        >
                                            <div className="min-w-0 flex-1">
                                                <p className="text-xs font-semibold text-zinc-200 truncate group-hover:text-white" title={task.title}>
                                                    {task.title}
                                                </p>
                                                <div className="flex items-center gap-1.5 mt-0.5">
                                                    <span className={`w-1.5 h-1.5 rounded-full ${isHigh ? 'bg-rose-400' : 'bg-zinc-500'}`} />
                                                    <span className="text-[9px] font-mono text-zinc-400 uppercase tracking-wider">
                                                        {task.priority || 'NORMAL'}
                                                    </span>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-1 shrink-0">
                                                <button
                                                    onClick={() => {
                                                        if (onStartSession) onStartSession(25, task.title);
                                                        handleSendMessage(`I'm starting task: ${task.title}`);
                                                    }}
                                                    className="px-2 py-1 bg-white/10 hover:bg-white text-zinc-200 hover:text-black border border-white/10 text-[10px] font-mono uppercase tracking-wider rounded-lg transition-all flex items-center gap-1 active:scale-95"
                                                    title="Start Focus"
                                                >
                                                    <Play size={9} fill="currentColor" />
                                                    <span className="hidden sm:inline">Focus</span>
                                                </button>
                                                {onToggleTask && (
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            onToggleTask(task.id);
                                                        }}
                                                        className="p-1.5 text-zinc-500 hover:text-emerald-400 hover:bg-emerald-500/10 rounded-lg transition-colors"
                                                        title="Mark Completed"
                                                    >
                                                        <Check size={13} />
                                                    </button>
                                                )}
                                                {onDeleteTask && (
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            onDeleteTask(task.id);
                                                        }}
                                                        className="p-1.5 text-zinc-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors cursor-pointer"
                                                        title="Delete Objective"
                                                    >
                                                        <X size={13} />
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })
                            ) : (
                                <div className="h-full flex flex-col items-center justify-center text-center p-3 py-6">
                                    <CheckCircle2 size={18} className="text-zinc-500 mb-1" />
                                    <span className="text-xs font-mono text-zinc-400 uppercase">All objectives completed</span>
                                </div>
                            )}
                        </div>

                        {/* Quick Add Objective directly from AI Console */}
                        {onAddTask && (
                            <div className="pt-2 border-t border-white/10 flex items-center gap-1.5 shrink-0">
                                <input
                                    type="text"
                                    placeholder="+ Add objective to console..."
                                    value={newObjectiveInput}
                                    onChange={(e) => setNewObjectiveInput(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' && newObjectiveInput.trim()) {
                                            onAddTask({
                                                title: newObjectiveInput.trim(),
                                                priority: 'medium',
                                                color: '#a3e635',
                                                category: 'objective',
                                                defaultDuration: 45
                                            });
                                            setNewObjectiveInput('');
                                        }
                                    }}
                                    className="flex-1 bg-black/50 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-500 outline-none focus:border-white/30 font-sans"
                                />
                                {newObjectiveInput.trim() && (
                                    <button
                                        onClick={() => {
                                            if (newObjectiveInput.trim()) {
                                                onAddTask({
                                                    title: newObjectiveInput.trim(),
                                                    priority: 'medium',
                                                    color: '#a3e635',
                                                    category: 'objective',
                                                    defaultDuration: 45
                                                });
                                                setNewObjectiveInput('');
                                            }
                                        }}
                                        className="p-1.5 bg-white text-black hover:bg-zinc-200 rounded-lg transition-all text-xs font-mono font-bold"
                                        title="Add Objective"
                                    >
                                        <Plus size={12} />
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                </aside>

            </main>

            <style dangerouslySetInnerHTML={{__html: `
                .custom-scrollbar::-webkit-scrollbar { width: 4px; }
                .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
                .custom-scrollbar::-webkit-scrollbar-thumb { background-color: rgba(255, 255, 255, 0.12); border-radius: 10px; }
                .custom-scrollbar::-webkit-scrollbar-thumb:hover { background-color: rgba(255, 255, 255, 0.25); }
                @keyframes fadeIn {
                    from { opacity: 0; transform: translateY(6px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                .animate-fadeIn {
                    animation: fadeIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
                }
            `}} />
        </div>
    );
};


