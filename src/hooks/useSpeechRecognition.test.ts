import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSpeechRecognition } from './useSpeechRecognition';

interface FakeResult {
  isFinal: boolean;
  length: number;
  [index: number]: { transcript: string };
}

interface FakeResultEvent {
  resultIndex: number;
  results: FakeResult[];
}

class FakeRecognition {
  static instances: FakeRecognition[] = [];
  static startShouldThrow = false;

  lang = '';
  interimResults = false;
  continuous = false;
  onresult: ((event: FakeResultEvent) => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  start = vi.fn(() => {
    if (FakeRecognition.startShouldThrow) {
      throw new Error('already started');
    }
  });
  stop = vi.fn();

  constructor() {
    FakeRecognition.instances.push(this);
  }

  emitResult(event: FakeResultEvent) {
    act(() => {
      this.onresult?.(event);
    });
  }

  emitError(error: string) {
    act(() => {
      this.onerror?.({ error });
    });
  }

  emitEnd() {
    act(() => {
      this.onend?.();
    });
  }
}

function result(transcript: string, isFinal: boolean): FakeResult {
  return { isFinal, length: 1, 0: { transcript } };
}

function clearSpeechGlobals() {
  const scope = window as unknown as Record<string, unknown>;
  delete scope.SpeechRecognition;
  delete scope.webkitSpeechRecognition;
}

describe('useSpeechRecognition', () => {
  beforeEach(() => {
    FakeRecognition.instances = [];
    FakeRecognition.startShouldThrow = false;
    clearSpeechGlobals();
  });

  afterEach(() => {
    clearSpeechGlobals();
    vi.restoreAllMocks();
  });

  it('reports unsupported and no-ops when no constructor exists', () => {
    const onResult = vi.fn();
    const { result: hook } = renderHook(() => useSpeechRecognition(onResult));

    expect(hook.current.supported).toBe(false);
    expect(hook.current.listening).toBe(false);
    expect(hook.current.error).toBeNull();

    act(() => {
      hook.current.start('en-IN');
    });
    act(() => {
      hook.current.stop();
    });

    expect(FakeRecognition.instances).toHaveLength(0);
    expect(hook.current.listening).toBe(false);
    expect(onResult).not.toHaveBeenCalled();
  });

  it('starts with the requested language and reports interim and final results', () => {
    vi.stubGlobal('SpeechRecognition', FakeRecognition);
    const onResult = vi.fn();
    const { result: hook } = renderHook(() => useSpeechRecognition(onResult));

    expect(hook.current.supported).toBe(true);

    act(() => {
      hook.current.start('hi-IN');
    });

    expect(FakeRecognition.instances).toHaveLength(1);
    const recognition = FakeRecognition.instances[0];
    expect(recognition.lang).toBe('hi-IN');
    expect(recognition.interimResults).toBe(true);
    expect(recognition.continuous).toBe(true);
    expect(recognition.start).toHaveBeenCalledTimes(1);
    expect(hook.current.listening).toBe(true);
    expect(hook.current.error).toBeNull();

    // A second start while already listening is ignored.
    act(() => {
      hook.current.start('en-IN');
    });
    expect(FakeRecognition.instances).toHaveLength(1);

    recognition.emitResult({
      resultIndex: 0,
      results: [result('paani badh', false)],
    });
    expect(onResult).toHaveBeenCalledWith('paani badh', false);

    recognition.emitResult({
      resultIndex: 0,
      results: [
        result('paani badh raha hai', true),
        result('', false),
        result('madad chahiye', false),
      ],
    });
    expect(onResult).toHaveBeenCalledWith('paani badh raha hai', true);
    expect(onResult).toHaveBeenCalledWith('madad chahiye', false);
    // The empty transcript is skipped.
    expect(onResult).toHaveBeenCalledTimes(3);
  });

  it('uses the webkit-prefixed constructor when the standard one is missing', () => {
    vi.stubGlobal('webkitSpeechRecognition', FakeRecognition);
    const { result: hook } = renderHook(() => useSpeechRecognition(vi.fn()));

    expect(hook.current.supported).toBe(true);
    act(() => {
      hook.current.start('en-IN');
    });
    expect(FakeRecognition.instances).toHaveLength(1);
    expect(FakeRecognition.instances[0].lang).toBe('en-IN');
    expect(hook.current.listening).toBe(true);
  });

  it('records recognition errors and stops listening', () => {
    vi.stubGlobal('SpeechRecognition', FakeRecognition);
    const { result: hook } = renderHook(() => useSpeechRecognition(vi.fn()));

    act(() => {
      hook.current.start('en-IN');
    });
    const recognition = FakeRecognition.instances[0];
    recognition.emitError('not-allowed');

    expect(hook.current.error).toBe('not-allowed');
    expect(hook.current.listening).toBe(false);
  });

  it('does not surface aborted errors', () => {
    vi.stubGlobal('SpeechRecognition', FakeRecognition);
    const { result: hook } = renderHook(() => useSpeechRecognition(vi.fn()));

    act(() => {
      hook.current.start('en-IN');
    });
    FakeRecognition.instances[0].emitError('aborted');

    expect(hook.current.error).toBeNull();
    expect(hook.current.listening).toBe(false);
  });

  it('stop delegates to the recognizer and onend allows a fresh start', () => {
    vi.stubGlobal('SpeechRecognition', FakeRecognition);
    const { result: hook } = renderHook(() => useSpeechRecognition(vi.fn()));

    act(() => {
      hook.current.start('en-IN');
    });
    const first = FakeRecognition.instances[0];

    act(() => {
      hook.current.stop();
    });
    expect(first.stop).toHaveBeenCalledTimes(1);

    first.emitEnd();
    expect(hook.current.listening).toBe(false);

    act(() => {
      hook.current.start('hi-IN');
    });
    expect(FakeRecognition.instances).toHaveLength(2);
    expect(FakeRecognition.instances[1].lang).toBe('hi-IN');
    expect(hook.current.listening).toBe(true);
    expect(hook.current.error).toBeNull();
  });

  it('clears a previous error on the next start', () => {
    vi.stubGlobal('SpeechRecognition', FakeRecognition);
    const { result: hook } = renderHook(() => useSpeechRecognition(vi.fn()));

    act(() => {
      hook.current.start('en-IN');
    });
    FakeRecognition.instances[0].emitError('network');
    expect(hook.current.error).toBe('network');
    FakeRecognition.instances[0].emitEnd();

    act(() => {
      hook.current.start('en-IN');
    });
    expect(hook.current.error).toBeNull();
    expect(hook.current.listening).toBe(true);
  });

  it('reports start-failed when the recognizer throws on start', () => {
    vi.stubGlobal('SpeechRecognition', FakeRecognition);
    FakeRecognition.startShouldThrow = true;
    const { result: hook } = renderHook(() => useSpeechRecognition(vi.fn()));

    act(() => {
      hook.current.start('en-IN');
    });

    expect(hook.current.listening).toBe(false);
    expect(hook.current.error).toBe('start-failed');

    // The failed recognizer is discarded, so a retry creates a new one.
    FakeRecognition.startShouldThrow = false;
    act(() => {
      hook.current.start('en-IN');
    });
    expect(FakeRecognition.instances).toHaveLength(2);
    expect(hook.current.listening).toBe(true);
    expect(hook.current.error).toBeNull();
  });

  it('always calls the latest onResult callback', () => {
    vi.stubGlobal('SpeechRecognition', FakeRecognition);
    const first = vi.fn();
    const second = vi.fn();
    const { result: hook, rerender } = renderHook(
      ({ callback }: { callback: (text: string, isFinal: boolean) => void }) =>
        useSpeechRecognition(callback),
      { initialProps: { callback: first } },
    );

    act(() => {
      hook.current.start('en-IN');
    });
    rerender({ callback: second });

    FakeRecognition.instances[0].emitResult({
      resultIndex: 0,
      results: [result('hello', true)],
    });
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith('hello', true);
  });

  it('stops the recognizer on unmount', () => {
    vi.stubGlobal('SpeechRecognition', FakeRecognition);
    const { result: hook, unmount } = renderHook(() =>
      useSpeechRecognition(vi.fn()),
    );

    act(() => {
      hook.current.start('en-IN');
    });
    unmount();

    expect(FakeRecognition.instances[0].stop).toHaveBeenCalledTimes(1);
  });
});
