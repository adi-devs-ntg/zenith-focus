// Gemini AI Client for ZEINCY Execution Mentor, Intent Gatekeeper, Schedule Decomposer & STT
import { GoogleGenAI } from '@google/genai';
import {
    filterChatHistoryForAI,
    getExcludedObjectiveTitles,
    shouldExcludeSessionFromMemory,
    StoredConversationSession
} from './objectives';

const GEMINI_API_KEY_DEFAULT = 'AQ.Ab8RN6KK0kE1Xp6WfGWS8MpRJfZIYbwuzbad1GVtgBXZ5JyAHQ';
const GEMINI_CHAT_MODELS = ['gemini-3.5-flash-lite', 'gemini-3-flash-preview', 'gemini-3.5-flash'];
const GEMINI_STT_MODELS = ['gemini-3.5-transcribe', 'gemini-3.5-flash-lite', 'gemini-transcribe-1'];

const normalizeApiKey = (raw: unknown): string => {
    const key = typeof raw === 'string' ? raw.trim() : '';
    if (!key || key === 'PLACEHOLDER_API_KEY' || key === 'YOUR_API_KEY_HERE') return '';
    return key;
};

const readStoredKey = (): string => {
    const envKey = typeof import.meta !== 'undefined' ? normalizeApiKey((import.meta as any).env?.VITE_GEMINI_API_KEY) : '';
    if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
        return envKey || GEMINI_API_KEY_DEFAULT;
    }
    return normalizeApiKey(localStorage.getItem('zenith_gemini_key')) || envKey || GEMINI_API_KEY_DEFAULT;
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
        try {
            const res = await window.electronAPI.geminiTranscribe({ audioBase64, mimeType, apiKey });
            if (res?.success) return res;
            if (res?.error) console.warn('[Gemini STT IPC Warning]', res.error);
        } catch (err) {
            console.warn('[Gemini STT IPC Error]', err);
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

    let lastError = 'Gemini STT unreachable.';
    for (const model of GEMINI_STT_MODELS) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 20000);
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

export const askZeincy = async (
    userMessage: string, 
    context?: ZeincyContext, 
    history?: ZeincyHistoryItem[]
): Promise<string> => {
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
        `You are ZEINCY, a sharp, brutally honest, high-IQ execution coach in Zenith Focus.`,
        `Style: Direct, unforgiving of excuses, insightful, zero therapy clichés ("I understand", "it's okay", "take it easy"), zero apologies.`,
        `Goal: Cut through the user's rationalization in seconds, name the real tradeoff, and give one concrete action right now.`,
        `Time accuracy: Trust the exact local Date/Time in Now above. Never claim an upcoming or current time has passed.`,
        `Anti-repetition: Never reuse opening hooks, phrasing, or structures from earlier replies. Bring a fresh angle every turn.`,
        `Format: 2-4 crisp sentences (35-80 words max). Plain prose only—no bullets, no headings, no canned quotes.`,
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
let activeSpeechId = 0;

export const stopZeincySpeech = (): void => {
    activeSpeechId++; // Invalidate any running speech sequences or in-flight promises
    if (currentAudio) {
        currentAudio.pause();
        currentAudio.src = '';
        currentAudio.currentTime = 0;
        currentAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
    }
};

/**
 * Fluent Google Voice TTS & Web Speech API Voice Synthesis
 */
export const getAvailableVoices = (): { id: string; name: string; isGoogle?: boolean }[] => {
    const googleVoices = [
        { id: 'google_uk_female', name: 'Google UK English Female (Fluent)', isGoogle: true },
        { id: 'google_us_female', name: 'Google US English Female (Fluent)', isGoogle: true },
        { id: 'google_us_male', name: 'Google US English Male (Fluent)', isGoogle: true },
    ];

    let systemVoices: { id: string; name: string }[] = [];
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        systemVoices = window.speechSynthesis
            .getVoices()
            .filter(v => v.lang.startsWith('en'))
            .map(v => ({ id: v.name, name: `${v.name} (${v.lang})` }));
    }

    return [...googleVoices, ...systemVoices];
};

export const speakZeincy = (text: string, selectedVoiceId?: string, onEnd?: () => void): void => {
    stopZeincySpeech();
    const thisSpeechId = activeSpeechId; // Track this unique invocation

    const targetVoice = selectedVoiceId || localStorage.getItem('zenith_zeincy_voice') || 'google_uk_female';
    const cleanText = text
        .replace(/[\r\n]+/g, '. ')
        .replace(/[*_#`~—–•]/g, ' ')
        .replace(/["'“”‘’]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
    if (!cleanText) return;

    // Handle Fluent Google Voices
    if (targetVoice.startsWith('google_')) {
        let lang = 'en-GB';
        if (targetVoice === 'google_us_female' || targetVoice === 'google_us_male') {
            lang = 'en-US';
        }

        if (typeof window !== 'undefined' && window.electronAPI?.getGoogleTTS) {
            window.electronAPI.getGoogleTTS(cleanText, lang).then(res => {
                // If speech was stopped or another speech started while fetching, bail out immediately!
                if (thisSpeechId !== activeSpeechId) return;

                const urls = res.audioUrls || (res.audioDataUrl ? [res.audioDataUrl] : []);
                if (res.success && urls.length > 0) {
                    let currentIndex = 0;
                    const playNextChunk = () => {
                        if (thisSpeechId !== activeSpeechId) {
                            if (currentAudio) {
                                currentAudio.pause();
                                currentAudio.src = '';
                                currentAudio = null;
                            }
                            return;
                        }

                        if (currentIndex >= urls.length) {
                            currentAudio = null;
                            if (onEnd) onEnd();
                            return;
                        }

                        const audio = new Audio(urls[currentIndex]);
                        currentAudio = audio;
                        audio.volume = 1.0;
                        audio.playbackRate = 1.18;

                        audio.onended = () => {
                            if (thisSpeechId !== activeSpeechId) return;
                            currentIndex++;
                            playNextChunk();
                        };
                        audio.onerror = (e) => {
                            if (thisSpeechId !== activeSpeechId) return;
                            console.warn('[Zeincy TTS] Chunk playback error:', e);
                            currentIndex++;
                            playNextChunk();
                        };
                        audio.play().catch(err => {
                            if (thisSpeechId !== activeSpeechId) return;
                            console.error('[Zeincy Audio Play Error]', err);
                            currentIndex++;
                            playNextChunk();
                        });
                    };

                    playNextChunk();
                } else {
                    if (thisSpeechId === activeSpeechId) {
                        speakWithWebSpeech(cleanText, 'Microsoft Zira - English (United States)', onEnd);
                    }
                }
            }).catch(() => {
                if (thisSpeechId === activeSpeechId) {
                    speakWithWebSpeech(cleanText, 'Microsoft Zira - English (United States)', onEnd);
                }
            });
            return;
        }

        const encodedText = encodeURIComponent(cleanText);
        const googleTtsUrl = `https://translate.googleapis.com/translate_tts?client=gtx&ie=UTF-8&tl=${lang}&q=${encodedText}`;

        const audio = new Audio(googleTtsUrl);
        currentAudio = audio;
        audio.volume = 1.0;
        audio.playbackRate = 1.20;

        audio.onended = () => {
            if (thisSpeechId !== activeSpeechId) return;
            currentAudio = null;
            if (onEnd) onEnd();
        };

        audio.onerror = () => {
            if (thisSpeechId !== activeSpeechId) return;
            currentAudio = null;
            speakWithWebSpeech(cleanText, 'Microsoft Zira - English (United States)', onEnd);
        };

        audio.play().catch(() => {
            if (thisSpeechId !== activeSpeechId) return;
            speakWithWebSpeech(cleanText, 'Microsoft Zira - English (United States)', onEnd);
        });
        return;
    }

    // Handle System SAPI5 Voices
    if (thisSpeechId === activeSpeechId) {
        speakWithWebSpeech(cleanText, targetVoice, onEnd);
    }
};

const speakWithWebSpeech = (text: string, voiceName?: string, onEnd?: () => void) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.15;
    utterance.pitch = 1.05;
    utterance.volume = 1.0;

    const voices = window.speechSynthesis.getVoices();
    let chosenVoice: SpeechSynthesisVoice | undefined;

    if (voiceName) {
        chosenVoice = voices.find(v => v.name === voiceName);
    }

    // Strictly enforce Female voices for default/fallback (Zira, Hazel, Susan, Heera, Samantha)
    if (!chosenVoice) {
        chosenVoice = 
            voices.find(v => v.name.includes('Zira')) ||
            voices.find(v => v.name.includes('Hazel')) ||
            voices.find(v => v.name.includes('Susan')) ||
            voices.find(v => v.name.includes('Heera')) ||
            voices.find(v => v.name.includes('Samantha')) ||
            voices.find(v => v.name.toLowerCase().includes('female')) ||
            voices.find(v => v.lang.startsWith('en'));
    }

    if (chosenVoice) {
        utterance.voice = chosenVoice;
    }

    if (onEnd) {
        utterance.onend = onEnd;
        utterance.onerror = onEnd;
    }

    window.speechSynthesis.speak(utterance);
};

export interface DistractionClassification {
    isDistraction: boolean;
    label: string;
}

const distractionCache = new Map<string, DistractionClassification>();

const STRICT_DISTRACTION_TOKENS = [
    'instagram', 'facebook', 'twitter', 'x.com', 'tiktok', 'snapchat', 'pinterest', 'threads',
    'youtube', 'netflix', 'primevideo', 'hulu', 'twitch', 'disney+', 'disneyplus', 'hbo',
    'hotstar', 'jiocinema', 'crunchyroll', 'reddit', 'spotify', 'soundcloud', 'steam',
    'valorant', 'roblox', 'minecraft', 'genshin', 'epicgames', 'battlenet', '9gag'
];

const localClassifyDistraction = (appName: string, title: string, url: string): DistractionClassification => {
    const app = (appName || '').toLowerCase();
    const target = `${app} ${(title || '').toLowerCase()} ${(url || '').toLowerCase()}`;
    const hit = STRICT_DISTRACTION_TOKENS.find(token => {
        if (token.includes('.')) return target.includes(token);
        const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return new RegExp(`\\b${escaped}\\b`, 'i').test(target);
    });
    if (!hit) return { isDistraction: false, label: '' };
    return {
        isDistraction: true,
        label: hit.charAt(0).toUpperCase() + hit.slice(1)
    };
};

const BROWSER_APP_REGEX = /\b(google chrome|chrome|brave|microsoft edge|msedge|edge|mozilla firefox|firefox|opera|arc|vivaldi|chromium|safari)\b/i;

export const isBrowserApp = (appName: string): boolean =>
    BROWSER_APP_REGEX.test(appName || '');

export const extractSiteLabel = (url: string, title: string): string => {
    if (url) {
        try {
            const host = new URL(url).hostname.replace(/^www\./i, '');
            const firstPart = host.split('.')[0];
            if (firstPart) {
                return firstPart.charAt(0).toUpperCase() + firstPart.slice(1);
            }
        } catch {
            // fall back to title parsing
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
 * Uses Gemini to distinguish real distractions (Instagram, YouTube, streaming, gaming, entertainment)
 * from legitimate research, documentation, and study pages.
 */
export const classifyWindowDistraction = async (
    appName: string,
    title: string = '',
    url: string = ''
): Promise<DistractionClassification> => {
    const cacheKey = `${appName.trim().toLowerCase()}|${title.trim().toLowerCase()}|${url.trim().toLowerCase()}`;
    const cached = distractionCache.get(cacheKey);
    if (cached) return cached;

    const systemInstruction =
        'You are a strict distraction classifier for a focus app. ' +
        'Return ONLY valid JSON: {"isDistraction": boolean, "label": "ShortAppName"}. ' +
        'NEVER return a browser name (Brave, Chrome, Edge, Firefox, Safari, Opera, Arc, Vivaldi) as label — for websites or web games, return the site/game name (e.g. Swingverse, Instagram, Reddit). ' +
        'Mark isDistraction=true for Instagram, YouTube, TikTok, Facebook, X/Twitter, Reddit, Snapchat, Pinterest, Threads, ' +
        'Netflix, Prime Video, Hotstar, Disney+, Hulu, Twitch, HBO, Spotify, gaming apps/sites (Steam, Valorant, Minecraft, Roblox, web games, etc.), ' +
        'memes, gossip, reels/shorts, or entertainment apps/websites. ' +
        'Mark isDistraction=false for research, documentation, Wikipedia, academic/study sites, search results, coding, dev tools, ' +
        'and non-entertainment websites even if their title mentions a brand name like YouTube, Instagram, Amazon, or game.';

    const prompt = `App: ${appName || 'unknown'}\nTitle: ${title || 'none'}\nURL: ${url || 'none'}`;

    try {
        const res = await callGeminiText({
            message: prompt,
            systemInstruction,
            maxOutputTokens: 60,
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
            const result: DistractionClassification = {
                isDistraction: Boolean(parsed?.isDistraction),
                label: safeLabel
            };
            if (distractionCache.size > 200) distractionCache.clear();
            distractionCache.set(cacheKey, result);
            return result;
        }
    } catch (err) {
        console.warn('[Guardian AI Classify Fallback]', err);
    }

    const fallback = localClassifyDistraction(appName, title, url);
    if (distractionCache.size > 200) distractionCache.clear();
    distractionCache.set(cacheKey, fallback);
    return fallback;
};

export type YouTubeVerdict = 'PRODUCTIVE_MATCH' | 'PRODUCTIVE_OTHER' | 'DISTRACTION' | 'NEUTRAL';

export interface YouTubeClassification {
    isDistraction: boolean;
    verdict: YouTubeVerdict;
    category: 'USUAL' | 'UNUSUAL' | 'NEUTRAL';
    cleanTitle: string;
    reason: string;
    url?: string;
}

const youtubeVideoCache = new Map<string, YouTubeClassification>();

const BROWSER_SUFFIX_REGEX = /\s*[-—|]\s*(google chrome|microsoft edge|mozilla firefox|brave|opera|arc|vivaldi|chromium|safari)\s*$/i;
const YOUTUBE_SUFFIX_REGEX = /\s*[-—|]\s*youtube\s*$/i;

export const extractYouTubeTitle = (rawTitle: string): string => {
    let cleaned = (rawTitle || '').trim();
    cleaned = cleaned.replace(BROWSER_SUFFIX_REGEX, '').trim();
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

const YT_DISTRACTION_PATTERNS: RegExp[] = [
    /\bshorts?\b/i,
    /\/shorts\//i,
    /#shorts/i,
    /\b(live\s*stream|livestream|streaming|streamer|twitch|kick\.com)\b/i,
    /\b(gaming|gamer|esports|let'?s\s*play|speedrun|montage|clutch)\b/i,
    /\bmovie\s*review\b/i,
    /\bfilm\s*review\b/i,
    /\breview\b.*\b(movie|film|series|season|episode|trailer)\b/i,
    /\b(official\s*)?(trailer|teaser|glimpse|promo)\b/i,
    /\bbox\s*office\b/i,
    /\b(roast|reaction|prank|vlog|unboxing|gossip|meme|memes|funny|comedy|stand-?up|drama|compilation)\b/i,
    /\b(gameplay|playthrough|walkthrough|valorant|gta\s*v?|minecraft|roblox|pubg|bgmi|fortnite|free\s*fire)\b/i,
    /\b(full\s*movie|web\s*series|episode\s*\d+|bigg\s*boss|kapil\s*sharma|shark\s*tank)\b/i,
    /\b(official\s*(music\s*)?video|lyrical\s*video|video\s*song|jukebox)\b/i,
    /\b(ipl|cricket\s*highlights|football\s*highlights|match\s*highlights)\b/i,
    /\b(bollywood|hollywood|tollywood|kollywood|celebrity|paparazzi)\b/i,
    /\b(deleted\s*scenes?|leaked|marvel|avengers|dc\s*comics|spoiler|ending\s*explained|easter\s*eggs|breakdown|cameo|parody|scene\s*explained)\b/i,
];

const YT_PRODUCTIVE_PATTERNS: RegExp[] = [
    /\b(tutorial|course|crash\s*course|full\s*course|bootcamp|masterclass|workshop)\b/i,
    /\b(programming|coding|developer|software\s*engineering|system\s*design|architecture)\b/i,
    /\b(react|nextjs|next\.js|javascript|typescript|python|java|spring\s*boot|c\+\+|rust|golang|node\.?js|angular|vue|svelte|tailwind|css|html)\b/i,
    /\b(sql|postgres|mongodb|firebase|supabase|docker|kubernetes|aws|azure|gcp|devops|linux|git)\b/i,
    /\b(algorithm|data\s*structures|dsa|leetcode|competitive\s*programming|interview\s*prep)\b/i,
    /\b(machine\s*learning|deep\s*learning|neural\s*network|ai\s*engineering|llm|rag)\b/i,
    /\b(lecture|university|mit|stanford|harvard|cs50|explained|documentation|roadmap|guide)\b/i,
    /\b(physics|chemistry|mathematics|calculus|linear\s*algebra|statistics|biology|economics|finance)\b/i,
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

const localClassifyYouTube = (cleanTitle: string, objectiveTitle?: string, url: string = ''): YouTubeClassification => {
    const combined = `${cleanTitle} ${url}`;

    // 1. Explicit distractions (Shorts, movie reviews, trailers, gaming, vlogs, etc.)
    if (YT_DISTRACTION_PATTERNS.some(rx => rx.test(combined))) {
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

    // 2. Neutral YouTube homepage / blank tab
    const lower = cleanTitle.toLowerCase();
    if (!lower || lower === 'youtube' || lower === 'home' || lower === 'subscriptions') {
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

    // 4. General productive/educational video (e.g. Java when objective is React)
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
 * Allows objective-aligned videos and other productive/educational videos (e.g. Java when objective is React),
 * while flagging movie reviews, Shorts, vlogs, gaming, and entertainment as distractions.
 */
export const classifyYouTubeVideo = async (
    rawTitle: string,
    objectiveTitle?: string,
    url: string = ''
): Promise<YouTubeClassification> => {
    const searchQuery = extractYouTubeSearchQuery(url);
    const cleanTitle = extractYouTubeTitle(rawTitle) || searchQuery;
    const subject = searchQuery && (!cleanTitle || cleanTitle.toLowerCase() === 'youtube')
        ? searchQuery
        : cleanTitle;

    const cacheKey = `${subject.toLowerCase()}|${(objectiveTitle || '').trim().toLowerCase()}|${url.toLowerCase()}`;
    const cached = youtubeVideoCache.get(cacheKey);
    if (cached) return cached;

    const local = localClassifyYouTube(subject, objectiveTitle, url);
    if (local.verdict !== 'NEUTRAL' || !subject || subject.toLowerCase() === 'youtube') {
        if (youtubeVideoCache.size > 200) youtubeVideoCache.clear();
        youtubeVideoCache.set(cacheKey, local);
        return local;
    }

    // Ambiguous video title or search query -> ask Gemini AI
    if (getGeminiApiKey()) {
        try {
            const systemInstruction =
                'You evaluate whether a YouTube video or search query is productive/educational or a distraction. ' +
                'Return ONLY valid JSON: {"verdict":"PRODUCTIVE_MATCH"|"PRODUCTIVE_OTHER"|"DISTRACTION","reason":"1 short sentence"}. ' +
                'Rules: ' +
                '- PRODUCTIVE_MATCH: educational, tutorial, coding, study, lecture, or skill-building content aligned with the user objective. ' +
                '- PRODUCTIVE_OTHER: genuinely educational, technical, coding, academic, or skill-building content on another productive topic (ALLOWED). ' +
                '- DISTRACTION: YouTube Shorts, random livestreams, gaming streams/gameplay/esports, movie reviews, trailers, vlogs, comedy, reactions, gossip, sports highlights, music/entertainment, or anything off-goal when the user goal is study/work.';

            const kind = searchQuery ? 'Search Query' : 'Video Title';
            const prompt = `${kind}: "${subject}"\nUser Goal/Objective: "${objectiveTitle || 'Study / Productive Work'}"\nURL: "${url || 'none'}"`;

            const res = await callGeminiText({
                message: prompt,
                systemInstruction,
                maxOutputTokens: 90,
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
                        : 'DISTRACTION';
                const result: YouTubeClassification = {
                    isDistraction: verdict === 'DISTRACTION',
                    verdict,
                    category: verdict === 'DISTRACTION' ? 'UNUSUAL' : 'USUAL',
                    cleanTitle: subject,
                    reason: typeof parsed?.reason === 'string' && parsed.reason.trim()
                        ? parsed.reason.trim()
                        : (verdict === 'DISTRACTION'
                            ? 'Unusual or off-goal content detected (entertainment, stream, or Shorts).'
                            : 'Usual productive educational content verified.'),
                    url
                };
                if (youtubeVideoCache.size > 200) youtubeVideoCache.clear();
                youtubeVideoCache.set(cacheKey, result);
                return result;
            }
        } catch (err) {
            console.warn('[YouTube AI Classify Fallback]', err);
        }
    }

    // Conservative fallback if AI is unavailable for an unknown non-educational title
    const fallback: YouTubeClassification = {
        isDistraction: true,
        verdict: 'DISTRACTION',
        category: 'UNUSUAL',
        cleanTitle: subject,
        reason: objectiveTitle
            ? `"${subject}" appears unusual for "${objectiveTitle}".`
            : `"${subject}" does not appear to be usual productive study content.`,
        url
    };
    if (youtubeVideoCache.size > 200) youtubeVideoCache.clear();
    youtubeVideoCache.set(cacheKey, fallback);
    return fallback;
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
    title: string;
    meta: string;
    period: 'MORNING' | 'AFTERNOON' | 'EVENING';
}

export interface SortedBrainDumpObjective {
    title: string;
    priority: 'high' | 'medium' | 'low';
    defaultDuration: number;
}

export interface SortedBrainDumpResult {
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

const toPeriod = (h24: number): 'MORNING' | 'AFTERNOON' | 'EVENING' =>
    h24 < 12 ? 'MORNING' : h24 < 17 ? 'AFTERNOON' : 'EVENING';

const OBJECTIVE_KEYWORDS = /\b(deep\s*work|focus|study|java|python|react|c\+\+|javascript|typescript|coding|code|project|dsa|algorithm|design|write|writing|build|reading|practice|session|sprint|workout|research|exam|prep|interview)\b/i;
const ROUTINE_EXCLUDE = /\b(woke\s*up|wake\s*up|get\s*ready|ready|shower|bath|pray|prayer|breakfast|lunch|dinner|eat|free|break|rest|nap|sleep|commute)\b/i;

const parseLocalTimeToken = (rawHour: string, rawMin: string | undefined, rawMeridiem: string | undefined, fallbackHour: number): number => {
    let h = parseInt(rawHour, 10);
    const m = rawMin ? parseInt(rawMin, 10) : 0;
    const mer = rawMeridiem?.toLowerCase().replace(/\./g, '').trim();
    if (mer === 'pm' && h !== 12) h += 12;
    else if (mer === 'am' && h === 12) h = 0;
    else if (!mer) {
        // Infer AM/PM naturally relative to daytime routine progression
        if (h >= 1 && h <= 6) h += 12;
        else if (h >= 7 && h <= 11 && fallbackHour >= 13) h += 12;
    }
    return h * 60 + m;
};

const parseCompactTimeToMinutes = (timeStr: string): number => {
    const match = String(timeStr || '').toLowerCase().replace(/\s+/g, '').match(/^(\d{1,2})(?::(\d{2}))?(am|pm)?$/);
    if (!match) return Number.MAX_SAFE_INTEGER;
    let h = parseInt(match[1], 10);
    const m = match[2] ? parseInt(match[2], 10) : 0;
    const mer = match[3];
    if (mer === 'pm' && h !== 12) h += 12;
    else if (mer === 'am' && h === 12) h = 0;
    return h * 60 + m;
};

const sortPlanChronologically = (plan: SortedBrainDumpPlanItem[]): SortedBrainDumpPlanItem[] =>
    [...plan].sort((a, b) => parseCompactTimeToMinutes(a.time) - parseCompactTimeToMinutes(b.time));

const localSortBrainDump = (rawText: string): SortedBrainDumpResult => {
    const plan: SortedBrainDumpPlanItem[] = [];
    const objectives: SortedBrainDumpObjective[] = [];
    const todos: string[] = [];
    const seenObjectives = new Set<string>();

    const maybeAddObjective = (title: string, priority: 'high' | 'medium', defaultDuration: number) => {
        const key = title.toLowerCase();
        if (seenObjectives.has(key)) return;
        seenObjectives.add(key);
        objectives.push({ title, priority, defaultDuration });
    };

    // Normalize spoken times like "9.30" or "9 30 am" into "9:30"
    const normalized = rawText
        .replace(/\b(\d{1,2})\.(\d{2})\b/g, '$1:$2')
        .replace(/\b(\d{1,2})\s+(\d{2})\s*(a\.?m\.?|p\.?m\.?)\b/gi, '$1:$2 $3');

    const clauses = normalized
        .split(/(?:[\n;•]+|\.\s+|,\s+(?=(?:from\s+|at\s+)?\d{1,2}(?::\d{2})?|\b(?:then|next|also|after\s+that|and\s+then|and\s+from|and\s+at)\b)|\s+(?:then|next|afterwards)\s+)/i)
        .map(s => s.trim())
        .filter(Boolean);

    let lastHour = 8;

    for (const rawClause of clauses) {
        const clause = rawClause.replace(/^(?:and\s+|then\s+|next\s+|after\s+that\s+|also\s+|so\s+)/i, '').trim();
        if (!clause) continue;

        // Check range: "from 9:30 to 10:30 deep work session" or "10:30 - 11:30 Java"
        const rangeMatch = clause.match(/(?:from\s+)?(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?\s*(?:to|-|–)\s*(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?/i);
        if (rangeMatch) {
            const startMins = parseLocalTimeToken(rangeMatch[1], rangeMatch[2], rangeMatch[3] || rangeMatch[6], lastHour);
            let endMins = parseLocalTimeToken(rangeMatch[4], rangeMatch[5], rangeMatch[6] || rangeMatch[3], Math.floor(startMins / 60));
            if (endMins <= startMins) endMins += 12 * 60;
            const durationMins = Math.max(15, Math.min(480, endMins - startMins));
            lastHour = Math.floor(endMins / 60);

            const cleanedTitle = clause
                .replace(rangeMatch[0], '')
                .replace(/^\s*(?:i\s+need\s+to|i\s+have\s+|a\s+|an\s+|do\s+|for\s+)/i, '')
                .replace(/\s+/g, ' ')
                .trim();
            const title = cleanedTitle ? cleanedTitle.charAt(0).toUpperCase() + cleanedTitle.slice(1) : 'Focus Block';
            plan.push({
                time: formatMinutesToTime12(startMins),
                title,
                meta: `${durationMins} min`,
                period: toPeriod(Math.floor(startMins / 60))
            });

            if (OBJECTIVE_KEYWORDS.test(title) && !ROUTINE_EXCLUDE.test(title)) {
                maybeAddObjective(
                    title,
                    /deep\s*work|project|java|python|react/i.test(title) ? 'high' : 'medium',
                    durationMins
                );
            }
            continue;
        }

        // Check single time: "9:15 I need to prayer", "at 5:00 p.m. work on project"
        const singleMatch = clause.match(/(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?/i);
        if (singleMatch && (singleMatch[2] || singleMatch[3] || /\bat\s+\d/i.test(clause))) {
            const startMins = parseLocalTimeToken(singleMatch[1], singleMatch[2], singleMatch[3], lastHour);
            lastHour = Math.floor(startMins / 60);
            const cleanedTitle = clause
                .replace(singleMatch[0], '')
                .replace(/^(?:i\s+)?(?:need\s+to|have\s+to|will|want\s+to|should|must|going\s+to)\s+/i, '')
                .replace(/\s+/g, ' ')
                .replace(/^[,.\-:\s]+|[,.\-:\s]+$/g, '')
                .trim();
            const title = cleanedTitle ? cleanedTitle.charAt(0).toUpperCase() + cleanedTitle.slice(1) : clause;
            plan.push({
                time: formatMinutesToTime12(startMins),
                title,
                meta: '',
                period: toPeriod(Math.floor(startMins / 60))
            });

            if (OBJECTIVE_KEYWORDS.test(title) && !ROUTINE_EXCLUDE.test(title)) {
                maybeAddObjective(
                    title,
                    /deep\s*work|project|java|python|react/i.test(title) ? 'high' : 'medium',
                    60
                );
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
                maybeAddObjective(sub.charAt(0).toUpperCase() + sub.slice(1), 'high', 60);
            }
        } else if (OBJECTIVE_KEYWORDS.test(clause) && !ROUTINE_EXCLUDE.test(clause)) {
            maybeAddObjective(clause.charAt(0).toUpperCase() + clause.slice(1), 'medium', 60);
        } else {
            const cleanedTodo = clause
                .replace(/^(?:i\s+)?(?:need\s+to|have\s+to|must|should|remember\s+to|don'?t\s+forget\s+to)\s+/i, '')
                .replace(/^[,.\-:\s]+|[,.\-:\s]+$/g, '')
                .trim();
            if (cleanedTodo.length >= 2) {
                todos.push(cleanedTodo.charAt(0).toUpperCase() + cleanedTodo.slice(1));
            }
        }
    }

    const sortedPlan = sortPlanChronologically(plan);
    return {
        plan: sortedPlan,
        objectives,
        todos,
        summary: `Sorted ${sortedPlan.length} plan block${sortedPlan.length === 1 ? '' : 's'}, ${objectives.length} objective${objectives.length === 1 ? '' : 's'}, ${todos.length} to-do${todos.length === 1 ? '' : 's'}.`
    };
};

export const sortBrainDumpWithAI = async (rawText: string): Promise<SortedBrainDumpResult> => {
    const cleaned = rawText.trim();
    if (!cleaned) {
        return { plan: [], objectives: [], todos: [], summary: 'Nothing to sort.' };
    }

    if (getGeminiApiKey()) {
        const systemInstruction = `You are a daily planner engine for a focus app.
Parse the user's messy spoken or typed brain dump into structured JSON with 3 arrays:
1. "plan": Every time-anchored event or routine block mentioned, sorted chronologically by start time.
   Each item: {"time":"9:30am","title":"Deep work session","meta":"60 min","period":"MORNING"|"AFTERNOON"|"EVENING"}
   - Use compact 12h lowercase time format like "8:30am", "9:15am", "1pm", "5pm".
   - If a time range is given (e.g., "9:30 to 10:30"), calculate duration for "meta" (e.g., "60 min").
   - Assign period: MORNING (<12:00), AFTERNOON (12:00–16:59), EVENING (>=17:00).
   - Keep routine items like wake up, get ready, prayer, meals, free time in "plan".
2. "objectives": Deep focus, study, coding, skill, or project goals mentioned (whether timed or untimed — e.g., Deep Work, Java, Python, React, Project).
   Each item: {"title":"Java","priority":"high"|"medium"|"low","defaultDuration":60}
   - Do NOT put routine items (wake up, shower, get ready, prayer, lunch, free time) in "objectives".
   - Keep titles short and crisp (1–4 words).
3. "todos": Unscheduled quick errands, chores, or admin tasks (e.g., "Call Mom", "Buy groceries", "Send invoice").
   Each item is a short string.

Example input: "woke up 8:30, 9:15 prayer, 9:30 to 10:30 deep work, 10:30 to 11:30 Java, focus on Python and React, 5pm work on project, buy groceries"
Example output: {"plan":[{"time":"8:30am","title":"Wake up","meta":"","period":"MORNING"},{"time":"9:15am","title":"Prayer","meta":"","period":"MORNING"},{"time":"9:30am","title":"Deep work","meta":"60 min","period":"MORNING"},{"time":"10:30am","title":"Java","meta":"60 min","period":"MORNING"},{"time":"5pm","title":"Project","meta":"","period":"EVENING"}],"objectives":[{"title":"Deep work","priority":"high","defaultDuration":60},{"title":"Java","priority":"high","defaultDuration":60},{"title":"Python","priority":"high","defaultDuration":60},{"title":"React","priority":"high","defaultDuration":60},{"title":"Project","priority":"high","defaultDuration":60}],"todos":["Buy groceries"]}

Return JSON only with keys: plan, objectives, todos.`;

        try {
            const res = await callGeminiText({
                message: cleaned,
                systemInstruction,
                maxOutputTokens: 1200,
                temperature: 0.1,
                responseMimeType: 'application/json'
            });
            if (res?.success && res.text) {
                const unfenced = res.text.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
                const jsonMatch = unfenced.match(/\{[\s\S]*\}/);
                if (jsonMatch) {
                    const parsed = JSON.parse(jsonMatch[0]);
                    const rawPlan: SortedBrainDumpPlanItem[] = Array.isArray(parsed.plan)
                        ? parsed.plan
                            .filter((p: any) => p?.title && p?.time)
                            .map((p: any) => ({
                                time: String(p.time).toLowerCase().replace(/\s+/g, ''),
                                title: String(p.title).trim(),
                                meta: p.meta ? String(p.meta).trim() : '',
                                period: ['MORNING', 'AFTERNOON', 'EVENING'].includes(String(p.period).toUpperCase())
                                    ? (String(p.period).toUpperCase() as 'MORNING' | 'AFTERNOON' | 'EVENING')
                                    : toPeriod(Math.floor(parseCompactTimeToMinutes(String(p.time)) / 60))
                            }))
                        : [];
                    const plan = sortPlanChronologically(rawPlan);
                    const objectives: SortedBrainDumpObjective[] = Array.isArray(parsed.objectives)
                        ? parsed.objectives
                            .filter((o: any) => o?.title)
                            .map((o: any) => ({
                                title: String(o.title).trim(),
                                priority: ['high', 'medium', 'low'].includes(o.priority) ? o.priority : 'high',
                                defaultDuration: Math.max(15, Math.min(240, Number(o.defaultDuration) || 60))
                            }))
                        : [];
                    const todos: string[] = Array.isArray(parsed.todos)
                        ? parsed.todos.map((t: any) => String(t).trim()).filter(Boolean)
                        : [];

                    if (plan.length > 0 || objectives.length > 0 || todos.length > 0) {
                        return {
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
