import { useEffect, useRef } from 'react';
import { isZeincyVoiceEnabled, speakZeincy } from '../utils/gemini';

/**
 * Speaks `text` once each time `active` is true and `speechKey` changes.
 * Respects the user's global Zeincy voice toggle (`zenith_zeincy_voice_enabled`).
 * When `onComplete` is provided, it fires once after speech finishes (or after
 * a short readable pause when voice is muted / text is empty).
 */
export const usePopupSpeech = (
  text: string | null | undefined,
  active: boolean = true,
  speechKey?: string,
  onComplete?: () => void
) => {
  const lastSpokenRef = useRef<string>('');
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    if (!active) {
      lastSpokenRef.current = '';
      return;
    }
    const clean = (text || '').trim();
    const key = `${speechKey || ''}|${clean}`;
    if (lastSpokenRef.current === key) return;

    let cancelled = false;
    let settled = false;
    let fallbackTimer: ReturnType<typeof setTimeout> | null = null;

    const finishOnce = () => {
      if (cancelled || settled) return;
      settled = true;
      onCompleteRef.current?.();
    };

    if (!clean || !isZeincyVoiceEnabled()) {
      if (clean) {
        console.warn('[PopupSpeech] Skipped speech because zenith_zeincy_voice_enabled is false.');
      }
      lastSpokenRef.current = key;
      if (onCompleteRef.current) {
        fallbackTimer = setTimeout(finishOnce, 2800);
      }
      return () => {
        cancelled = true;
        if (fallbackTimer) clearTimeout(fallbackTimer);
      };
    }

    lastSpokenRef.current = key;
    speakZeincy(clean, undefined, finishOnce);

    return () => {
      cancelled = true;
      if (fallbackTimer) clearTimeout(fallbackTimer);
    };
  }, [active, text, speechKey]);
};
