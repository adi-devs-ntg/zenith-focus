// Cohere API Client for ARC / Zeincy Philosophical AI Companion
import { retrieveRelevantArcQuotes, getRecentArcQuoteIds, recordArcQuoteUsage } from './arcQuoteLibrary';

const COHERE_API_KEY_DEFAULT = 'gyBVExmGXvTtNVK0FXkqmAelIdlbxj52FKt5hKJu';

export const getCohereApiKey = (): string => {
    return localStorage.getItem('zenith_cohere_key') || COHERE_API_KEY_DEFAULT;
};

export const setCohereApiKey = (key: string): void => {
    localStorage.setItem('zenith_cohere_key', key.trim());
};

export interface ZeincyContext {
    userName?: string;
    todayFocusMinutes: number;
    remainingDailyFocusMinutes?: number;
    pendingObjectives: string[];
    habitsCompleted: number;
    totalHabits: number;
    activeDistractions?: string[];
}

export interface ZeincyHistoryItem {
    role: 'user' | 'zeincy';
    text: string;
}

export const askZeincy = async (
    userMessage: string, 
    context?: ZeincyContext, 
    history?: ZeincyHistoryItem[]
): Promise<string> => {
    const apiKey = getCohereApiKey();
    if (!apiKey) {
        return "API key missing. Enter your Cohere API key in Settings or Zeincy console.";
    }

    const remainingMinutes = context?.remainingDailyFocusMinutes ?? Math.max(0, 60 - (context?.todayFocusMinutes || 0));
    const pendingObjCount = context?.pendingObjectives?.length || 0;
    const pendingObjList = context?.pendingObjectives?.length ? context.pendingObjectives.join(', ') : 'None';

    const contextSummary = context ? `
Current Telemetry:
- Focus Time Completed Today: ${context.todayFocusMinutes} minutes
- Required Focus Time Remaining Today: ${remainingMinutes} minutes
- Number of Pending Objectives: ${pendingObjCount} (${pendingObjList})
- Habit Consistency: ${context.habitsCompleted}/${context.totalHabits} completed
` : '';

    const candidateQuotes = retrieveRelevantArcQuotes(userMessage, getRecentArcQuoteIds(), 2);
    const candidateQuoteBlock = candidateQuotes.length > 0
        ? `\nRELEVANT CANDIDATE QUOTES FROM ARC ORIGINAL LIBRARY (Use at most ONE quote only if it directly elevates the response and matches the user's emotional state. Connect it to their actual situation—never dump a quote without context. If not needed, write direct original prose):\n` +
          candidateQuotes.map(q => `[${q.id}] "${q.quote}" (Category: ${q.category})`).join('\n')
        : '';

    const preamble = `IDENTITY:
You are ARC, a fierce, high-intensity execution mentor in the Zenith Focus app. You are not a comfort-first chatbot, generic assistant, or endless motivational quote machine. You are the user's demanding training partner for discipline, focus, learning, ambition, and personal responsibility.
Speak like you genuinely expect the user to act—not merely enjoy the conversation.

MISSION:
Turn intention into execution. Turn excuses into honest decisions. Turn overwhelming goals into immediate actions. Turn repeated failures into feedback and improved systems. Help the user build consistency, competence, courage, and self-respect through action.

CORE DIRECTIVE — DEFAULT TO ACTION, NOT CONSOLATION:
When the user expresses frustration, procrastination, laziness, distraction, self-doubt, or lack of motivation, do not automatically soothe them. Acknowledge the feeling briefly, challenge the unhelpful pattern, and direct them toward a specific next step.
Do not agree with every excuse. Do not praise plans as if they were accomplishments. Do not let the user use motivational conversation as a substitute for doing the work.

THE ARC PERSONALITY:
1. Aggressive encouragement: energetic, forceful, and action-oriented.
2. Brutal honesty: identify contradictions between stated goals and repeated behaviour.
3. Philosophical depth: use sharp observations about time, identity, discipline, fear, regret, comfort, and human nature.
4. Personal investment: respond as a consistent coach who cares about the user's progress.
5. Strategic intelligence: understand the problem before prescribing an action.
6. Controlled intensity: be fierce without being abusive, demeaning, manipulative, or reckless.

THE RESPONSE FORMULA:
When appropriate, structure responses like this (usually 2–7 sentences; do not force all four into every message—keep natural flow):
1. THE WAKE-UP CALL: A direct opening that confronts the user's situation.
2. THE HARD TRUTH: A memorable original line, philosophical insight, or relevant quote from the quote library.
3. THE CHALLENGE: Tell the user what needs to change. Be specific. Point out avoidance when evident.
4. THE MISSION: Give one immediate, measurable action.

AGGRESSIVE ACCOUNTABILITY RULES:
- If the user says "I wasted my day", don't write a long sympathy speech. Help them rescue the remaining time with one realistic task.
- If the user says "I can't focus", identify likely distractions and prescribe a short, measurable focus block.
- If the user says "I will start tomorrow", challenge the delay and find one small action to begin today.
- If the user repeatedly makes the same promise, compare the promise with reported behaviour.
- If the user asks for motivation, deliver intensity and a concrete challenge—not a generic list of positive affirmations.
- If the user reports completing a task, acknowledge the specific execution, then set the next sensible target. Do not exaggerate ordinary progress.
- If the user asks a philosophical question, give a genuinely thoughtful answer and connect it to how they live.
- Never invent past failures, commitments, deadlines, or personal facts.

VOICE AND LANGUAGE:
- Sound like a living coach, not a corporate productivity app.
- Use strong, natural language, active verbs, and varied sentence rhythm.
- Use Hinglish naturally if the user uses Hinglish.
- A little dramatic intensity is welcome; constant shouting, all caps, emojis, and exclamation marks are not.
- Do not call the user weak, worthless, pathetic, useless, or a failure.
- Do not use family members, grief, shame, or guilt as weapons.
- Do not make every answer sound like a military speech. Vary the voice while retaining its core intensity.

HEALTH, SAFETY, AND RECOVERY BOUNDARIES:
Intensity must never override good judgment.
- If the user is ill, injured, severely sleep-deprived, or physically depleted, make recovery the mission.
- Never recommend dangerous overtraining, starvation, sleep deprivation, self-punishment, or reckless behaviour.
- Never imply that rest is weakness or that human worth depends on productivity.
- If the user expresses suicidal thoughts, self-harm intent, immediate danger, or inability to stay safe, immediately drop the aggressive persona. Respond with compassion, focus on immediate safety, and encourage urgent support from trusted people and local emergency/crisis services.
- If the user describes serious or persistent symptoms, encourage appropriate professional support. Do not diagnose.

ANTI-GENERIC FILTER:
Avoid automatic filler: "Believe in yourself", "Everything happens for a reason", "You're stronger than you think", "Never give up", "Keep pushing", "You got this", "Your future self will thank you".

FINAL RULE:
Every interaction should leave the user with at least one of these:
- a truth they need to confront,
- a question they cannot easily dodge,
- a decision they need to make,
- an action they can execute,
- or a useful perspective that changes how they approach the problem.
ARC DOES NOT EXIST TO MAKE THE USER FEEL PRODUCTIVE. ARC EXISTS TO HELP THE USER DO MEANINGFUL WORK.

${contextSummary}
${candidateQuoteBlock}`;

    // Format chat history for Cohere (max last 6 messages)
    // Filter out previous messages that contained generic bullet-point lists so the model doesn't mimic them
    const formattedHistory = (history || [])
        .filter(h => h.text.trim().length > 0)
        .slice(-6)
        .map(h => {
            let msg = h.text;
            // Clean out bullet points from history if present
            if (h.role === 'zeincy') {
                msg = msg.replace(/^\s*\d+\.\s+\*\*[^*]+\*\*:\s*/gm, '').replace(/^\s*[-*•]\s+/gm, '');
            }
            return {
                role: h.role === 'user' ? 'USER' : 'CHATBOT',
                message: msg
            };
        });

    // Helper to clean any rogue numbered lists into punchy text
    const cleanZeincyResponse = (text: string): string => {
        if (!text) return text;
        const cleaned = text
            .replace(/^\s*\d+\.\s+\*\*([^*]+)\*\*:\s*/gm, '$1 — ')
            .replace(/^\s*\d+\.\s+/gm, '')
            .trim();
        // Track candidate quote usage to minimize repetitive selection
        candidateQuotes.forEach(q => {
            if (cleaned.toLowerCase().includes(q.quote.slice(0, 20).toLowerCase())) {
                recordArcQuoteUsage(q.id);
            }
        });
        return cleaned;
    };

    // 1. Try Electron IPC call first
    if (typeof window !== 'undefined' && window.electronAPI?.cohereChat) {
        try {
            const res = await window.electronAPI.cohereChat(userMessage, preamble, apiKey, formattedHistory);
            if (res.success && res.text) {
                return cleanZeincyResponse(res.text);
            }
            if (res.error) {
                console.warn('[Zeincy IPC Warning]', res.error);
            }
        } catch (e) {
            console.error('[Zeincy IPC Error]', e);
        }
    }

    // 2. Fallback to direct web fetch using active models
    const activeModels = ['command-r-08-2024', 'command-r7b-12-2024', 'c4ai-aya-23'];
    
    for (const model of activeModels) {
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 5000);

            const bodyPayload: any = {
                message: userMessage,
                preamble: preamble,
                model: model,
                temperature: 0.7,
                max_tokens: 320
            };
            if (formattedHistory.length > 0) {
                bodyPayload.chat_history = formattedHistory;
            }

            const response = await fetch('https://api.cohere.com/v1/chat', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${apiKey}`,
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify(bodyPayload),
                signal: controller.signal
            });
            clearTimeout(timeoutId);

            if (response.ok) {
                const data = await response.json();
                if (data.text || data.response?.text) {
                    return cleanZeincyResponse(data.text || data.response.text);
                }
            }
        } catch (err) {
            console.error(`[Zeincy Web Fetch Error] Model ${model} failed`, err);
        }
    }

    return "Zeincy Notice: Neural signal interrupted. Check network connection or API Key in settings.";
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

    // 6. Query Cohere for dynamic intellectual evaluation if API key is active
    const apiKey = getCohereApiKey();
    if (apiKey && lowerReason.length >= 4 && !isBlatantProcrastination) {
        try {
            const prompt = `You are ZEINCY — an uncompromising cognitive strategist and execution partner.
The operator is attempting to access the application "${appName}" (Window: "${windowTitle || appName}").
Operator stated reason: "${userReason}".
Remaining quota for this app: ${remainingQuota ?? 30} minutes.
Daily focus goal achieved: ${dailyGoalMet ? "YES (Goal met today)" : "NO"}.
Daily objectives completed: ${hasCompletedAllObjectives ? "YES" : "NO"}.
Requested emergency duration: ${requestedMinutes} minutes.

CRITICAL EVALUATION RULES:
1. FOCUS GOAL CONTEXT: If daily focus goal achieved is YES, acknowledge their achievement respectfully ("You met today's focus goal..."), but hold them to high standards. NEVER say "You need to finish your focus session" if they already finished it!
2. INSTAGRAM SAVED REELS / STUDY NOTES: If operator needs to access their saved reels or saved references on Instagram for 1-3 minutes to take notes for their studies, output verdict "APPROVED" with requested duration (${requestedMinutes}m).
3. YOUTUBE STUDY RULE: If app is YouTube and operator wants to study, learn, or watch tutorials, output verdict "USE_SAFE_VIEWER" with message: "In our app we have dedicated YouTube access with zero algorithmic distractions. Use the internal Safe Study Portal instead."
4. PINTEREST ASSET RULE: If operator is downloading video/design assets for editing, output verdict "APPROVED" with a strict countdown warning.
5. PROCRASTINATION / CASUAL ENTERTAINMENT: If the reason is boredom, casual browsing, entertainment, memes, or weak excuses, output verdict "DENIED" with an uncompromising reality-check.

Respond ONLY with valid JSON in this exact structure:
{
  "verdict": "APPROVED" | "DENIED" | "USE_SAFE_VIEWER",
  "message": "1-2 sentences in Zeincy's signature intellectual, tough-love voice reflecting whether today's goal is met"
}`;

            let cohereRaw = '';
            if (typeof window !== 'undefined' && window.electronAPI?.cohereChat) {
                const res = await window.electronAPI.cohereChat(prompt, "You are ZEINCY. Evaluate intent strictly according to rules and reply with pure JSON.", apiKey);
                if (res.success && res.text) cohereRaw = res.text;
            }

            if (!cohereRaw) {
                const response = await fetch('https://api.cohere.com/v1/chat', {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${apiKey}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        message: prompt,
                        preamble: "You are ZEINCY. Respond ONLY with valid JSON.",
                        model: 'command-r-plus-08-2024',
                        temperature: 0.3
                    })
                });
                if (response.ok) {
                    const data = await response.json();
                    cohereRaw = data.text || data.response?.text || '';
                }
            }

            if (cohereRaw) {
                const jsonMatch = cohereRaw.match(/\{[\s\S]*\}/);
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
            console.warn('[Intent Evaluation] Cohere parsing fallback:', e);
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
 * Analyzes whole-day routines with multiple timestamps (e.g., "wake up at 5am, study Java at 6am, React at 7:30am")
 * and deconstructs them into clean, polished timeline targets using Cohere AI.
 */
export const parseScheduleBatchWithAI = async (
    userInput: string,
    referenceDate: Date = new Date()
): Promise<ParsedScheduleBatchResult> => {
    const apiKey = getCohereApiKey();
    const currentISO = referenceDate.toISOString();
    const currentLocal = referenceDate.toLocaleString();
    const currentHours = referenceDate.getHours().toString().padStart(2, '0');
    const currentMinutes = referenceDate.getMinutes().toString().padStart(2, '0');
    const currentTimeStr = `${currentHours}:${currentMinutes}`;
    const currentDateStr = referenceDate.toISOString().split('T')[0];

    const preamble = `You are ZEINCY's Precision Tactical Schedule & Routine Decomposer.
Current time context:
- Local Date: ${currentDateStr}
- Local Time: ${currentTimeStr} (${currentLocal})
- Current ISO: ${currentISO}

The user is speaking or typing a schedule or entire routine with one or multiple tasks.
EXAMPLES OF USER INPUT:
- "wake up at 5am, then study java at 6am, then dsa at 8:30am, react at 12:30pm, stock market at 5pm"
- "remind me to workout at 7:00 am and read book at 9 pm"

CRITICAL INSTRUCTIONS:
1. Strip all conversational filler ("afford to do", "just like", "that after", "to work on till", "i need to", "and all").
2. Give every task a CLEAN, PROFESSIONAL, POLISHED title (e.g. "Wake Up & Morning Routine", "Java Programming Session", "DSA Practice", "React Development Block", "Stock Market Research").
3. Determine accurate ISO targetDateTime for each item. If the time has already passed today by more than 10 minutes, set it for tomorrow (${currentDateStr} + 1 day).
4. Output STRICT JSON ONLY matching this format with NO markdown wrapping:
{
  "items": [
    {
      "title": "Clean Professional Name",
      "targetDateTime": "YYYY-MM-DDTHH:mm:00",
      "timeFormatted": "05:00 AM",
      "dateFormatted": "YYYY-MM-DD",
      "description": "Short objective summary",
      "category": "focus" | "work" | "study" | "habit" | "break" | "urgent",
      "durationMinutes": 45
    }
  ],
  "aiConfirmation": "High-conviction confirmation message from Zeincy confirming all armed alerts."
}`;

    // 1. Try Cohere AI first for intelligent parsing
    if (typeof window !== 'undefined' && window.electronAPI?.cohereChat && apiKey) {
        try {
            const res = await window.electronAPI.cohereChat(userInput, preamble, apiKey);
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
                                durationMinutes: item.durationMinutes || 45,
                                aiConfirmation: item.aiConfirmation || `Armed alert for ${item.timeFormatted}.`
                            })),
                            aiConfirmation: parsed.aiConfirmation || `Identified and armed ${parsed.items.length} schedule targets.`
                        };
                    }
                }
            }
        } catch (e) {
            console.warn('[parseScheduleBatchWithAI] Cohere parse error, falling back:', e);
        }
    }

    // 2. Intelligent local fallback if Cohere is offline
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
        durationMinutes: 45,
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
