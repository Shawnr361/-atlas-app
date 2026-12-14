import { useRef, useState, useCallback, useEffect } from 'react';

const SR_CLASS = typeof window !== 'undefined'
  ? (window.SpeechRecognition || window.webkitSpeechRecognition)
  : null;

const SILENCE_TIMEOUT = 2500;

/**
 * ATLAS Voice Recognition — Single tap, single listen, no auto-restart.
 *
 * The user taps the mic button to start listening. ATLAS captures one
 * statement and processes it. She does NOT auto-restart or re-listen.
 * The browser may auto-stop (especially on mobile) — when that happens,
 * whatever was captured is submitted immediately.
 *
 * Anti-echo: while ATLAS is speaking (TTS), listening is paused and
 * cannot start (isSpeakingRef guard).
 */
export function useVoiceRecognition(onFinalTranscript) {
  const recognitionRef = useRef(null);
  const finalTranscriptRef = useRef('');
  const silenceTimerRef = useRef(null);
  const [status, setStatus] = useState('idle');
  // What has been heard so far, updated live while you speak.
  const [interimText, setInterimText] = useState('');
  const supported = !!SR_CLASS;
  const submittedRef = useRef(false);
  const isSpeakingRef = useRef(false);
  const onFinalRef = useRef(onFinalTranscript);
  onFinalRef.current = onFinalTranscript;

  const teardownRecognition = useCallback((recognition) => {
    if (!recognition) return;
    recognition.onresult = null;
    recognition.onend = null;
    recognition.onerror = null;
    try { recognition.abort(); } catch (_) {}
  }, []);

  const stopAndSubmit = useCallback(() => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    if (recognitionRef.current) {
      teardownRecognition(recognitionRef.current);
      recognitionRef.current = null;
    }
    clearTimeout(silenceTimerRef.current);
    setStatus('processing');
    const transcript = finalTranscriptRef.current.trim();
    finalTranscriptRef.current = '';
    setInterimText('');
    if (transcript) {
      // Dictation puts the words in the text box instead of sending, so stop here.
      if (onFinalRef.current(transcript) === 'dictated') setStatus('idle');
    } else {
      setStatus('idle');
    }
  }, [teardownRecognition]);

  const startListening = useCallback(() => {
    if (recognitionRef.current) {
      teardownRecognition(recognitionRef.current);
      recognitionRef.current = null;
    }
    clearTimeout(silenceTimerRef.current);
    finalTranscriptRef.current = '';
    setInterimText('');
    submittedRef.current = false;
    if (!SR_CLASS) return;
    if (isSpeakingRef.current) return;

    const recognition = new SR_CLASS();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onresult = (event) => {
      // Phones often repeat the whole sentence in each new result, while desktop
      // browsers send separate pieces. Join the pieces and drop the repeats, so the
      // text reads once and nothing said earlier is lost.
      let acc = '';
      for (let i = 0; i < event.results.length; i++) {
        const t = (event.results[i][0]?.transcript || '').trim();
        if (!t) continue;
        const lowAcc = acc.toLowerCase();
        const lowT = t.toLowerCase();
        if (!acc || lowT.startsWith(lowAcc)) acc = t;
        else if (lowAcc.includes(lowT)) continue;
        else acc = `${acc} ${t}`;
      }
      finalTranscriptRef.current = acc;
      setInterimText(acc);
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = setTimeout(stopAndSubmit, SILENCE_TIMEOUT);
    };

    recognition.onerror = (e) => {
      if (e.error !== 'no-speech' && e.error !== 'aborted') {
        stopAndSubmit();
      }
    };

    recognition.onend = () => {
      // Browser stopped (common on mobile). Do NOT auto-restart.
      // The user tapped once — ATLAS listens once, then processes.
      // No re-listening, no echo loop.
      if (!submittedRef.current) {
        stopAndSubmit();
      }
    };

    recognitionRef.current = recognition;
    setStatus('listening');
    try {
      recognition.start();
    } catch (e) {
      recognitionRef.current = null;
      setStatus('idle');
    }
  }, [stopAndSubmit, teardownRecognition]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      teardownRecognition(recognitionRef.current);
      recognitionRef.current = null;
    }
    clearTimeout(silenceTimerRef.current);
    finalTranscriptRef.current = '';
    setInterimText('');
    submittedRef.current = true;
    setStatus('idle');
  }, [teardownRecognition]);

  const toggleListening = useCallback(() => {
    if (status === 'listening') {
      stopListening();
    } else {
      startListening();
    }
  }, [status, startListening, stopListening]);

  // === Called when ATLAS starts speaking (TTS) — pauses listening ===
  const pauseForSpeaking = useCallback(() => {
    isSpeakingRef.current = true;
    if (recognitionRef.current) {
      teardownRecognition(recognitionRef.current);
      recognitionRef.current = null;
    }
    clearTimeout(silenceTimerRef.current);
  }, [teardownRecognition]);

  // === Called when ATLAS finishes speaking — does NOT auto-resume.
  // The user must tap the mic button again to speak. ===
  const resumeAfterSpeaking = useCallback(() => {
    isSpeakingRef.current = false;
  }, []);

  // === Cleanup on unmount ===
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        teardownRecognition(recognitionRef.current);
        recognitionRef.current = null;
      }
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    };
  }, [teardownRecognition]);

  return {
    startListening,
    stopListening,
    toggleListening,
    finishListening: stopAndSubmit,
    interimText,
    status,
    supported,
    pauseForSpeaking,
    resumeAfterSpeaking,
  };
}