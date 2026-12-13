import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Minimal structural types for the Web Speech API, which TypeScript's
 * DOM lib does not ship. Only the surface this hook uses is declared.
 */
interface SpeechAlternativeLike {
  transcript: string;
}

interface SpeechResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechAlternativeLike;
}

interface SpeechResultListLike {
  length: number;
  [index: number]: SpeechResultLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: SpeechResultListLike;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getRecognitionConstructor(): SpeechRecognitionConstructor | undefined {
  const scope = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
}

export type DictationLanguage = 'hi-IN' | 'en-IN';

export interface UseSpeechRecognition {
  supported: boolean;
  listening: boolean;
  /** Error code from the recognizer (e.g. 'not-allowed'), or null. */
  error: string | null;
  start: (lang: DictationLanguage) => void;
  stop: () => void;
}

/**
 * Voice dictation via the Web Speech API. Each recognition result is
 * reported through onResult; interim results have isFinal=false so the
 * caller can preview them and replace them as speech continues.
 */
export function useSpeechRecognition(
  onResult: (text: string, isFinal: boolean) => void,
): UseSpeechRecognition {
  const [supported] = useState(() => getRecognitionConstructor() !== undefined);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const onResultRef = useRef(onResult);

  useEffect(() => {
    onResultRef.current = onResult;
  }, [onResult]);

  const stop = useCallback(() => {
    recognitionRef.current?.stop();
  }, []);

  const start = useCallback((lang: DictationLanguage) => {
    const Constructor = getRecognitionConstructor();
    if (!Constructor || recognitionRef.current) return;

    const recognition = new Constructor();
    recognition.lang = lang;
    recognition.interimResults = true;
    recognition.continuous = true;

    recognition.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const transcript = result[0]?.transcript ?? '';
        if (transcript) {
          onResultRef.current(transcript, result.isFinal);
        }
      }
    };
    recognition.onerror = (event) => {
      if (event.error !== 'aborted') {
        setError(event.error);
      }
      setListening(false);
    };
    recognition.onend = () => {
      recognitionRef.current = null;
      setListening(false);
    };

    recognitionRef.current = recognition;
    setError(null);
    try {
      recognition.start();
      setListening(true);
    } catch {
      recognitionRef.current = null;
      setListening(false);
      setError('start-failed');
    }
  }, []);

  useEffect(
    () => () => {
      recognitionRef.current?.stop();
      recognitionRef.current = null;
    },
    [],
  );

  return { supported, listening, error, start, stop };
}
