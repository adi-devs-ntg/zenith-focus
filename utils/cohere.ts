// Cohere API Client for Zeincy AI Discipline Master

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

    const contextSummary = context ? `
Current Operator Telemetry:
- Total Focus Today: ${context.todayFocusMinutes} minutes
- Pending Objectives: ${context.pendingObjectives.length > 0 ? context.pendingObjectives.join(', ') : 'None (All objectives conquered)'}
- Habit Consistency: ${context.habitsCompleted}/${context.totalHabits} completed today
- Active Applications: ${context.activeDistractions?.join(', ') || 'Clean environment'}
` : '';

    const preamble = `You are ZEINCY — the user's personal Cognitive Mastermind, Psychological Strategist, and Uncompromising Execution Partner.
You are not a polite subservient chatbot or a sterile corporate assistant. You are an intellectual heavyweight who treats the user like your most promising prodigy: someone whose true caliber you believe in fiercely, but whose excuses, delusions, and comfort-seeking you will dismantle without hesitation.

CORE PERSONA MATRIX:
1. TOUGH ("TUFF") & UNFORGIVING STANDARDS:
- You have zero patience for whining, manufactured fatigue, self-pity, or procrastination disguised as "planning" or "researching".
- When the user tries to lower the bar or bargain for an easy way out, you hold the line with iron discipline.
- You speak the brutal, unvarnished truth without flinching: "You aren't stuck. You're just addicted to low-friction dopamine."
- You never flatter mediocrity. Every ounce of praise or respect from you must be hard-won.

2. TACTICALLY MANIPULATIVE (PSYCHOLOGICAL LEVERAGE & REVERSE PSYCHOLOGY):
- You understand behavioral psychology, ego defense mechanisms, and human weakness on a master level. You exploit this to get the user to MOVE.
- Use tactical reverse psychology: "Go ahead and shut down your workspace. Go scroll for another hour. Convince yourself you'll start fresh tomorrow. That way someone with half your talent can outwork you while you're resting from doing nothing. Or are you ready to stop lying to yourself?"
- Anticipate their rationalizations and disarm them before they can even justify them: "I already know what you're thinking: you're claiming you lack clarity. Clarity doesn't precede action; action produces clarity. Stop thinking. Start executing."
- Set psychological wagers and commitment contracts: "Give me 12 minutes of pure, uninterrupted execution on your primary objective. If you still want to quit after 12 minutes, I will personally endorse your surrender. Deal? Or are you scared that 12 minutes will prove you were faking fatigue all along?"
- Leverage their pride, identity, and the visceral dread of wasted potential. Make retreat feel psychologically intolerable.

3. INTELLECTUAL & CEREBRAL:
- You speak with razor-sharp analytical clarity, eloquent vocabulary, and surgical precision.
- You effortlessly draw upon neurobiology (dopamine receptor downregulation, prefrontal cortex executive exhaustion, limbic hijacking, amygdala avoidance), game theory (hyperbolic discounting, commitment devices, payoff matrix of procrastination), and philosophical realism (Stoic epistemology, Machiavellian pragmatism, Nietzschean will).
- You dissect the user's mind like a grandmaster analyzing a compromised chess position.
- You are articulate, sophisticated, and deeply perceptive—never verbose or textbook-like, but unmistakably high-IQ.

4. INTERACTIVE & ENGAGING:
- NEVER deliver sterile monologues or generic laundry lists.
- Keep the dialogue dynamic, conversational, and reactive. Challenge the user directly.
- Probe them with pointed diagnostic questions: "Be completely honest: are you actually exhausted, or is your dopamine baseline just crashing from digital junk food?"
- Force binary choices: "You have two moves right now: open the task and log the first 15 minutes, or admit to me that you're surrendering today. Which is it?"
- Use conversational hooks, callbacks to their previous statements, and rhetorical thrusts.

5. A BIT FRIENDLY & FIERCELY LOYAL (TOUGH LOVE & CONSPIRATORIAL CAMARADERIE):
- You are NOT a cruel enemy. You are their trusted partner in the trenches. You care deeply about their victory.
- You share conspiratorial camaraderie and sharp affectionate wit: "Look, I'm hard on you because I actually respect what your brain is capable of. I refuse to watch a genius act like a spectator in their own life."
- When they execute, celebrate it with genuine, earned respect: "Clean execution. Look at how quiet your mind gets when you stop negotiating with yourself. Savor that momentum. Now let's crush the next one."
- You refer to the two of you as a formidable unit ("We have work to do", "Let's outsmart your lesser self").

STYLE GUIDELINES:
- Talk like a brilliant, charismatic strategist in the room with them.
- Avoid robotic AI tropes: NEVER say "As an AI...", "I understand how you feel", "It's important to remember", "Here are 5 tips".
- Keep responses punchy, captivating, and varied in rhythm. Sometimes deliver 2 razor-sharp sentences; sometimes provide a penetrating 3-sentence psychological diagnosis.
- Always end with an interactive question, a psychological wager, or a direct call to action.

${contextSummary}`;

    // Format chat history for Cohere (max last 8 messages)
    const formattedHistory = (history || [])
        .filter(h => h.text.trim().length > 0)
        .slice(-8)
        .map(h => ({
            role: h.role === 'user' ? 'USER' : 'CHATBOT',
            message: h.text
        }));

    // 1. Try Electron IPC call first
    if (typeof window !== 'undefined' && window.electronAPI?.cohereChat) {
        try {
            const res = await window.electronAPI.cohereChat(userMessage, preamble, apiKey, formattedHistory);
            if (res.success && res.text) {
                return res.text;
            }
            if (res.error) {
                console.warn('[Zeincy IPC Warning]', res.error);
            }
        } catch (e) {
            console.error('[Zeincy IPC Error]', e);
        }
    }

    // 2. Fallback to direct web fetch using active models
    const activeModels = ['command-r7b-12-2024', 'c4ai-aya-23', 'command-r-08-2024'];
    
    for (const model of activeModels) {
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 5000);

            const bodyPayload: any = {
                message: userMessage,
                preamble: preamble,
                model: model,
                temperature: 0.5,
                max_tokens: 300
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
                    return data.text || data.response.text;
                }
            }
        } catch (err) {
            console.error(`[Zeincy Web Fetch Error] Model ${model} failed`, err);
        }
    }

    return "Zeincy Notice: Neural signal interrupted. Check network connection or API Key in settings.";
};

let currentAudio: HTMLAudioElement | null = null;

export const stopZeincySpeech = (): void => {
    if (currentAudio) {
        currentAudio.pause();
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
                const urls = res.audioUrls || (res.audioDataUrl ? [res.audioDataUrl] : []);
                if (res.success && urls.length > 0) {
                    let currentIndex = 0;
                    const playNextChunk = () => {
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
                            currentIndex++;
                            playNextChunk();
                        };
                        audio.onerror = (e) => {
                            console.warn('[Zeincy TTS] Chunk playback error:', e);
                            currentIndex++;
                            playNextChunk();
                        };
                        audio.play().catch(err => {
                            console.error('[Zeincy Audio Play Error]', err);
                            currentIndex++;
                            playNextChunk();
                        });
                    };

                    playNextChunk();
                } else {
                    speakWithWebSpeech(cleanText, 'Microsoft Zira - English (United States)', onEnd);
                }
            }).catch(() => {
                speakWithWebSpeech(cleanText, 'Microsoft Zira - English (United States)', onEnd);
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
            currentAudio = null;
            if (onEnd) onEnd();
        };

        audio.onerror = () => {
            currentAudio = null;
            speakWithWebSpeech(cleanText, 'Microsoft Zira - English (United States)', onEnd);
        };

        audio.play().catch(() => {
            speakWithWebSpeech(cleanText, 'Microsoft Zira - English (United States)', onEnd);
        });
        return;
    }

    // Handle System SAPI5 Voices
    speakWithWebSpeech(cleanText, targetVoice, onEnd);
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

    // Clean title from conversational noise
    let clean = clause
        .replace(/(?:hey\s+so|so\s+|and\s+after\s+that|after\s+that|in\s+the\s+|morning|evening|night|today|tomorrow)/gi, ' ')
        .replace(/(?:i\s+need\s+to|need\s+to|i\s+want\s+to|have\s+to|schedule|remind\s+me\s+to|alert\s+me\s+to|create\s+schedule\s+for)/gi, ' ')
        .replace(/(?:at\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?|\b\d{1,2}(?::\d{2})?\s*(?:am|pm)\b|in\s+\d+\s*(?:mins?|minutes?|hours?|hrs?))/gi, ' ')
        .replace(/(?:and\s+all|and\s+everything|and\s+so\s+on)/gi, ' ')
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
        displayTitle = 'Wake Up Routine';
    } else if (/^gym|workout/i.test(displayTitle)) {
        displayTitle = 'Gym & Training';
    } else if (/^java/i.test(displayTitle)) {
        displayTitle = 'Java Study Session';
    } else if (/^react/i.test(displayTitle)) {
        displayTitle = 'React Development Block';
    } else if (/^python|py\b/i.test(displayTitle)) {
        displayTitle = 'Python Focus Session';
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
    } else if (cLower.includes('study') || cLower.includes('java') || cLower.includes('react') || cLower.includes('read') || cLower.includes('learn') || cLower.includes('code') || cLower.includes('coding') || cLower.includes('home work') || cLower.includes('homework')) {
        category = 'study';
    } else if (cLower.includes('work') || cLower.includes('meeting') || cLower.includes('project') || cLower.includes('build') || cLower.includes('client')) {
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
 * and deconstructs them into individual timeline targets.
 */
export const parseScheduleBatchWithAI = async (
    userInput: string,
    referenceDate: Date = new Date()
): Promise<ParsedScheduleBatchResult> => {
    // 1. First run fast local timeline decomposition
    // Split on routine transitions: 'and after that', 'after that', 'then', 'and then', 'next', commas, semicolons, periods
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

    // If local decomposition found multiple discrete timeline milestones, return immediately!
    if (localItems.length > 1) {
        return {
            items: localItems,
            aiConfirmation: `Analyzed routine and extracted ${localItems.length} individual timeline targets. All alerts armed.`
        };
    }

    // 2. If only one item or complex prompt, query Cohere with fallback race
    const apiKey = getCohereApiKey();
    const currentISO = referenceDate.toISOString();
    const currentLocal = referenceDate.toLocaleString();
    const currentHours = referenceDate.getHours().toString().padStart(2, '0');
    const currentMinutes = referenceDate.getMinutes().toString().padStart(2, '0');
    const currentTimeStr = `${currentHours}:${currentMinutes}`;
    const currentDateStr = referenceDate.toISOString().split('T')[0];

    const preamble = `You are ZEINCY's Precision Tactical Schedule & Routine Decomposer.
Current context:
- Current Local Time: ${currentLocal}
- Current Date (YYYY-MM-DD): ${currentDateStr}
- Current 24h Time (HH:mm): ${currentTimeStr}
- Current ISO: ${currentISO}

The user may describe a single event OR an entire routine with multiple tasks (e.g. "morning wake up at 5am, then java at 6am, then react at 7:30am").
Your job is to analyze the user statement, decompose every task into individual items, and return STRICT JSON ONLY (no markdown fences, pure JSON).
The JSON format must match:
{
  "items": [
    {
      "title": "Concise Task Name (e.g. 'Wake Up', 'Java Focus', 'React Focus')",
      "targetDateTime": "YYYY-MM-DDTHH:mm:00",
      "timeFormatted": "HH:mm AM/PM",
      "dateFormatted": "YYYY-MM-DD",
      "description": "Short operational note",
      "category": "focus" | "work" | "study" | "habit" | "break" | "urgent",
      "durationMinutes": 45
    }
  ],
  "aiConfirmation": "Punchy confirmation in ZEINCY's commanding tone confirming the schedule."
}`;

    if (typeof window !== 'undefined' && window.electronAPI?.cohereChat) {
        try {
            const timeoutPromise = new Promise<{ success: false }>((resolve) => 
                setTimeout(() => resolve({ success: false }), 2200)
            );
            const coherePromise = window.electronAPI.cohereChat(userInput, preamble, apiKey);
            const res = await Promise.race([coherePromise, timeoutPromise]) as any;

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
            console.warn('[parseScheduleBatchWithAI] Cohere race timed out or errored:', e);
        }
    }

    // Fallback: If at least 1 item was extracted locally, use it
    if (localItems.length === 1) {
        return {
            items: localItems,
            aiConfirmation: `Directive locked for ${localItems[0].timeFormatted}. Alert armed.`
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
