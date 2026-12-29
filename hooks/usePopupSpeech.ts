import { useEffect, useRef } from 'react';
import { speakZeincy } from '../utils/gemini';

/**
 * Speaks `text` once each time `active` is true and `speechKey` changes.
 * Respects the user's global Zeincy voice toggle (`zenith_zeincy_voice_enabled`).
 */
export const usePopupSpeech = (
  text: string | null | undefined,
  active: boolean = true,
  speechKey?: string
) => {
  const lastSpokenRef = useRef<string>('');

  useEffect(() => {
    if (!active) {
      lastSpokenRef.current = '';
      return;
    }
    const clean = (text || '').trim();
    if (!clean) return;

    const key = `${speechKey || ''}|${clean}`;
    if (lastSpokenRef.current === key) return;
    if (typeof localStorage !== 'undefined' && localStorage.getItem('zenith_zeincy_voice_enabled') === 'false') {
      console.warn('[PopupSpeech] Skipped speech because zenith_zeincy_voice_enabled is false.');
      return;
    }

    lastSpokenRef.current = key;
    speakZeincy(clean);
  }, [active, text, speechKey]);
};
