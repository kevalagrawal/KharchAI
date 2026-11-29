import { useCallback, useEffect, useRef, useState } from 'react';

const getRecognition = () => (typeof window === 'undefined' ? null : window.SpeechRecognition || window.webkitSpeechRecognition || null);

const ERROR_MESSAGES = {
  'not-allowed': 'Microphone access was blocked. Allow it in your browser settings to use voice input.',
  'service-not-allowed': 'Voice input is not allowed in this browser.',
  'no-speech': "Didn't catch that. Tap the mic and try again.",
  'audio-capture': 'No microphone was found.',
  network: 'Voice recognition needs an internet connection.',
};

/**
 * Browser speech-to-text (Web Speech API). Calls onFinal(text) with the
 * final transcript; `interim` holds live partial text while speaking.
 */
export function useSpeechRecognition({ lang = 'en-IN', onFinal } = {}) {
  const supported = Boolean(getRecognition());
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState('');
  const recRef = useRef(null);
  const onFinalRef = useRef(onFinal);

  useEffect(() => {
    onFinalRef.current = onFinal;
  });

  useEffect(() => () => recRef.current?.abort?.(), []);

  const start = useCallback(() => {
    const Recognition = getRecognition();
    if (!Recognition) return;
    recRef.current?.abort?.();
    const rec = new Recognition();
    rec.lang = lang;
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;

    let finalText = '';
    rec.onresult = (event) => {
      let partial = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const res = event.results[i];
        if (res.isFinal) finalText += res[0].transcript;
        else partial += res[0].transcript;
      }
      setInterim((finalText + partial).trim());
    };
    rec.onerror = (event) => {
      if (event.error !== 'aborted') setError(ERROR_MESSAGES[event.error] ?? 'Voice input failed. Please try again.');
    };
    rec.onend = () => {
      setListening(false);
      setInterim('');
      const text = finalText.trim();
      if (text) onFinalRef.current?.(text);
    };

    setError('');
    setInterim('');
    setListening(true);
    recRef.current = rec;
    try {
      rec.start();
    } catch {
      setListening(false);
      setError('Could not start voice input. Please try again.');
    }
  }, [lang]);

  const stop = useCallback(() => recRef.current?.stop?.(), []);

  return { supported, listening, interim, error, start, stop, clearError: () => setError('') };
}
