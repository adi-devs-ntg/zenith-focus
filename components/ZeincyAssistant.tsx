import React, { useState, useEffect, useRef } from 'react';
import { 
    Sparkles, Send, Volume2, VolumeX, 
    Target, Play, Zap, CheckCircle2, Flame, 
    Copy, Check, Headphones, Compass, 
    ChevronRight, ArrowUpRight, ShieldCheck,
    RotateCcw, X, Plus, Square, Calendar, Clock,
    Layers, MessageSquare, Feather, Trash2, Repeat, Bell
} from 'lucide-react';
import { askZeincy, speakZeincy, stopZeincySpeech, parseScheduleBatchWithAI } from '../utils/cohere';
import { UserStats, Task, ScheduledItem } from '../types';
import { getTodayDateString } from '../utils/storage';

interface ZeincyAssistantProps {
    stats: UserStats;
    onStartSession?: (durationMinutes?: number, taskTitle?: string) => void;
    onSaveStats?: (updatedStats: UserStats) => void;
    onDeleteTask?: (id: string) => void;
    onToggleTask?: (id: string) => void;
    onAddTask?: (taskData: any) => void;
    scheduledItems?: ScheduledItem[];
    onUpdateSchedule?: (items: ScheduledItem[]) => void;
    onNavigateToScheduler?: () => void;
}

interface Message {
    id: string;
    sender: 'user' | 'zeincy';
    text: string;
    timestamp: Date;
    scheduledTargets?: ScheduledItem[];
}

export const ZeincyAssistant: React.FC<ZeincyAssistantProps> = ({ 
    stats, 
    onStartSession, 
    onSaveStats, 
    onDeleteTask, 
    onToggleTask, 
    onAddTask,
    scheduledItems,
    onUpdateSchedule,
    onNavigateToScheduler
}) => {
    // Welcoming greeting
    const getInitialGreeting = (): Message => {
        const hasIntroduced = localStorage.getItem('zenith_has_introduced') === 'true';
        const pendingTasks = stats.tasks?.filter(t => !t.completed && t.title !== 'Primary Directive' && t.category !== 'mission') || [];
        
        const now = new Date();
        const hour = now.getHours();
        const timeGreeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
        const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        if (!hasIntroduced) {
            localStorage.setItem('zenith_has_introduced', 'true');
            return {
                id: 'init-intro',
                sender: 'zeincy',
                text: "I am Zeincy — your focus mentor, cognitive strategist, and daily partner.\n\nI understand the friction of starting and the noise that pulls your attention. You can talk to me for mental clarity, or simply tell me what to schedule (e.g., 'Study React at 4:30 PM'). What are we focusing on today?",
                timestamp: new Date()
            };
        }

        let greetingText = `${timeGreeting}. It is ${timeStr}.`;
        if (pendingTasks.length > 0) {
            const taskTitles = pendingTasks.slice(0, 3).map(t => `"${t.title}"`).join(', ');
            greetingText += ` You have ${pendingTasks.length} pending objective${pendingTasks.length > 1 ? 's' : ''}: ${taskTitles}. Which one shall we conquer first?`;
        } else {
            greetingText += " Your canvas is clear. Name a target, schedule a session, or let's lock in.";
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
    const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const [isVoiceEnabled, setIsVoiceEnabled] = useState(() => {
        return localStorage.getItem('zenith_zeincy_voice_enabled') !== 'false';
    });

    // Schedule Modal State
    const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
    const [scheduleActiveTab, setScheduleActiveTab] = useState<'create' | 'list'>('create');
    const [scheduleTitle, setScheduleTitle] = useState('');
    const [scheduleTime, setScheduleTime] = useState(() => {
        const d = new Date(Date.now() + 30 * 60 * 1000);
        return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
    });
    const [scheduleDuration, setScheduleDuration] = useState(45);
    const [scheduleCategory, setScheduleCategory] = useState<'focus' | 'work' | 'study' | 'habit' | 'break'>('focus');
    const [scheduleIsRepeating, setScheduleIsRepeating] = useState(false);
    const [scheduleFeedback, setScheduleFeedback] = useState<string | null>(null);

    const getVoice = () => {
        return localStorage.getItem('zenith_zeincy_voice') || 'google_uk_female';
    };

    const toggleVoice = () => {
        const next = !isVoiceEnabled;
        setIsVoiceEnabled(next);
        localStorage.setItem('zenith_zeincy_voice_enabled', next ? 'true' : 'false');
        if (!next) {
            handleStopSpeech();
        }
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
        if (isVoiceEnabled && messages.length === 1) {
            setIsSpeaking(true);
            setSpeakingMessageId(messages[0].id);
            speakZeincy(messages[0].text, getVoice(), () => {
                setIsSpeaking(false);
                setSpeakingMessageId(null);
            });
        }
        return () => stopZeincySpeech();
    }, []);

    const [completedTaskIds, setCompletedTaskIds] = useState<Set<string>>(new Set());

    // Context stats
    const todayStr = getTodayDateString();
    const todaySessions = stats.sessions?.filter(s => s.date === todayStr && s.verdict !== 'INVALID') || [];
    const completedSeconds = todaySessions.reduce((acc, s) => acc + s.duration, 0);
    const focusMinutes = Math.floor(completedSeconds / 60);

    const pendingTasks = (stats.tasks || []).filter(t => !t.completed && !completedTaskIds.has(t.id) && t.title !== 'Primary Directive' && t.category !== 'mission');
    const habitsCompleted = stats.habits?.filter(h => h.records[todayStr]).length || 0;
    const totalHabits = stats.habits?.length || 0;
    const habitPercent = totalHabits > 0 ? Math.round((habitsCompleted / totalHabits) * 100) : 0;

    const chatExchangeCountRef = useRef(0);

    const activeScheduledItems = (scheduledItems || stats.scheduledItems || []);

    // Natural Language Schedule / Task Request Detection
    const isScheduleOrTaskRequest = (text: string): boolean => {
        const lower = text.toLowerCase().trim();
        const hasTimeExpr = /\b(?:at\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?|\bin\s+\d+\s*(?:min|mins|minute|minutes|hour|hours|hr|hrs)\b|\b\d{1,2}(?::\d{2})\s*(?:am|pm)\b|\b(?:tomorrow|tonight)\b)/i.test(lower);
        const hasScheduleVerb = /\b(?:schedule|remind|reminder|routine|alert|timer|plan my day|book|block|target at|alarm)\b/i.test(lower);
        const hasAddTaskVerb = /^(?:add\s+(?:task|objective|goal|target|todo)|new\s+(?:task|objective|goal|target))\b/i.test(lower);

        return hasScheduleVerb || (hasTimeExpr && /\b(?:study|code|work|read|workout|run|write|build|practice|call|meet|finish|start|wake up|review|revise|exercise|math|dsa|react|python|java)\b/i.test(lower)) || hasAddTaskVerb;
    };

    const handleSendMessage = async (textToSend?: string) => {
        const text = textToSend || input;
        if (!text.trim() || isLoading) return;

        chatExchangeCountRef.current += 1;
        const currentCount = chatExchangeCountRef.current;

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

        const lower = text.toLowerCase();

        // 1. Direct "Start focus" intent
        if (lower.includes('start') && (lower.includes('session') || lower.includes('timer') || lower.includes('focus') || lower.includes('deep work'))) {
            if (onStartSession) {
                onStartSession(25, pendingTasks[0]?.title || 'Focus Session');
            }
        }

        // 2. Intelligent Scheduling & Task Integration
        let scheduledBatchItems: ScheduledItem[] | undefined = undefined;
        let zeincyResponse = '';

        if (isScheduleOrTaskRequest(text)) {
            // Check for simple task addition without a time
            const isPureTask = /^(?:add\s+(?:task|objective|goal|target|todo)[:\s]*|new\s+(?:task|objective|goal|target)[:\s]*)/i.test(lower) && !/\b(?:at|in|tomorrow|pm|am)\b/i.test(lower);
            
            if (isPureTask && onAddTask) {
                const cleanTitle = text.replace(/^(?:add\s+(?:task|objective|goal|target|todo)[:\s]*|new\s+(?:task|objective|goal|target)[:\s]*)/i, '').trim();
                if (cleanTitle) {
                    onAddTask({
                        title: cleanTitle,
                        priority: 'medium',
                        color: '#38bdf8',
                        category: 'objective',
                        defaultDuration: 45
                    });
                    zeincyResponse = `Captured: "${cleanTitle}". Added directly to your pending objectives. Ready when you are.`;
                }
            } else {
                // Natural Language Schedule Batch Parsing
                try {
                    const batch = await parseScheduleBatchWithAI(text);
                    if (batch.items && batch.items.length > 0) {
                        const isRepetitive = lower.includes('daily') || lower.includes('every day') || lower.includes('routine');
                        const newItems: ScheduledItem[] = batch.items.map((parsed, idx) => ({
                            id: `sched-${Date.now()}-${idx}-${Math.random().toString(36).substr(2, 4)}`,
                            title: parsed.title,
                            targetDateTime: parsed.targetDateTime,
                            timeFormatted: parsed.timeFormatted,
                            dateFormatted: parsed.dateFormatted,
                            description: parsed.description,
                            category: parsed.category || 'focus',
                            durationMinutes: parsed.durationMinutes || 45,
                            completed: false,
                            alerted: false,
                            createdAt: Date.now() + idx,
                            isRepeating: isRepetitive
                        }));

                        const currentList = scheduledItems || stats.scheduledItems || [];
                        const updated = [...currentList, ...newItems].sort((a, b) => 
                            new Date(a.targetDateTime).getTime() - new Date(b.targetDateTime).getTime()
                        );

                        if (onUpdateSchedule) {
                            onUpdateSchedule(updated);
                        }

                        // Also add the primary target to pending objectives for instant focus
                        if (onAddTask && newItems[0]) {
                            onAddTask({
                                title: newItems[0].title,
                                priority: 'high',
                                color: '#38bdf8',
                                category: 'objective',
                                defaultDuration: newItems[0].durationMinutes || 45
                            });
                        }

                        scheduledBatchItems = newItems;
                        zeincyResponse = batch.aiConfirmation || (newItems.length === 1 
                            ? `Scheduled "${newItems[0].title}" for ${newItems[0].timeFormatted}${isRepetitive ? ' (Daily Repetitive)' : ''}. Your timeline is armed.`
                            : `Deconstructed routine into ${newItems.length} timeline targets. All alerts armed.`);
                    }
                } catch (e) {
                    console.warn('[ZeincyAssistant] Schedule parse error:', e);
                }
            }
        }

        // 3. Fallback to conversational coaching if not scheduled
        if (!zeincyResponse) {
            const forceStartSession = currentCount >= 6;

            if (forceStartSession) {
                chatExchangeCountRef.current = 0;
                const targetTaskTitle = pendingTasks[0]?.title || 'Primary Objective';
                zeincyResponse = `We have discussed enough. Real mastery is forged in action, not analysis. Initiating a focus sprint for "${targetTaskTitle}". Take a breath, clear the desk, and let's go.`;
                
                if (onStartSession) {
                    setTimeout(() => {
                        onStartSession(25, targetTaskTitle);
                    }, 1200);
                }
            } else {
                const history = updatedMessages.slice(-8).map(m => ({
                    role: m.sender,
                    text: m.text
                }));

                const dailyGoalSec = stats.dailyGoalSeconds || 3600;
                const remainingMins = Math.max(0, Math.ceil((dailyGoalSec - completedSeconds) / 60));
                
                zeincyResponse = await askZeincy(text, {
                    todayFocusMinutes: focusMinutes,
                    remainingDailyFocusMinutes: remainingMins,
                    pendingObjectives: pendingTasks.map(t => t.title),
                    habitsCompleted: habitsCompleted,
                    totalHabits: totalHabits
                }, history);
            }
        }

        const zeincyMsg: Message = {
            id: (Date.now() + 1).toString(),
            sender: 'zeincy',
            text: zeincyResponse,
            timestamp: new Date(),
            scheduledTargets: scheduledBatchItems
        };

        setMessages(prev => [...prev, zeincyMsg]);
        setIsLoading(false);

        if (isVoiceEnabled) {
            setIsSpeaking(true);
            setSpeakingMessageId(zeincyMsg.id);
            speakZeincy(zeincyResponse, getVoice(), () => {
                setIsSpeaking(false);
                setSpeakingMessageId(null);
            });
        }
    };

    // Manual Schedule Handler from Modal
    const handleManualSchedule = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = scheduleTitle.trim();
        if (!trimmed) return;

        const todayDateStr = new Date().toISOString().split('T')[0];
        const targetDate = new Date(`${todayDateStr}T${scheduleTime || '12:00'}:00`);
        const formattedTime = targetDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        const newItem: ScheduledItem = {
            id: `sched-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
            title: trimmed,
            targetDateTime: targetDate.toISOString(),
            timeFormatted: formattedTime,
            dateFormatted: todayDateStr,
            category: scheduleCategory,
            durationMinutes: scheduleDuration,
            completed: false,
            alerted: false,
            createdAt: Date.now(),
            isRepeating: scheduleIsRepeating
        };

        const currentList = scheduledItems || stats.scheduledItems || [];
        const updated = [...currentList, newItem].sort((a, b) => 
            new Date(a.targetDateTime).getTime() - new Date(b.targetDateTime).getTime()
        );

        if (onUpdateSchedule) {
            onUpdateSchedule(updated);
        }

        if (onAddTask) {
            onAddTask({
                title: trimmed,
                priority: 'medium',
                color: '#38bdf8',
                category: 'objective',
                defaultDuration: scheduleDuration
            });
        }

        setScheduleTitle('');
        setScheduleFeedback(`Armed alert for "${trimmed}" at ${formattedTime} (${scheduleIsRepeating ? 'Daily' : 'Today'}).`);
        setTimeout(() => setScheduleFeedback(null), 3000);
    };

    const handleDeleteScheduledItem = (id: string) => {
        const currentList = scheduledItems || stats.scheduledItems || [];
        const updated = currentList.filter(item => item.id !== id);
        if (onUpdateSchedule) {
            onUpdateSchedule(updated);
        }
    };

    const handleStartScheduledItem = (item: ScheduledItem) => {
        setIsScheduleModalOpen(false);
        if (onStartSession) {
            onStartSession(item.durationMinutes || 45, item.title);
        }
        handleSendMessage(`Starting scheduled session: "${item.title}".`);
    };

    const handleClearChat = () => {
        stopZeincySpeech();
        setIsSpeaking(false);
        setSpeakingMessageId(null);
        setMessages([getInitialGreeting()]);
    };

    const handleCopy = (id: string, text: string) => {
        navigator.clipboard.writeText(text);
        setCopiedId(id);
        setTimeout(() => setCopiedId(null), 2000);
    };

    const handleStopSpeech = () => {
        stopZeincySpeech();
        setIsSpeaking(false);
        setSpeakingMessageId(null);
    };

    const handleSpeakAgain = (msgId: string, text: string) => {
        if (speakingMessageId === msgId) {
            handleStopSpeech();
            return;
        }
        setIsSpeaking(true);
        setSpeakingMessageId(msgId);
        speakZeincy(text, getVoice(), () => {
            setIsSpeaking(false);
            setSpeakingMessageId(null);
        });
    };

    // Helper: Render cleaned formatted text without raw markdown asterisks
    const renderFormattedText = (rawText: string) => {
        const lines = rawText.split('\n');
        return (
            <div className="space-y-1.5 font-normal">
                {lines.map((line, idx) => {
                    const trimmed = line.trim();
                    if (!trimmed) return <div key={idx} className="h-1" />;
                    
                    // Match bullet with bold header: * **Title:** content or - **Title:** content
                    const bulletMatch = trimmed.match(/^[*•-]\s*\*\*([^*]+)\*\*:\s*(.*)$/);
                    if (bulletMatch) {
                        return (
                            <div key={idx} className="flex items-start gap-2 py-0.5 text-xs text-zinc-200">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1.5 shrink-0" />
                                <span>
                                    <strong className="text-white font-medium">{bulletMatch[1]}:</strong>{' '}
                                    <span className="text-zinc-300">{bulletMatch[2]}</span>
                                </span>
                            </div>
                        );
                    }

                    // Match standalone bold header: **Title:** content
                    const boldMatch = trimmed.match(/^\*\*([^*]+)\*\*:\s*(.*)$/);
                    if (boldMatch) {
                        return (
                            <div key={idx} className="text-xs text-zinc-200 py-0.5">
                                <strong className="text-white font-medium">{boldMatch[1]}:</strong>{' '}
                                <span className="text-zinc-300">{boldMatch[2]}</span>
                            </div>
                        );
                    }

                    // Normal line with asterisks stripped cleanly
                    const cleaned = trimmed.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/^[*•-]\s+/, '');
                    return (
                        <p key={idx} className="text-sm leading-relaxed text-zinc-200 font-normal">
                            {cleaned}
                        </p>
                    );
                })}
            </div>
        );
    };

    // Thoughtful, serene prompt starters
    const starterProtocols = [
        {
            title: "15-Minute Momentum",
            subtitle: "Dare me to lock into an unbroken 15-minute sprint right now",
            icon: Zap,
            color: "text-amber-400 bg-amber-400/10 border-amber-400/20",
            query: "Propose a 15-minute high-stakes focus bet. Dare me to execute without looking away."
        },
        {
            title: "Unpack Resistance",
            subtitle: "Expose the subtle friction I'm entertaining and break through",
            icon: Sparkles,
            color: "text-violet-400 bg-violet-400/10 border-violet-400/20",
            query: "Analyze my mindset and help me dismantle the rationalization I'm currently using to procrastinate."
        },
        {
            title: "Strategic Priority",
            subtitle: "Pinpoint the single objective yielding the greatest leverage today",
            icon: Target,
            color: "text-emerald-400 bg-emerald-400/10 border-emerald-400/20",
            query: "Look at my pending objectives. Which single task gives me the most strategic momentum if executed right now?"
        },
        {
            title: "Smart Schedule",
            subtitle: "Schedule 'Study React at 4:30 PM' or any routine with natural speech",
            icon: Clock,
            color: "text-sky-400 bg-sky-400/10 border-sky-400/20",
            query: "Schedule: Study React at 4:30 PM for 45 minutes"
        },
        {
            title: "Dopamine Reset",
            subtitle: "Diagnose my attention span and step away from cheap stimulation",
            icon: Flame,
            color: "text-rose-400 bg-rose-400/10 border-rose-400/20",
            query: "Audit my attention discipline and give me a clear protocol to reset my mental stillness."
        },
        {
            title: "Daily Routine",
            subtitle: "Plan multi-target routines: 'Wake up 6am, Study 8am, Workout 5pm'",
            icon: Calendar,
            color: "text-teal-400 bg-teal-400/10 border-teal-400/20",
            query: "Plan my routine: Study Deep Focus at 10:00 AM, Code Practice at 2:00 PM, Review at 7:00 PM"
        }
    ];

    const quickChips = [
        { label: "15-Min Sprint", icon: Zap, text: "Challenge me to a 15-minute unbroken focus bet. I'm ready." },
        { label: "Strategic Priority", icon: Target, text: "Which pending objective gives me maximum leverage right now?" },
        { label: "Schedule Focus", icon: Calendar, text: "Schedule: Deep Focus session in 30 minutes for 45 mins" },
        { label: "Reset Attention", icon: Feather, text: "Give me an intellectual reset to quiet mental noise and focus deeply." },
        { label: "Call My Bluff", icon: Flame, text: "Call my bluff. Tell me what uncomfortable truth about my discipline I'm avoiding." }
    ];

    return (
        <div className="w-full h-full flex flex-col bg-transparent text-zinc-100 font-sans p-4 md:p-6 overflow-hidden select-none relative">
            
            {/* MINIMALIST SOULFUL HEADER */}
            <header className="flex items-center justify-between p-3.5 px-6 bg-white/[0.02] border border-white/[0.06] rounded-3xl backdrop-blur-2xl shrink-0 mb-4 shadow-xl shadow-black/30">
                <div className="flex items-center gap-3.5">
                    {/* Breathing Orb Avatar */}
                    <div className="relative flex items-center justify-center">
                        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-white/10 to-white/[0.02] border border-white/10 text-zinc-100 flex items-center justify-center shadow-inner">
                            <Sparkles size={18} className="text-zinc-200" />
                        </div>
                        {isSpeaking ? (
                            <div className="absolute -bottom-1 -right-1 flex items-center gap-0.5 bg-black/90 border border-emerald-500/40 px-1.5 py-0.5 rounded-full shadow-lg">
                                <span className="w-0.5 h-2 bg-emerald-400 rounded-full animate-pulse" />
                                <span className="w-0.5 h-3.5 bg-emerald-400 rounded-full animate-pulse delay-75" />
                                <span className="w-0.5 h-2 bg-emerald-400 rounded-full animate-pulse delay-150" />
                            </div>
                        ) : (
                            <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-400/90 border-2 border-black rounded-full" />
                        )}
                    </div>
                    
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-base font-display font-medium tracking-tight text-white">
                                Zeincy
                            </h1>
                            <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/[0.05] border border-white/[0.08] text-zinc-400 font-normal">
                                Focus Companion
                            </span>
                        </div>
                        <p className="text-xs text-zinc-400/90 font-normal flex items-center gap-1.5 mt-0.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                            <span>Present & listening</span>
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2.5">
                    {/* SCHEDULE POPUP BUTTON (Placed exactly where requested) */}
                    <button
                        onClick={() => {
                            setScheduleActiveTab('create');
                            setIsScheduleModalOpen(true);
                        }}
                        className="p-2 px-3.5 rounded-2xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 hover:border-white/20 text-zinc-200 hover:text-white text-xs font-medium flex items-center gap-2 transition-all duration-200 active:scale-95 shadow-sm"
                        title="Open Schedule & Target Planner"
                    >
                        <Calendar size={14} className="text-emerald-400" />
                        <span>Schedule</span>
                        {activeScheduledItems.filter(i => !i.completed).length > 0 && (
                            <span className="px-1.5 py-0.2 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-semibold border border-emerald-500/30">
                                {activeScheduledItems.filter(i => !i.completed).length}
                            </span>
                        )}
                    </button>

                    {/* Voice Toggle */}
                    <button
                        onClick={toggleVoice}
                        className={`p-2 px-3 rounded-2xl border text-xs font-medium flex items-center gap-1.5 transition-all duration-200 ${
                            isVoiceEnabled 
                                ? 'bg-white/[0.06] hover:bg-white/[0.1] border-white/10 text-zinc-200' 
                                : 'bg-transparent hover:bg-white/[0.04] border-transparent text-zinc-500'
                        }`}
                        title={isVoiceEnabled ? "Voice enabled (click to mute)" : "Voice muted (click to enable)"}
                    >
                        {isVoiceEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
                        <span className="hidden sm:inline text-xs">{isVoiceEnabled ? 'Voice on' : 'Muted'}</span>
                    </button>

                    {/* Reset Conversation */}
                    <button
                        onClick={handleClearChat}
                        className="p-2 px-3 rounded-2xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-300 hover:text-white text-xs font-medium flex items-center gap-1.5 transition-all duration-200 active:scale-95"
                        title="Start fresh conversation"
                    >
                        <RotateCcw size={13} />
                        <span className="hidden sm:inline">Reset</span>
                    </button>
                </div>
            </header>

            {/* MAIN WORKSPACE: CONVERSATION & FLOW */}
            <main className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-5 min-h-0 overflow-hidden">

                {/* CHAT STREAM (2 COLS) */}
                <section className="lg:col-span-2 flex flex-col bg-white/[0.02] border border-white/[0.06] rounded-3xl p-5 overflow-hidden shadow-2xl backdrop-blur-2xl">
                    
                    {/* Messages Container */}
                    <div className="flex-1 overflow-y-auto space-y-4 pr-1.5 custom-scrollbar">
                        {messages.map((msg) => {
                            const isZeincy = msg.sender === 'zeincy';
                            return (
                                <div
                                    key={msg.id}
                                    className={`flex gap-3 group ${isZeincy ? 'justify-start' : 'justify-end'} animate-fadeIn`}
                                >
                                    {isZeincy && (
                                        <div className="w-8 h-8 rounded-xl bg-gradient-to-b from-white/10 to-transparent border border-white/10 text-zinc-300 shrink-0 flex items-center justify-center font-display font-medium text-xs shadow-sm mt-0.5">
                                            Z
                                        </div>
                                    )}

                                    <div className={`flex flex-col ${isZeincy ? 'items-start' : 'items-end'} max-w-[86%]`}>
                                        <div className="flex items-center gap-2 mb-1 px-1">
                                            <span className="text-[11px] text-zinc-400 font-medium">
                                                {isZeincy ? 'Zeincy' : 'You'}
                                            </span>
                                            <span className="text-[10px] text-zinc-500 font-normal">
                                                {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                            </span>
                                        </div>

                                        <div
                                            className={`p-4 rounded-3xl text-sm leading-relaxed transition-all relative ${
                                                isZeincy
                                                    ? 'bg-black/40 border border-white/[0.08] text-zinc-200 rounded-tl-sm shadow-md backdrop-blur-md'
                                                    : 'bg-white/[0.12] border border-white/15 text-white rounded-tr-sm shadow-md backdrop-blur-md'
                                            }`}
                                        >
                                            {isZeincy ? renderFormattedText(msg.text) : (
                                                <p className="whitespace-pre-wrap font-normal">{msg.text}</p>
                                            )}

                                            {/* Interactive Embedded Schedule Card */}
                                            {msg.scheduledTargets && msg.scheduledTargets.length > 0 && (
                                                <div className="mt-3.5 pt-3 border-t border-white/[0.08] space-y-2">
                                                    {msg.scheduledTargets.map((item) => (
                                                        <div 
                                                            key={item.id}
                                                            className="p-3.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.07] border border-white/10 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm"
                                                        >
                                                            <div className="flex items-start gap-3 min-w-0">
                                                                <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shrink-0 mt-0.5">
                                                                    <Clock size={16} />
                                                                </div>
                                                                <div className="min-w-0">
                                                                    <div className="flex items-center gap-2 flex-wrap">
                                                                        <span className="text-sm font-semibold text-zinc-100 truncate">
                                                                            {item.title}
                                                                        </span>
                                                                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.06] text-zinc-300 border border-white/10 font-normal">
                                                                            {item.durationMinutes || 45}m block
                                                                        </span>
                                                                        {item.isRepeating && (
                                                                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 font-medium flex items-center gap-1">
                                                                                <Repeat size={10} />
                                                                                Daily
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                    <p className="text-xs text-zinc-400 mt-1 flex items-center gap-1.5 font-normal">
                                                                        <span className="text-emerald-400 font-medium">{item.timeFormatted}</span>
                                                                        {item.dateFormatted && (
                                                                            <>
                                                                                <span className="text-zinc-600">•</span>
                                                                                <span>{item.dateFormatted}</span>
                                                                            </>
                                                                        )}
                                                                        <span className="text-zinc-600">•</span>
                                                                        <span className="text-zinc-400 capitalize">{item.category || 'Focus'}</span>
                                                                    </p>
                                                                </div>
                                                            </div>

                                                            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                                                                {onStartSession && (
                                                                    <button
                                                                        onClick={() => onStartSession(item.durationMinutes || 45, item.title)}
                                                                        className="px-3.5 py-1.5 rounded-xl bg-white text-black hover:bg-zinc-200 text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm active:scale-95"
                                                                        title="Start this focus session now"
                                                                    >
                                                                        <Play size={11} fill="currentColor" />
                                                                        <span>Focus Now</span>
                                                                    </button>
                                                                )}
                                                                <button
                                                                    onClick={() => {
                                                                        setScheduleActiveTab('list');
                                                                        setIsScheduleModalOpen(true);
                                                                    }}
                                                                    className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-zinc-300 hover:text-white text-xs font-medium flex items-center gap-1.5 transition-all"
                                                                    title="View full schedule card"
                                                                >
                                                                    <Calendar size={12} />
                                                                    <span>Schedule Card</span>
                                                                </button>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}

                                            {/* Action bar on Zeincy messages */}
                                            {isZeincy && (
                                                <div className="flex items-center gap-2 mt-3 pt-2.5 border-t border-white/[0.06]">
                                                    <button
                                                        onClick={() => handleCopy(msg.id, msg.text)}
                                                        className="p-1 px-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.06] text-zinc-400 hover:text-zinc-200 text-[11px] font-normal flex items-center gap-1.5 transition-colors"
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
                                                        onClick={() => handleSpeakAgain(msg.id, msg.text)}
                                                        className={`p-1 px-2.5 rounded-xl border text-[11px] font-normal flex items-center gap-1.5 transition-colors ${
                                                            speakingMessageId === msg.id
                                                                ? 'bg-rose-500/15 border-rose-500/30 text-rose-300 hover:bg-rose-500/25'
                                                                : 'bg-white/[0.03] hover:bg-white/[0.08] border-white/[0.06] text-zinc-400 hover:text-zinc-200'
                                                        }`}
                                                        title={speakingMessageId === msg.id ? "Stop voice" : "Listen aloud"}
                                                    >
                                                        {speakingMessageId === msg.id ? (
                                                            <>
                                                                <Square size={9} className="fill-rose-400 text-rose-400 animate-pulse" />
                                                                <span className="text-rose-300 font-medium">Stop</span>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <Headphones size={11} />
                                                                <span>Listen</span>
                                                            </>
                                                        )}
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}

                        {/* STARTER THOUGHT & SCHEDULE CARDS */}
                        {messages.length <= 1 && (
                            <div className="pt-2 pb-2 animate-fadeIn">
                                <div className="flex items-center gap-3 mb-3 px-1">
                                    <span className="text-xs text-zinc-400 font-medium">
                                        Where would you like to begin?
                                    </span>
                                    <div className="flex-1 h-px bg-white/[0.06]" />
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {starterProtocols.map((protocol, idx) => {
                                        const Icon = protocol.icon;
                                        return (
                                            <button
                                                key={idx}
                                                onClick={() => handleSendMessage(protocol.query)}
                                                className="p-4 rounded-2xl bg-white/[0.02] hover:bg-white/[0.06] border border-white/[0.06] hover:border-white/20 text-left transition-colors duration-150 group flex flex-col justify-between shadow-sm active:scale-[0.99]"
                                            >
                                                <div className="flex items-center justify-between gap-2 mb-3">
                                                    <div className={`p-2.5 rounded-xl border ${protocol.color}`}>
                                                        <Icon size={16} />
                                                    </div>
                                                    <ArrowUpRight size={14} className="text-zinc-500 group-hover:text-zinc-200 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                                                </div>
                                                <div>
                                                    <h3 className="text-xs font-semibold text-zinc-200 group-hover:text-white transition-colors">
                                                        {protocol.title}
                                                    </h3>
                                                    <p className="text-[11px] text-zinc-400 mt-1 line-clamp-2 leading-relaxed">
                                                        {protocol.subtitle}
                                                    </p>
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* Loading pulse indicator */}
                        {isLoading && (
                            <div className="flex gap-3 items-center text-zinc-400 text-xs py-2 animate-fadeIn">
                                <div className="w-8 h-8 rounded-xl bg-white/[0.06] border border-white/10 shrink-0 flex items-center justify-center">
                                    <Sparkles size={14} className="animate-spin text-zinc-300" />
                                </div>
                                <div className="flex items-center gap-2 bg-black/40 border border-white/[0.08] px-4 py-2.5 rounded-2xl backdrop-blur-md">
                                    <span className="text-zinc-300 text-xs font-normal">Zeincy is thinking</span>
                                    <span className="flex gap-1 ml-1">
                                        <span className="w-1.5 h-1.5 bg-zinc-400 rounded-full animate-bounce [animation-delay:-0.3s]" />
                                        <span className="w-1.5 h-1.5 bg-zinc-400 rounded-full animate-bounce [animation-delay:-0.15s]" />
                                        <span className="w-1.5 h-1.5 bg-zinc-400 rounded-full animate-bounce" />
                                    </span>
                                </div>
                            </div>
                        )}
                        <div ref={messagesEndRef} />
                    </div>

                    {/* Quick suggestion pills */}
                    <div className="flex items-center gap-2 py-3 overflow-x-auto no-scrollbar shrink-0 border-t border-white/[0.06]">
                        {quickChips.map((item, idx) => {
                            const Icon = item.icon;
                            return (
                                <button
                                    key={idx}
                                    onClick={() => handleSendMessage(item.text)}
                                    className="px-3.5 py-1.5 rounded-full bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.08] hover:border-white/20 text-xs text-zinc-300 hover:text-white whitespace-nowrap transition-all duration-150 flex items-center gap-1.5 shadow-sm active:scale-95"
                                >
                                    <Icon size={12} className="text-zinc-400" />
                                    <span>{item.label}</span>
                                </button>
                            );
                        })}
                    </div>

                    {/* Minimalist Floating Input Bar */}
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            handleSendMessage();
                        }}
                        className="flex items-center gap-2.5 pt-1 shrink-0"
                    >
                        <div className="flex-1 relative flex items-center bg-white/[0.03] hover:bg-white/[0.05] border border-white/[0.08] focus-within:border-white/25 focus-within:bg-black/50 rounded-2xl transition-all shadow-inner backdrop-blur-xl">
                            <input
                                type="text"
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                placeholder="Talk to Zeincy, confess a distraction, or say 'Study React at 4:30 PM'..."
                                className="w-full bg-transparent px-4 py-3 text-xs sm:text-sm text-zinc-100 placeholder:text-zinc-500 outline-none font-normal"
                            />
                            <span className="hidden md:inline-block pr-3 text-[11px] text-zinc-500 font-normal">
                                ↵
                            </span>
                        </div>
                        <button
                            type="submit"
                            disabled={!input.trim() || isLoading}
                            className="p-3 px-4 bg-white hover:bg-zinc-200 disabled:opacity-25 disabled:hover:bg-white text-black rounded-2xl font-semibold transition-all shadow-md active:scale-95 shrink-0 flex items-center gap-2 text-xs"
                            title="Send Message"
                        >
                            <Send size={14} />
                            <span className="hidden sm:inline">Send</span>
                        </button>
                    </form>
                </section>

                {/* RIGHT SIDEBAR: TODAY'S RHYTHM & OBJECTIVES */}
                <aside className="flex flex-col gap-4 overflow-y-auto pr-0.5 custom-scrollbar">

                    {/* DAILY RHYTHM */}
                    <div className="bg-white/[0.02] border border-white/[0.06] rounded-3xl p-5 space-y-3.5 shadow-xl backdrop-blur-2xl">
                        <div className="flex items-center justify-between pb-2.5 border-b border-white/[0.06]">
                            <span className="text-xs font-semibold text-zinc-200 flex items-center gap-2">
                                <Zap size={14} className="text-amber-400" />
                                <span>Today's Flow</span>
                            </span>
                            <span className="text-[11px] text-zinc-400 font-normal">Daily</span>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                            <div className="p-3.5 bg-black/30 border border-white/[0.05] rounded-2xl">
                                <span className="text-[11px] text-zinc-400 block mb-1 font-normal">Focus Time</span>
                                <div className="flex items-baseline gap-1">
                                    <span className="text-xl font-display font-semibold text-zinc-100">{focusMinutes}</span>
                                    <span className="text-xs text-zinc-400 font-normal">min</span>
                                </div>
                            </div>
                            <div className="p-3.5 bg-black/30 border border-white/[0.05] rounded-2xl">
                                <span className="text-[11px] text-zinc-400 block mb-1 font-normal">Habit Consistency</span>
                                <div className="flex items-baseline justify-between">
                                    <span className="text-xl font-display font-semibold text-zinc-100">{habitsCompleted}/{totalHabits}</span>
                                    <span className="text-xs text-emerald-400 font-medium">{habitPercent}%</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* MINDSET REFLECTION CARD (Properly padded & contained so text never spills out) */}
                    <div className="bg-white/[0.02] border border-white/[0.06] rounded-3xl p-4 sm:p-5 space-y-2.5 shadow-xl backdrop-blur-2xl overflow-hidden">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <ShieldCheck size={14} className="text-emerald-400 shrink-0" />
                                <span className="text-xs font-semibold text-zinc-200">
                                    Mindset Guard
                                </span>
                            </div>
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 font-medium shrink-0">
                                Active
                            </span>
                        </div>
                        <p className="text-xs text-zinc-300/90 leading-relaxed font-normal break-words pt-0.5">
                            "Discipline is not self-punishment; it is self-respect. You don't lack time — you grant distractions permission. Direct your next move."
                        </p>
                    </div>

                    {/* PENDING OBJECTIVES */}
                    <div className="bg-white/[0.02] border border-white/[0.06] rounded-3xl p-5 flex-1 flex flex-col space-y-3 min-h-[250px] shadow-xl backdrop-blur-2xl">
                        <div className="flex items-center justify-between pb-2.5 border-b border-white/[0.06]">
                            <div className="flex items-center gap-2">
                                <Target size={14} className="text-zinc-400" />
                                <span className="text-xs font-semibold text-zinc-200">
                                    Pending Objectives
                                </span>
                            </div>
                            <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-white/[0.06] text-zinc-300">
                                {pendingTasks.length}
                            </span>
                        </div>

                        <div className="flex-1 overflow-y-auto space-y-2 custom-scrollbar pr-0.5 transform-gpu">
                            {pendingTasks.length > 0 ? (
                                pendingTasks.map((task) => {
                                    const isHigh = task.priority === 'high';
                                    return (
                                        <div 
                                            key={task.id} 
                                            className="p-3 rounded-2xl bg-black/30 border border-white/[0.04] hover:border-white/15 flex items-center justify-between gap-2.5 transition-colors duration-150 group"
                                        >
                                            <div className="min-w-0 flex-1">
                                                <p className="text-xs font-medium text-zinc-200 truncate group-hover:text-white" title={task.title}>
                                                    {task.title}
                                                </p>
                                                <div className="flex items-center gap-1.5 mt-1">
                                                    <span className={`w-1.5 h-1.5 rounded-full ${isHigh ? 'bg-rose-400' : 'bg-zinc-500'}`} />
                                                    <span className="text-[10px] text-zinc-400 font-normal capitalize">
                                                        {task.priority || 'Normal'}
                                                    </span>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-1 shrink-0">
                                                <button
                                                    onClick={() => {
                                                        if (onStartSession) onStartSession(25, task.title);
                                                        handleSendMessage(`I am starting focus on "${task.title}".`);
                                                    }}
                                                    className="px-2.5 py-1 bg-white/[0.08] hover:bg-white text-zinc-200 hover:text-black border border-white/10 text-[11px] font-medium rounded-xl transition-all flex items-center gap-1.5 active:scale-95"
                                                    title="Start Focus Session"
                                                >
                                                    <Play size={10} fill="currentColor" />
                                                    <span className="hidden sm:inline">Focus</span>
                                                </button>
                                                {onToggleTask && (
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setCompletedTaskIds(prev => new Set([...prev, task.id]));
                                                            onToggleTask(task.id);
                                                        }}
                                                        className="p-1.5 text-zinc-400 hover:text-emerald-400 hover:bg-emerald-500/10 rounded-xl transition-colors"
                                                        title="Mark Completed"
                                                    >
                                                        <Check size={14} />
                                                    </button>
                                                )}
                                                {onDeleteTask && (
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            onDeleteTask(task.id);
                                                        }}
                                                        className="p-1.5 text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-xl transition-colors cursor-pointer"
                                                        title="Delete Objective"
                                                    >
                                                        <X size={14} />
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })
                            ) : (
                                <div className="h-full flex flex-col items-center justify-center text-center p-4 py-8">
                                    <CheckCircle2 size={20} className="text-zinc-500 mb-1.5" />
                                    <span className="text-xs text-zinc-400 font-normal">All clear — no pending tasks</span>
                                </div>
                            )}
                        </div>

                        {/* Quick Add Objective */}
                        {onAddTask && (
                            <div className="pt-2.5 border-t border-white/[0.06] flex items-center gap-1.5 shrink-0">
                                <input
                                    type="text"
                                    placeholder="+ Add target or tell Zeincy in chat..."
                                    value={newObjectiveInput}
                                    onChange={(e) => setNewObjectiveInput(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' && newObjectiveInput.trim()) {
                                            onAddTask({
                                                title: newObjectiveInput.trim(),
                                                priority: 'medium',
                                                color: '#38bdf8',
                                                category: 'objective',
                                                defaultDuration: 45
                                            });
                                            setNewObjectiveInput('');
                                        }
                                    }}
                                    className="flex-1 bg-black/40 border border-white/[0.08] rounded-xl px-3 py-2 text-xs text-zinc-200 placeholder:text-zinc-500 outline-none focus:border-white/20 font-normal"
                                />
                                {newObjectiveInput.trim() && (
                                    <button
                                        onClick={() => {
                                            if (newObjectiveInput.trim()) {
                                                onAddTask({
                                                    title: newObjectiveInput.trim(),
                                                    priority: 'medium',
                                                    color: '#38bdf8',
                                                    category: 'objective',
                                                    defaultDuration: 45
                                                });
                                                setNewObjectiveInput('');
                                            }
                                        }}
                                        className="p-2 bg-white text-black hover:bg-zinc-200 rounded-xl transition-all text-xs font-medium"
                                        title="Add Objective"
                                    >
                                        <Plus size={13} />
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                </aside>

            </main>

            {/* MINIMALIST SCHEDULE POPUP MODAL */}
            {isScheduleModalOpen && (
                <div 
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fadeIn"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) setIsScheduleModalOpen(false);
                    }}
                >
                    <div className="w-full max-w-lg bg-zinc-950/95 border border-white/10 rounded-3xl p-6 shadow-2xl backdrop-blur-2xl text-zinc-100 flex flex-col max-h-[85vh] overflow-hidden">
                        
                        {/* Header */}
                        <div className="flex items-center justify-between pb-4 border-b border-white/[0.08] shrink-0">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                    <Calendar size={18} />
                                </div>
                                <div>
                                    <h2 className="text-sm font-semibold text-white">Schedule Target</h2>
                                    <p className="text-[11px] text-zinc-400 font-normal">Set exact-time alerts & daily routines</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setIsScheduleModalOpen(false)}
                                className="p-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] text-zinc-400 hover:text-white transition-colors"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        {/* Tab Switcher */}
                        <div className="flex items-center gap-2 p-1 bg-white/[0.03] border border-white/[0.06] rounded-2xl my-4 shrink-0">
                            <button
                                onClick={() => setScheduleActiveTab('create')}
                                className={`flex-1 py-1.5 rounded-xl text-xs font-medium transition-all ${
                                    scheduleActiveTab === 'create'
                                        ? 'bg-white text-black shadow-sm font-semibold'
                                        : 'text-zinc-400 hover:text-white'
                                }`}
                            >
                                Schedule New
                            </button>
                            <button
                                onClick={() => setScheduleActiveTab('list')}
                                className={`flex-1 py-1.5 rounded-xl text-xs font-medium transition-all flex items-center justify-center gap-1.5 ${
                                    scheduleActiveTab === 'list'
                                        ? 'bg-white text-black shadow-sm font-semibold'
                                        : 'text-zinc-400 hover:text-white'
                                }`}
                            >
                                <span>Upcoming Tasks</span>
                                <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                                    scheduleActiveTab === 'list' ? 'bg-black/10 text-black font-bold' : 'bg-white/10 text-zinc-300'
                                }`}>
                                    {activeScheduledItems.length}
                                </span>
                            </button>
                        </div>

                        {/* Content Area */}
                        <div className="flex-1 overflow-y-auto custom-scrollbar pr-1">
                            {scheduleActiveTab === 'create' ? (
                                <form onSubmit={handleManualSchedule} className="space-y-4 pt-1">
                                    
                                    {/* Frequency Switcher: Today vs Daily Repetitive */}
                                    <div className="space-y-1.5">
                                        <label className="text-[11px] text-zinc-400 font-medium">Frequency</label>
                                        <div className="grid grid-cols-2 gap-2">
                                            <button
                                                type="button"
                                                onClick={() => setScheduleIsRepeating(false)}
                                                className={`py-2 px-3 rounded-2xl border text-xs font-medium transition-all flex items-center justify-center gap-1.5 ${
                                                    !scheduleIsRepeating
                                                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                                                        : 'bg-black/30 border-white/[0.06] text-zinc-400 hover:text-zinc-200'
                                                }`}
                                            >
                                                <Zap size={13} />
                                                <span>Today Only</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setScheduleIsRepeating(true)}
                                                className={`py-2 px-3 rounded-2xl border text-xs font-medium transition-all flex items-center justify-center gap-1.5 ${
                                                    scheduleIsRepeating
                                                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                                                        : 'bg-black/30 border-white/[0.06] text-zinc-400 hover:text-zinc-200'
                                                }`}
                                            >
                                                <Repeat size={13} />
                                                <span>Daily Repetitive</span>
                                            </button>
                                        </div>
                                    </div>

                                    {/* Title Field */}
                                    <div className="space-y-1.5">
                                        <label className="text-[11px] text-zinc-400 font-medium">Task / Objective Title</label>
                                        <input
                                            type="text"
                                            required
                                            value={scheduleTitle}
                                            onChange={(e) => setScheduleTitle(e.target.value)}
                                            placeholder="e.g., 'Deep Focus on React', 'Study Math'..."
                                            className="w-full bg-black/40 border border-white/10 focus:border-white/30 text-white rounded-2xl px-3.5 py-2.5 text-xs outline-none transition-all placeholder:text-zinc-600 font-normal"
                                        />
                                    </div>

                                    {/* Time Field & Quick Presets */}
                                    <div className="space-y-1.5">
                                        <div className="flex items-center justify-between">
                                            <label className="text-[11px] text-zinc-400 font-medium">Target Time</label>
                                            <span className="text-[10px] text-zinc-500">24h / local time</span>
                                        </div>
                                        <input
                                            type="time"
                                            required
                                            value={scheduleTime}
                                            onChange={(e) => setScheduleTime(e.target.value)}
                                            className="w-full bg-black/40 border border-white/10 focus:border-white/30 text-white rounded-2xl px-3.5 py-2.5 text-xs outline-none transition-all font-sans"
                                        />
                                        <div className="flex items-center gap-1.5 pt-1 overflow-x-auto no-scrollbar">
                                            {[
                                                { label: '+15m', mins: 15 },
                                                { label: '+30m', mins: 30 },
                                                { label: '+1h', mins: 60 },
                                                { label: 'Morning (09:00)', fixed: '09:00' },
                                                { label: 'Evening (18:00)', fixed: '18:00' }
                                            ].map((preset, idx) => (
                                                <button
                                                    key={idx}
                                                    type="button"
                                                    onClick={() => {
                                                        if (preset.fixed) {
                                                            setScheduleTime(preset.fixed);
                                                        } else if (preset.mins) {
                                                            const d = new Date(Date.now() + preset.mins * 60 * 1000);
                                                            setScheduleTime(`${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`);
                                                        }
                                                    }}
                                                    className="px-2.5 py-1 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-[10px] text-zinc-400 hover:text-white whitespace-nowrap border border-white/[0.06] transition-colors"
                                                >
                                                    {preset.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Duration Length */}
                                    <div className="space-y-1.5">
                                        <label className="text-[11px] text-zinc-400 font-medium">Focus Block Length</label>
                                        <div className="grid grid-cols-5 gap-1.5">
                                            {[15, 25, 45, 60, 90].map((d) => (
                                                <button
                                                    key={d}
                                                    type="button"
                                                    onClick={() => setScheduleDuration(d)}
                                                    className={`py-1.5 rounded-xl text-xs font-medium border transition-all ${
                                                        scheduleDuration === d
                                                            ? 'bg-white text-black border-white font-semibold'
                                                            : 'bg-black/30 border-white/[0.06] text-zinc-400 hover:text-white'
                                                    }`}
                                                >
                                                    {d}m
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Category */}
                                    <div className="space-y-1.5">
                                        <label className="text-[11px] text-zinc-400 font-medium">Category</label>
                                        <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                                            {[
                                                { id: 'focus', label: 'Focus' },
                                                { id: 'study', label: 'Study' },
                                                { id: 'work', label: 'Work' },
                                                { id: 'habit', label: 'Habit' },
                                                { id: 'break', label: 'Rest' }
                                            ].map((cat) => (
                                                <button
                                                    key={cat.id}
                                                    type="button"
                                                    onClick={() => setScheduleCategory(cat.id as any)}
                                                    className={`py-1.5 rounded-xl text-xs font-medium border transition-all ${
                                                        scheduleCategory === cat.id
                                                            ? 'bg-white/[0.12] text-white border-white/20'
                                                            : 'bg-black/30 border-white/[0.06] text-zinc-400 hover:text-zinc-200'
                                                    }`}
                                                >
                                                    {cat.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {scheduleFeedback && (
                                        <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 rounded-2xl text-xs flex items-center gap-2 animate-fadeIn">
                                            <Check size={14} className="shrink-0" />
                                            <span>{scheduleFeedback}</span>
                                        </div>
                                    )}

                                    {/* Submit Button */}
                                    <button
                                        type="submit"
                                        className="w-full py-3 bg-white hover:bg-zinc-200 text-black font-semibold text-xs tracking-wide rounded-2xl transition-all flex items-center justify-center gap-2 shadow-md active:scale-95 mt-2 cursor-pointer"
                                    >
                                        <Bell size={14} />
                                        <span>Arm Scheduled Alert</span>
                                    </button>
                                </form>
                            ) : (
                                <div className="space-y-2.5 pt-1">
                                    {activeScheduledItems.length > 0 ? (
                                        activeScheduledItems.map((item) => (
                                            <div
                                                key={item.id}
                                                className="p-3.5 rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.06] flex items-center justify-between gap-3 transition-all"
                                            >
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <h4 className="text-xs font-semibold text-white truncate">
                                                            {item.title}
                                                        </h4>
                                                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.05] border border-white/[0.08] text-zinc-300">
                                                            {item.durationMinutes || 45}m
                                                        </span>
                                                        {item.isRepeating && (
                                                            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 flex items-center gap-0.5 font-medium">
                                                                <Repeat size={9} />
                                                                Daily
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="text-[11px] text-zinc-400 mt-1 flex items-center gap-1.5">
                                                        <span className="text-emerald-400 font-medium">{item.timeFormatted}</span>
                                                        <span className="text-zinc-600">•</span>
                                                        <span className="capitalize">{item.category || 'Focus'}</span>
                                                    </p>
                                                </div>

                                                <div className="flex items-center gap-1.5 shrink-0">
                                                    <button
                                                        onClick={() => handleStartScheduledItem(item)}
                                                        className="px-2.5 py-1.5 rounded-xl bg-white text-black hover:bg-zinc-200 text-[11px] font-semibold flex items-center gap-1 transition-all active:scale-95"
                                                        title="Start now"
                                                    >
                                                        <Play size={10} fill="currentColor" />
                                                        <span>Focus</span>
                                                    </button>
                                                    <button
                                                        onClick={() => handleDeleteScheduledItem(item.id)}
                                                        className="p-1.5 rounded-xl text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                                                        title="Delete schedule"
                                                    >
                                                        <Trash2 size={13} />
                                                    </button>
                                                </div>
                                            </div>
                                        ))
                                    ) : (
                                        <div className="py-12 text-center flex flex-col items-center justify-center">
                                            <Calendar size={28} className="text-zinc-600 mb-2" />
                                            <p className="text-xs text-zinc-300 font-medium">No scheduled tasks yet</p>
                                            <p className="text-[11px] text-zinc-500 mt-1 max-w-xs">
                                                Use the form to schedule a target, or simply ask Zeincy in chat (e.g. "Study at 5pm").
                                            </p>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            <style dangerouslySetInnerHTML={{__html: `
                .custom-scrollbar::-webkit-scrollbar { width: 4px; }
                .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
                .custom-scrollbar::-webkit-scrollbar-thumb { background-color: rgba(255, 255, 255, 0.1); border-radius: 10px; }
                .custom-scrollbar::-webkit-scrollbar-thumb:hover { background-color: rgba(255, 255, 255, 0.2); }
                @keyframes fadeIn {
                    from { opacity: 0; transform: translateY(5px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                .animate-fadeIn {
                    animation: fadeIn 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards;
                }
            `}} />
        </div>
    );
};
