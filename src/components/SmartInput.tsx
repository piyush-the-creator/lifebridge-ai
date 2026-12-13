import {
  useCallback,
  useId,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import type { ChangeEvent, FormEvent, Ref } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import { processImageFile, validateImageFile } from '../lib/image';
import type { ProcessedImage } from '../lib/image';
import { loadSampleFloodImage } from '../lib/sampleImage';
import { Button } from './Button';
import { TextInput } from './TextInput';

export interface SmartInputSubmission {
  text: string;
  location?: string;
  image?: ProcessedImage;
}

export interface SmartInputProps {
  onSubmit: (submission: SmartInputSubmission) => void;
  submitting: boolean;
  ref?: Ref<SmartInputHandle>;
}

/** Imperative handle so the home page demo button can preload this form. */
export interface SmartInputHandle {
  /**
   * Prefills the flood example text, attaches the labelled sample
   * image when it can be loaded, then scrolls to and focuses the
   * Analyze button so one more tap runs the analysis. A missing
   * sample image never blocks the text example.
   */
  loadFloodExample: () => Promise<void>;
}

function MicIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className="h-5 w-5"
    >
      <rect x="9" y="2" width="6" height="12" rx="3" />
      <path d="M5 10a7 7 0 0 0 14 0M12 19v3" />
    </svg>
  );
}

function PhotoIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className="h-5 w-5"
    >
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="9" cy="9" r="2" />
      <path d="m21 15-4.5-4.5L6 21" />
    </svg>
  );
}

function joinSpeech(base: string, chunk: string): string {
  const trimmedChunk = chunk.trim();
  if (!base.trim()) return trimmedChunk;
  return `${base.replace(/\s+$/, '')} ${trimmedChunk}`;
}

/**
 * Smart Input: free text, example scenarios, photo attach and voice
 * dictation. Validation errors are announced with role="alert".
 */
export function SmartInput({ onSubmit, submitting, ref }: SmartInputProps) {
  const { language, t } = useLanguage();
  const prefersReducedMotion = usePrefersReducedMotion();
  const [text, setText] = useState('');
  const [location, setLocation] = useState('');
  const [locating, setLocating] = useState(false);
  const [locationFeedback, setLocationFeedback] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);
  const [image, setImage] = useState<ProcessedImage | null>(null);
  const [sampleAttached, setSampleAttached] = useState(false);
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const submitRef = useRef<HTMLButtonElement>(null);
  const speechBaseRef = useRef('');
  const headingId = useId();
  const textareaId = useId();
  const hintId = useId();
  const errorId = useId();
  const fileInputId = useId();

  const handleSpeechResult = useCallback((chunk: string, isFinal: boolean) => {
    if (isFinal) {
      speechBaseRef.current = joinSpeech(speechBaseRef.current, chunk);
      setText(speechBaseRef.current);
    } else {
      setText(joinSpeech(speechBaseRef.current, chunk));
    }
    setError(null);
  }, []);
  const speech = useSpeechRecognition(handleSpeechResult);

  const toggleVoice = () => {
    if (speech.listening) {
      speech.stop();
      return;
    }
    speechBaseRef.current = text;
    speech.start(language === 'hi' ? 'hi-IN' : 'en-IN');
  };

  const applyExample = (exampleText: string) => {
    setText(exampleText);
    setError(null);
    textareaRef.current?.focus();
  };

  const loadFloodExample = useCallback(async () => {
    setText(t.demo.floodText);
    setError(null);
    setProcessingPhoto(true);
    try {
      setImage(await loadSampleFloodImage());
      setSampleAttached(true);
    } catch {
      // The sample file may be absent from a deploy. The prefilled
      // text example still works on its own, so fail silently here.
      setImage(null);
      setSampleAttached(false);
    } finally {
      setProcessingPhoto(false);
    }
    // Wait for the re-render that re-enables the Analyze button;
    // focusing a disabled button does nothing.
    window.setTimeout(() => {
      const submitButton = submitRef.current;
      if (!submitButton) return;
      submitButton.scrollIntoView?.({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'center',
      });
      submitButton.focus({ preventScroll: true });
    }, 0);
  }, [prefersReducedMotion, t.demo.floodText]);

  useImperativeHandle(ref, () => ({ loadFloodExample }), [loadFloodExample]);

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setLocationFeedback({
        kind: 'error',
        message: t.input.locationUnsupported,
      });
      return;
    }
    setLocating(true);
    setLocationFeedback(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        const accuracyText = Number.isFinite(accuracy)
          ? ` (${t.input.accuracyLabel} ${Math.round(accuracy)} m)`
          : '';
        setLocation(
          `${t.input.coordinatesLabel}: ${latitude.toFixed(6)}, ` +
            `${longitude.toFixed(6)}${accuracyText}`,
        );
        setLocating(false);
        setLocationFeedback({
          kind: 'success',
          message: t.input.locationFound,
        });
      },
      (geoError) => {
        setLocating(false);
        setLocationFeedback({
          kind: 'error',
          message:
            geoError.code === geoError.PERMISSION_DENIED
              ? t.input.locationDenied
              : t.input.locationUnavailable,
        });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const validation = validateImageFile(file);
    if (!validation.ok) {
      setError(
        validation.reason === 'type'
          ? t.input.validationImageType
          : t.input.validationImageSize,
      );
      return;
    }
    setProcessingPhoto(true);
    setError(null);
    try {
      setImage(await processImageFile(file));
      setSampleAttached(false);
    } catch {
      setError(t.input.validationImageFailed);
    } finally {
      setProcessingPhoto(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!text.trim() && !image) {
      setError(t.input.validationEmpty);
      textareaRef.current?.focus();
      return;
    }
    setError(null);
    const trimmedLocation = location.trim();
    onSubmit({
      text: text.trim(),
      ...(trimmedLocation ? { location: trimmedLocation } : {}),
      image: image ?? undefined,
    });
  };

  const examples = [
    t.input.examples.flood,
    t.input.examples.roadAccident,
    t.input.examples.missingChild,
    t.input.examples.medicalEmergency,
    t.input.examples.missingPerson,
    t.input.examples.foodShortage,
  ];

  return (
    <section aria-labelledby={headingId} className="print-hide">
      <h2 id={headingId} className="text-2xl font-semibold text-ink">
        {t.features.smartInput.title}
      </h2>
      <p className="mt-1 text-muted">{t.input.description}</p>

      <form onSubmit={handleSubmit} noValidate className="mt-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-ink">
            {t.input.examplesLabel}:
          </span>
          {examples.map((example) => (
            <Button
              key={example.label}
              variant="secondary"
              size="sm"
              onClick={() => applyExample(example.text)}
              disabled={submitting}
            >
              {example.label}
            </Button>
          ))}
        </div>

        <div className="mt-4 flex flex-col gap-1">
          <label htmlFor={textareaId} className="font-medium text-ink">
            {t.input.label}
          </label>
          <p id={hintId} className="text-sm text-muted">
            {t.input.hint}
          </p>
          <textarea
            ref={textareaRef}
            id={textareaId}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              if (error) setError(null);
            }}
            placeholder={t.input.placeholder}
            maxLength={4000}
            rows={6}
            aria-describedby={error ? `${hintId} ${errorId}` : hintId}
            aria-invalid={error ? true : undefined}
            className={
              'w-full rounded-md border bg-paper px-3 py-2 text-base text-ink ' +
              'placeholder:text-muted focus-visible:outline-none ' +
              'focus-visible:ring-2 focus-visible:ring-primary ' +
              'focus-visible:ring-offset-1 ' +
              (error ? 'border-danger' : 'border-line-strong')
            }
          />
          <p aria-hidden="true" className="self-end text-sm text-muted">
            {text.length}/4000
          </p>
        </div>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <TextInput
              label={t.input.locationLabel}
              hint={t.input.locationHint}
              placeholder={t.input.locationPlaceholder}
              value={location}
              maxLength={300}
              autoComplete="street-address"
              disabled={submitting || locating}
              onChange={(event) => {
                setLocation(event.target.value);
                setLocationFeedback(null);
              }}
            />
          </div>
          <Button
            variant="secondary"
            onClick={useMyLocation}
            disabled={submitting || locating}
          >
            {locating ? t.input.locating : t.input.useMyLocation}
          </Button>
        </div>
        {locationFeedback ? (
          <p
            role={locationFeedback.kind === 'error' ? 'alert' : 'status'}
            className={
              locationFeedback.kind === 'error'
                ? 'mt-2 font-medium text-danger'
                : 'mt-2 font-medium text-success'
            }
          >
            {locationFeedback.message}
          </p>
        ) : null}

        {image ? (
          <figure className="mt-2 flex items-start gap-4">
            <div>
              <img
                src={image.previewUrl}
                alt={
                  sampleAttached
                    ? t.demo.sampleImageAlt
                    : t.input.photoPreviewAlt
                }
                onError={() => {
                  // A missing sample file hides its preview; the
                  // prefilled text example still analyzes.
                  if (sampleAttached) {
                    setImage(null);
                    setSampleAttached(false);
                  }
                }}
                className="max-h-40 rounded-md border border-line object-contain"
              />
              {sampleAttached ? (
                <figcaption className="mt-1 text-sm font-medium text-muted">
                  {t.demo.sampleImageCaption}
                </figcaption>
              ) : null}
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setImage(null);
                setSampleAttached(false);
              }}
              disabled={submitting}
            >
              {t.input.removePhoto}
            </Button>
          </figure>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <label
            htmlFor={fileInputId}
            className={
              'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border ' +
              'border-line-strong bg-paper px-4 py-2 font-medium text-ink ' +
              'hover:bg-surface focus-within:ring-2 focus-within:ring-primary ' +
              'focus-within:ring-offset-2'
            }
          >
            <PhotoIcon />
            {processingPhoto ? t.input.photoProcessing : t.input.attachPhoto}
            <input
              id={fileInputId}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              disabled={submitting || processingPhoto}
              className="sr-only"
            />
          </label>

          {speech.supported ? (
            <Button
              variant="secondary"
              onClick={toggleVoice}
              aria-pressed={speech.listening}
              disabled={submitting}
            >
              <MicIcon />
              {speech.listening ? t.input.voiceStop : t.input.voiceStart}
            </Button>
          ) : null}

          <Button
            ref={submitRef}
            type="submit"
            size="lg"
            disabled={submitting || processingPhoto}
          >
            {submitting ? t.input.submitting : t.input.submit}
          </Button>
        </div>

        {speech.listening ? (
          <p role="status" className="mt-3 font-medium text-primary">
            {t.input.voiceListening}
          </p>
        ) : null}
        {speech.error && !speech.listening ? (
          <p role="alert" className="mt-3 font-medium text-danger">
            {t.input.voiceError}
          </p>
        ) : null}
        {error ? (
          <p id={errorId} role="alert" className="mt-3 font-medium text-danger">
            {error}
          </p>
        ) : null}
      </form>
    </section>
  );
}
