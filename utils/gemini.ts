// Gemini AI Client for ZEINCY Execution Mentor, Intent Gatekeeper, Schedule Decomposer & STT
import { GoogleGenAI } from '@google/genai';
import {
    filterChatHistoryForAI,
    getExcludedObjectiveTitles,
    shouldExcludeSessionFromMemory,
    StoredConversationSession
} from './objectives';

const REVOKED_KEY_PREFIX = 'AQ.Ab8RN6KK0k';
const GEMINI_CHAT_MODELS = ['gemini-3.5-flash-lite', 'gemini-3-flash-preview'];
const GEMINI_STT_MODELS = ['gemini-transcribe-1', 'gemini-3.5-transcribe'];
let cachedWorkingSttModel: string | null = null;
let warnedMissingGeminiKey = false;

const normalizeApiKey = (raw: unknown): string => {
    const key = typeof raw === 'string' ? raw.trim() : '';
    if (!key || key === 'PLACEHOLDER_API_KEY' || key === 'YOUR_API_KEY_HERE') return '';
    return key;
};

const readStoredKey = (): string => {
    const envKey = typeof import.meta !== 'undefined' ? normalizeApiKey((import.meta as any).env?.VITE_GEMINI_API_KEY) : '';
    if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
        const storedRaw = normalizeApiKey(localStorage.getItem('zenith_gemini_key'));
        if (storedRaw && storedRaw.startsWith(REVOKED_KEY_PREFIX)) {
            console.warn('[Gemini] Cleared revoked API key from localStorage; falling back to VITE_GEMINI_API_KEY.');
            try { localStorage.removeItem('zenith_gemini_key'); } catch {}
        } else if (storedRaw) {
            return storedRaw;
        }
    }
    if (!envKey && !warnedMissingGeminiKey) {
        warnedMissingGeminiKey = true;
        console.warn('[Gemini] No API key configured. Set VITE_GEMINI_API_KEY in .env.local or paste one in Settings → AI & System.');
    }
    return envKey;
};

export const getGeminiApiKey = (): string => readStoredKey();

export const setGeminiApiKey = (key: string): void => {
    if (typeof localStorage === 'undefined') return;
    const normalized = normalizeApiKey(key);
    if (normalized) {
        localStorage.setItem('zenith_gemini_key', normalized);
    } else {
        localStorage.removeItem('zenith_gemini_key');
    }
};

// Backwards-compatible aliases for existing imports
export const getCohereApiKey = getGeminiApiKey;
export const setCohereApiKey = setGeminiApiKey;

const extractGeminiText = (response: any): string => {
    const parts = response?.candidates?.[0]?.content?.parts;
    if (Array.isArray(parts)) {
        const joined = parts
            .map((p: any) => (typeof p?.text === 'string' ? p.text : ''))
            .join('')
            .trim();
        if (joined) return joined;
    }
    return typeof response?.text === 'string' ? response.text.trim() : '';
};

interface GeminiCallOptions {
    message: string;
    systemInstruction?: string;
    chatHistory?: { role: string; message: string }[];
    maxOutputTokens?: number;
    temperature?: number;
    responseMimeType?: string;
}

const callGeminiText = async ({
    message,
    systemInstruction,
    chatHistory,
    maxOutputTokens = 165,
    temperature = 0.95,
    responseMimeType
}: GeminiCallOptions): Promise<{ success: boolean; text?: string; error?: string; model?: string; usage?: any }> => {
    const apiKey = getGeminiApiKey();
    if (!apiKey) {
        return { success: false, error: 'Gemini API key missing.' };
    }

    if (typeof window !== 'undefined' && window.electronAPI?.geminiChat) {
        try {
            const res = await window.electronAPI.geminiChat({
                message,
                systemInstruction,
                apiKey,
                chatHistory,
                maxOutputTokens,
                temperature,
                responseMimeType
            });
            if (res?.success && res.text) return res;
            if (res?.error) console.warn('[Zeincy Gemini IPC Warning]', res.error);
        } catch (err) {
            console.warn('[Zeincy Gemini IPC Error]', err);
        }
    }

    const ai = new GoogleGenAI({ apiKey });
    const contents: any[] = [];
    if (Array.isArray(chatHistory)) {
        for (const item of chatHistory) {
            if (!item?.message) continue;
            contents.push({
                role: item.role === 'USER' || item.role === 'user' ? 'user' : 'model',
                parts: [{ text: item.message }]
            });
        }
    }
    contents.push({ role: 'user', parts: [{ text: message }] });

    let lastError = 'Gemini unreachable.';
    for (const model of GEMINI_CHAT_MODELS) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 10000);
        try {
            const response = await ai.models.generateContent({
                model,
                contents,
                config: {
                    abortSignal: controller.signal,
                    maxOutputTokens,
                    temperature,
                    ...(systemInstruction ? { systemInstruction } : {}),
                    ...(responseMimeType ? { responseMimeType } : {}),
                    thinkingConfig: { thinkingLevel: 'MINIMAL' as any }
                }
            });
            const text = extractGeminiText(response);
            if (text) return { success: true, text, model, usage: response?.usageMetadata };
        } catch (err: any) {
            lastError = err?.message || String(err);
            console.warn(`[Zeincy Gemini Web] ${model} failed:`, lastError.slice(0, 160));
        } finally {
            clearTimeout(timer);
        }
    }
    return { success: false, error: lastError };
};

export const transcribeAudioWithGemini = async (
    audioBase64: string,
    mimeType = 'audio/wav'
): Promise<{ success: boolean; transcript?: string; error?: string; model?: string; usage?: any }> => {
    const apiKey = getGeminiApiKey();
    if (!apiKey) return { success: false, error: 'Gemini API key missing.' };
    if (!audioBase64) return { success: false, error: 'No audio data captured.' };

    if (typeof window !== 'undefined' && window.electronAPI?.geminiTranscribe) {
        // Main-process IPC already tries all ordered STT models with cache — do NOT double-retry in renderer
        try {
            const res = await window.electronAPI.geminiTranscribe({ audioBase64, mimeType, apiKey });
            if (res?.success && res.model) {
                cachedWorkingSttModel = res.model;
            }
            if (!res?.success && res?.error) {
                console.warn('[Gemini STT IPC Warning]', res.error);
            }
            return res || { success: false, error: 'Gemini STT returned empty response.' };
        } catch (err: any) {
            const message = err?.message || String(err);
            console.warn('[Gemini STT IPC Error]', message);
            return { success: false, error: message };
        }
    }

    const ai = new GoogleGenAI({ apiKey });
    const contents = [{
        role: 'user',
        parts: [
            { inlineData: { data: audioBase64, mimeType } },
            { text: 'Transcribe spoken words verbatim. Output text only. If silent or noise only, output nothing.' }
        ]
    }];

    const orderedModels = cachedWorkingSttModel
        ? [cachedWorkingSttModel, ...GEMINI_STT_MODELS.filter(m => m !== cachedWorkingSttModel)]
        : GEMINI_STT_MODELS;

    let lastError = 'Gemini STT unreachable.';
    for (const model of orderedModels) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 8000);
        try {
            const response = await ai.models.generateContent({
                model,
                contents,
                config: {
                    abortSignal: controller.signal,
                    maxOutputTokens: 600,
                    temperature: 0,
                    ...(!model.includes('transcribe') ? { thinkingConfig: { thinkingLevel: 'MINIMAL' as any } } : {})
                }
            });
            cachedWorkingSttModel = model;
            return {
                success: true,
                transcript: extractGeminiText(response),
                model,
                usage: response?.usageMetadata
            };
        } catch (err: any) {
            lastError = err?.message || String(err);
            console.warn(`[Gemini STT Web] ${model} failed:`, lastError.slice(0, 160));
        } finally {
            clearTimeout(timer);
        }
    }
    return { success: false, error: lastError };
};

export interface ZeincyContext {
    userName?: string;
    todayFocusMinutes: number;
    remainingDailyFocusMinutes?: number;
    pendingObjectives: string[];
    /** Client-only list of completed/deleted objective titles used strictly for local memory filtering. */
    excludedObjectives?: string[];
    habitsCompleted: number;
    totalHabits: number;
    activeDistractions?: string[];
}

export interface ZeincyHistoryItem {
    role: 'user' | 'zeincy';
    text: string;
}

export const getCrossConversationContext = (excludedTitles: string[] = []): string => {
    try {
        if (typeof window === 'undefined') return '';
        const raw = localStorage.getItem('zenith_conversations_v2');
        if (!raw) return '';
        const sessions: StoredConversationSession[] = JSON.parse(raw);
        if (!Array.isArray(sessions) || sessions.length === 0) return '';

        const effectiveExcluded = excludedTitles.length > 0
            ? excludedTitles
            : getExcludedObjectiveTitles();

        const recent = sessions
            .filter(session => !shouldExcludeSessionFromMemory(session, effectiveExcluded))
            .slice(0, 2)
            .map(s => {
                const date = new Date(s.updatedAt || Date.now()).toLocaleDateString([], { month: 'short', day: 'numeric' });
                const lastUserMsg = (s.messages || []).filter(m => m.sender === 'user').slice(-1)[0]?.text || '';
                const preview = lastUserMsg.length > 55 ? lastUserMsg.slice(0, 55) + '...' : lastUserMsg;
                if (!preview) return null;
                return `[${date}] ${s.title || 'Thread'}: "${preview}"`;
            })
            .filter((entry): entry is string => Boolean(entry));

        if (recent.length === 0) return '';
        return `Prior threads: ${recent.join(' | ')}`;
    } catch (e) {
        return '';
    }
};

const formatLocalDateParts = (date: Date) => {
    const pad = (n: number) => n.toString().padStart(2, '0');
    const dateStr = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    const time24 = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
    const time12 = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return { dateStr, time24, time12 };
};

export const ZEINCY_TURN_LIMIT = 5;
export const ZEINCY_TURN_CUTOFF_MESSAGE =
    "Five turns is the limit. Nothing left to argue about — focus on your work now, and we can talk after.";

export const askZeincy = async (
    userMessage: string, 
    context?: ZeincyContext, 
    history?: ZeincyHistoryItem[]
): Promise<string> => {
    // Hard code-enforced 5-turn cutoff: zero Gemini calls, zero endless arguing
    const userTurnCount = (history || []).filter(m => m.role === 'user').length;
    if (userTurnCount >= ZEINCY_TURN_LIMIT) {
        return ZEINCY_TURN_CUTOFF_MESSAGE;
    }

    if (!getGeminiApiKey()) {
        return "API key missing. Enter your Gemini API key in Settings.";
    }

    const remainingMinutes = context?.remainingDailyFocusMinutes ?? Math.max(0, 60 - (context?.todayFocusMinutes || 0));
    const pendingObjList = context?.pendingObjectives?.length ? context.pendingObjectives.slice(0, 5).join(', ') : 'None';
    const excludedTitles = context?.excludedObjectives ?? getExcludedObjectiveTitles();
    const { dateStr, time12, time24 } = formatLocalDateParts(new Date());

    const contextSummary = [
        `Now: ${dateStr} ${time12} (${time24} local time)`,
        context ? `Telemetry: done=${context.todayFocusMinutes}m left=${remainingMinutes}m habits=${context.habitsCompleted}/${context.totalHabits} pending=${pendingObjList}` : ''
    ].filter(Boolean).join('\n');

    const crossConversationMemory = getCrossConversationContext(excludedTitles);

    const systemInstruction = [
        `You are ZEINCY, a calm, blunt, no-excuses execution coach inside Zenith Focus.`,
        `Mission: Strip away excuses fast and force the user to face the real cost of waiting.`,
        `Language: Use plain, direct English only. Short words. No academic words, no therapy talk ("I understand", "it's okay", "take it easy"), no apologies, no filler.`,
        `Core rule: Every time you push the user to act, immediately explain the real math of waiting — every pushed task stacks up into tomorrow and costs real time, money, and trust in yourself.`,
        `Time accuracy: Trust the exact local Date/Time in Now above. Never claim an upcoming or current time has passed.`,
        `Anti-repetition: Never reuse opening hooks, phrasing, or structures from earlier replies. Bring a fresh angle every turn.`,
        `Format: 2–4 sharp sentences (35–75 words max). Plain prose only — no bullets, no headings, no canned quotes.`,
        `Objective rule: Completely ignore finished/past objectives; only reference Pending items in Telemetry.`,
        contextSummary,
        crossConversationMemory
    ].filter(Boolean).join('\n');

    // Keep only last 6 compact turns, excluding finished/deleted objectives & past objective threads
    const formattedHistory = filterChatHistoryForAI(history || [], excludedTitles)
        .filter(h => h.text && h.text.trim().length > 0)
        .slice(-6)
        .map(h => {
            const normalized = h.role === 'zeincy'
                ? h.text.replace(/^\s*[-*•]\s+/gm, '')
                : h.text;
            const compact = normalized.length > 180 ? normalized.slice(0, 180) + '...' : normalized;
            return {
                role: h.role === 'user' ? 'USER' : 'CHATBOT',
                message: compact
            };
        });

    const cleanZeincyResponse = (text: string): string => {
        if (!text) return text;
        return text
            .replace(/^\s*#{1,4}\s+/gm, '')
            .replace(/^\s*\d+\.\s+\*\*([^*]+)\*\*:\s*/gm, '$1 — ')
            .replace(/^\s*\d+\.\s+/gm, '')
            .replace(/^\s*[-*•]\s+/gm, '')
            .trim();
    };

    const res = await callGeminiText({
        message: userMessage,
        systemInstruction,
        chatHistory: formattedHistory,
        maxOutputTokens: 165,
        temperature: 0.95
    });

    if (res.success && res.text) {
        return cleanZeincyResponse(res.text);
    }

    return "Zeincy Notice: Neural signal interrupted. Check your network or Gemini API key in Settings.";
};

export const askArc = askZeincy;

let currentAudio: HTMLAudioElement | null = null;
let preloadedAudio: HTMLAudioElement | null = null;
let activeSpeechId = 0;
let webSpeechTimer: ReturnType<typeof setTimeout> | null = null;
const ttsChunkCache = new Map<string, string[]>();
const TTS_CACHE_MAX = 30;

const ZEINCY_SPEECH_RATE = 1.15;

const playAudioChunks = (
    urls: string[],
    speechId: number,
    onEnd?: () => void,
    onPlaybackFailure?: (reason?: string) => void
): void => {
    let currentIndex = 0;
    let startedAnyChunk = false;
    let retriedFirstPlay = false;
    let ended = false;

    const finishOnce = () => {
        if (ended) return;
        ended = true;
        currentAudio = null;
        preloadedAudio = null;
        onEnd?.();
    };

    const applySpeechRate = (audio: HTMLAudioElement) => {
        audio.defaultPlaybackRate = ZEINCY_SPEECH_RATE;
        audio.playbackRate = ZEINCY_SPEECH_RATE;
        (audio as any).preservesPitch = true;
    };

    const createPreparedAudio = (url: string): HTMLAudioElement => {
        const audio = new Audio(url);
        audio.preload = 'auto';
        audio.volume = 1.0;
        applySpeechRate(audio);
        audio.onloadedmetadata = () => applySpeechRate(audio);
        return audio;
    };

    const playNext = () => {
        if (speechId !== activeSpeechId) return;
        if (currentIndex >= urls.length) {
            finishOnce();
            return;
        }

        const audio = preloadedAudio || createPreparedAudio(urls[currentIndex]);
        preloadedAudio = null;
        currentAudio = audio;
        applySpeechRate(audio);

        // Preload the next chunk while this chunk plays to avoid gaps/stutters
        if (currentIndex + 1 < urls.length) {
            preloadedAudio = createPreparedAudio(urls[currentIndex + 1]);
            preloadedAudio.load();
        }

        const advance = () => {
            if (speechId !== activeSpeechId) return;
            currentIndex++;
            playNext();
        };

        const handleFailure = (err?: unknown) => {
            if (speechId !== activeSpeechId) return;
            const reason = err instanceof Error ? err.message : String(err || 'audio playback failed');
            console.warn('[Zeincy TTS] Playback error:', reason);
            // If playback failed before speaking a single chunk, fall back cleanly instead of going silent
            if (!startedAnyChunk && onPlaybackFailure) {
                currentAudio = null;
                preloadedAudio = null;
                onPlaybackFailure(`audio playback error (${reason})`);
                return;
            }
            advance();
        };

        audio.onloadedmetadata = () => applySpeechRate(audio);
        audio.onplaying = () => {
            startedAnyChunk = true;
            // Re-apply rate on playing so Chromium/Electron never resets chunk 2+ to 1.0x
            applySpeechRate(audio);
        };
        audio.onended = advance;
        audio.onerror = handleFailure;
        audio.play().catch((err) => {
            if (speechId !== activeSpeechId) return;
            if (!startedAnyChunk && !retriedFirstPlay) {
                retriedFirstPlay = true;
                setTimeout(() => {
                    if (speechId !== activeSpeechId) return;
                    applySpeechRate(audio);
                    audio.play().catch(handleFailure);
                }, 150);
                return;
            }
            handleFailure(err);
        });
    };

    playNext();
};

export const stopZeincySpeech = (): void => {
    activeSpeechId++; // Invalidate any running speech sequences or in-flight promises
    if (webSpeechTimer) {
        clearTimeout(webSpeechTimer);
        webSpeechTimer = null;
    }
    if (currentAudio) {
        currentAudio.pause();
        currentAudio.src = '';
        currentAudio.currentTime = 0;
        currentAudio = null;
    }
    if (preloadedAudio) {
        preloadedAudio.src = '';
        preloadedAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
            window.speechSynthesis.cancel();
        } catch {
            // ignore cancel error
        }
    }
    if (typeof window !== 'undefined' && window.electronAPI?.stopNativeSpeech) {
        window.electronAPI.stopNativeSpeech().catch(() => {});
    }
};

export const ZEINCY_VOICE_STORAGE_KEY = 'zenith_zeincy_voice';
export const ZEINCY_VOICE_ENABLED_KEY = 'zenith_zeincy_voice_enabled';
const DEFAULT_VOICE_ID = 'google_uk_female';

const normalizeVoiceId = (raw?: string | null): string => {
    const trimmed = (raw || '').trim();
    if (!trimmed) return DEFAULT_VOICE_ID;
    // Google translate_tts has no male/female flag; migrate legacy duplicate to US online voice
    if (trimmed === 'google_us_male') return 'google_us_female';
    return trimmed;
};

export const getSelectedVoiceId = (): string => {
    if (typeof localStorage === 'undefined') return DEFAULT_VOICE_ID;
    const raw = localStorage.getItem(ZEINCY_VOICE_STORAGE_KEY);
    const normalized = normalizeVoiceId(raw);
    if (raw === 'google_us_male') {
        try {
            localStorage.setItem(ZEINCY_VOICE_STORAGE_KEY, normalized);
        } catch {
            // ignore storage errors
        }
    }
    return normalized;
};

export const setSelectedVoiceId = (id: string): string => {
    const normalized = normalizeVoiceId(id);
    if (typeof localStorage !== 'undefined') {
        try {
            localStorage.setItem(ZEINCY_VOICE_STORAGE_KEY, normalized);
        } catch {
            // ignore storage errors
        }
    }
    stopZeincySpeech();
    ttsChunkCache.clear();
    return normalized;
};

export const isZeincyVoiceEnabled = (): boolean => {
    if (typeof localStorage === 'undefined') return true;
    return localStorage.getItem(ZEINCY_VOICE_ENABLED_KEY) !== 'false';
};

export const setZeincyVoiceEnabled = (enabled: boolean): void => {
    if (typeof localStorage !== 'undefined') {
        try {
            localStorage.setItem(ZEINCY_VOICE_ENABLED_KEY, enabled ? 'true' : 'false');
        } catch {
            // ignore storage errors
        }
    }
    if (!enabled) {
        stopZeincySpeech();
    }
};

/**
 * Fluent Google Voice TTS & Web Speech API Voice Synthesis
 */
export const getAvailableVoices = (): { id: string; name: string; isGoogle?: boolean }[] => {
    const googleVoices = [
        { id: 'google_uk_female', name: 'Google UK English (Online)', isGoogle: true },
        { id: 'google_us_female', name: 'Google US English (Online)', isGoogle: true },
    ];

    const seen = new Set<string>(googleVoices.map(v => v.id));
    const systemVoices: { id: string; name: string }[] = [];
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        for (const v of window.speechSynthesis.getVoices()) {
            if (!v.lang.toLowerCase().startsWith('en') || seen.has(v.name)) continue;
            seen.add(v.name);
            systemVoices.push({ id: v.name, name: `${v.name} (${v.lang})` });
        }
    }

    return [...googleVoices, ...systemVoices];
};

const speakWithNativeFallback = (
    text: string,
    preferBritish: boolean,
    voiceName: string | undefined,
    speechId: number,
    onEnd?: () => void,
    onNativeFailure?: () => void
) => {
    if (speechId !== activeSpeechId) return;
    if (typeof window !== 'undefined' && window.electronAPI?.speakNative) {
        window.electronAPI.speakNative(text, preferBritish, voiceName)
            .then((res) => {
                if (speechId !== activeSpeechId) return;
                if (res?.success) {
                    onEnd?.();
                } else {
                    console.warn('[Zeincy TTS] Native SAPI failed:', res?.error || 'unknown error');
                    if (onNativeFailure) onNativeFailure();
                    else onEnd?.();
                }
            })
            .catch((err) => {
                if (speechId !== activeSpeechId) return;
                console.warn('[Zeincy TTS] Native SAPI IPC error:', err?.message || err);
                if (onNativeFailure) onNativeFailure();
                else onEnd?.();
            });
        return;
    }
    if (onNativeFailure) onNativeFailure();
    else onEnd?.();
};

export interface SpeakZeincyOptions {
    ignoreMute?: boolean;
}

export const speakZeincy = (
    text: string,
    selectedVoiceId?: string,
    onEnd?: () => void,
    opts?: SpeakZeincyOptions
): void => {
    if (!opts?.ignoreMute && !isZeincyVoiceEnabled()) {
        onEnd?.();
        return;
    }

    stopZeincySpeech();
    const thisSpeechId = activeSpeechId; // Track this unique invocation

    const targetVoice = normalizeVoiceId(selectedVoiceId || getSelectedVoiceId());
    const isGoogleVoice = targetVoice.startsWith('google_');
    const preferBritish = targetVoice === 'google_uk_female';
    const fallbackVoiceName = isGoogleVoice
        ? (preferBritish ? 'Microsoft Hazel Desktop' : 'Microsoft Zira Desktop')
        : targetVoice;

    const cleanText = text
        .replace(/[\r\n]+/g, '. ')
        .replace(/[*_#`~—–•]/g, ' ')
        .replace(/["'“”‘’]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
    if (!cleanText) {
        onEnd?.();
        return;
    }

    const webSpeechFallback = () => {
        if (thisSpeechId !== activeSpeechId) return;
        speakWithWebSpeech(cleanText, fallbackVoiceName, thisSpeechId, preferBritish, onEnd);
    };

    // Fallback order for Google voices: Google TTS -> Native Windows SAPI -> Web Speech API
    const fallbackSpeak = (reason: string) => {
        if (thisSpeechId !== activeSpeechId) return;
        console.warn('[Zeincy TTS] Falling back to local voice because:', reason);
        if (typeof window !== 'undefined' && window.electronAPI?.speakNative) {
            speakWithNativeFallback(cleanText, preferBritish, fallbackVoiceName, thisSpeechId, onEnd, webSpeechFallback);
            return;
        }
        webSpeechFallback();
    };

    // Handle Fluent Google Voices
    if (isGoogleVoice) {
        const lang = targetVoice === 'google_us_female' ? 'en-US' : 'en-GB';
        const cacheKey = `${targetVoice}|${lang}|${cleanText}`;
        const cachedUrls = ttsChunkCache.get(cacheKey);
        if (cachedUrls && cachedUrls.length > 0) {
            playAudioChunks(cachedUrls, thisSpeechId, onEnd, fallbackSpeak);
            return;
        }

        if (typeof window !== 'undefined' && window.electronAPI?.getGoogleTTS) {
            window.electronAPI.getGoogleTTS(cleanText, lang).then(res => {
                if (thisSpeechId !== activeSpeechId) return;

                const urls = res.audioUrls || (res.audioDataUrl ? [res.audioDataUrl] : []);
                if (res.success && urls.length > 0) {
                    if (cleanText.length <= 160) {
                        if (ttsChunkCache.size >= TTS_CACHE_MAX) {
                            const oldestKey = ttsChunkCache.keys().next().value;
                            if (oldestKey) ttsChunkCache.delete(oldestKey);
                        }
                        ttsChunkCache.set(cacheKey, urls);
                    }
                    playAudioChunks(urls, thisSpeechId, onEnd, fallbackSpeak);
                } else {
                    fallbackSpeak(res?.error || 'Google TTS returned no audio');
                }
            }).catch((err) => {
                fallbackSpeak(`Google TTS IPC failed (${err?.message || err})`);
            });
            return;
        }

        const googleTtsUrl = `https://translate.googleapis.com/translate_tts?client=gtx&ie=UTF-8&tl=${lang}&q=${encodeURIComponent(cleanText)}`;
        playAudioChunks([googleTtsUrl], thisSpeechId, onEnd, fallbackSpeak);
        return;
    }

    // Handle System SAPI5 Voices (exact voiceName preserved in Web Speech & Native fallback)
    speakWithWebSpeech(cleanText, targetVoice, thisSpeechId, preferBritish, onEnd);
};

const speakWithWebSpeech = (
    text: string,
    voiceName: string | undefined,
    speechId: number,
    preferBritish: boolean,
    onEnd?: () => void
) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        speakWithNativeFallback(text, preferBritish, voiceName, speechId, onEnd);
        return;
    }

    // Brief defer after cancel() avoids Electron/Chromium dropping the new utterance
    webSpeechTimer = setTimeout(() => {
        webSpeechTimer = null;
        if (speechId !== activeSpeechId) return;

        const voices = window.speechSynthesis.getVoices();
        if (voices.length === 0 && window.electronAPI?.speakNative) {
            speakWithNativeFallback(text, preferBritish, voiceName, speechId, onEnd);
            return;
        }

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = ZEINCY_SPEECH_RATE;
        utterance.pitch = 1.0;
        utterance.volume = 1.0;

        let chosenVoice = voiceName ? voices.find(v => v.name === voiceName) : undefined;

        // Deterministic fallback only if the exact requested voice is unavailable
        if (!chosenVoice) {
            chosenVoice =
                voices.find(v => v.name.includes(preferBritish ? 'Hazel' : 'Zira')) ||
                voices.find(v => v.name.includes(preferBritish ? 'Zira' : 'Hazel')) ||
                voices.find(v => v.lang.toLowerCase().startsWith('en'));
        }

        if (chosenVoice) {
            utterance.voice = chosenVoice;
        }

        let settled = false;
        utterance.onend = () => {
            if (settled) return;
            settled = true;
            if (speechId === activeSpeechId) onEnd?.();
        };
        utterance.onerror = () => {
            if (settled) return;
            settled = true;
            speakWithNativeFallback(text, preferBritish, voiceName, speechId, onEnd);
        };

        try {
            window.speechSynthesis.resume();
            window.speechSynthesis.speak(utterance);
        } catch (err) {
            console.warn('[Zeincy WebSpeech Error]', err);
            speakWithNativeFallback(text, preferBritish, voiceName, speechId, onEnd);
        }
    }, 60);
};

export interface DistractionClassification {
    isDistraction: boolean;
    label: string;
    confidence?: 'high' | 'low';
}

interface DistractionCacheEntry {
    result: DistractionClassification;
    ts: number;
}

const distractionCache = new Map<string, DistractionCacheEntry>();
const DISTRACTION_TRUE_TTL_MS = 10 * 60 * 1000;
const DISTRACTION_FALSE_TTL_MS = 60 * 1000;

const LOADING_TITLE_REGEX = /^(|new tab|untitled|loading\.{0,3}|blank|about:blank|chrome|brave|microsoft edge|firefox)$/i;

// Compound/rebrand OTT, streaming, piracy clone, social, and game tokens (safe substring match)
const SUBSTRING_DISTRACTION_TOKENS: { token: string; label: string }[] = [
    { token: 'jiohotstar', label: 'JioHotstar' },
    { token: 'jiocinema', label: 'JioCinema' },
    { token: 'hotstar', label: 'Hotstar' },
    { token: 'jiotv', label: 'JioTV' },
    { token: 'sonyliv', label: 'SonyLIV' },
    { token: 'mxplayer', label: 'MX Player' },
    { token: 'altbalaji', label: 'ALTT' },
    { token: 'sunnxt', label: 'SunNXT' },
    { token: 'primevideo', label: 'Prime Video' },
    { token: 'disneyplus', label: 'Disney+' },
    { token: 'disney+', label: 'Disney+' },
    { token: 'crunchyroll', label: 'Crunchyroll' },
    { token: 'hianime', label: 'HiAnime' },
    { token: '9anime', label: '9Anime' },
    { token: 'aniwatch', label: 'AniWatch' },
    { token: 'zoro.to', label: 'Zoro' },
    { token: 'netmirror', label: 'NetMirror' },
    { token: 'net11', label: 'Net11' },
    { token: 'fmovies', label: 'FMovies' },
    { token: 'hdtoday', label: 'HDToday' },
    { token: 'soap2day', label: 'Soap2Day' },
    { token: 'sflix', label: 'SFlix' },
    { token: 'bflix', label: 'BFlix' },
    { token: 'lookmovie', label: 'LookMovie' },
    { token: 'moviesmod', label: 'MoviesMod' },
    { token: 'vegamovies', label: 'VegaMovies' },
    { token: 'filmyzilla', label: 'Filmyzilla' },
    { token: '123movies', label: '123Movies' },
    { token: 'putlocker', label: 'Putlocker' },
    { token: 'myflixer', label: 'MyFlixer' },
    { token: 'himovies', label: 'HiMovies' },
    { token: 'watchseries', label: 'WatchSeries' },
    { token: 'yesmovies', label: 'YesMovies' },
    { token: 'streamio', label: 'Stremio' },
    { token: 'stremio', label: 'Stremio' },
    { token: 'crazygames', label: 'CrazyGames' },
    { token: 'poki.com', label: 'Poki' },
    { token: 'epicgames', label: 'Epic Games' },
    { token: 'battlenet', label: 'Battle.net' },
    { token: 'hoichoi', label: 'Hoichoi' },
    { token: 'zee5', label: 'ZEE5' },
    { token: 'ullu', label: 'ULLU' },
    { token: 'instagram', label: 'Instagram' },
    { token: 'facebook', label: 'Facebook' },
    { token: 'snapchat', label: 'Snapchat' },
    { token: 'pinterest', label: 'Pinterest' },
    { token: 'tiktok', label: 'TikTok' },
    { token: 'netflix', label: 'Netflix' },
    { token: 'soundcloud', label: 'SoundCloud' },
    { token: 'valorant', label: 'Valorant' },
    { token: 'minecraft', label: 'Minecraft' },
    { token: 'roblox', label: 'Roblox' },
    { token: 'genshin', label: 'Genshin Impact' },
    { token: 'x.com', label: 'X' },
];

// Shorter tokens that require word boundaries to avoid false hits
// Note: YouTube is intentionally excluded here so it is handled ONLY by the video-level YouTube classifier.
const BOUNDARY_DISTRACTION_TOKENS: { token: string; label: string }[] = [
    { token: 'twitter', label: 'Twitter' },
    { token: 'threads', label: 'Threads' },
    { token: 'hulu', label: 'Hulu' },
    { token: 'twitch', label: 'Twitch' },
    { token: 'hbo', label: 'HBO' },
    { token: 'aha', label: 'aha' },
    { token: 'voot', label: 'Voot' },
    { token: 'reddit', label: 'Reddit' },
    { token: 'spotify', label: 'Spotify' },
    { token: 'steam', label: 'Steam' },
    { token: '9gag', label: '9GAG' },
];

const STREAMING_CLUE_REGEX =
    /\b(watch\s+free|full\s+movie|web\s+series|season\s*\d+\s*episode\s*\d+|s\d{1,2}\s*e\d{1,2}|hdrip|live\s+match|ipl\s+live|cricket\s+live|movie\s+download|watch\s+tv\s+shows|free\s+movies?\s+online|watch\s+.*\bonline\s+free)\b/i;

export const getUrlHostname = (url: string): string => {
    if (!url) return '';
    try {
        return new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).hostname.replace(/^www\./i, '').toLowerCase();
    } catch {
        return '';
    }
};

const SEARCH_ENGINE_HOSTS = [
    'search.brave.com',
    'duckduckgo.com',
    'search.yahoo.com',
    'startpage.com',
    'ecosia.org',
    'kagi.com',
    'perplexity.ai',
];

const SEARCH_ENGINE_TITLE_REGEX = /\s[-–—]\s*(brave\s+search|google\s+search|bing|duckduckgo|yahoo\s+search|startpage|ecosia|kagi|perplexity)\s*$/i;

export const isSearchEnginePage = (url: string, title: string = ''): boolean => {
    const host = getUrlHostname(url);
    if (host) {
        if (SEARCH_ENGINE_HOSTS.some(d => host === d || host.endsWith(`.${d}`))) {
            return true;
        }
        const getPath = (): string => {
            try {
                return new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).pathname.toLowerCase();
            } catch {
                return '';
            }
        };
        if (/(^|\.)google\.[a-z.]{2,}$/i.test(host)) {
            const pathname = getPath();
            if (pathname === '/search' || pathname.startsWith('/search/') || pathname === '/webhp') {
                return true;
            }
        }
        if (host === 'bing.com' || host.endsWith('.bing.com')) {
            const pathname = getPath();
            if (pathname === '/search' || pathname.startsWith('/search/')) {
                return true;
            }
        }
        return false;
    }
    return SEARCH_ENGINE_TITLE_REGEX.test((title || '').trim());
};

const matchDistractionToken = (text: string): DistractionClassification | null => {
    const target = (text || '').toLowerCase();
    if (!target) return null;
    const subHit = SUBSTRING_DISTRACTION_TOKENS.find(({ token }) => target.includes(token));
    if (subHit) {
        return { isDistraction: true, label: subHit.label, confidence: 'high' };
    }
    const boundHit = BOUNDARY_DISTRACTION_TOKENS.find(({ token }) =>
        new RegExp(`\\b${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(target)
    );
    if (boundHit) {
        return { isDistraction: true, label: boundHit.label, confidence: 'high' };
    }
    return null;
};

export const localClassifyDistraction = (appName: string, title: string, url: string): DistractionClassification => {
    const app = (appName || '').toLowerCase();
    const rawTitle = (title || '').toLowerCase();
    const rawUrl = (url || '').toLowerCase();
    const host = getUrlHostname(rawUrl);

    // Never treat YouTube itself as a generic site distraction — handled by classifyYouTubeVideo().
    if (host === 'youtube.com' || host.endsWith('.youtube.com') || host === 'youtu.be' || host.endsWith('.youtu.be')) {
        return { isDistraction: false, label: '' };
    }

    // 1. Desktop / non-browser apps: match against process name or window title.
    if (!isBrowserApp(appName)) {
        return matchDistractionToken(app) || matchDistractionToken(rawTitle) || { isDistraction: false, label: '' };
    }

    // 2. Search-engine pages: never block searches for "instagram", "netflix", etc.
    if (isSearchEnginePage(url, title)) {
        return { isDistraction: false, label: '' };
    }

    // 3. Browser tab with a real hostname: match tokens strictly against hostname (never query strings or article titles).
    if (host) {
        const hostHit = matchDistractionToken(host);
        if (hostHit) return hostHit;
        if (STREAMING_CLUE_REGEX.test(`${rawTitle} ${rawUrl}`)) {
            return {
                isDistraction: true,
                label: extractSiteLabel(url, title),
                confidence: 'high'
            };
        }
        return { isDistraction: false, label: '' };
    }

    // 4. Browser tab with NO hostname (URL lookup unavailable / standalone PWA window):
    // cautiously match cleaned window title (search-engine titles were already skipped above).
    const cleanedTitle = (title || '')
        .replace(PRIVATE_WINDOW_SUFFIX_REGEX, '')
        .replace(BROWSER_SUFFIX_REGEX, '')
        .replace(PRIVATE_WINDOW_SUFFIX_REGEX, '')
        .trim();
    const titleHit = matchDistractionToken(cleanedTitle);
    if (titleHit) return titleHit;
    if (STREAMING_CLUE_REGEX.test(cleanedTitle)) {
        return {
            isDistraction: true,
            label: extractSiteLabel('', cleanedTitle),
            confidence: 'high'
        };
    }

    return { isDistraction: false, label: '' };
};

const BROWSER_APP_REGEX = /\b(google chrome|chrome|brave|microsoft edge|msedge|edge|mozilla firefox|firefox|opera|arc|vivaldi|chromium|safari|waterfox|librewolf|thorium|zen)\b/i;

export const isBrowserApp = (appName: string): boolean =>
    BROWSER_APP_REGEX.test(appName || '');

export const extractSiteLabel = (url: string, title: string): string => {
    const host = getUrlHostname(url);
    if (host) {
        const firstPart = host.split('.')[0];
        if (firstPart) {
            return firstPart.charAt(0).toUpperCase() + firstPart.slice(1);
        }
    }
    const cleaned = (title || '')
        .replace(BROWSER_SUFFIX_REGEX, '')
        .replace(/^\(\d+\)\s*/, '')
        .trim();
    const short = cleaned.split(/\s*[-—|:]\s*/)[0]?.trim() || cleaned;
    if (short && !isBrowserApp(short)) {
        return short.slice(0, 32);
    }
    return 'Website';
};

/**
 * Classifies distracting apps and websites.
 * Instant-first: checks local rules (< 100 ms) before calling Gemini for unknown sites/clones.
 */
export const classifyWindowDistraction = async (
    appName: string,
    title: string = '',
    url: string = ''
): Promise<DistractionClassification> => {
    // 1. Instant local detection (never waits on Gemini)
    const localHit = localClassifyDistraction(appName, title, url);
    if (localHit.isDistraction) {
        return localHit;
    }

    // Never ask Gemini to block search-engine result pages
    if (isBrowserApp(appName) && isSearchEnginePage(url, title)) {
        return { isDistraction: false, label: '' };
    }

    const host = getUrlHostname(url);
    const cleanedTitle = (title || '')
        .replace(PRIVATE_WINDOW_SUFFIX_REGEX, '')
        .replace(BROWSER_SUFFIX_REGEX, '')
        .replace(PRIVATE_WINDOW_SUFFIX_REGEX, '')
        .trim();
    const isTransientTitle = LOADING_TITLE_REGEX.test(cleanedTitle);
    const cacheKey = `${appName.trim().toLowerCase()}|${host}|${cleanedTitle.toLowerCase()}`;

    if (!isTransientTitle || host) {
        const cached = distractionCache.get(cacheKey);
        if (cached) {
            const ttl = cached.result.isDistraction ? DISTRACTION_TRUE_TTL_MS : DISTRACTION_FALSE_TTL_MS;
            if (Date.now() - cached.ts < ttl) {
                return cached.result;
            }
            distractionCache.delete(cacheKey);
        }
    }

    const systemInstruction =
        'You are a strict distraction classifier for a focus app. ' +
        'Return ONLY valid JSON: {"isDistraction": boolean, "label": "ShortSiteOrAppName", "confidence": "high"|"low"}. ' +
        'NEVER return a browser name (Brave, Chrome, Edge, Firefox, Safari, Opera, Arc, Vivaldi, Zen) as label — return the real site/app name (e.g. JioHotstar, Net11, CrazyGames, Instagram). ' +
        'Mark isDistraction=true for ALL entertainment, OTT, anime, live sports, movie/TV streaming — including Indian OTT rebrands (JioHotstar, JioCinema, Zee5, SonyLIV, MX Player, SunNXT, aha, Hoichoi, etc.) and pirated/mirror/clone domains (like net11.cc, netmirror, or random .cc/.to/.is/.lol/.vip/.buzz/.site streaming clones and movie/series player pages). ' +
        'EXCLUDE youtube.com and youtu.be (return isDistraction=false for YouTube — handled by the dedicated video classifier). ' +
        'Also mark isDistraction=true for social media, short-form video, forums, memes, music/video streaming, web games, betting/fantasy apps, and shopping rabbit holes (unless clearly work-related). ' +
        'Mark isDistraction=false for research, documentation, GitHub, Google Docs/Sheets/Slides, academic/study sites, coding, dev tools, and productive web apps.';

    const prompt = `App: ${appName || 'unknown'}\nTitle: ${title || 'none'}\nHostname: ${host || 'none'}\nURL: ${url || 'none'}`;

    try {
        const res = await callGeminiText({
            message: prompt,
            systemInstruction,
            maxOutputTokens: 120,
            temperature: 0,
            responseMimeType: 'application/json'
        });
        if (res.success && res.text) {
            const cleaned = res.text.replace(/```json|```/gi, '').trim();
            const parsed = JSON.parse(cleaned);
            const isBrowser = isBrowserApp(appName);
            const rawLabel = typeof parsed?.label === 'string' ? parsed.label.trim() : '';
            const safeLabel =
                rawLabel && !(isBrowser && isBrowserApp(rawLabel))
                    ? rawLabel.slice(0, 32)
                    : isBrowser
                    ? extractSiteLabel(url, title)
                    : (appName || 'Distraction');
            const confidence: 'high' | 'low' = parsed?.confidence === 'high' ? 'high' : 'low';
            const result: DistractionClassification = {
                isDistraction: Boolean(parsed?.isDistraction),
                label: safeLabel,
                confidence
            };
            // Never cache blank/loading titles as safe
            if (!(isTransientTitle && !result.isDistraction)) {
                if (distractionCache.size > 200) distractionCache.clear();
                distractionCache.set(cacheKey, { result, ts: Date.now() });
            }
            return result;
        }
    } catch (err) {
        console.warn('[Guardian AI Classify Fallback]', err);
    }

    // Never cache API failure / timeout fallbacks so the next check can retry cleanly
    return { isDistraction: false, label: '' };
};

export type YouTubeVerdict = 'PRODUCTIVE_MATCH' | 'PRODUCTIVE_OTHER' | 'DISTRACTION' | 'NEUTRAL' | 'UNVERIFIED';

export interface YouTubeClassification {
    isDistraction: boolean;
    verdict: YouTubeVerdict;
    category: 'USUAL' | 'UNUSUAL' | 'NEUTRAL';
    cleanTitle: string;
    reason: string;
    url?: string;
}

const youtubeVideoCache = new Map<string, { result: YouTubeClassification; ts: number }>();
const YT_CACHE_TTL_MS = 5 * 60 * 1000;

const BROWSER_SUFFIX_REGEX = /\s*[-—|]\s*(google chrome|microsoft edge|mozilla firefox|brave|opera|arc|vivaldi|chromium|safari|waterfox|librewolf|thorium|zen)(?:\s*\((?:incognito|inprivate|private)\))?\s*$/i;
const PRIVATE_WINDOW_SUFFIX_REGEX = /\s*(?:[-—|]\s*)?(?:\(?(?:incognito|inprivate|private\s+browsing)\)?)\s*$/i;
const YOUTUBE_SUFFIX_REGEX = /\s*[-—|]\s*youtube\s*$/i;

export const extractYouTubeTitle = (rawTitle: string): string => {
    let cleaned = (rawTitle || '').trim();
    cleaned = cleaned.replace(PRIVATE_WINDOW_SUFFIX_REGEX, '').trim();
    cleaned = cleaned.replace(BROWSER_SUFFIX_REGEX, '').trim();
    cleaned = cleaned.replace(PRIVATE_WINDOW_SUFFIX_REGEX, '').trim();
    cleaned = cleaned.replace(YOUTUBE_SUFFIX_REGEX, '').trim();
    // Strip leading notification count like "(3) React Tutorial"
    cleaned = cleaned.replace(/^\(\d+\)\s*/, '').trim();
    return cleaned;
};

export const extractYouTubeSearchQuery = (url: string): string => {
    if (!url) return '';
    try {
        const parsed = new URL(url);
        return (parsed.searchParams.get('search_query') || '').trim();
    } catch {
        const match = url.match(/[?&]search_query=([^&]+)/i);
        if (!match?.[1]) return '';
        try {
            return decodeURIComponent(match[1].replace(/\+/g, ' ')).trim();
        } catch {
            return match[1].trim();
        }
    }
};

const YT_USUAL_OVERRIDES_KEY = 'zenith_yt_usual_overrides_v1';
const YT_STUDY_TOPICS_KEY = 'zenith_yt_study_topics_v1';

const normalizeYouTubeUrlKey = (url: string): string => {
    const raw = (url || '').trim();
    if (!raw) return '';
    try {
        const parsed = new URL(raw);
        const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
        if (host.includes('youtu.be')) {
            const id = parsed.pathname.replace(/^\/+/, '').split('/')[0];
            return id ? `yt:id:${id}` : '';
        }
        if (host.includes('youtube.com')) {
            const v = parsed.searchParams.get('v');
            if (v) return `yt:id:${v}`;
            const shortsMatch = parsed.pathname.match(/^\/shorts\/([^/?#]+)/i);
            if (shortsMatch?.[1]) return `yt:id:${shortsMatch[1]}`;
            return `yt:path:${parsed.pathname.toLowerCase()}`;
        }
        return `${host}${parsed.pathname}`.toLowerCase();
    } catch {
        return '';
    }
};

const normalizeYouTubeTitleKey = (title: string): string => {
    const clean = extractYouTubeTitle(title).toLowerCase().replace(/\s+/g, ' ').trim();
    return clean && clean !== 'youtube' ? `yt:title:${clean}` : '';
};

const readYouTubeUsualOverrides = (): Set<string> => {
    try {
        const raw = localStorage.getItem(YT_USUAL_OVERRIDES_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return new Set(Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string' && x.length > 0) : []);
    } catch {
        return new Set();
    }
};

export const isYouTubeVideoMarkedUsual = (cleanTitle: string, url: string = ''): boolean => {
    const overrides = readYouTubeUsualOverrides();
    if (overrides.size === 0) return false;
    const urlKey = normalizeYouTubeUrlKey(url);
    const titleKey = normalizeYouTubeTitleKey(cleanTitle);
    return Boolean((urlKey && overrides.has(urlKey)) || (titleKey && overrides.has(titleKey)));
};

export const getYouTubeUsualOverrides = (): string[] =>
    Array.from(readYouTubeUsualOverrides());

export const mergeYouTubeUsualOverrides = (cloudOverrides: string[] | null | undefined): { merged: string[]; localWasAhead: boolean } => {
    const local = readYouTubeUsualOverrides();
    if (!Array.isArray(cloudOverrides) || cloudOverrides.length === 0) {
        return { merged: Array.from(local), localWasAhead: local.size > 0 };
    }
    const cloudSet = new Set(cloudOverrides.filter((x): x is string => typeof x === 'string' && x.length > 0));
    const localWasAhead = Array.from(local).some(item => !cloudSet.has(item));
    const mergedSet = new Set([...cloudSet, ...local]);
    const merged = Array.from(mergedSet).slice(-300);
    try {
        localStorage.setItem(YT_USUAL_OVERRIDES_KEY, JSON.stringify(merged));
    } catch {
        // ignore storage errors
    }
    // Clear cached classifications so newly synced overrides take effect immediately
    youtubeVideoCache.clear();
    return { merged, localWasAhead };
};

export const markYouTubeVideoAsUsual = (cleanTitle: string, url: string = ''): void => {
    const overrides = readYouTubeUsualOverrides();
    const urlKey = normalizeYouTubeUrlKey(url);
    const titleKey = normalizeYouTubeTitleKey(cleanTitle);
    if (urlKey) overrides.add(urlKey);
    if (titleKey) overrides.add(titleKey);
    try {
        localStorage.setItem(YT_USUAL_OVERRIDES_KEY, JSON.stringify(Array.from(overrides).slice(-300)));
    } catch {
        // ignore storage errors
    }
    // Invalidate any cached distraction result for this video so revisits allow it immediately
    const lowerTitle = extractYouTubeTitle(cleanTitle).toLowerCase();
    const lowerUrl = (url || '').toLowerCase();
    for (const key of Array.from(youtubeVideoCache.keys())) {
        if ((lowerTitle && key.startsWith(`${lowerTitle}|`)) || (lowerUrl && key.endsWith(`|${lowerUrl}`))) {
            youtubeVideoCache.delete(key);
        }
    }
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('zenith-yt-overrides-changed'));
    }
};

const getCustomStudyTopics = (): string[] => {
    try {
        const raw = localStorage.getItem(YT_STUDY_TOPICS_KEY);
        if (!raw) return [];
        const trimmed = raw.trim();
        if (trimmed.startsWith('[')) {
            const parsed = JSON.parse(trimmed);
            return Array.isArray(parsed)
                ? parsed.map(t => String(t).trim().toLowerCase()).filter(t => t.length >= 2)
                : [];
        }
        return trimmed.split(',').map(t => t.trim().toLowerCase()).filter(t => t.length >= 2);
    } catch {
        return [];
    }
};

const YT_DISTRACTION_PATTERNS: RegExp[] = [
    /\/shorts\//i,
    /#shorts\b/i,
    /\byoutube\s+shorts\b/i,
    /\b(twitch|kick\.com|streamer)\b/i,
    /\b(gaming|gamer|esports|let'?s\s*play|speedrun|montage|clutch)\b/i,
    /\bmovie\s*review\b/i,
    /\bfilm\s*review\b/i,
    /\breview\b.*\b(movie|film|series|season|episode|trailer)\b/i,
    /\b(official\s*)?(trailer|teaser|glimpse|promo)\b/i,
    /\bbox\s*office\b/i,
    /\b(roast|reaction|prank|vlog|unboxing|gossip|meme|memes|funny|comedy|stand-?up|drama|compilation)\b/i,
    /\b(gameplay|playthrough|valorant|gta\s*v?|minecraft|roblox|pubg|bgmi|fortnite|free\s*fire)\b/i,
    /\b(game|gaming|mission|boss|level|chapter|quest|campaign|story)\s+walkthrough\b/i,
    /\b(full\s*movie|full\s*episode|web\s*series|episode\s*\d+|bigg\s*boss|kapil\s*sharma|shark\s*tank)\b/i,
    /\b(official\s*(music\s*)?video|lyrical\s*video|video\s*song|jukebox)\b/i,
    /\b(ipl|cricket\s*highlights|football\s*highlights|match\s*highlights)\b/i,
    /\b(bollywood|hollywood|tollywood|kollywood|celebrity|celebrities|paparazzi)\b/i,
    /\b(deleted\s*scenes?|leaked|marvel|avengers|dc\s*comics|spoiler|ending\s*explained|easter\s*eggs|cameo|parody|scene\s*explained|movie\s*scenes?)\b/i,
    /\b(trailer|movie|film|scene|ending|teaser|episode|plot|lore|marvel|dc)\s+breakdown\b/i,
    /\b(mrbeast|spent\s+\d+\s+(hours?|days?)|try\s+not\s+to\s+laugh|last\s+to\s+leave|private\s+jet|storytime|mukbang)\b/i,
    /\b(travel|food|college|daily|lifestyle|family|mini)\s*vlog\b/i,
    /\btop\s*\d+\s+(movie|movies|film|films|scene|scenes|funny|fails?|goals?|moments?|songs?|celebrity|celebrities|actors?|best\s+of)\b/i,
];

// Soft ambiguous terms (e.g. "challenge", "podcast"): if paired with a strong productive
// signal on a watch page, defer to Gemini AI instead of blindly regex-blocking.
const YT_SOFT_DISTRACTION_PATTERN = /\b(podcast|challenge)\b/i;

const YT_LIVE_STREAM_PATTERN = /\b(live\s*stream|livestream|streaming)\b/i;
const YT_EDUCATIONAL_LIVE_PATTERN = /\b(lecture|class|classes|session|workshop|seminar|webinar|revision|solving|marathon|course|tutorial|lab|gate|jee|neet|upsc|exam|engineering)\b/i;

const YT_PRODUCTIVE_PATTERNS: RegExp[] = [
    /\b(tutorial|course|crash\s*course|full\s*course|bootcamp|masterclass|workshop)\b/i,
    /\b(programming|coding|developer|software\s*engineering|system\s*design)\b/i,
    /\b(react|nextjs|next\.js|javascript|typescript|python|java|spring\s*boot|c\+\+|rust|golang|node\.?js|angular|vue|svelte|tailwind|css|html)\b/i,
    /\b(sql|postgres|mongodb|firebase|supabase|docker|kubernetes|aws|azure|gcp|devops|linux|git)\b/i,
    /\b(algorithm|data\s*structures|dsa|leetcode|competitive\s*programming|interview\s*prep)\b/i,
    /\b(machine\s*learning|deep\s*learning|neural\s*network|ai\s*engineering|llm|rag)\b/i,
    /\b(lecture|university|mit|mit\s*ocw|stanford|harvard|cs50|nptel|ieee|gate\b|syllabus)\b/i,
    /\b(physics|mathematics|calculus|linear\s*algebra|statistics|biology|economics|finance)\b/i,
    /\b(electrical|electronics|electronic|communication|communications|ece|eee)\b/i,
    /\b(circuit\s*analysis|short[- ]?circuit|network\s*(analysis|theory)|signal\s*processing|signals\s*(?:and|&)\s*systems|control\s*systems?|dsp|digital\s*signal)\b/i,
    /\b(vlsi|cmos|fpga|verilog|vhdl|embedded\s*systems?|microcontroller|microprocessor|arduino|stm32|esp32|raspberry\s*pi)\b/i,
    /\b(modulation|demodulation|ofdm|antennas?|waveguides?|electromagnetic|emft|maxwell|transmission\s*lines?|rf\s+engineering|microwave)\b/i,
    /\b(op[- ]?amp|operational\s*amplifier|transistors?|mosfets?|bjts?|jfets?|diodes?|rectifiers?|amplifiers?|oscillators?|filter\s*design)\b/i,
    /\b(bode\s*plot|nyquist|laplace|fourier|z[- ]?transform|power\s*(electronics|systems?)|transformers?|induction\s*motor|semiconductor)\b/i,
    /\b(digital\s*logic|boolean\s*algebra|flip[- ]?flop|karnaugh|k[- ]?map|multiplexer|adc|dac|pcb\s*design|schematic|soldering|oscilloscope|multimeter|matlab|simulink|ltspice|pspice|proteus|cadence|keil)\b/i,
    /\b(mechanical\s*engineering|thermodynamics|fluid\s*mechanics|strength\s*of\s*materials|kinematics|autocad|solidworks|ansys|robotics)\b/i,
    /\b(civil\s*engineering|structural\s*analysis|surveying|geotechnical|medical\s*lecture|anatomy|physiology|pharmacology|pathology|biochemistry|mbbs|nursing)\b/i,
    /\b(lab\s*(walkthrough|experiment|manual|demo)|research\s*paper|paper\s*walkthrough|circuit\s*breakdown|live\s*(lecture|class|session)|problem\s*solving|numericals?|derivations?|theorems?)\b/i,
    /\b(study\s*with\s*me|pomodoro|lofi\s*(hip\s*hop|beats|study)|focus\s*music)\b/i,
];

const OBJECTIVE_STOP_WORDS = new Set([
    'learn', 'study', 'finish', 'complete', 'build', 'create', 'make', 'work',
    'project', 'task', 'objective', 'the', 'and', 'for', 'with', 'from', 'into', 'today'
]);

const matchesObjective = (cleanTitle: string, objectiveTitle?: string): boolean => {
    if (!objectiveTitle) return false;
    const lowerTitle = cleanTitle.toLowerCase();
    const tokens = objectiveTitle
        .toLowerCase()
        .replace(/[^a-z0-9+#.\s]/g, ' ')
        .split(/\s+/)
        .filter(t => t.length >= 2 && !OBJECTIVE_STOP_WORDS.has(t));
    return tokens.some(token => lowerTitle.includes(token));
};

const matchesCustomStudyTopics = (cleanTitle: string): string | null => {
    const topics = getCustomStudyTopics();
    if (topics.length === 0) return null;
    const lowerTitle = cleanTitle.toLowerCase();
    return topics.find(topic => lowerTitle.includes(topic)) || null;
};

const YT_HOME_TITLES = new Set(['', 'youtube', 'home', 'subscriptions', 'feed', 'history', 'watch later', 'liked videos', 'library', 'you']);

export const extractYouTubeVideoId = (url: string): string | null => {
    if (!url) return null;
    try {
        const parsed = new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`);
        const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
        if (host === 'youtu.be' || host.endsWith('.youtu.be')) {
            const id = parsed.pathname.replace(/^\/+/, '').split('/')[0];
            return id || null;
        }
        if (host.includes('youtube.com')) {
            const v = parsed.searchParams.get('v');
            if (v) return v;
            const shortsMatch = parsed.pathname.match(/^\/shorts\/([^/?#]+)/i);
            if (shortsMatch?.[1]) return shortsMatch[1];
        }
    } catch {
        const vMatch = url.match(/[?&]v=([^&#]+)/i);
        if (vMatch?.[1]) return vMatch[1];
        const shortsMatch = url.match(/\/shorts\/([^/?#]+)/i);
        if (shortsMatch?.[1]) return shortsMatch[1];
        const shortHostMatch = url.match(/youtu\.be\/([^/?#]+)/i);
        if (shortHostMatch?.[1]) return shortHostMatch[1];
    }
    return null;
};

const ytOEmbedCache = new Map<string, { title: string; authorName?: string }>();

/**
 * Resolves the authoritative video title (and channel name) for a YouTube videoId via oEmbed.
 * Uses a 2s timeout and caches successful lookups by videoId in memory.
 */
export const fetchYouTubeOEmbedTitle = async (
    videoId: string
): Promise<{ title: string; authorName?: string } | null> => {
    const id = (videoId || '').trim();
    if (!id) return null;
    const cached = ytOEmbedCache.get(id);
    if (cached) return cached;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    try {
        const endpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}&format=json`;
        const res = await fetch(endpoint, { signal: controller.signal });
        if (!res.ok) return null;
        const data = await res.json();
        const title = typeof data?.title === 'string' ? data.title.trim() : '';
        if (!title) return null;
        const authorName = typeof data?.author_name === 'string' && data.author_name.trim()
            ? data.author_name.trim()
            : undefined;
        const entry = { title, authorName };
        if (ytOEmbedCache.size > 200) ytOEmbedCache.clear();
        ytOEmbedCache.set(id, entry);
        return entry;
    } catch {
        return null;
    } finally {
        clearTimeout(timer);
    }
};

export const isYouTubeVideoUrl = (url: string): boolean => {
    if (!url) return false;
    return /[?&]v=[^&]+/i.test(url) || /\/shorts\//i.test(url) || /youtu\.be\/[^/?#]+/i.test(url);
};

const isYouTubeWatchUrl = (url: string): boolean => {
    if (!url) return false;
    return /[?&]v=[^&]+/i.test(url) || /youtu\.be\/[^/?#]+/i.test(url);
};

const localClassifyYouTube = (cleanTitle: string, objectiveTitle?: string, url: string = ''): YouTubeClassification => {
    const combined = `${cleanTitle} ${url}`;
    const lower = cleanTitle.toLowerCase().trim();

    // 0. User explicitly marked this video as usual previously
    if (isYouTubeVideoMarkedUsual(cleanTitle, url)) {
        return {
            isDistraction: false,
            verdict: 'PRODUCTIVE_MATCH',
            category: 'USUAL',
            cleanTitle: cleanTitle || 'YouTube',
            reason: 'Marked as usual by you.',
            url
        };
    }

    // 1. Explicit distractions (Shorts, movie reviews, trailers, gaming, long entertainment, etc.)
    const hasProductiveSignal =
        YT_PRODUCTIVE_PATTERNS.some(rx => rx.test(combined)) ||
        matchesObjective(cleanTitle, objectiveTitle) ||
        Boolean(matchesCustomStudyTopics(cleanTitle));
    const isNonEduLiveStream = YT_LIVE_STREAM_PATTERN.test(combined) && !YT_EDUCATIONAL_LIVE_PATTERN.test(combined);
    const isHardDistraction = isNonEduLiveStream || YT_DISTRACTION_PATTERNS.some(rx => rx.test(combined));
    const isUnqualifiedSoftDistraction = YT_SOFT_DISTRACTION_PATTERN.test(combined) && !hasProductiveSignal;
    if (isHardDistraction || isUnqualifiedSoftDistraction) {
        return {
            isDistraction: true,
            verdict: 'DISTRACTION',
            category: 'UNUSUAL',
            cleanTitle: cleanTitle || 'YouTube Shorts / Entertainment',
            reason: objectiveTitle
                ? `Unusual video detected — off-track from your objective "${objectiveTitle}".`
                : 'Unusual video (Shorts, entertainment, or non-work content) detected.',
            url
        };
    }

    // 1.5 Ambiguous soft term + productive signal on a watch page -> let Gemini AI decide
    if (YT_SOFT_DISTRACTION_PATTERN.test(combined) && hasProductiveSignal && isYouTubeWatchUrl(url)) {
        return {
            isDistraction: false,
            verdict: 'NEUTRAL',
            category: 'NEUTRAL',
            cleanTitle,
            reason: 'Contains both study and ambiguous terms — deferring to AI check.',
            url
        };
    }

    // 2. HOME / feed / blank "YouTube" loading title (never block, never cache permanently)
    if (YT_HOME_TITLES.has(lower) && !/\/shorts\//i.test(url)) {
        return {
            isDistraction: false,
            verdict: 'NEUTRAL',
            category: 'NEUTRAL',
            cleanTitle: cleanTitle || 'YouTube',
            reason: 'YouTube home — search or open a usual work/study video.',
            url
        };
    }

    // 3. Matches active objective
    if (matchesObjective(cleanTitle, objectiveTitle)) {
        return {
            isDistraction: false,
            verdict: 'PRODUCTIVE_MATCH',
            category: 'USUAL',
            cleanTitle,
            reason: `Usual video aligned with your objective: ${objectiveTitle}.`,
            url
        };
    }

    // 4. Matches optional user-defined study topics from localStorage
    const matchedTopic = matchesCustomStudyTopics(cleanTitle);
    if (matchedTopic) {
        return {
            isDistraction: false,
            verdict: 'PRODUCTIVE_OTHER',
            category: 'USUAL',
            cleanTitle,
            reason: `Usual study video matched topic "${matchedTopic}".`,
            url
        };
    }

    // 5. General productive/educational video (CS, ECE/EEE, mechanical, civil, medical, etc.)
    if (YT_PRODUCTIVE_PATTERNS.some(rx => rx.test(combined))) {
        return {
            isDistraction: false,
            verdict: 'PRODUCTIVE_OTHER',
            category: 'USUAL',
            cleanTitle,
            reason: objectiveTitle
                ? `Usual learning video verified (active objective: "${objectiveTitle}").`
                : 'Usual productive / educational video verified.',
            url
        };
    }

    return {
        isDistraction: false,
        verdict: 'NEUTRAL',
        category: 'NEUTRAL',
        cleanTitle,
        reason: 'Uncertain — requires AI check.',
        url
    };
};

/**
 * Classifies a YouTube video/page based on the user's active objective and general productivity.
 * Allows objective-aligned videos and other productive/educational videos (e.g. ECE, CS, math, medical),
 * while flagging movie reviews, Shorts, vlogs, gaming, and entertainment as distractions.
 */
export const classifyYouTubeVideo = async (
    rawTitle: string,
    objectiveTitle?: string,
    url: string = '',
    authorName?: string
): Promise<YouTubeClassification> => {
    const searchQuery = extractYouTubeSearchQuery(url);
    const cleanTitle = extractYouTubeTitle(rawTitle) || searchQuery;
    const subject = searchQuery && (!cleanTitle || cleanTitle.toLowerCase() === 'youtube')
        ? searchQuery
        : cleanTitle;

    // Browse / search / homepage / channel pages stay quiet so users can pick a video freely.
    if (!isYouTubeVideoUrl(url)) {
        return {
            isDistraction: false,
            verdict: 'NEUTRAL',
            category: 'NEUTRAL',
            cleanTitle: subject || 'YouTube',
            reason: searchQuery
                ? 'YouTube search results — pick a usual work/study video.'
                : 'YouTube browse page — open a video to classify.',
            url
        };
    }

    // Always honor user overrides immediately before cache or AI
    if (isYouTubeVideoMarkedUsual(subject, url)) {
        return {
            isDistraction: false,
            verdict: 'PRODUCTIVE_MATCH',
            category: 'USUAL',
            cleanTitle: subject || 'YouTube',
            reason: 'Marked as usual by you.',
            url
        };
    }

    const cacheKey = `${subject.toLowerCase()}|${(objectiveTitle || '').trim().toLowerCase()}|${url.toLowerCase()}`;
    const cached = youtubeVideoCache.get(cacheKey);
    if (cached) {
        if (Date.now() - cached.ts < YT_CACHE_TTL_MS) {
            return cached.result;
        }
        youtubeVideoCache.delete(cacheKey);
    }

    const local = localClassifyYouTube(subject, objectiveTitle, url);
    const isHomePage = local.verdict === 'NEUTRAL' && YT_HOME_TITLES.has(subject.toLowerCase().trim());
    if (isHomePage) {
        // Never cache HOME / loading titles permanently
        return local;
    }
    if (local.verdict !== 'NEUTRAL') {
        if (youtubeVideoCache.size > 200) youtubeVideoCache.clear();
        youtubeVideoCache.set(cacheKey, { result: local, ts: Date.now() });
        return local;
    }

    // Ambiguous video title or search query -> ask Gemini AI
    let lastAiError = '';
    if (getGeminiApiKey()) {
        try {
            const customTopics = getCustomStudyTopics();
            const systemInstruction =
                'You evaluate whether a YouTube video or search query is USUAL (study/work) or UNUSUAL (distraction). ' +
                'Return ONLY valid JSON: {"verdict":"PRODUCTIVE_MATCH"|"PRODUCTIVE_OTHER"|"DISTRACTION","reason":"1 short sentence"}. ' +
                'USUAL (allowed): ' +
                '- PRODUCTIVE_MATCH: study, research, tutorials, lectures, engineering, coding, academic deep-dives, exam prep, skill building, or how-to work skills aligned with the active objective or custom study topics. ' +
                '- PRODUCTIVE_OTHER: genuine educational/academic/engineering/CS/ECE/math/science/research content on another productive topic. ' +
                'UNUSUAL (blocked): ' +
                '- DISTRACTION: ALL entertainment including LONG videos — YouTube Shorts, vlogs, comedy, roasts, reactions, challenges, pranks, entertainment podcasts/interviews, movie/TV clips & reviews, anime, gaming, sports highlights, music videos, celebrity gossip, travel/food vlogs, clickbait, or random storytime/lifestyle unrelated to the objective.';

            const kind = searchQuery ? 'Search Query' : 'Video Title';
            const prompt =
                `${kind}: "${subject}"\n` +
                (authorName ? `Channel: "${authorName}"\n` : '') +
                `URL: "${url || 'none'}"\n` +
                `Active Objective: "${objectiveTitle || 'Study / Productive Work'}"\n` +
                `Custom Study Topics: "${customTopics.length > 0 ? customTopics.join(', ') : 'none'}"`;

            const res = await callGeminiText({
                message: prompt,
                systemInstruction,
                maxOutputTokens: 160,
                temperature: 0,
                responseMimeType: 'application/json'
            });

            if (res.success && res.text) {
                const cleaned = res.text.replace(/```json|```/gi, '').trim();
                const parsed = JSON.parse(cleaned);
                const verdict: YouTubeVerdict =
                    parsed?.verdict === 'PRODUCTIVE_MATCH' ||
                    parsed?.verdict === 'PRODUCTIVE_OTHER' ||
                    parsed?.verdict === 'DISTRACTION'
                        ? parsed.verdict
                        : 'UNVERIFIED';
                const result: YouTubeClassification = {
                    isDistraction: verdict === 'DISTRACTION',
                    verdict,
                    category: verdict === 'DISTRACTION' ? 'UNUSUAL' : verdict === 'UNVERIFIED' ? 'NEUTRAL' : 'USUAL',
                    cleanTitle: subject,
                    reason: typeof parsed?.reason === 'string' && parsed.reason.trim()
                        ? parsed.reason.trim()
                        : (verdict === 'DISTRACTION'
                            ? 'Unusual entertainment or off-goal video detected.'
                            : verdict === 'UNVERIFIED'
                                ? 'AI returned an unclear verdict — please verify.'
                                : 'Usual productive educational content verified.'),
                    url
                };
                if (result.verdict !== 'UNVERIFIED') {
                    if (youtubeVideoCache.size > 200) youtubeVideoCache.clear();
                    youtubeVideoCache.set(cacheKey, { result, ts: Date.now() });
                }
                return result;
            }
            lastAiError = res.error || 'Empty response from Gemini.';
            console.warn('[YouTube AI Classify Error]', lastAiError);
        } catch (err: any) {
            lastAiError = err?.message || String(err);
            console.warn('[YouTube AI Classify Error]', lastAiError);
        }
    } else {
        lastAiError = 'Missing Gemini API key.';
    }

    // Never silently allow AND never auto-close a real watch page when AI fails -> UNVERIFIED
    if (isYouTubeWatchUrl(url) && subject && !YT_HOME_TITLES.has(subject.toLowerCase().trim())) {
        const shortErr = lastAiError.length > 72 ? `${lastAiError.slice(0, 72)}…` : lastAiError;
        return {
            isDistraction: false,
            verdict: 'UNVERIFIED',
            category: 'NEUTRAL',
            cleanTitle: subject,
            reason: `AI check unavailable (${shortErr || 'offline'}). Verify before continuing.`,
            url
        };
    }

    // Search results / non-watch pages stay NEUTRAL when AI is unavailable (never cached)
    return {
        isDistraction: false,
        verdict: 'NEUTRAL',
        category: 'NEUTRAL',
        cleanTitle: subject,
        reason: 'AI check unavailable — browse to a study video.',
        url
    };
};

export interface IntentEvaluationResult {
    approved: boolean;
    verdict: 'APPROVED' | 'DENIED' | 'USE_SAFE_VIEWER';
    message: string;
    action: 'GRANT_ACCESS' | 'BLOCK' | 'NAVIGATE_SAFE_VIEWER';
    reminderMinutes?: number;
}

/**
 * Evaluates whether the user's reason for opening a distracting app is legitimate.
 * Handles specialized rules for YouTube study redirection and creative asset downloads.
 */
export const evaluateAccessIntent = async (
    appName: string,
    userReason: string,
    windowTitle?: string,
    hasCompletedAllObjectives?: boolean,
    remainingQuota?: number,
    appLimit?: number,
    appUsed?: number,
    dailyGoalMet?: boolean,
    explicitDurationMinutes?: number
): Promise<IntentEvaluationResult> => {
    const lowerReason = (userReason || '').toLowerCase().trim();
    const lowerApp = (appName || '').toLowerCase().trim();
    const lowerTitle = (windowTitle || '').toLowerCase().trim();

    // Parse requested duration from user text (e.g. "2 minutes", "1 min", "5 mins") or use explicit duration
    let requestedMinutes = explicitDurationMinutes || 5;
    const matchMin = lowerReason.match(/(\d+)\s*(?:min|minute|m\b)/i);
    if (matchMin && matchMin[1]) {
        const parsed = parseInt(matchMin[1], 10);
        if (parsed > 0 && parsed <= 15) requestedMinutes = parsed;
    }

    // 0. Instagram Saved Reels / Study Reference Exception (User Study Notes)
    const isInstagram = lowerApp.includes('instagram') || lowerTitle.includes('instagram');
    const isSavedStudyReel = 
        lowerReason.includes('saved reel') ||
        lowerReason.includes('saved reels') ||
        lowerReason.includes('study reel') ||
        lowerReason.includes('study note') ||
        lowerReason.includes('notes') ||
        lowerReason.includes('note') ||
        lowerReason.includes('reference') ||
        lowerReason.includes('saved post') ||
        lowerReason.includes('stored reel') ||
        lowerReason.includes('take note') ||
        (lowerReason.includes('reel') && (lowerReason.includes('study') || lowerReason.includes('learn') || lowerReason.includes('saved')));

    if (isInstagram && isSavedStudyReel) {
        const finalMin = requestedMinutes || 2;
        return {
            approved: true,
            verdict: 'APPROVED',
            action: 'GRANT_ACCESS',
            reminderMinutes: finalMin,
            message: dailyGoalMet
                ? `Today's focus goal is achieved. 2-minute study reference retrieval approved. Extract your notes and preserve your momentum.`
                : `Saved study reel retrieval verified. You have exactly ${finalMin} minute${finalMin > 1 ? 's' : ''} to take your notes before extraction cutoff. Timer is running.`
        };
    }

    // 1. YouTube Study Rule: If YouTube is accessed for educational/study/tutorial intent
    const isYouTube = lowerApp.includes('youtube') || lowerTitle.includes('youtube');
    const isStudyEducational = 
        lowerReason.includes('study') ||
        lowerReason.includes('tutorial') ||
        lowerReason.includes('learn') ||
        lowerReason.includes('course') ||
        lowerReason.includes('lecture') ||
        lowerReason.includes('research') ||
        lowerReason.includes('resource') ||
        lowerReason.includes('education') ||
        lowerReason.includes('how to');

    if (isYouTube && isStudyEducational) {
        return {
            approved: false,
            verdict: 'USE_SAFE_VIEWER',
            action: 'NAVIGATE_SAFE_VIEWER',
            message: "In our app we have dedicated YouTube access with zero algorithmic distractions. Use the internal Safe Study Portal instead."
        };
    }

    // 2. Active Window Feed Detection (Reels, Shorts, Feed, Explore, Watch) - unless verified saved study reels above
    const isSocialFeed = 
        lowerTitle.includes('reel') ||
        lowerTitle.includes('short') ||
        lowerTitle.includes('explore') ||
        lowerTitle.includes('feed') ||
        lowerTitle.includes('watch') ||
        lowerTitle.includes('story') ||
        lowerTitle.includes('stories') ||
        lowerTitle.includes('fyp') ||
        lowerTitle.includes('trending');

    if (isSocialFeed && (isInstagram || lowerApp.includes('facebook') || lowerApp.includes('tiktok') || isYouTube)) {
        return {
            approved: false,
            verdict: 'DENIED',
            action: 'BLOCK',
            message: `You claim an urgent need, yet your window target is '${windowTitle}'. You are scrolling algorithmic feeds. Access denied.`
        };
    }

    // 3. Pinterest Inspection (Editing assets vs passive scrolling)
    const isPinterest = lowerApp.includes('pinterest') || lowerTitle.includes('pinterest');
    if (isPinterest) {
        const isEditingAsset = 
            lowerReason.includes('edit') ||
            lowerReason.includes('asset') ||
            lowerReason.includes('video') ||
            lowerReason.includes('download') ||
            lowerReason.includes('texture') ||
            lowerReason.includes('material') ||
            lowerReason.includes('sound') ||
            lowerReason.includes('overlay') ||
            lowerReason.includes('color palette') ||
            lowerReason.includes('graphic');

        if (isEditingAsset) {
            const finalMin = requestedMinutes || 5;
            return {
                approved: true,
                verdict: 'APPROVED',
                action: 'GRANT_ACCESS',
                reminderMinutes: finalMin,
                message: `Legitimate editing asset download verified for Pinterest. You have exactly ${finalMin} minutes before lockout. Download your files and return to focus.`
            };
        } else if (lowerReason.includes('vibe') || lowerReason.includes('inspire') || lowerReason.includes('look') || lowerReason.includes('browse')) {
            return {
                approved: false,
                verdict: 'DENIED',
                action: 'BLOCK',
                message: "Browsing aesthetic pins is passive consumption disguised as inspiration. State the exact project asset you are retrieving."
            };
        }
    }

    // 4. Quota check: If daily limit is already reached and not an educational reference note
    if (remainingQuota !== undefined && remainingQuota < 2 && (appLimit || 0) > 0) {
        return {
            approved: false,
            verdict: 'DENIED',
            action: 'BLOCK',
            message: `Daily allocation exhausted for ${appName} (${appUsed || appLimit}/${appLimit}m used). Zero tolerance engaged. Access denied.`
        };
    }

    // 5. Urgent Work & Creative Assets Detection
    const isUrgentOrWork = 
        lowerReason.includes('urgent') ||
        lowerReason.includes('client') ||
        lowerReason.includes('emergency') ||
        lowerReason.includes('deadline') ||
        lowerReason.includes('message') ||
        lowerReason.includes('reply') ||
        lowerReason.includes('work') ||
        lowerReason.includes('edit') ||
        lowerReason.includes('asset') ||
        lowerReason.includes('download') ||
        lowerReason.includes('code') ||
        lowerReason.includes('doc');

    const isBlatantProcrastination = 
        lowerReason.includes('bore') ||
        lowerReason.includes('chill') ||
        lowerReason.includes('relax') ||
        lowerReason.includes('meme') ||
        lowerReason.includes('funny') ||
        lowerReason.includes('short') ||
        lowerReason.includes('reel') ||
        lowerReason.includes('tiktok') ||
        lowerReason.includes('scroll') ||
        lowerReason.includes('game') ||
        lowerReason.includes('break') ||
        lowerReason.includes('wasting time') ||
        lowerReason.length < 3;

    // 6. Query Gemini for dynamic intent evaluation
    if (getGeminiApiKey() && lowerReason.length >= 4 && !isBlatantProcrastination) {
        try {
            const prompt = `App="${appName}" Window="${windowTitle || appName}" Reason="${userReason}" QuotaLeft=${remainingQuota ?? 30}m GoalMet=${dailyGoalMet ? 'YES' : 'NO'} ObjectivesDone=${hasCompletedAllObjectives ? 'YES' : 'NO'} Requested=${requestedMinutes}m
Rules:
1. If GoalMet=YES, acknowledge it; never demand finishing today's focus session again.
2. Instagram saved study notes (1-3m) -> APPROVED.
3. YouTube study/tutorials -> USE_SAFE_VIEWER ("In our app we have dedicated YouTube access with zero algorithmic distractions. Use the internal Safe Study Portal instead.").
4. Pinterest design/video assets -> APPROVED.
5. Boredom/entertainment/weak excuse -> DENIED.
Reply JSON only: {"verdict":"APPROVED"|"DENIED"|"USE_SAFE_VIEWER","message":"1-2 sharp sentences"}`;

            const res = await callGeminiText({
                message: prompt,
                systemInstruction: 'You are ZEINCY. Evaluate app-unlock intent strictly by the rules and output valid JSON only.',
                maxOutputTokens: 120,
                temperature: 0.2,
                responseMimeType: 'application/json'
            });

            if (res.success && res.text) {
                const jsonMatch = res.text.match(/\{[\s\S]*\}/);
                if (jsonMatch) {
                    const parsed = JSON.parse(jsonMatch[0]);
                    if (parsed.verdict === 'USE_SAFE_VIEWER') {
                        return {
                            approved: false,
                            verdict: 'USE_SAFE_VIEWER',
                            action: 'NAVIGATE_SAFE_VIEWER',
                            message: parsed.message || "In our app we have dedicated YouTube access with zero algorithmic distractions. Use the internal Safe Study Portal instead."
                        };
                    }
                    if (parsed.verdict === 'APPROVED') {
                        return {
                            approved: true,
                            verdict: 'APPROVED',
                            action: 'GRANT_ACCESS',
                            reminderMinutes: 5,
                            message: parsed.message || `Emergency 5-minute clearance granted for ${appName}. 5 minutes deducted from quota. You will be locked out immediately when the timer hits zero.`
                        };
                    }
                    if (parsed.verdict === 'DENIED') {
                        return {
                            approved: false,
                            verdict: 'DENIED',
                            action: 'BLOCK',
                            message: parsed.message || "Unacceptable. Mindless entertainment does not build your future. Access denied. Return to your objectives."
                        };
                    }
                }
            }
        } catch (e) {
            console.warn('[Intent Evaluation] Gemini parsing fallback:', e);
        }
    }

    // 6. Robust Heuristic Fallback
    if (isUrgentOrWork && !isBlatantProcrastination) {
        return {
            approved: true,
            verdict: 'APPROVED',
            action: 'GRANT_ACCESS',
            reminderMinutes: 5,
            message: `Emergency authorization granted for ${appName}. Exactly 5 minutes allocated. 5 minutes deducted from your quota. You will be pulled back to focus when time expires.`
        };
    }

    if (hasCompletedAllObjectives && !isBlatantProcrastination) {
        return {
            approved: true,
            verdict: 'APPROVED',
            action: 'GRANT_ACCESS',
            reminderMinutes: 5,
            message: `All daily objectives are completed. 5-minute session approved for ${appName}. Keep your intentionality sharp.`
        };
    }

    return {
        approved: false,
        verdict: 'DENIED',
        action: 'BLOCK',
        message: "Unacceptable. Digital junk food does not build your future. Access denied. Return to your objectives."
    };
};

export interface ParsedScheduleResult {
    title: string;
    targetDateTime: string; // ISO 8601 string
    timeFormatted: string; // e.g. "14:30" or "02:30 PM"
    dateFormatted: string; // e.g. "2026-10-11"
    description?: string;
    category?: 'focus' | 'work' | 'study' | 'habit' | 'break' | 'urgent';
    durationMinutes?: number;
    aiConfirmation: string;
}

export interface ParsedScheduleBatchResult {
    items: ParsedScheduleResult[];
    aiConfirmation: string;
}

// Local smart parser that extracts a single clause with its specific time
export const parseSingleScheduleClause = (clause: string, referenceDate: Date = new Date()): ParsedScheduleResult | null => {
    const lower = clause.toLowerCase();
    let target = new Date(referenceDate.getTime() + 30 * 60 * 1000);
    let hasTimeMatch = false;

    // Relative minute match: "in 15 minutes", "in 5 mins"
    const inMinMatch = lower.match(/in\s+(\d+)\s*(?:min|mins|minute|minutes)/);
    if (inMinMatch) {
        target = new Date(referenceDate.getTime() + parseInt(inMinMatch[1], 10) * 60 * 1000);
        hasTimeMatch = true;
    } else {
        // Relative hour match: "in 2 hours"
        const inHrMatch = lower.match(/in\s+(\d+)\s*(?:hour|hours|hr|hrs)/);
        if (inHrMatch) {
            target = new Date(referenceDate.getTime() + parseInt(inHrMatch[1], 10) * 60 * 60 * 1000);
            hasTimeMatch = true;
        } else {
            // Exact time match: "at 5:00 am", "at 6:00", "5:00 am", "7:30 am", "11 am"
            const timeMatch = lower.match(/(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/);
            if (timeMatch && (timeMatch[2] || timeMatch[3] || lower.includes('at '))) {
                let h = parseInt(timeMatch[1], 10);
                const m = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
                const meridiem = timeMatch[3];
                if (meridiem === 'pm' && h < 12) h += 12;
                if (meridiem === 'am' && h === 12) h = 0;

                // Contextual morning/evening indicators if meridiem wasn't stated
                if (!meridiem && lower.includes('morning') && h < 12) {
                    // AM by default
                } else if (!meridiem && (lower.includes('night') || lower.includes('evening')) && h < 12) {
                    h += 12;
                }

                const candidate = new Date(referenceDate);
                candidate.setHours(h, m, 0, 0);
                // If target already passed today by more than 5 minutes, schedule for tomorrow
                if (candidate.getTime() + 5 * 60 * 1000 < referenceDate.getTime()) {
                    candidate.setDate(candidate.getDate() + 1);
                }
                target = candidate;
                hasTimeMatch = true;
            }
        }
    }

    if (!hasTimeMatch) return null;

    // Clean conversational noise and filler phrases
    let clean = clause
        .replace(/(?:hey\s+so|so\s+|and\s+after\s+that|after\s+that|in\s+the\s+|morning|evening|night|today|tomorrow)/gi, ' ')
        .replace(/(?:i\s+need\s+to|need\s+to|i\s+want\s+to|have\s+to|schedule|remind\s+me\s+to|alert\s+me\s+to|create\s+schedule\s+for)/gi, ' ')
        .replace(/(?:at\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?|\b\d{1,2}(?::\d{2})?\s*(?:am|pm)\b|in\s+\d+\s*(?:mins?|minutes?|hours?|hrs?))/gi, ' ')
        .replace(/(?:and\s+all|and\s+everything|and\s+so\s+on)/gi, ' ')
        .replace(/\b(afford\s+to\s+do|just\s+like|that\s+after|to\s+work\s+on|work\s+on|work\s+till|till|until)\b/gi, ' ')
        .replace(/\b(and|then|also|afterwards|next)\b/gi, ' ')
        .replace(/[,\.;]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

    // Strip leading or trailing connective words/prepositions ("on", "for", "to", "with", "about")
    clean = clean.replace(/^(on|for|to|with|about|do|start)\s+/i, '').replace(/\s+(on|for|to|with|and)$/i, '').trim();

    // Natural clean title formatting
    let displayTitle = clean;
    if (/^focus\s+on\s+/i.test(displayTitle)) {
        displayTitle = displayTitle.replace(/^focus\s+on\s+/i, '').trim();
    } else if (/^focus\s+/i.test(displayTitle)) {
        displayTitle = displayTitle.replace(/^focus\s+/i, '').trim();
    }

    if (/^wake\s+up/i.test(displayTitle)) {
        displayTitle = 'Wake Up & Morning Routine';
    } else if (/^gym|workout|exercise/i.test(displayTitle)) {
        displayTitle = 'Gym & Physical Training';
    } else if (/^java/i.test(displayTitle)) {
        displayTitle = 'Java Programming Session';
    } else if (/^dsa/i.test(displayTitle)) {
        displayTitle = 'Data Structures & Algorithms';
    } else if (/^react/i.test(displayTitle)) {
        displayTitle = 'React Development Block';
    } else if (/^python|py\b/i.test(displayTitle)) {
        displayTitle = 'Python Development Session';
    } else if (/^stock|market|trade/i.test(displayTitle)) {
        displayTitle = 'Stock Market Research & Analysis';
    }

    displayTitle = displayTitle.trim();
    if (!displayTitle || displayTitle.length < 2) {
        displayTitle = 'Scheduled Operational Target';
    }
    displayTitle = displayTitle.charAt(0).toUpperCase() + displayTitle.slice(1);

    // Determine category
    let category: 'focus' | 'work' | 'study' | 'habit' | 'break' | 'urgent' = 'focus';
    const cLower = clause.toLowerCase();
    if (cLower.includes('wake') || cLower.includes('gym') || cLower.includes('workout') || cLower.includes('run') || cLower.includes('meditat')) {
        category = 'habit';
    } else if (cLower.includes('study') || cLower.includes('java') || cLower.includes('dsa') || cLower.includes('react') || cLower.includes('read') || cLower.includes('learn') || cLower.includes('code') || cLower.includes('coding') || cLower.includes('home work') || cLower.includes('homework')) {
        category = 'study';
    } else if (cLower.includes('stock') || cLower.includes('market') || cLower.includes('work') || cLower.includes('meeting') || cLower.includes('project') || cLower.includes('build') || cLower.includes('client')) {
        category = 'work';
    } else if (cLower.includes('break') || cLower.includes('lunch') || cLower.includes('dinner') || cLower.includes('coffee') || cLower.includes('rest')) {
        category = 'break';
    } else if (cLower.includes('urgent') || cLower.includes('critical') || cLower.includes('deadline')) {
        category = 'urgent';
    }

    const pad = (n: number) => n.toString().padStart(2, '0');
    const y = target.getFullYear();
    const mo = pad(target.getMonth() + 1);
    const d = pad(target.getDate());
    const h = pad(target.getHours());
    const mi = pad(target.getMinutes());

    const isoStr = `${y}-${mo}-${d}T${h}:${mi}:00`;
    const timeFormatted = target.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const dateFormatted = `${y}-${mo}-${d}`;

    return {
        title: displayTitle,
        targetDateTime: isoStr,
        timeFormatted,
        dateFormatted,
        description: `Target objective: ${displayTitle}`,
        category,
        durationMinutes: category === 'habit' ? 30 : 60,
        aiConfirmation: `Target armed for ${timeFormatted}.`
    };
};

/**
 * Intelligent Batch & Routine Decomposer:
 * Analyzes multi-task voice/text routines into clean timeline targets using Gemini AI.
 */
export const parseScheduleBatchWithAI = async (
    userInput: string,
    referenceDate: Date = new Date()
): Promise<ParsedScheduleBatchResult> => {
    const { dateStr: currentDateStr, time24: currentTimeStr, time12: currentTime12 } = formatLocalDateParts(referenceDate);

    const systemInstruction = `Parse the user's schedule text into clean timeline JSON.
Local clock right now: Date=${currentDateStr} Time=${currentTimeStr} (${currentTime12}).
Rules:
- Interpret all times in this local timezone.
- If the user says "today" or the requested time is now or still in the future today, ALWAYS use ${currentDateStr}.
- Only roll to tomorrow if the requested time is already in the past relative to ${currentTimeStr} (and the user did NOT say "today"), or if the user explicitly says "tomorrow".
- If the user does NOT mention a duration/timer length, default durationMinutes to 60 (1 hour).
- Strip filler words; give crisp task titles (never use just "Objective" if a subject/name is mentioned).
Output JSON only:
{"items":[{"title":"...","targetDateTime":"YYYY-MM-DDTHH:mm:00","timeFormatted":"05:00 AM","dateFormatted":"YYYY-MM-DD","description":"...","category":"focus"|"work"|"study"|"habit"|"break"|"urgent","durationMinutes":60}],"aiConfirmation":"short crisp confirmation"}`;

    // 1. Try Gemini AI first for intelligent parsing
    if (getGeminiApiKey()) {
        try {
            const res = await callGeminiText({
                message: userInput,
                systemInstruction,
                maxOutputTokens: 450,
                temperature: 0.1,
                responseMimeType: 'application/json'
            });
            if (res && res.success && res.text) {
                const jsonMatch = res.text.match(/\{[\s\S]*\}/);
                if (jsonMatch) {
                    const parsed = JSON.parse(jsonMatch[0]);
                    if (Array.isArray(parsed.items) && parsed.items.length > 0) {
                        return {
                            items: parsed.items.map((item: any) => ({
                                title: item.title,
                                targetDateTime: item.targetDateTime,
                                timeFormatted: item.timeFormatted || new Date(item.targetDateTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                                dateFormatted: item.dateFormatted || item.targetDateTime.split('T')[0],
                                description: item.description || item.title,
                                category: item.category || 'focus',
                                durationMinutes: item.durationMinutes || 60,
                                aiConfirmation: item.aiConfirmation || `Armed alert for ${item.timeFormatted}.`
                            })),
                            aiConfirmation: parsed.aiConfirmation || `Identified and armed ${parsed.items.length} schedule targets.`
                        };
                    }
                }
            }
        } catch (e) {
            console.warn('[parseScheduleBatchWithAI] Gemini parse error, falling back:', e);
        }
    }

    // 2. Intelligent local fallback if Gemini is offline
    const clauses = userInput
        .split(/(?:,|\band\s+(?:then\s+|after\s+that\s+)?|\bthen\b|\bafter\s+that\b|\bnext\b|\bafterwards\b|;|\.|\n)+/i)
        .map(c => c.trim())
        .filter(c => c.length > 0);

    const localItems: ParsedScheduleResult[] = [];
    for (const clause of clauses) {
        const item = parseSingleScheduleClause(clause, referenceDate);
        if (item) {
            localItems.push(item);
        }
    }

    if (localItems.length > 0) {
        return {
            items: localItems,
            aiConfirmation: `Analyzed routine and extracted ${localItems.length} individual timeline targets. All alerts armed.`
        };
    }

    // Default fallback single item
    const fallbackItem = parseSingleScheduleClause(userInput, referenceDate) || {
        title: 'Scheduled Operational Target',
        targetDateTime: new Date(referenceDate.getTime() + 30 * 60 * 1000).toISOString(),
        timeFormatted: new Date(referenceDate.getTime() + 30 * 60 * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        dateFormatted: currentDateStr,
        description: 'Scheduled Target',
        category: 'focus',
        durationMinutes: 60,
        aiConfirmation: 'Directive locked in. Alert armed.'
    };

    return {
        items: [fallbackItem],
        aiConfirmation: fallbackItem.aiConfirmation
    };
};

export const parseScheduleWithAI = async (userInput: string, referenceDate: Date = new Date()): Promise<ParsedScheduleResult> => {
    const batch = await parseScheduleBatchWithAI(userInput, referenceDate);
    return batch.items[0];
};

export interface SortedBrainDumpPlanItem {
    time: string;
    time24: string;
    title: string;
    meta: string;
    period: 'MORNING' | 'AFTERNOON' | 'EVENING';
    durationMinutes: number;
    isObjective: boolean;
    priority: 'high' | 'medium' | 'low';
}

export interface SortedBrainDumpObjective {
    title: string;
    priority: 'high' | 'medium' | 'low';
    defaultDuration: number;
}

export interface SortedBrainDumpResult {
    dayHint: 'today' | 'tomorrow' | 'unspecified';
    plan: SortedBrainDumpPlanItem[];
    objectives: SortedBrainDumpObjective[];
    todos: string[];
    summary: string;
}

const formatMinutesToTime12 = (totalMins: number): string => {
    const normalized = ((totalMins % 1440) + 1440) % 1440;
    const h24 = Math.floor(normalized / 60);
    const m = normalized % 60;
    const suffix = h24 >= 12 ? 'pm' : 'am';
    const h12 = h24 % 12 || 12;
    return m === 0 ? `${h12}${suffix}` : `${h12}:${String(m).padStart(2, '0')}${suffix}`;
};

const formatMinutesToTime24 = (totalMins: number): string => {
    const normalized = ((totalMins % 1440) + 1440) % 1440;
    const h24 = Math.floor(normalized / 60);
    const m = normalized % 60;
    return `${String(h24).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

const toPeriod = (h24: number): 'MORNING' | 'AFTERNOON' | 'EVENING' =>
    h24 < 12 ? 'MORNING' : h24 < 17 ? 'AFTERNOON' : 'EVENING';

const OBJECTIVE_KEYWORDS = /\b(deep\s*work|focus|study|java|python|react|c\+\+|javascript|typescript|coding|code|project|dsa|algorithm|design|write|writing|build|reading|practice|session|sprint|research|exam|prep|interview|ece|vlsi|sql|docker|kubernetes)\b/i;
const ROUTINE_EXCLUDE = /\b(woke\s*up|wake\s*up|get\s*ready|ready|shower|bath|pray|prayer|breakfast|lunch|dinner|eat|free|break|rest|nap|sleep|commute|run|jog|walk|gym|workout|groceries)\b/i;

const detectDayHint = (text: string): 'today' | 'tomorrow' | 'unspecified' => {
    if (/\btomorrow\b/i.test(text)) return 'tomorrow';
    if (/\btoday\b|\btonight\b|\bthis\s+(?:morning|afternoon|evening)\b/i.test(text)) return 'today';
    return 'unspecified';
};

const parseLocalTimeToken = (rawHour: string, rawMin: string | undefined, rawMeridiem: string | undefined, fallbackHour: number): number => {
    let h = parseInt(rawHour, 10);
    const m = rawMin ? parseInt(rawMin, 10) : 0;
    const mer = rawMeridiem?.toLowerCase().replace(/\./g, '').trim();
    if (mer === 'pm' && h !== 12) h += 12;
    else if (mer === 'am' && h === 12) h = 0;
    else if (!mer) {
        // Keep morning progression intact (e.g. "6:30" right after "5:30am" -> 6:30am, not 6:30pm!)
        if (fallbackHour >= 0 && fallbackHour < 12 && h >= fallbackHour && h <= 11) {
            // keep AM
        } else if (h >= 1 && h <= 6) {
            h += 12;
        } else if (h >= 7 && h <= 11 && fallbackHour >= 13) {
            h += 12;
        }
    }
    return h * 60 + m;
};

const parseCompactTimeToMinutes = (timeStr: string): number => {
    const clean = String(timeStr || '').toLowerCase().replace(/\s+/g, '');
    const m24 = clean.match(/^(\d{1,2}):(\d{2})$/);
    if (m24) return parseInt(m24[1], 10) * 60 + parseInt(m24[2], 10);
    const match = clean.match(/^(\d{1,2})(?::(\d{2}))?(am|pm)?$/);
    if (!match) return Number.MAX_SAFE_INTEGER;
    let h = parseInt(match[1], 10);
    const m = match[2] ? parseInt(match[2], 10) : 0;
    const mer = match[3];
    if (mer === 'pm' && h !== 12) h += 12;
    else if (mer === 'am' && h === 12) h = 0;
    return h * 60 + m;
};

const sortPlanChronologically = (plan: SortedBrainDumpPlanItem[]): SortedBrainDumpPlanItem[] =>
    [...plan].sort((a, b) => parseCompactTimeToMinutes(a.time24 || a.time) - parseCompactTimeToMinutes(b.time24 || b.time));

const parseDurationFromMeta = (meta?: string): number => {
    const clean = String(meta || '').toLowerCase();
    const hm = clean.match(/(\d+)\s*h(?:r|rs|ours?)?\s*(\d+)\s*m/);
    if (hm) return Math.max(1, Math.min(480, parseInt(hm[1], 10) * 60 + parseInt(hm[2], 10)));
    const h = clean.match(/(\d+(?:\.\d+)?)\s*h(?:r|rs|ours?)?\b/);
    if (h) return Math.max(1, Math.min(480, Math.round(parseFloat(h[1]) * 60)));
    const m = clean.match(/(\d+)\s*(?:m|min|mins|minutes?)\b/);
    if (m) return Math.max(1, Math.min(480, parseInt(m[1], 10)));
    return 0;
};

const cleanClauseTitle = (raw: string): string => {
    const cleaned = raw
        .replace(/^\s*(?:tomorrow|today|tonight)\s+/i, '')
        .replace(/^\s*(?:and\s+|then\s+|next\s+|after\s+that\s+|afterwards\s+|also\s+|so\s+)/i, '')
        .replace(/\bfor\s+(?:one|two|three|four|\d+(?:\.\d+)?)\s*(?:hours?|hrs?|minutes?|mins?)\b/gi, '')
        .replace(/\s+and\s+i\s+(?:will|am\s+going\s+to)\s+come\s+back\b/gi, '')
        .replace(/^\s*(?:i\s+)?(?:need\s+to|have\s+to|will|want\s+to|should|must|going\s+to|plan\s+to)\s+/i, '')
        .replace(/^\s*(?:for|to|do|a|an)\s+/i, '')
        .replace(/\s+/g, ' ')
        .replace(/^[,.\-:\s]+|[,.\-:\s]+$/g, '')
        .trim();
    return cleaned ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1) : '';
};

const isObjectiveTitle = (title: string): boolean =>
    OBJECTIVE_KEYWORDS.test(title) && !ROUTINE_EXCLUDE.test(title);

const getObjectivePriority = (title: string): 'high' | 'medium' | 'low' => {
    if (!isObjectiveTitle(title)) return 'low';
    return /deep\s*work|project|java|python|react|dsa|exam|interview/i.test(title) ? 'high' : 'medium';
};

const localSortBrainDump = (rawText: string): SortedBrainDumpResult => {
    const plan: SortedBrainDumpPlanItem[] = [];
    const objectives: SortedBrainDumpObjective[] = [];
    const todos: string[] = [];
    const seenObjectives = new Set<string>();
    const dayHint = detectDayHint(rawText);

    const maybeAddObjective = (title: string, priority: 'high' | 'medium' | 'low', defaultDuration: number) => {
        const key = title.toLowerCase();
        if (seenObjectives.has(key)) return;
        seenObjectives.add(key);
        objectives.push({ title, priority, defaultDuration });
    };

    // Normalize spoken times like "9.30" or "9 30 am" into "9:30" and strip trailing "a.m." dots before sentence splitting
    const normalized = rawText
        .replace(/\b(\d{1,2})\.(\d{2})\b/g, '$1:$2')
        .replace(/\b(\d{1,2})\s+(\d{2})\s*(a\.?m\.?|p\.?m\.?)\b/gi, '$1:$2 $3')
        .replace(/\ba\.m\./gi, 'am')
        .replace(/\bp\.m\./gi, 'pm');

    const clauses = normalized
        .split(/(?:[\n;•]+|\.\s+|,\s+(?=(?:from\s+|at\s+)?\d{1,2}(?::\d{2})?|\b(?:then|next|also|after\s+that|and\s+then|and\s+from|and\s+at)\b)|\s+\band\s+(?=(?:after\s+that|then|next|i\s+(?:need|have|will|want)\s+to\s+|(?!i\s+will\s+come\s+back)[a-z][a-z\s]{1,24}\s+(?:at|from)\s+\d))|\s+(?:then|next|afterwards)\s+)/i)
        .map(s => s.trim())
        .filter(Boolean);

    let lastHour = 8;
    let firstTimeSeen = false;

    for (const rawClause of clauses) {
        const clause = rawClause.replace(/^(?:and\s+|then\s+|next\s+|after\s+that\s+|also\s+|so\s+|tomorrow\s+|today\s+)/i, '').trim();
        if (!clause) continue;

        // Check range: "from 7:30 to 8:30 am" or "10:30 - 11:30 Java"
        const rangeMatch = clause.match(/(?:from\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:to|-|–)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
        if (rangeMatch) {
            const startMins = parseLocalTimeToken(rangeMatch[1], rangeMatch[2], rangeMatch[3] || rangeMatch[6], lastHour);
            let endMins = parseLocalTimeToken(rangeMatch[4], rangeMatch[5], rangeMatch[6] || rangeMatch[3], Math.floor(startMins / 60));
            if (endMins <= startMins) endMins += 12 * 60;
            const durationMinutes = Math.max(15, Math.min(480, endMins - startMins));
            lastHour = Math.floor(endMins / 60);
            firstTimeSeen = true;

            const title = cleanClauseTitle(clause.replace(rangeMatch[0], '')) || 'Focus Block';
            const isObj = isObjectiveTitle(title);
            const priority = getObjectivePriority(title);
            plan.push({
                time: formatMinutesToTime12(startMins),
                time24: formatMinutesToTime24(startMins),
                title,
                meta: `${durationMinutes} min`,
                period: toPeriod(Math.floor(startMins / 60)),
                durationMinutes,
                isObjective: isObj,
                priority
            });

            if (isObj) {
                maybeAddObjective(title, priority, durationMinutes);
            }
            continue;
        }

        // Check single time: "wake up at 5:30 am", "React at 10:30 am", "come back at 6:30"
        const singleMatch = clause.match(/(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
        if (singleMatch && (singleMatch[2] || singleMatch[3] || /\bat\s+\d/i.test(clause))) {
            const startMins = parseLocalTimeToken(singleMatch[1], singleMatch[2], singleMatch[3], firstTimeSeen ? lastHour : 5);
            lastHour = Math.floor(startMins / 60);
            firstTimeSeen = true;
            const title = cleanClauseTitle(clause.replace(singleMatch[0], '')) || clause;
            const isObj = isObjectiveTitle(title);
            const priority = getObjectivePriority(title);
            const durationMinutes = isObj ? 45 : 0;
            plan.push({
                time: formatMinutesToTime12(startMins),
                time24: formatMinutesToTime24(startMins),
                title,
                meta: isObj ? '45 min' : '',
                period: toPeriod(Math.floor(startMins / 60)),
                durationMinutes,
                isObjective: isObj,
                priority
            });

            if (isObj) {
                maybeAddObjective(title, priority, durationMinutes);
            }
            continue;
        }

        // Unscheduled clause -> check if it lists focus objectives or a to-do
        const focusMatch = clause.match(/(?:focus\s+on|work\s+on|study|learn|practice)\s+(.+)/i);
        if (focusMatch) {
            const subjects = focusMatch[1]
                .split(/(?:\band\b|\bnext\b|,)+/i)
                .map(s => s.replace(/^[,.\s]+|[,.\s]+$/g, '').trim())
                .filter(s => s.length >= 2);
            for (const sub of subjects) {
                maybeAddObjective(sub.charAt(0).toUpperCase() + sub.slice(1), 'high', 45);
            }
        } else if (isObjectiveTitle(clause)) {
            maybeAddObjective(cleanClauseTitle(clause) || clause, 'medium', 45);
        } else {
            const cleanedTodo = cleanClauseTitle(clause);
            if (cleanedTodo.length >= 2) {
                todos.push(cleanedTodo);
            }
        }
    }

    const sortedPlan = sortPlanChronologically(plan);
    return {
        dayHint,
        plan: sortedPlan,
        objectives,
        todos,
        summary: `Sorted ${sortedPlan.length} plan block${sortedPlan.length === 1 ? '' : 's'}, ${objectives.length} objective${objectives.length === 1 ? '' : 's'}, ${todos.length} to-do${todos.length === 1 ? '' : 's'}.`
    };
};

export const sortBrainDumpWithAI = async (rawText: string): Promise<SortedBrainDumpResult> => {
    const cleaned = rawText.trim();
    if (!cleaned) {
        return { dayHint: 'unspecified', plan: [], objectives: [], todos: [], summary: 'Nothing to sort.' };
    }

    if (getGeminiApiKey()) {
        const systemInstruction = `You are a daily planner engine for a focus app.
Parse the user's messy spoken or typed brain dump into structured JSON with keys: dayHint, plan, objectives, todos.
1. "dayHint": "today" | "tomorrow" | "unspecified" (e.g., "tomorrow I need to..." -> "tomorrow").
2. "plan": Every time-anchored event or routine block mentioned, sorted chronologically by start time.
   Each item: {"time":"7:30am","time24":"07:30","title":"Study Java","meta":"60 min","period":"MORNING"|"AFTERNOON"|"EVENING","durationMinutes":60,"isObjective":true,"priority":"high"|"medium"|"low"}
   - "time": compact 12h lowercase like "5:30am", "6:30am", "7:30am", "10:30am", "1pm".
   - "time24": exact 24h "HH:mm" string like "05:30", "07:30", "10:30", "13:00".
   - Follow natural AM/PM progression (e.g., "6:30" right after "5:30 a.m." is "6:30am" / "06:30").
   - "durationMinutes": exact minutes when a range/duration is given (e.g., "7:30 to 8:30 a.m." -> 60); default 45 for objectives, 0 for simple routines.
   - "isObjective": true for genuine focus/study/work/project/skill tasks (Study Java, React, DSA, coding, exam prep, project work); false for routine tasks (Wake up, Morning run, Lunch, Bath, Prayer, Buy groceries).
   - "period": MORNING (<12:00), AFTERNOON (12:00–16:59), EVENING (>=17:00).
   - Keep titles crisp and clean (1–4 words).
3. "objectives": Deep focus, study, coding, skill, or project goals mentioned (timed or untimed).
   Each item: {"title":"Study Java","priority":"high"|"medium"|"low","defaultDuration":60}
4. "todos": Unscheduled quick errands, chores, or habits (short strings).

Return JSON ONLY.`;

        try {
            const res = await callGeminiText({
                message: cleaned,
                systemInstruction,
                maxOutputTokens: 1400,
                temperature: 0.1,
                responseMimeType: 'application/json'
            });
            if (res?.success && res.text) {
                const unfenced = res.text.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
                const jsonMatch = unfenced.match(/\{[\s\S]*\}/);
                if (jsonMatch) {
                    const parsed = JSON.parse(jsonMatch[0]);
                    const dayHint: 'today' | 'tomorrow' | 'unspecified' =
                        parsed.dayHint === 'tomorrow' || parsed.dayHint === 'today'
                            ? parsed.dayHint
                            : detectDayHint(cleaned);
                    const rawPlan: SortedBrainDumpPlanItem[] = Array.isArray(parsed.plan)
                        ? parsed.plan
                            .filter((p: any) => p?.title && (p?.time || p?.time24))
                            .map((p: any) => {
                                const mins = parseCompactTimeToMinutes(String(p.time24 || p.time));
                                const safeMins = Number.isFinite(mins) && mins < 1440 ? mins : 540;
                                const title = String(p.title).trim();
                                const isObj = typeof p.isObjective === 'boolean' ? p.isObjective : isObjectiveTitle(title);
                                const parsedDur = Number(p.durationMinutes) || parseDurationFromMeta(p.meta) || (isObj ? 45 : 0);
                                const priority: 'high' | 'medium' | 'low' =
                                    p.priority === 'high' || p.priority === 'medium' || p.priority === 'low'
                                        ? p.priority
                                        : getObjectivePriority(title);
                                return {
                                    time: formatMinutesToTime12(safeMins),
                                    time24: formatMinutesToTime24(safeMins),
                                    title,
                                    meta: p.meta ? String(p.meta).trim() : parsedDur > 0 ? `${parsedDur} min` : '',
                                    period: ['MORNING', 'AFTERNOON', 'EVENING'].includes(String(p.period).toUpperCase())
                                        ? (String(p.period).toUpperCase() as 'MORNING' | 'AFTERNOON' | 'EVENING')
                                        : toPeriod(Math.floor(safeMins / 60)),
                                    durationMinutes: Math.max(0, Math.min(480, parsedDur)),
                                    isObjective: isObj,
                                    priority
                                };
                            })
                        : [];
                    const plan = sortPlanChronologically(rawPlan);
                    const objectives: SortedBrainDumpObjective[] = Array.isArray(parsed.objectives)
                        ? parsed.objectives
                            .filter((o: any) => o?.title)
                            .map((o: any) => ({
                                title: String(o.title).trim(),
                                priority: ['high', 'medium', 'low'].includes(o.priority) ? o.priority : 'high',
                                defaultDuration: Math.max(15, Math.min(240, Number(o.defaultDuration) || 45))
                            }))
                        : [];
                    const todos: string[] = Array.isArray(parsed.todos)
                        ? parsed.todos.map((t: any) => String(t).trim()).filter(Boolean)
                        : [];

                    if (plan.length > 0 || objectives.length > 0 || todos.length > 0) {
                        return {
                            dayHint,
                            plan,
                            objectives,
                            todos,
                            summary: `Sorted ${plan.length} plan block${plan.length === 1 ? '' : 's'}, ${objectives.length} objective${objectives.length === 1 ? '' : 's'}, ${todos.length} to-do${todos.length === 1 ? '' : 's'}.`
                        };
                    }
                }
            }
        } catch (err) {
            console.warn('[sortBrainDumpWithAI] Gemini parse failed, using local fallback:', err);
        }
    }

    return localSortBrainDump(cleaned);
};
