from collections import deque
import os
import queue
import sys
import threading
import numpy as np
import pyaudio

os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")

# Ensure UTF-8 output when piped to Electron on Windows
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

SAMPLE_RATE = 16000
FRAME_MS = 30
FRAME_SAMPLES = int(SAMPLE_RATE * FRAME_MS / 1000)  # 480 samples
PRE_ROLL_FRAMES = 14  # 420ms pre-speech buffer so first words are never clipped
SILENCE_END_FRAMES = 22  # ~660ms of silence ends the utterance promptly
MAX_UTTERANCE_FRAMES = int(15000 / FRAME_MS)  # 15s hard cap per utterance


def emit(tag: str, message: str = "") -> None:
    line = f"{tag}:{message}" if message else tag
    print(line, flush=True)


def load_whisper_model():
    """Load lightweight local faster-whisper model (int8) for 2GB RAM compatibility."""
    try:
        from faster_whisper import WhisperModel

        model_name = os.environ.get("WHISPER_MODEL", "tiny.en")
        return WhisperModel(model_name, device="cpu", compute_type="int8", cpu_threads=2)
    except Exception as exc:
        print(f"[SpeechListener] faster-whisper load error: {exc}", file=sys.stderr, flush=True)
        return None


def transcribe_pcm_with_whisper(model, pcm_bytes: bytes, lang: str) -> str:
    samples = np.frombuffer(pcm_bytes, dtype=np.int16).astype(np.float32) / 32768.0
    if samples.size < int(SAMPLE_RATE * 0.2):  # Ignore < 200ms blips
        return ""

    language_code = (lang or "en-US").split("-")[0].lower()
    is_en_only = str(getattr(model, "model_size_or_path", "")).endswith(".en")
    segments, _ = model.transcribe(
        samples,
        language=None if is_en_only else language_code,
        beam_size=3,
        best_of=1,
        temperature=0.0,
        condition_on_previous_text=False,
        vad_filter=True,
        vad_parameters={"min_silence_duration_ms": 350, "speech_pad_ms": 250},
        initial_prompt="Zenith Focus, Zeincy AI, Pomodoro, timer, Java, coding, habits, tasks.",
    )
    text = " ".join(seg.text.strip() for seg in segments if seg.text and seg.text.strip())
    return text.strip()


def transcribe_pcm_with_google(pcm_bytes: bytes, lang: str) -> str:
    import speech_recognition as sr

    recognizer = sr.Recognizer()
    audio = sr.AudioData(pcm_bytes, SAMPLE_RATE, 2)
    return recognizer.recognize_google(audio, language=lang).strip()


def main() -> int:
    lang = os.environ.get("SPEECH_LANG", "en-US")
    stop_event = threading.Event()
    audio_queue: queue.Queue = queue.Queue()

    def watch_stdin() -> None:
        try:
            sys.stdin.readline()
        except Exception:
            pass
        stop_event.set()

    threading.Thread(target=watch_stdin, daemon=True).start()

    whisper_model_holder = {"model": None}

    def load_model_bg() -> None:
        whisper_model_holder["model"] = load_whisper_model()

    threading.Thread(target=load_model_bg, daemon=True).start()

    def transcribe_worker() -> None:
        while not stop_event.is_set() or not audio_queue.empty():
            try:
                pcm_bytes = audio_queue.get(timeout=0.2)
            except queue.Empty:
                continue

            if pcm_bytes is None:
                break

            try:
                model = whisper_model_holder["model"]
                if model is not None:
                    text = transcribe_pcm_with_whisper(model, pcm_bytes, lang)
                else:
                    text = transcribe_pcm_with_google(pcm_bytes, lang)

                if text:
                    emit("SPEECH", text)
            except Exception as exc:
                # Ignore Google UnknownValueError / transient empty audio
                if exc.__class__.__name__ != "UnknownValueError":
                    emit("ERROR", f"Transcription error: {exc}")
            finally:
                audio_queue.task_done()

    worker_thread = threading.Thread(target=transcribe_worker, daemon=True)
    worker_thread.start()

    pa = pyaudio.PyAudio()
    stream = None
    try:
        stream = pa.open(
            format=pyaudio.paInt16,
            channels=1,
            rate=SAMPLE_RATE,
            input=True,
            frames_per_buffer=FRAME_SAMPLES,
        )

        # Quick 0.4s ambient noise calibration
        calibration_rms = []
        for _ in range(13):
            if stop_event.is_set():
                break
            data = stream.read(FRAME_SAMPLES, exception_on_overflow=False)
            arr = np.frombuffer(data, dtype=np.int16).astype(np.float32)
            calibration_rms.append(float(np.sqrt(np.mean(arr * arr))))

        noise_floor = float(np.median(calibration_rms)) if calibration_rms else 150.0
        noise_floor = max(80.0, min(noise_floor, 2500.0))

        emit("READY")

        pre_roll: deque = deque(maxlen=PRE_ROLL_FRAMES)
        utterance_frames = []
        is_speaking = False
        speech_streak = 0
        silence_streak = 0

        while not stop_event.is_set():
            data = stream.read(FRAME_SAMPLES, exception_on_overflow=False)
            arr = np.frombuffer(data, dtype=np.int16).astype(np.float32)
            rms = float(np.sqrt(np.mean(arr * arr)))

            start_threshold = max(noise_floor * 2.4, noise_floor + 180.0, 260.0)
            continue_threshold = max(noise_floor * 1.6, noise_floor + 90.0, 180.0)

            if not is_speaking:
                pre_roll.append(data)
                if rms >= start_threshold:
                    speech_streak += 1
                    if speech_streak >= 2:
                        is_speaking = True
                        speech_streak = 0
                        silence_streak = 0
                        utterance_frames = list(pre_roll)
                        pre_roll.clear()
                else:
                    speech_streak = 0
                    # Slowly adapt noise floor while idle
                    noise_floor = max(80.0, min(2500.0, 0.95 * noise_floor + 0.05 * rms))
            else:
                utterance_frames.append(data)
                if rms < continue_threshold:
                    silence_streak += 1
                else:
                    silence_streak = 0

                if silence_streak >= SILENCE_END_FRAMES or len(utterance_frames) >= MAX_UTTERANCE_FRAMES:
                    # Trim trailing silence (keep ~240ms tail so last word isn't clipped)
                    trim = max(0, silence_streak - 8)
                    final_frames = utterance_frames[:-trim] if trim > 0 and trim < len(utterance_frames) else utterance_frames
                    pcm_bytes = b"".join(final_frames)

                    is_speaking = False
                    silence_streak = 0
                    utterance_frames = []

                    if pcm_bytes:
                        emit("INTERIM", "Processing...")
                        audio_queue.put(pcm_bytes)

    except Exception as exc:
        emit("ERROR", str(exc))
        stop_event.set()
        audio_queue.put(None)
        return 1
    finally:
        if stream is not None:
            try:
                stream.stop_stream()
                stream.close()
            except Exception:
                pass
        pa.terminate()

    stop_event.set()
    audio_queue.put(None)
    worker_thread.join(timeout=2.0)
    return 0


if __name__ == "__main__":
    sys.exit(main())
