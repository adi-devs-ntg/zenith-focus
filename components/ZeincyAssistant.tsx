import React, { useState, useEffect, useRef } from 'react';
import { 
    Sparkles, Send, Volume2, VolumeX, Mic, MicOff,
    Target, Play, Zap, CheckCircle2, Flame, 
    Copy, Check, Headphones, Compass, 
    ChevronRight, ArrowUpRight, ShieldCheck,
    RotateCcw, X, Plus, Square, Calendar, Clock,
    Layers, MessageSquare, Feather, Trash2, Repeat, Bell,
    History, Pencil, ArrowRight, Loader2
} from 'lucide-react';
import { askZeincy, speakZeincy, stopZeincySpeech, parseScheduleBatchWithAI, sortBrainDumpWithAI, transcribeAudioWithGemini, getGeminiApiKey } from '../utils/gemini';
import { ActiveMicRecorder, RecordedAudioClip, startGeminiMicRecorder } from '../utils/audioRecorder';
import { UserStats, Task, ScheduledItem } from '../types';
import { getTodayDateString } from '../utils/storage';
import { getExcludedObjectiveTitles, getPendingObjectives } from '../utils/objectives';
import { ZeincyVoiceBlob, BlobState } from './ZeincyVoiceBlob';
import { SectionHeader } from './SectionHeader';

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

interface ConversationSession {
    id: string;
    title: string;
    updatedAt: number;
    messages: Message[];
}

const SESSIONS_STORAGE_KEY = 'zenith_conversations_v2';
const ACTIVE_SESSION_KEY = 'zenith_active_conversation_id';

const loadSavedSessions = (): ConversationSession[] => {
    try {
        const stored = typeof window !== 'undefined' ? localStorage.getItem(SESSIONS_STORAGE_KEY) : null;
        if (stored) {
            const parsed = JSON.parse(stored);
            if (Array.isArray(parsed) && parsed.length > 0) {
                return parsed.map((s: any) => ({
                    ...s,
                    messages: (s.messages || []).map((m: any) => ({
                        ...m,
                        timestamp: new Date(m.timestamp)
                    }))
                }));
            }
        }
    } catch (e) {
        console.warn('[Zeincy] Error loading sessions:', e);
    }
    return [];
};

const saveSessionsToDisk = (sessions: ConversationSession[]) => {
    try {
        if (typeof window !== 'undefined') {
            localStorage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(sessions.slice(0, 30)));
        }
    } catch (e) {
        console.error('[Zeincy] Error saving sessions:', e);
    }
};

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
        const pendingTasks = getPendingObjectives(stats.tasks || []);
        
        const now = new Date();
        const hour = now.getHours();
        const timeGreeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
        const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        if (!hasIntroduced) {
            localStorage.setItem('zenith_has_introduced', 'true');
            return {
                id: 'init-intro',
                sender: 'zeincy',
                text: "I am Zenics Focus — your ruthlessly honest mentor and execution engine.\n\nI am not here to make you comfortable with your excuses. I am here to make you uncomfortable with your wasted potential.\n\nName your target, schedule a focus block, or tell me what you're avoiding. What are we conquering today?",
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

    const [sessions, setSessions] = useState<ConversationSession[]>(() => loadSavedSessions());
    const [currentSessionId, setCurrentSessionId] = useState<string>(() => {
        const active = typeof window !== 'undefined' ? localStorage.getItem(ACTIVE_SESSION_KEY) : null;
        if (active) return active;
        const initial = 'session-' + Date.now();
        if (typeof window !== 'undefined') {
            localStorage.setItem(ACTIVE_SESSION_KEY, initial);
        }
        return initial;
    });

    const [messages, setMessages] = useState<Message[]>(() => {
        const active = typeof window !== 'undefined' ? localStorage.getItem(ACTIVE_SESSION_KEY) : null;
        const savedList = loadSavedSessions();
        if (active) {
            const found = savedList.find(s => s.id === active);
            if (found && Array.isArray(found.messages) && found.messages.length > 0) return found.messages;
        }
        if (Array.isArray(savedList) && savedList.length > 0) {
            return savedList[0].messages;
        }
        return [getInitialGreeting()];
    });

    const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
    const [input, setInput] = useState('');
    const [newObjectiveInput, setNewObjectiveInput] = useState('');
    const [brainDump, setBrainDump] = useState('');
    const [isSortingDump, setIsSortingDump] = useState(false);
    const [dumpStatus, setDumpStatus] = useState<string | null>(null);
    const [isDumpRecording, setIsDumpRecording] = useState(false);
    const [isDumpTranscribing, setIsDumpTranscribing] = useState(false);
    const dumpMicRef = useRef<ActiveMicRecorder | null>(null);
    const dumpSpeechRef = useRef<any>(null);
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
    const [scheduleDuration, setScheduleDuration] = useState(60);
    const [schedulePriority, setSchedulePriority] = useState<'low' | 'medium' | 'high'>('medium');
    const [editingScheduleId, setEditingScheduleId] = useState<string | null>(null);
    const [editScheduleTitle, setEditScheduleTitle] = useState('');
    const [editScheduleTime, setEditScheduleTime] = useState('12:00');
    const [editScheduleDuration, setEditScheduleDuration] = useState(60);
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

    // Stop any active speech or dump recording when leaving the AI tab (greeting only speaks on app startup in App.tsx)
    useEffect(() => {
        return () => {
            stopZeincySpeech();
            dumpMicRef.current?.stop().catch(() => {});
            try { dumpSpeechRef.current?.stop(); } catch {}
        };
    }, []);

    const showDumpStatus = (msg: string) => {
        setDumpStatus(msg);
        window.setTimeout(() => setDumpStatus(null), 4000);
    };

    const parseTimeLabelToMinutes = (label: string): number => {
        const match = (label || '').trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/i);
        if (!match) return 0;
        let h = parseInt(match[1], 10);
        const m = match[2] ? parseInt(match[2], 10) : 0;
        const ap = match[3].toLowerCase();
        if (ap === 'pm' && h !== 12) h += 12;
        if (ap === 'am' && h === 12) h = 0;
        return h * 60 + m;
    };

    const handleToggleDumpMic = async () => {
        if (isDumpRecording) {
            setIsDumpRecording(false);
            if (dumpMicRef.current) {
                const rec = dumpMicRef.current;
                dumpMicRef.current = null;
                setIsDumpTranscribing(true);
                try {
                    const clip = await rec.stop();
                    if (clip) {
                        const res = await transcribeAudioWithGemini(clip.audioBase64, clip.mimeType);
                        const spoken = (res?.transcript || '').trim();
                        if (res?.success && spoken) {
                            setBrainDump((prev) => (prev.trim() ? `${prev.trim()}\n${spoken}` : spoken));
                            showDumpStatus('Voice captured.');
                        } else {
                            showDumpStatus(res?.error || 'No speech detected.');
                        }
                    }
                } catch {
                    showDumpStatus('Voice transcription failed.');
                } finally {
                    setIsDumpTranscribing(false);
                }
            } else if (dumpSpeechRef.current) {
                try { dumpSpeechRef.current.stop(); } catch {}
                dumpSpeechRef.current = null;
            }
            return;
        }

        if (getGeminiApiKey()) {
            try {
                const rec = await startGeminiMicRecorder({
                    silenceAutoStopMs: 0,
                    noSpeechTimeoutMs: 0,
                    maxRecordingMs: 120000,
                    onAutoStop: async (clip) => {
                        dumpMicRef.current = null;
                        setIsDumpRecording(false);
                        if (!clip) return;
                        setIsDumpTranscribing(true);
                        try {
                            const res = await transcribeAudioWithGemini(clip.audioBase64, clip.mimeType);
                            const spoken = (res?.transcript || '').trim();
                            if (res?.success && spoken) {
                                setBrainDump((prev) => (prev.trim() ? `${prev.trim()}\n${spoken}` : spoken));
                                showDumpStatus('Voice captured.');
                            }
                        } finally {
                            setIsDumpTranscribing(false);
                        }
                    },
                    onError: () => {
                        setIsDumpRecording(false);
                        showDumpStatus('Microphone unavailable.');
                    },
                });
                dumpMicRef.current = rec;
                setIsDumpRecording(true);
                showDumpStatus('Listening... click mic when done.');
                return;
            } catch {
                // fall through to Web Speech API
            }
        }

        const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        if (!SpeechRec) {
            showDumpStatus('Add a Gemini API key in Settings for voice input.');
            return;
        }
        const recognition = new SpeechRec();
        recognition.lang = 'en-US';
        recognition.continuous = true;
        recognition.interimResults = false;
        recognition.onresult = (event: any) => {
            let transcript = '';
            for (let i = event.resultIndex; i < event.results.length; i++) {
                if (event.results[i].isFinal) transcript += event.results[i][0].transcript + ' ';
            }
            const clean = transcript.trim();
            if (clean) {
                setBrainDump((prev) => (prev.trim() ? `${prev.trim()} ${clean}` : clean));
            }
        };
        recognition.onerror = () => {
            setIsDumpRecording(false);
            showDumpStatus('Speech recognition error.');
        };
        recognition.onend = () => setIsDumpRecording(false);
        dumpSpeechRef.current = recognition;
        recognition.start();
        setIsDumpRecording(true);
        showDumpStatus('Listening... click mic to stop.');
    };

    const handleSortBrainDump = async () => {
        if (!brainDump.trim() || isSortingDump) return;
        setIsSortingDump(true);
        try {
            const result = await sortBrainDumpWithAI(brainDump);
            const plannerKey = 'zenith_not_another_planner_v2';
            const today = getTodayDateString();
            const raw = localStorage.getItem(plannerKey);
            const parsed = raw ? JSON.parse(raw) : {};
            const existingPlan = parsed?.planDate === today && Array.isArray(parsed?.plan) ? parsed.plan : [];
            const existingList = Array.isArray(parsed?.theList) ? parsed.theList : [];

            const objectiveTitlesLower = result.objectives.map((o) => o.title.toLowerCase());
            const objectiveHintRegex = /\b(deep\s*work|focus|study|java|python|react|c\+\+|javascript|typescript|coding|code|project|dsa|algorithm|design|build|practice|sprint|research)\b/i;
            const newPlanItems = result.plan.map((p, i) => ({
                id: `p-${Date.now()}-${i}`,
                time: p.time,
                title: p.title,
                meta: p.meta,
                period: p.period,
                done: false,
                isObjective:
                    objectiveTitlesLower.some((ot) => p.title.toLowerCase().includes(ot) || ot.includes(p.title.toLowerCase())) ||
                    objectiveHintRegex.test(p.title),
            }));
            const mergedPlan = [...existingPlan, ...newPlanItems].sort(
                (a, b) => parseTimeLabelToMinutes(a.time) - parseTimeLabelToMinutes(b.time)
            );

            const existingTodoKeys = new Set(existingList.map((l: any) => String(l.text || '').toLowerCase()));
            const newTodos = result.todos
                .filter((t) => !existingTodoKeys.has(t.toLowerCase()))
                .map((text, i) => ({
                    id: `l-${Date.now()}-${i}`,
                    text,
                    done: false,
                }));

            localStorage.setItem(
                plannerKey,
                JSON.stringify({
                    ...parsed,
                    planDate: today,
                    plan: mergedPlan,
                    theList: [...existingList, ...newTodos],
                })
            );
            window.dispatchEvent(new Event('zenith-planner-updated'));

            let addedObjectives = 0;
            if (onAddTask && result.objectives.length > 0) {
                const existingObjKeys = new Set(getPendingObjectives(stats.tasks || []).map((t) => t.title.toLowerCase()));
                for (const obj of result.objectives) {
                    const key = obj.title.toLowerCase();
                    if (!existingObjKeys.has(key)) {
                        existingObjKeys.add(key);
                        onAddTask({
                            title: obj.title,
                            priority: obj.priority,
                            defaultDuration: obj.defaultDuration,
                            category: 'objective',
                        });
                        addedObjectives++;
                    }
                }
            }

            setBrainDump('');
            showDumpStatus(
                `Added ${newPlanItems.length} plan, ${addedObjectives} objective${addedObjectives === 1 ? '' : 's'}, ${newTodos.length} protocol${newTodos.length === 1 ? '' : 's'}.`
            );
        } catch {
            showDumpStatus('Failed to sort. Try again.');
        } finally {
            setIsSortingDump(false);
        }
    };

    // Dismiss modals on Escape key
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                if (isHistoryModalOpen) setIsHistoryModalOpen(false);
                if (isScheduleModalOpen) setIsScheduleModalOpen(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isHistoryModalOpen, isScheduleModalOpen]);

    // Voice Blob vs Chat View Mode
    const [viewMode, setViewMode] = useState<'voice' | 'chat'>(() => {
        const saved = typeof window !== 'undefined' ? localStorage.getItem('zenith_zeincy_view_mode') : null;
        return saved === 'chat' ? 'chat' : 'voice';
    });
    const viewModeRef = useRef<'voice' | 'chat'>(viewMode);
    useEffect(() => {
        viewModeRef.current = viewMode;
        if (typeof window !== 'undefined') {
            localStorage.setItem('zenith_zeincy_view_mode', viewMode);
        }
    }, [viewMode]);

    // Speech-to-Text (Microphone input) & Hands-Free Voice Loop
    const [isListening, setIsListening] = useState(false);
    const [isTranscribing, setIsTranscribing] = useState(false);
    const [micLevel, setMicLevel] = useState(0);
    const [isVoiceLoopActive, setIsVoiceLoopActive] = useState(false);
    const [liveTranscript, setLiveTranscript] = useState('');
    const isVoiceLoopActiveRef = useRef(false);
    const isSpeakingRef = useRef(false);
    const isLoadingRef = useRef(false);
    const isTranscribingRef = useRef(false);
    const recognitionRef = useRef<any>(null);
    const micRecorderRef = useRef<ActiveMicRecorder | null>(null);
    const baseInputRef = useRef('');
    const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const pendingVoiceTextRef = useRef('');
    const handleSendMessageRef = useRef<(textToSend?: string) => Promise<void>>(async () => {});

    useEffect(() => {
        isVoiceLoopActiveRef.current = isVoiceLoopActive;
    }, [isVoiceLoopActive]);

    useEffect(() => {
        isSpeakingRef.current = isSpeaking;
    }, [isSpeaking]);

    useEffect(() => {
        isLoadingRef.current = isLoading;
    }, [isLoading]);

    useEffect(() => {
        isTranscribingRef.current = isTranscribing;
    }, [isTranscribing]);

    const clearSilenceTimer = () => {
        if (silenceTimerRef.current) {
            clearTimeout(silenceTimerRef.current);
            silenceTimerRef.current = null;
        }
    };

    const handleTranscribedClip = async (clip: RecordedAudioClip | null, wasVoiceMode: boolean) => {
        if (!clip) {
            setLiveTranscript('');
            setIsListening(false);
            if (wasVoiceMode) {
                // Pure silence: turn off voice loop instead of listening forever
                isVoiceLoopActiveRef.current = false;
                setIsVoiceLoopActive(false);
            }
            return;
        }

        setIsTranscribing(true);
        isTranscribingRef.current = true;
        if (wasVoiceMode) {
            setLiveTranscript('Transcribing...');
        }

        try {
            const sttRes = await transcribeAudioWithGemini(clip.audioBase64, clip.mimeType);
            const cleaned = (sttRes.transcript || '').trim();
            if (wasVoiceMode && isVoiceLoopActiveRef.current) {
                setLiveTranscript('');
                if (cleaned && !isLoadingRef.current && !isSpeakingRef.current) {
                    handleSendMessageRef.current(cleaned);
                } else {
                    // Empty transcript / silence: turn off voice loop instead of looping
                    isVoiceLoopActiveRef.current = false;
                    setIsVoiceLoopActive(false);
                }
            } else if (cleaned) {
                setInput(prev => {
                    const cleanPrev = prev.trim();
                    return cleanPrev ? `${cleanPrev} ${cleaned}` : cleaned;
                });
            }
        } catch (err) {
            console.warn('[Gemini STT Error]', err);
            setLiveTranscript('');
        } finally {
            setIsTranscribing(false);
            isTranscribingRef.current = false;
        }
    };

    const stopListening = async (transcribeCaptured = false) => {
        clearSilenceTimer();
        const activeRecorder = micRecorderRef.current;
        micRecorderRef.current = null;
        setIsListening(false);
        setMicLevel(0);

        if (activeRecorder) {
            try {
                const clip = await activeRecorder.stop();
                if (transcribeCaptured) {
                    await handleTranscribedClip(clip, viewModeRef.current === 'voice');
                }
            } catch {
                // Ignore stop error
            }
        }
        if (typeof window !== 'undefined' && window.electronAPI?.stopVoiceInput) {
            try {
                await window.electronAPI.stopVoiceInput();
            } catch {
                // Ignore
            }
        }
        if (recognitionRef.current) {
            try {
                recognitionRef.current.stop();
            } catch {
                // Ignore
            }
        }
    };

    const startListening = async () => {
        if (isSpeakingRef.current || isLoadingRef.current || isTranscribingRef.current || micRecorderRef.current) return;

        // Primary Mode: Gemini Audio Speech-to-Text (trimmed 16kHz WAV + auto-VAD)
        if (getGeminiApiKey() && typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
            try {
                const inVoiceMode = viewModeRef.current === 'voice' && isVoiceLoopActiveRef.current;
                baseInputRef.current = viewModeRef.current === 'chat' && input.trim() ? input.trim() + ' ' : '';
                setIsListening(true);
                if (inVoiceMode) {
                    setLiveTranscript('Listening...');
                }

                const recorder = await startGeminiMicRecorder({
                    silenceAutoStopMs: inVoiceMode ? 1150 : 1800,
                    noSpeechTimeoutMs: inVoiceMode ? 4500 : 5000,
                    onSpeechStart: () => {
                        if (viewModeRef.current === 'voice' && isVoiceLoopActiveRef.current) {
                            setLiveTranscript('Hearing voice...');
                        }
                    },
                    onLevel: (level) => {
                        setMicLevel(level);
                    },
                    onAutoStop: async (clip) => {
                        micRecorderRef.current = null;
                        setIsListening(false);
                        setMicLevel(0);
                        await handleTranscribedClip(clip, viewModeRef.current === 'voice' && isVoiceLoopActiveRef.current);
                    },
                    onError: (err) => {
                        console.warn('[Gemini Mic Recorder Error]', err);
                        micRecorderRef.current = null;
                        setIsListening(false);
                        setMicLevel(0);
                        setLiveTranscript('');
                    }
                });

                micRecorderRef.current = recorder;
                return;
            } catch (err) {
                console.warn('[Gemini Mic Capture Fallback]', err);
                micRecorderRef.current = null;
                setIsListening(false);
                setLiveTranscript('');
            }
        }

        // Fallback Mode 1: Native Windows Electron Speech Listener
        if (typeof window !== 'undefined' && window.electronAPI?.startVoiceInput) {
            baseInputRef.current = viewModeRef.current === 'chat' && input.trim() ? input.trim() + ' ' : '';
            setIsListening(true);
            const res = await window.electronAPI.startVoiceInput();
            if (!res.success) {
                console.error('[Voice Input Start Error]', res.error);
                setIsListening(false);
            }
            return;
        }

        // Fallback Mode 2: Browser Web Speech API
        const SpeechRecognition = typeof window !== 'undefined' && ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
        if (!SpeechRecognition) {
            alert('Voice dictation is not supported in this browser environment.');
            setIsVoiceLoopActive(false);
            return;
        }

        try {
            if (recognitionRef.current) {
                try {
                    recognitionRef.current.stop();
                } catch {
                    // Ignore
                }
            }

            const recognition = new SpeechRecognition();
            recognition.continuous = true;
            recognition.interimResults = true;
            recognition.lang = 'en-US';

            baseInputRef.current = viewModeRef.current === 'chat' && input.trim() ? input.trim() + ' ' : '';
            pendingVoiceTextRef.current = '';

            recognition.onstart = () => {
                setIsListening(true);
            };

            recognition.onresult = (event: any) => {
                let currentTranscript = '';
                let hasFinal = false;
                for (let i = 0; i < event.results.length; ++i) {
                    currentTranscript += event.results[i][0].transcript;
                    if (event.results[i].isFinal) {
                        hasFinal = true;
                    }
                }
                const cleaned = currentTranscript.trim();

                if (viewModeRef.current === 'voice' && isVoiceLoopActiveRef.current) {
                    setLiveTranscript(cleaned);
                    pendingVoiceTextRef.current = cleaned;
                    clearSilenceTimer();
                    if (cleaned) {
                        silenceTimerRef.current = setTimeout(() => {
                            const toSend = pendingVoiceTextRef.current.trim();
                            if (toSend && !isLoadingRef.current && !isSpeakingRef.current) {
                                pendingVoiceTextRef.current = '';
                                setLiveTranscript('');
                                handleSendMessageRef.current(toSend);
                            }
                        }, hasFinal ? 750 : 1400);
                    }
                } else {
                    setInput((baseInputRef.current + currentTranscript).trim());
                }
            };

            recognition.onerror = (event: any) => {
                console.warn('[Zeincy SpeechRecognition Error]', event.error);
                setIsListening(false);
                if (event.error === 'not-allowed' || event.error === 'service-not-allowed' || event.error === 'no-speech') {
                    setIsVoiceLoopActive(false);
                }
            };

            recognition.onend = () => {
                setIsListening(false);
            };

            recognitionRef.current = recognition;
            recognition.start();
        } catch (err) {
            console.error('[Zeincy SpeechRecognition Start Error]', err);
            setIsListening(false);
        }
    };

    // Listen for speech events from Electron native Windows engine
    useEffect(() => {
        if (typeof window === 'undefined' || !window.electronAPI?.onVoiceText) return;

        const unsubText = window.electronAPI.onVoiceText(({ text, isFinal }) => {
            if (!text) return;
            if (viewModeRef.current === 'voice' && isVoiceLoopActiveRef.current) {
                setLiveTranscript(text);
                if (isFinal) {
                    const spoken = text.trim();
                    if (spoken && !isLoadingRef.current && !isSpeakingRef.current) {
                        setLiveTranscript('');
                        handleSendMessageRef.current(spoken);
                    }
                }
            } else if (isFinal) {
                setInput(prev => {
                    const clean = prev.trim();
                    return clean ? `${clean} ${text}` : text;
                });
            }
        });

        const unsubState = window.electronAPI.onVoiceState?.(({ listening, error }) => {
            setIsListening(listening);
            if (error) {
                console.warn('[Zeincy Voice Input State]', error);
            }
        });

        return () => {
            unsubText();
            if (unsubState) unsubState();
            if (window.electronAPI?.stopVoiceInput) {
                window.electronAPI.stopVoiceInput();
            }
        };
    }, []);

    const toggleSpeechRecognition = async () => {
        if (isListening) {
            await stopListening(true);
        } else {
            await startListening();
        }
    };

    const toggleVoiceLoop = async () => {
        if (isVoiceLoopActive) {
            setIsVoiceLoopActive(false);
            isVoiceLoopActiveRef.current = false;
            setLiveTranscript('');
            await stopListening();
        } else {
            if (isSpeaking) {
                stopZeincySpeech();
                setIsSpeaking(false);
                setSpeakingMessageId(null);
            }
            setIsVoiceLoopActive(true);
            isVoiceLoopActiveRef.current = true;
            setLiveTranscript('');
            await startListening();
        }
    };

    useEffect(() => {
        return () => {
            clearSilenceTimer();
            if (micRecorderRef.current) {
                micRecorderRef.current.stop().catch(() => {});
                micRecorderRef.current = null;
            }
            if (recognitionRef.current) {
                try {
                    recognitionRef.current.stop();
                } catch {
                    // Ignore stop error
                }
            }
        };
    }, []);

    // Context stats
    const todayStr = getTodayDateString();
    const todaySessions = stats.sessions?.filter(s => s.date === todayStr && s.verdict !== 'INVALID') || [];
    const completedSeconds = todaySessions.reduce((acc, s) => acc + s.duration, 0);
    const focusMinutes = Math.floor(completedSeconds / 60);

    const pendingTasks = getPendingObjectives(stats.tasks || []);
    const habitsCompleted = stats.habits?.filter(h => h.records[todayStr]).length || 0;
    const totalHabits = stats.habits?.length || 0;
    const habitPercent = totalHabits > 0 ? Math.round((habitsCompleted / totalHabits) * 100) : 0;

    const chatExchangeCountRef = useRef(0);

    const excludedTitlesLower = new Set(
        getExcludedObjectiveTitles(stats.tasks || []).map(t => t.trim().toLowerCase())
    );
    const nowMs = Date.now();
    const activeScheduledItems = (scheduledItems || stats.scheduledItems || [])
        .filter(item => {
            if (item.completed) return false;
            if (excludedTitlesLower.has((item.title || '').trim().toLowerCase())) return false;
            if (!item.isRepeating) {
                const targetMs = new Date(item.targetDateTime).getTime();
                if (!Number.isNaN(targetMs) && targetMs < nowMs) return false;
            }
            return true;
        })
        .sort((a, b) => new Date(a.targetDateTime).getTime() - new Date(b.targetDateTime).getTime());

    // Natural Language Schedule / Task Request Detection (Explicit intent only)
    const isScheduleOrTaskRequest = (text: string): boolean => {
        const lower = text.toLowerCase().trim();
        // Must explicitly start with or express an intentional command to schedule/remind/add
        const isExplicitScheduleCommand = /^(?:schedule|remind\s+me|set\s+(?:an?\s+)?(?:alarm|reminder|timer|alert)|plan\s+my\s+day|block\s+time)\b/i.test(lower);
        const isExplicitTaskCommand = /^(?:add\s+(?:task|objective|goal|target|todo)|new\s+(?:task|objective|goal|target))\b/i.test(lower);
        const hasExplicitSchedulePhrase = /\b(?:please\s+schedule|can\s+you\s+schedule|to\s+schedule|reschedule|schedule\s+(?:me|an?|the|my)|add\s+to\s+(?:my\s+)?schedule)\b/i.test(lower);

        return isExplicitScheduleCommand || isExplicitTaskCommand || hasExplicitSchedulePhrase;
    };

    const handleSendMessage = async (textToSend?: string) => {
        const text = textToSend || input;
        if (!text.trim() || isLoading) return;

        if (isListening) {
            await stopListening(false);
        }

        chatExchangeCountRef.current += 1;
        const currentCount = chatExchangeCountRef.current;

        const userMsg: Message = {
            id: Date.now().toString(),
            sender: 'user',
            text: text.trim(),
            timestamp: new Date()
        };

        const updatedMessages = [...messages, userMsg];
        saveCurrentConversation(updatedMessages);
        if (!textToSend) setInput('');
        setIsLoading(true);

        const lower = text.toLowerCase();

        // 1. Explicit "Start focus" command (e.g., "start focus session", "start timer now")
        const isExplicitStartCommand = /^(?:start\s+(?:a\s+)?(?:focus\s+session|session|timer|deep\s+work)|launch\s+timer|begin\s+focus)\b/i.test(lower);
        if (isExplicitStartCommand && onStartSession) {
            onStartSession(25, pendingTasks[0]?.title);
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
                        defaultDuration: 60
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
                            durationMinutes: parsed.durationMinutes || 60,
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
                                defaultDuration: newItems[0].durationMinutes || 60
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

        // 3. Conversational philosopher AI (excluding synthetic greetings & finished/past objective threads)
        if (!zeincyResponse) {
            const history = messages
                .filter(m => m.id !== 'init-intro' && m.id !== 'init-daily')
                .slice(-20)
                .map(m => ({
                    role: m.sender,
                    text: m.text
                }));

            const dailyGoalSec = stats.dailyGoalSeconds || 3600;
            const remainingMins = Math.max(0, Math.ceil((dailyGoalSec - completedSeconds) / 60));
            
            zeincyResponse = await askZeincy(text, {
                todayFocusMinutes: focusMinutes,
                remainingDailyFocusMinutes: remainingMins,
                pendingObjectives: pendingTasks.map(t => t.title),
                excludedObjectives: getExcludedObjectiveTitles(stats.tasks || []),
                habitsCompleted: habitsCompleted,
                totalHabits: totalHabits
            }, history);
        }

        const zeincyMsg: Message = {
            id: (Date.now() + 1).toString(),
            sender: 'zeincy',
            text: zeincyResponse,
            timestamp: new Date(),
            scheduledTargets: scheduledBatchItems
        };

        saveCurrentConversation([...updatedMessages, zeincyMsg]);
        setIsLoading(false);

        if (isVoiceEnabled) {
            setIsSpeaking(true);
            isSpeakingRef.current = true;
            setSpeakingMessageId(zeincyMsg.id);
            speakZeincy(zeincyResponse, getVoice(), () => {
                setIsSpeaking(false);
                isSpeakingRef.current = false;
                setSpeakingMessageId(null);
                if (isVoiceLoopActiveRef.current && viewModeRef.current === 'voice') {
                    setTimeout(() => {
                        if (isVoiceLoopActiveRef.current && !isLoadingRef.current && !isSpeakingRef.current) {
                            startListening();
                        }
                    }, 250);
                }
            });
        } else if (isVoiceLoopActiveRef.current && viewModeRef.current === 'voice') {
            setTimeout(() => {
                if (isVoiceLoopActiveRef.current && !isLoadingRef.current) {
                    startListening();
                }
            }, 250);
        }
    };

    handleSendMessageRef.current = handleSendMessage;

    // Manual Schedule Handler from Modal
    const handleManualSchedule = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = scheduleTitle.trim();
        if (!trimmed) return;

        const nowDate = new Date();
        const pad = (n: number) => n.toString().padStart(2, '0');
        const todayDateStr = `${nowDate.getFullYear()}-${pad(nowDate.getMonth() + 1)}-${pad(nowDate.getDate())}`;
        const targetDate = new Date(`${todayDateStr}T${scheduleTime || '12:00'}:00`);
        const formattedTime = targetDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        const newItem: ScheduledItem = {
            id: `sched-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
            title: trimmed,
            targetDateTime: `${todayDateStr}T${scheduleTime || '12:00'}:00`,
            timeFormatted: formattedTime,
            dateFormatted: todayDateStr,
            category: scheduleCategory,
            priority: schedulePriority,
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
                priority: schedulePriority,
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
        if (editingScheduleId === id) {
            setEditingScheduleId(null);
        }
    };

    const handleBeginEditScheduledItem = (item: ScheduledItem) => {
        const d = new Date(item.targetDateTime);
        const pad = (n: number) => n.toString().padStart(2, '0');
        const timeValue = !Number.isNaN(d.getTime()) ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : '12:00';
        setEditingScheduleId(item.id);
        setEditScheduleTitle(item.title);
        setEditScheduleTime(timeValue);
        setEditScheduleDuration(item.durationMinutes || 60);
    };

    const handleSaveEditScheduledItem = (item: ScheduledItem) => {
        const trimmedTitle = editScheduleTitle.trim();
        if (!trimmedTitle) return;
        const pad = (n: number) => n.toString().padStart(2, '0');
        const baseDate = new Date(item.targetDateTime);
        const fallback = new Date();
        const datePart = !Number.isNaN(baseDate.getTime())
            ? `${baseDate.getFullYear()}-${pad(baseDate.getMonth() + 1)}-${pad(baseDate.getDate())}`
            : `${fallback.getFullYear()}-${pad(fallback.getMonth() + 1)}-${pad(fallback.getDate())}`;
        const localIso = `${datePart}T${editScheduleTime || '12:00'}:00`;
        const parsedTarget = new Date(localIso);
        const formattedTime = !Number.isNaN(parsedTarget.getTime())
            ? parsedTarget.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            : item.timeFormatted;

        const currentList = scheduledItems || stats.scheduledItems || [];
        const updated = currentList
            .map(entry =>
                entry.id === item.id
                    ? {
                          ...entry,
                          title: trimmedTitle,
                          targetDateTime: localIso,
                          timeFormatted: formattedTime,
                          dateFormatted: datePart,
                          durationMinutes: Math.max(5, Math.min(240, Number(editScheduleDuration) || 60)),
                          alerted: false
                      }
                    : entry
            )
            .sort((a, b) => new Date(a.targetDateTime).getTime() - new Date(b.targetDateTime).getTime());

        if (onUpdateSchedule) {
            onUpdateSchedule(updated);
        }
        setEditingScheduleId(null);
    };

    const handleStartScheduledItem = (item: ScheduledItem) => {
        setIsScheduleModalOpen(false);
        if (onStartSession) {
            onStartSession(item.durationMinutes || 60, item.title);
        }
        handleSendMessage(`Starting scheduled session: "${item.title}".`);
    };

    const saveCurrentConversation = (updatedMessages: Message[]) => {
        setMessages(updatedMessages);

        // Auto-title from the first user message (like Gemini)
        const firstUserMsg = updatedMessages.find(m => m.sender === 'user');
        const defaultTitle = firstUserMsg 
            ? (firstUserMsg.text.length > 36 ? firstUserMsg.text.slice(0, 36) + '...' : firstUserMsg.text)
            : 'New Conversation';

        setSessions(prev => {
            const existingIndex = prev.findIndex(s => s.id === currentSessionId);
            const now = Date.now();
            let nextSessions: ConversationSession[];
            if (existingIndex >= 0) {
                nextSessions = [...prev];
                nextSessions[existingIndex] = {
                    ...nextSessions[existingIndex],
                    title: prev[existingIndex].title === 'New Conversation' ? defaultTitle : prev[existingIndex].title,
                    updatedAt: now,
                    messages: updatedMessages
                };
            } else {
                nextSessions = [
                    {
                        id: currentSessionId,
                        title: defaultTitle,
                        updatedAt: now,
                        messages: updatedMessages
                    },
                    ...prev
                ];
            }
            saveSessionsToDisk(nextSessions);
            return nextSessions;
        });
    };

    const handleStartNewChat = () => {
        stopZeincySpeech();
        setIsSpeaking(false);
        setSpeakingMessageId(null);
        chatExchangeCountRef.current = 0;

        const newId = 'session-' + Date.now();
        const initialMsg = getInitialGreeting();
        setCurrentSessionId(newId);
        if (typeof window !== 'undefined') {
            localStorage.setItem(ACTIVE_SESSION_KEY, newId);
        }
        setMessages([initialMsg]);

        const newSession: ConversationSession = {
            id: newId,
            title: 'New Conversation',
            updatedAt: Date.now(),
            messages: [initialMsg]
        };

        setSessions(prev => {
            const filtered = prev.filter(s => s.id !== newId);
            const updated = [newSession, ...filtered];
            saveSessionsToDisk(updated);
            return updated;
        });
        setIsHistoryModalOpen(false);
    };

    const handleSelectSession = (session: ConversationSession) => {
        stopZeincySpeech();
        setIsSpeaking(false);
        setSpeakingMessageId(null);
        chatExchangeCountRef.current = 0;

        setCurrentSessionId(session.id);
        if (typeof window !== 'undefined') {
            localStorage.setItem(ACTIVE_SESSION_KEY, session.id);
        }
        setMessages(session.messages.map(m => ({ ...m, timestamp: new Date(m.timestamp) })));
        setIsHistoryModalOpen(false);
    };

    const handleDeleteSession = (sessionId: string, e: React.MouseEvent) => {
        e.stopPropagation();
        setSessions(prev => {
            const filtered = prev.filter(s => s.id !== sessionId);
            saveSessionsToDisk(filtered);
            return filtered;
        });
        if (currentSessionId === sessionId) {
            handleStartNewChat();
        }
    };

    const handleClearChat = () => {
        handleStartNewChat();
    };

    const handleCopy = (id: string, text: string) => {
        navigator.clipboard.writeText(text);
        setCopiedId(id);
        setTimeout(() => setCopiedId(null), 2000);
    };

    const handleStopSpeech = () => {
        stopZeincySpeech();
        setIsSpeaking(false);
        isSpeakingRef.current = false;
        setSpeakingMessageId(null);
    };

    const handleInterruptSpeech = () => {
        handleStopSpeech();
        if (isVoiceLoopActiveRef.current && viewModeRef.current === 'voice') {
            setTimeout(() => {
                if (isVoiceLoopActiveRef.current && !isLoadingRef.current && !isSpeakingRef.current) {
                    startListening();
                }
            }, 150);
        }
    };

    const blobState: BlobState = isSpeaking
        ? 'speaking'
        : isLoading || isTranscribing
        ? 'thinking'
        : isListening
        ? 'listening'
        : 'idle';

    const lastZeincyMessage = [...messages].reverse().find(m => m.sender === 'zeincy')?.text || '';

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
                                <span className="w-1.5 h-1.5 rounded-full bg-[#a3e635] mt-1.5 shrink-0" />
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
            color: "text-[#a3e635] bg-[#a3e635]/10 border-[#a3e635]/20",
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
        <div className="preserve-case-scope w-full h-full flex flex-col bg-transparent text-zinc-100 font-sans px-3.5 sm:px-5 py-3 overflow-hidden select-none relative">
            
            {/* UNIFIED SECTION HEADER */}
            <SectionHeader
                title="Zenics Focus"
                badge="Ruthless Intelligence"
                subtitle="Execution Engine"
                icon={<Sparkles size={18} />}
                className="mb-4"
                iconOverlay={
                    isSpeaking ? (
                        <div className="absolute -bottom-1 -right-1 flex items-center gap-0.5 bg-black/90 border border-[#FF5B1F]/45 px-1.5 py-0.5 rounded-full shadow-lg">
                            <span className="w-0.5 h-2 bg-[#FF5B1F] rounded-full animate-pulse" />
                            <span className="w-0.5 h-3.5 bg-[#FF7A45] rounded-full animate-pulse delay-75" />
                            <span className="w-0.5 h-2 bg-[#FF5B1F] rounded-full animate-pulse delay-150" />
                        </div>
                    ) : (
                        <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-[#FF5B1F] border-2 border-[#120F0D] rounded-full" />
                    )
                }
                actions={
                    <>
                    {/* Voice Orb / Chat Mode Switcher */}
                    <div className="flex items-center p-1 rounded-2xl bg-white/[0.04] border border-white/[0.08]">
                        <button
                            type="button"
                            onClick={() => setViewMode('voice')}
                            className={`px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
                                viewMode === 'voice'
                                    ? 'bg-[#FF5B1F] text-white shadow-[0_0_14px_rgba(255,91,31,0.35)]'
                                    : 'text-zinc-400 hover:text-white'
                            }`}
                            title="Hands-free Voice Orb mode"
                        >
                            <Mic size={13} />
                            <span>Voice Orb</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                if (isVoiceLoopActive) {
                                    setIsVoiceLoopActive(false);
                                    isVoiceLoopActiveRef.current = false;
                                    stopListening();
                                }
                                setViewMode('chat');
                            }}
                            className={`px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
                                viewMode === 'chat'
                                    ? 'bg-white text-black shadow-sm'
                                    : 'text-zinc-400 hover:text-white'
                            }`}
                            title="Text Chat mode"
                        >
                            <MessageSquare size={13} />
                            <span>Chat</span>
                        </button>
                    </div>

                    {/* Unified Glass Action Toolbar */}
                    <div className="flex items-center gap-0.5 p-1 rounded-full bg-white/[0.04] border border-white/[0.08] backdrop-blur-md">
                        <button
                            onClick={() => {
                                setScheduleActiveTab('create');
                                setIsScheduleModalOpen(true);
                            }}
                            className="px-3 py-1.5 rounded-full text-xs font-medium text-zinc-300 hover:text-white hover:bg-white/[0.08] flex items-center gap-1.5 transition-all cursor-pointer"
                            title="Open Schedule & Target Planner"
                        >
                            <Calendar size={13} className="text-[#FF7A45]" />
                            <span>Schedule</span>
                            {activeScheduledItems.filter(i => !i.completed).length > 0 && (
                                <span className="px-1.5 rounded-full bg-[#FF5B1F]/20 text-[#FF8A5B] text-[10px] font-mono font-semibold">
                                    {activeScheduledItems.filter(i => !i.completed).length}
                                </span>
                            )}
                        </button>

                        <button
                            onClick={handleStartNewChat}
                            className="px-3 py-1.5 rounded-full text-xs font-medium text-zinc-300 hover:text-white hover:bg-white/[0.08] flex items-center gap-1.5 transition-all cursor-pointer"
                            title="Start a new conversation thread"
                        >
                            <Plus size={13} />
                            <span>New</span>
                        </button>

                        <button
                            onClick={() => setIsHistoryModalOpen(true)}
                            className="px-3 py-1.5 rounded-full text-xs font-medium text-zinc-300 hover:text-white hover:bg-white/[0.08] flex items-center gap-1.5 transition-all cursor-pointer"
                            title="View past conversation history"
                        >
                            <History size={13} />
                            <span>History</span>
                            {sessions.length > 0 && (
                                <span className="px-1.5 rounded-full bg-[#FF5B1F]/20 text-[#FF8A5B] text-[10px] font-mono font-semibold">
                                    {sessions.length}
                                </span>
                            )}
                        </button>

                        <div className="w-px h-4 bg-white/[0.1] mx-0.5" />

                        <button
                            onClick={toggleVoice}
                            className={`px-2.5 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
                                isVoiceEnabled
                                    ? 'text-[#FF8A5B] bg-[#FF5B1F]/15 hover:bg-[#FF5B1F]/25'
                                    : 'text-zinc-500 hover:text-zinc-300 hover:bg-white/[0.06]'
                            }`}
                            title={isVoiceEnabled ? "Voice enabled (click to mute)" : "Voice muted (click to enable)"}
                        >
                            {isVoiceEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
                        </button>

                        <button
                            onClick={handleClearChat}
                            className="px-2.5 py-1.5 rounded-full text-xs font-medium text-zinc-400 hover:text-white hover:bg-white/[0.08] flex items-center transition-all cursor-pointer"
                            title="Reset conversation"
                        >
                            <RotateCcw size={13} />
                        </button>
                    </div>
                    </>
                }
            />

            {/* MAIN WORKSPACE: CONVERSATION & FLOW */}
            <main className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-5 min-h-0 overflow-hidden">

                {/* CHAT STREAM / VOICE BLOB (2 COLS) */}
                <section className="lg:col-span-2 flex flex-col bg-white/[0.02] border border-white/[0.06] rounded-3xl p-5 overflow-hidden shadow-2xl backdrop-blur-2xl">
                    {viewMode === 'voice' ? (
                        <ZeincyVoiceBlob
                            state={blobState}
                            isVoiceLoopActive={isVoiceLoopActive}
                            isVoiceEnabled={isVoiceEnabled}
                            liveTranscript={liveTranscript}
                            lastZeincyText={lastZeincyMessage}
                            externalAudioLevel={micLevel}
                            onToggleVoiceLoop={toggleVoiceLoop}
                            onInterruptSpeech={handleInterruptSpeech}
                            onToggleMute={toggleVoice}
                            onSwitchToChat={() => {
                                if (isVoiceLoopActive) {
                                    setIsVoiceLoopActive(false);
                                    isVoiceLoopActiveRef.current = false;
                                    stopListening();
                                }
                                setViewMode('chat');
                            }}
                            quickChips={quickChips}
                            onQuickChip={(text) => handleSendMessage(text)}
                        />
                    ) : (
                        <>
                    {/* Messages Container */}
                    <div className="preserve-case-scope flex-1 overflow-y-auto space-y-4 pr-1.5 custom-scrollbar">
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
                                                                <div className="p-2.5 rounded-xl bg-[#a3e635]/10 text-[#a3e635] border border-[#a3e635]/20 shrink-0 mt-0.5">
                                                                    <Clock size={16} />
                                                                </div>
                                                                <div className="min-w-0">
                                                                    <div className="flex items-center gap-2 flex-wrap">
                                                                        <span className="text-sm font-semibold text-zinc-100 truncate">
                                                                            {item.title}
                                                                        </span>
                                                                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.06] text-zinc-300 border border-white/10 font-normal">
                                                                            {item.durationMinutes || 60}m block
                                                                        </span>
                                                                        {item.isRepeating && (
                                                                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#a3e635]/10 text-[#a3e635] border border-[#a3e635]/20 font-medium flex items-center gap-1">
                                                                                <Repeat size={10} />
                                                                                Daily
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                    <p className="text-xs text-zinc-400 mt-1 flex items-center gap-1.5 font-normal">
                                                                        <span className="text-[#a3e635] font-medium">{item.timeFormatted}</span>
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
                                                                        onClick={() => onStartSession(item.durationMinutes || 60, item.title)}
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
                                                                <Check size={11} className="text-[#a3e635]" />
                                                                <span className="text-[#a3e635]">Copied</span>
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
                                <div className="flex items-center gap-2 bg-white/[0.03] border border-white/[0.08] px-4 py-2.5 rounded-2xl backdrop-blur-xl">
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
                                placeholder={
                                    isTranscribing
                                        ? "Transcribing voice with Gemini..."
                                        : isListening
                                        ? "Listening... Speak now (auto-stops on pause)..."
                                        : "Talk to Zeincy, confess a distraction, or say 'Study React at 4:30 PM'..."
                                }
                                className="w-full bg-transparent px-4 py-3 text-xs sm:text-sm text-zinc-100 placeholder:text-zinc-500 outline-none font-normal"
                            />
                            {isTranscribing ? (
                                <div className="flex items-center gap-1.5 pr-3 text-cyan-400 shrink-0">
                                    <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                                    <span className="text-[11px] font-medium hidden sm:inline">Transcribing</span>
                                </div>
                            ) : isListening ? (
                                <div className="flex items-center gap-1.5 pr-3 text-rose-400 shrink-0">
                                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                                    <span className="text-[11px] font-medium hidden sm:inline">Listening</span>
                                </div>
                            ) : (
                                <span className="hidden md:inline-block pr-3 text-[11px] text-zinc-500 font-normal">
                                    ↵
                                </span>
                            )}
                        </div>

                        {/* Mic Voice Dictation Button */}
                        <button
                            type="button"
                            onClick={toggleSpeechRecognition}
                            className={`p-3 rounded-2xl border transition-all active:scale-95 shrink-0 flex items-center justify-center cursor-pointer ${
                                isListening
                                    ? 'bg-rose-500/20 text-rose-300 border-rose-500/40 shadow-rose-500/20 shadow-md ring-2 ring-rose-500/30'
                                    : 'bg-white/[0.04] hover:bg-white/[0.08] text-zinc-400 hover:text-white border-white/[0.08]'
                            }`}
                            title={isListening ? "Stop listening (Mic active)" : "Turn on Mic (Voice dictation)"}
                        >
                            {isListening ? <MicOff size={16} className="animate-pulse" /> : <Mic size={16} />}
                        </button>

                        <button
                            type="submit"
                            disabled={!input.trim() || isLoading}
                            className="p-3 px-4 bg-white hover:bg-zinc-200 disabled:opacity-25 disabled:hover:bg-white text-black rounded-2xl font-semibold transition-all shadow-md active:scale-95 shrink-0 flex items-center gap-2 text-xs cursor-pointer"
                            title="Send Message"
                        >
                            <Send size={14} />
                            <span className="hidden sm:inline">Send</span>
                        </button>
                    </form>
                        </>
                    )}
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
                            <div className="p-3.5 bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.06] hover:border-white/15 rounded-2xl backdrop-blur-md transition-all shadow-sm">
                                <span className="text-[11px] text-zinc-400 block mb-1 font-normal">Focus Time</span>
                                <div className="flex items-baseline gap-1">
                                    <span className="text-xl font-display font-semibold text-zinc-100">{focusMinutes}</span>
                                    <span className="text-xs text-zinc-400 font-normal">min</span>
                                </div>
                            </div>
                            <div className="p-3.5 bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.06] hover:border-white/15 rounded-2xl backdrop-blur-md transition-all shadow-sm">
                                <span className="text-[11px] text-zinc-400 block mb-1 font-normal">Habit Consistency</span>
                                <div className="flex items-baseline justify-between">
                                    <span className="text-xl font-display font-semibold text-zinc-100">{habitsCompleted}/{totalHabits}</span>
                                    <span className="text-xs text-[#a3e635] font-medium">{habitPercent}%</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* MINDSET REFLECTION CARD (Properly padded & contained so text never spills out) */}
                    <div className="bg-white/[0.02] border border-white/[0.06] rounded-3xl p-4 sm:p-5 space-y-2.5 shadow-xl backdrop-blur-2xl overflow-hidden">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <ShieldCheck size={14} className="text-[#a3e635] shrink-0" />
                                <span className="text-xs font-semibold text-zinc-200">
                                    Mindset Guard
                                </span>
                            </div>
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#a3e635]/10 border border-[#a3e635]/20 text-[#a3e635] font-medium shrink-0">
                                Active
                            </span>
                        </div>
                        <p className="text-xs text-zinc-300/90 leading-relaxed font-normal break-words pt-0.5">
                            "Discipline is not self-punishment; it is self-respect. You don't lack time — you grant distractions permission. Direct your next move."
                        </p>
                    </div>

                    {/* CLEAR YOUR HEAD (Moved into Zeincy AI) */}
                    <div className="bg-white/[0.02] border border-white/[0.06] rounded-3xl p-4 sm:p-5 space-y-2.5 shadow-xl backdrop-blur-2xl">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <span className="w-5 h-5 rounded-full bg-[#FF5B1F]/15 text-[#FF5B1F] flex items-center justify-center shrink-0">
                                    <Plus size={12} />
                                </span>
                                <span className="text-xs font-semibold text-zinc-200">
                                    Clear Your Head
                                </span>
                            </div>
                            <span className="text-[10px] text-zinc-500">AI sorter</span>
                        </div>

                        <textarea
                            value={brainDump}
                            onChange={(e) => setBrainDump(e.target.value)}
                            rows={3}
                            placeholder="e.g. 9:30 to 10:30 deep work, 5pm Java, buy groceries..."
                            className="w-full rounded-xl p-2.5 text-xs outline-none resize-none leading-relaxed bg-white/[0.04] border border-white/[0.08] focus:border-[#FF5B1F]/50 text-white placeholder:text-zinc-500"
                        />

                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={handleToggleDumpMic}
                                disabled={isDumpTranscribing}
                                title={isDumpRecording ? 'Stop recording' : 'Speak your plan'}
                                className={`w-7 h-7 rounded-full border flex items-center justify-center cursor-pointer shrink-0 transition-all ${
                                    isDumpRecording
                                        ? 'bg-[#FF5B1F] border-[#FF5B1F] text-white animate-pulse'
                                        : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/10 text-zinc-300'
                                } ${isDumpTranscribing ? 'opacity-60 cursor-wait' : ''}`}
                            >
                                {isDumpTranscribing ? <Loader2 size={12} className="animate-spin" /> : isDumpRecording ? <MicOff size={12} /> : <Mic size={12} />}
                            </button>

                            <span className={`text-[10px] truncate flex-1 ${dumpStatus ? 'text-[#FF7A45] font-medium' : 'text-zinc-500'}`}>
                                {dumpStatus || 'Speak or type your day'}
                            </span>

                            <button
                                type="button"
                                onClick={handleSortBrainDump}
                                disabled={isSortingDump || !brainDump.trim()}
                                className="px-3 py-1 rounded-full bg-[#FF5B1F] hover:bg-[#ff6e38] disabled:opacity-45 disabled:cursor-not-allowed text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-all shrink-0"
                            >
                                {isSortingDump ? <Loader2 size={11} className="animate-spin" /> : <span>Sort it</span>}
                                {!isSortingDump && <ArrowRight size={11} />}
                            </button>
                        </div>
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
                                            className="p-3 rounded-2xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.07] hover:border-white/20 backdrop-blur-md flex items-center justify-between gap-2.5 transition-all duration-150 group shadow-sm"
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
                                                            onToggleTask(task.id);
                                                        }}
                                                        className="p-1.5 text-zinc-400 hover:text-[#a3e635] hover:bg-[#bbf451]/10 rounded-xl transition-colors"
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
                                                defaultDuration: 60
                                            });
                                            setNewObjectiveInput('');
                                        }
                                    }}
                                    className="flex-1 bg-white/[0.03] hover:bg-white/[0.05] focus:bg-white/[0.08] border border-white/[0.08] focus:border-white/25 rounded-xl px-3 py-2 text-xs text-zinc-200 placeholder:text-zinc-500 outline-none backdrop-blur-md transition-all font-normal"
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
                                                    defaultDuration: 60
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
                    className="fixed inset-0 z-50 popup-backdrop flex items-center justify-center p-4 animate-fadeIn"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) setIsScheduleModalOpen(false);
                    }}
                >
                    <div className="popup-card w-full max-w-lg rounded-3xl p-6 flex flex-col max-h-[85vh] overflow-hidden relative">
                        <div className="absolute top-0 left-0 right-0 h-[2px] bg-[#a3e635]" />
                        
                        {/* Header */}
                        <div className="flex items-center justify-between pb-4 border-b border-white/[0.08] shrink-0">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2 rounded-xl bg-[#a3e635]/10 text-[#a3e635] border border-[#a3e635]/20">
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
                                                        ? 'bg-[#a3e635]/10 border-[#a3e635]/30 text-[#a3e635]'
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
                                                        ? 'bg-[#a3e635]/10 border-[#a3e635]/30 text-[#a3e635]'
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

                                    {/* Priority */}
                                    <div className="space-y-1.5">
                                        <label className="text-[11px] text-zinc-400 font-medium">Priority</label>
                                        <div className="grid grid-cols-3 gap-1.5">
                                            {([
                                                { id: 'low', label: 'Low' },
                                                { id: 'medium', label: 'Medium' },
                                                { id: 'high', label: 'High' }
                                            ] as const).map((p) => (
                                                <button
                                                    key={p.id}
                                                    type="button"
                                                    onClick={() => setSchedulePriority(p.id)}
                                                    className={`py-1.5 rounded-xl text-xs font-medium border transition-all cursor-pointer ${
                                                        schedulePriority === p.id
                                                            ? p.id === 'high'
                                                                ? 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                                                                : p.id === 'medium'
                                                                ? 'bg-[#a3e635]/15 text-[#a3e635] border-[#a3e635]/40'
                                                                : 'bg-white/[0.12] text-white border-white/25'
                                                            : 'bg-black/30 border-white/[0.06] text-zinc-400 hover:text-zinc-200'
                                                    }`}
                                                >
                                                    {p.label}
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
                                        <div className="p-3 bg-[#a3e635]/10 border border-[#a3e635]/20 text-[#a3e635] rounded-2xl text-xs flex items-center gap-2 animate-fadeIn">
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
                                        activeScheduledItems.map((item) => {
                                            const isEditing = editingScheduleId === item.id;
                                            if (isEditing) {
                                                return (
                                                    <form
                                                        key={item.id}
                                                        onSubmit={(e) => {
                                                            e.preventDefault();
                                                            handleSaveEditScheduledItem(item);
                                                        }}
                                                        className="p-3.5 rounded-2xl bg-white/[0.05] border border-white/20 space-y-2.5"
                                                    >
                                                        <input
                                                            type="text"
                                                            required
                                                            value={editScheduleTitle}
                                                            onChange={(e) => setEditScheduleTitle(e.target.value)}
                                                            className="w-full bg-black/50 border border-white/15 focus:border-white/40 text-white rounded-xl px-3 py-2 text-xs outline-none"
                                                            placeholder="Objective title"
                                                        />
                                                        <div className="grid grid-cols-2 gap-2">
                                                            <input
                                                                type="time"
                                                                required
                                                                value={editScheduleTime}
                                                                onChange={(e) => setEditScheduleTime(e.target.value)}
                                                                className="bg-black/50 border border-white/15 focus:border-white/40 text-white rounded-xl px-3 py-1.5 text-xs outline-none"
                                                            />
                                                            <input
                                                                type="number"
                                                                min={5}
                                                                max={240}
                                                                step={5}
                                                                value={editScheduleDuration}
                                                                onChange={(e) => setEditScheduleDuration(Number(e.target.value))}
                                                                className="bg-black/50 border border-white/15 focus:border-white/40 text-white rounded-xl px-3 py-1.5 text-xs outline-none"
                                                                placeholder="Minutes"
                                                            />
                                                        </div>
                                                        <div className="flex items-center justify-end gap-2">
                                                            <button
                                                                type="button"
                                                                onClick={() => setEditingScheduleId(null)}
                                                                className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 text-[11px] font-medium cursor-pointer"
                                                            >
                                                                Cancel
                                                            </button>
                                                            <button
                                                                type="submit"
                                                                className="px-3 py-1.5 rounded-xl bg-[#a3e635] hover:bg-[#b8f259] text-black text-[11px] font-semibold cursor-pointer"
                                                            >
                                                                Save
                                                            </button>
                                                        </div>
                                                    </form>
                                                );
                                            }
                                            return (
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
                                                                {item.durationMinutes || 60}m
                                                            </span>
                                                            {item.isRepeating && (
                                                                <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-[#a3e635]/10 text-[#a3e635] border border-[#a3e635]/20 flex items-center gap-0.5 font-medium">
                                                                    <Repeat size={9} />
                                                                    Daily
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="text-[11px] text-zinc-400 mt-1 flex items-center gap-1.5">
                                                            <span className="text-[#a3e635] font-medium">{item.timeFormatted}</span>
                                                            <span className="text-zinc-600">•</span>
                                                            <span className="capitalize">{item.category || 'Focus'}</span>
                                                        </p>
                                                    </div>

                                                    <div className="flex items-center gap-1.5 shrink-0">
                                                        <button
                                                            onClick={() => handleStartScheduledItem(item)}
                                                            className="px-2.5 py-1.5 rounded-xl bg-white text-black hover:bg-zinc-200 text-[11px] font-semibold flex items-center gap-1 transition-all active:scale-95 cursor-pointer"
                                                            title="Start now"
                                                        >
                                                            <Play size={10} fill="currentColor" />
                                                            <span>Focus</span>
                                                        </button>
                                                        <button
                                                            onClick={() => handleBeginEditScheduledItem(item)}
                                                            className="p-1.5 rounded-xl text-zinc-500 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
                                                            title="Edit objective"
                                                        >
                                                            <Pencil size={13} />
                                                        </button>
                                                        <button
                                                            onClick={() => handleDeleteScheduledItem(item.id)}
                                                            className="p-1.5 rounded-xl text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                                            title="Delete schedule"
                                                        >
                                                            <Trash2 size={13} />
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        })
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

            {/* PAST CONVERSATIONS / HISTORY MODAL (LIKE GEMINI) */}
            {isHistoryModalOpen && (
                <div 
                    className="fixed inset-0 z-50 popup-backdrop flex items-center justify-center p-4 animate-fadeIn"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) setIsHistoryModalOpen(false);
                    }}
                >
                    <div className="popup-card w-full max-w-lg rounded-3xl p-6 flex flex-col max-h-[85vh] overflow-hidden relative">
                        <div className="absolute top-0 left-0 right-0 h-[2px] bg-sky-500" />
                        
                        {/* Header */}
                        <div className="flex items-center justify-between pb-4 border-b border-white/[0.06] shrink-0">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2 rounded-2xl bg-sky-500/10 border border-sky-500/20 text-sky-400">
                                    <History size={18} />
                                </div>
                                <div>
                                    <h3 className="text-sm font-semibold text-white tracking-tight">
                                        Past Conversations
                                    </h3>
                                    <p className="text-[11px] text-zinc-400">
                                        Switch between previous conversations or start a new thread
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={() => setIsHistoryModalOpen(false)}
                                className="p-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] text-zinc-400 hover:text-white transition-colors"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        {/* Quick Action: Start New Chat */}
                        <div className="mt-4 shrink-0">
                            <button
                                type="button"
                                onClick={handleStartNewChat}
                                className="w-full py-2.5 px-4 rounded-2xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 hover:border-white/20 text-white text-xs font-medium flex items-center justify-center gap-2 transition-all active:scale-98 shadow-sm"
                            >
                                <Plus size={14} className="text-sky-400" />
                                <span>Start New Conversation</span>
                            </button>
                        </div>

                        {/* List of Conversations */}
                        <div className="flex-1 overflow-y-auto mt-4 pr-1 space-y-2 custom-scrollbar">
                            {sessions.length > 0 ? (
                                sessions.map((session) => {
                                    const isActive = session.id === currentSessionId;
                                    const dateStr = new Date(session.updatedAt).toLocaleDateString([], {
                                        month: 'short',
                                        day: 'numeric',
                                        hour: '2-digit',
                                        minute: '2-digit'
                                    });
                                    const sessionMessages = Array.isArray(session?.messages) ? session.messages : [];
                                    const lastMsg = sessionMessages[sessionMessages.length - 1]?.text || 'Empty conversation';

                                    return (
                                        <div
                                            key={session.id}
                                            onClick={() => handleSelectSession(session)}
                                            className={`p-3.5 rounded-2xl border text-left transition-all duration-150 cursor-pointer flex items-center justify-between gap-3 group ${
                                                isActive
                                                    ? 'bg-sky-500/10 border-sky-500/30 shadow-sm'
                                                    : 'bg-white/[0.02] hover:bg-white/[0.06] border-white/[0.06] hover:border-white/20'
                                            }`}
                                        >
                                            <div className="flex items-start gap-3 min-w-0 flex-1">
                                                <div className={`p-2 rounded-xl shrink-0 mt-0.5 ${isActive ? 'bg-sky-500/20 text-sky-400' : 'bg-white/[0.04] text-zinc-400'}`}>
                                                    <MessageSquare size={14} />
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center gap-2">
                                                        <p className={`text-xs font-semibold truncate ${isActive ? 'text-white' : 'text-zinc-200 group-hover:text-white'}`}>
                                                            {session.title || 'Conversation'}
                                                        </p>
                                                        {isActive && (
                                                            <span className="px-1.5 py-0.2 rounded-full bg-sky-500/20 text-sky-300 text-[10px] font-medium border border-sky-500/30 shrink-0">
                                                                Active
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                                                        {lastMsg}
                                                    </p>
                                                    <p className="text-[10px] text-zinc-500 mt-1">
                                                        {dateStr} • {sessionMessages.length} messages
                                                    </p>
                                                </div>
                                            </div>

                                            <button
                                                type="button"
                                                onClick={(e) => handleDeleteSession(session.id, e)}
                                                className="p-2 rounded-xl text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors shrink-0 opacity-0 group-hover:opacity-100"
                                                title="Delete conversation"
                                            >
                                                <Trash2 size={13} />
                                            </button>
                                        </div>
                                    );
                                })
                            ) : (
                                <div className="py-12 text-center flex flex-col items-center justify-center">
                                    <MessageSquare size={28} className="text-zinc-600 mb-2" />
                                    <p className="text-xs text-zinc-300 font-medium">No past conversations yet</p>
                                    <p className="text-[11px] text-zinc-500 mt-1 max-w-xs">
                                        As you chat with Zeno, your conversations will automatically save here so you can revisit them anytime.
                                    </p>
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
