// Lightweight MediaRecorder + AnalyserNode voice recorder with VAD auto-stop for Gemini STT.
// Avoids deprecated ScriptProcessorNode, which segfaults Electron 28's renderer on Windows.

const SPEECH_RMS_THRESHOLD_MIN = 0.010;
const SPEECH_RMS_THRESHOLD_MAX = 0.06;
const CALIBRATION_TICKS = 4; // ~300ms ambient noise calibration
const MIN_SPEECH_TICKS = 3; // ~225ms of real voice
const MIN_CLIP_BYTES = 700;
const METER_INTERVAL_MS = 75;
const MAX_RECORDING_MS = 22000;

export interface RecordedAudioClip {
    audioBase64: string;
    mimeType: string;
    durationMs: number;
}

export interface MicRecorderOptions {
    silenceAutoStopMs?: number;
    noSpeechTimeoutMs?: number;
    maxRecordingMs?: number;
    onAutoStop?: (clip: RecordedAudioClip | null) => void;
    onSpeechStart?: () => void;
    onLevel?: (level: number) => void;
    onError?: (err: Error) => void;
}

export interface ActiveMicRecorder {
    stop: () => Promise<RecordedAudioClip | null>;
}

const pickMimeType = (): string => {
    if (typeof MediaRecorder === 'undefined') return '';
    const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'];
    return candidates.find(type => MediaRecorder.isTypeSupported?.(type)) || '';
};

const blobToBase64 = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            const result = typeof reader.result === 'string' ? reader.result : '';
            const commaIdx = result.indexOf(',');
            resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
        };
        reader.onerror = () => reject(reader.error || new Error('Failed to encode audio clip.'));
        reader.readAsDataURL(blob);
    });

export const startGeminiMicRecorder = async (
    options: MicRecorderOptions = {}
): Promise<ActiveMicRecorder> => {
    const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            channelCount: 1
        }
    });

    const selectedMime = pickMimeType();
    let mediaRecorder: MediaRecorder;
    let audioCtx: AudioContext | null = null;
    let analyser: AnalyserNode | null = null;
    let source: MediaStreamAudioSourceNode | null = null;

    const cleanupMedia = () => {
        try { source?.disconnect(); } catch { /* ignore */ }
        stream.getTracks().forEach(track => {
            try { track.stop(); } catch { /* ignore */ }
        });
        if (audioCtx && audioCtx.state !== 'closed') {
            audioCtx.close().catch(() => {});
        }
        source = null;
        analyser = null;
        audioCtx = null;
    };

    try {
        mediaRecorder = selectedMime
            ? new MediaRecorder(stream, { mimeType: selectedMime, audioBitsPerSecond: 24000 })
            : new MediaRecorder(stream, { audioBitsPerSecond: 24000 });

        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
            audioCtx = new AudioCtx();
            if (audioCtx.state === 'suspended') {
                await audioCtx.resume().catch(() => {});
            }
            source = audioCtx.createMediaStreamSource(stream);
            analyser = audioCtx.createAnalyser();
            analyser.fftSize = 256;
            source.connect(analyser);
        }
    } catch (err) {
        cleanupMedia();
        throw err;
    }

    const chunks: Blob[] = [];
    const startedAt = Date.now();
    const ambientSamples: number[] = [];
    let speechThreshold = SPEECH_RMS_THRESHOLD_MIN;
    let speechTicks = 0;
    let lastSpeechAt = startedAt;
    let lastLevelValue = 0;
    let stopped = false;
    let autoTriggered = false;
    let meterTimer: ReturnType<typeof setInterval> | null = null;

    mediaRecorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
            chunks.push(event.data);
        }
    };

    const stopPromise = new Promise<void>(resolve => {
        mediaRecorder.onstop = () => resolve();
    });

    const finalize = async (): Promise<RecordedAudioClip | null> => {
        if (stopped) return null;
        stopped = true;

        if (meterTimer) {
            clearInterval(meterTimer);
            meterTimer = null;
        }

        if (mediaRecorder.state !== 'inactive') {
            try {
                mediaRecorder.stop();
                await stopPromise;
            } catch {
                // Ignore stop error and proceed with cleanup
            }
        }

        cleanupMedia();

        // Skip silent or ambient-only clips so zero Gemini audio tokens are wasted
        if (speechTicks < MIN_SPEECH_TICKS || chunks.length === 0) {
            return null;
        }

        const rawMime = (mediaRecorder.mimeType || selectedMime || 'audio/webm').split(';')[0];
        const blob = new Blob(chunks, { type: mediaRecorder.mimeType || rawMime });
        if (blob.size < MIN_CLIP_BYTES) {
            return null;
        }

        const audioBase64 = await blobToBase64(blob);
        return {
            audioBase64,
            mimeType: rawMime,
            durationMs: Math.max(0, Date.now() - startedAt)
        };
    };

    const timeDomain = analyser ? new Float32Array(analyser.fftSize) : null;

    meterTimer = setInterval(() => {
        if (stopped) return;

        let rms = 0;
        if (analyser && timeDomain) {
            analyser.getFloatTimeDomainData(timeDomain);
            let sumSq = 0;
            for (let i = 0; i < timeDomain.length; i++) {
                sumSq += timeDomain[i] * timeDomain[i];
            }
            rms = Math.sqrt(sumSq / timeDomain.length);
        }

        if (options.onLevel) {
            const normalized = Math.min(1, rms * 14);
            if (Math.abs(normalized - lastLevelValue) > 0.03) {
                lastLevelValue = normalized;
                options.onLevel(normalized);
            }
        }

        const now = Date.now();
        if (ambientSamples.length < CALIBRATION_TICKS) {
            ambientSamples.push(rms);
            if (ambientSamples.length === CALIBRATION_TICKS) {
                const sorted = [...ambientSamples].sort((a, b) => a - b);
                const ambientFloor = sorted[Math.floor(sorted.length / 2)] || 0;
                speechThreshold = Math.max(
                    SPEECH_RMS_THRESHOLD_MIN,
                    Math.min(SPEECH_RMS_THRESHOLD_MAX, ambientFloor * 2.5)
                );
            }
            return;
        }

        if (rms >= speechThreshold) {
            if (speechTicks === 0) {
                options.onSpeechStart?.();
            }
            speechTicks++;
            lastSpeechAt = now;
        }

        const hitSilenceCutoff =
            typeof options.silenceAutoStopMs === 'number' &&
            options.silenceAutoStopMs > 0 &&
            speechTicks >= MIN_SPEECH_TICKS &&
            now - lastSpeechAt >= options.silenceAutoStopMs;
        const hitNoSpeechTimeout =
            typeof options.noSpeechTimeoutMs === 'number' &&
            options.noSpeechTimeoutMs > 0 &&
            speechTicks < MIN_SPEECH_TICKS &&
            now - startedAt >= options.noSpeechTimeoutMs;
        const hitMaxDuration = now - startedAt >= (options.maxRecordingMs || MAX_RECORDING_MS);

        if ((hitSilenceCutoff || hitNoSpeechTimeout || hitMaxDuration) && !autoTriggered) {
            autoTriggered = true;
            finalize()
                .then(clip => options.onAutoStop?.(clip))
                .catch(err => options.onError?.(err instanceof Error ? err : new Error(String(err))));
        }
    }, METER_INTERVAL_MS);

    mediaRecorder.start(250);

    return { stop: finalize };
};
