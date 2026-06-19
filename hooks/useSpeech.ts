"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Text-to-speech via the browser Web Speech API. Free, on-device, no API key.
 * Works on iPad/Android tablets and desktop browsers.
 */
export function useSpeech() {
  const [supported, setSupported] = useState(false);
  const voiceRef = useRef<SpeechSynthesisVoice | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    setSupported(true);

    const pickVoice = () => {
      const voices = window.speechSynthesis.getVoices();
      if (!voices.length) return;
      // Prefer a warm English voice; fall back to the first English voice.
      const preferred =
        voices.find((v) => /samantha|karen|moira|female|google us english/i.test(v.name)) ||
        voices.find((v) => v.lang.startsWith("en")) ||
        voices[0];
      voiceRef.current = preferred ?? null;
    };
    pickVoice();
    window.speechSynthesis.onvoiceschanged = pickVoice;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, []);

  const speak = useCallback(
    (text: string) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window) || !text) return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      if (voiceRef.current) u.voice = voiceRef.current;
      u.rate = 0.95; // a touch slower for young listeners
      u.pitch = 1.12; // a touch higher / friendlier
      u.volume = 1;
      window.speechSynthesis.speak(u);
    },
    []
  );

  const stop = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  return { supported, speak, stop };
}
