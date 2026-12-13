import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../i18n/LanguageContext';
import { SmartInput } from './SmartInput';
import type { SmartInputHandle } from './SmartInput';

const { processImageFileMock } = vi.hoisted(() => ({
  processImageFileMock: vi.fn(),
}));

vi.mock('../lib/image', async (importOriginal) => {
  const original = (await importOriginal()) as Record<string, unknown>;
  return { ...original, processImageFile: processImageFileMock };
});

interface FakeResult {
  isFinal: boolean;
  length: number;
  [index: number]: { transcript: string };
}

class FakeRecognition {
  static instances: FakeRecognition[] = [];

  lang = '';
  interimResults = false;
  continuous = false;
  onresult:
    ((event: { resultIndex: number; results: FakeResult[] }) => void) | null =
    null;
  onerror: ((event: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn(() => {
    this.onend?.();
  });

  constructor() {
    FakeRecognition.instances.push(this);
  }

  emit(transcript: string, isFinal: boolean) {
    act(() => {
      this.onresult?.({
        resultIndex: 0,
        results: [{ isFinal, length: 1, 0: { transcript } }],
      });
    });
  }
}

const processedImage = {
  mimeType: 'image/jpeg' as const,
  dataBase64: 'anBlZy1ieXRlcw==',
  previewUrl: 'data:image/jpeg;base64,anBlZy1ieXRlcw==',
};

function renderSmartInput(onSubmit = vi.fn(), submitting = false) {
  render(
    <LanguageProvider>
      <SmartInput onSubmit={onSubmit} submitting={submitting} />
    </LanguageProvider>,
  );
  return onSubmit;
}

function renderSmartInputWithRef(onSubmit = vi.fn()) {
  const ref = createRef<SmartInputHandle>();
  render(
    <LanguageProvider>
      <SmartInput ref={ref} onSubmit={onSubmit} submitting={false} />
    </LanguageProvider>,
  );
  return { ref, onSubmit };
}

function stubSampleFetch(response: Partial<Response> | Error) {
  const fetchMock = vi.fn(async (url: string) => {
    expect(url).toBe('/sample-flood.webp');
    if (response instanceof Error) throw response;
    return response as Response;
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function sampleOkResponse(): Partial<Response> {
  return {
    ok: true,
    status: 200,
    blob: async () => new Blob(['jpeg-bytes'], { type: 'image/jpeg' }),
  };
}

function stubGeolocation(
  implementation: Geolocation['getCurrentPosition'] | undefined,
) {
  Object.defineProperty(window.navigator, 'geolocation', {
    value: implementation ? { getCurrentPosition: implementation } : undefined,
    configurable: true,
  });
}

describe('SmartInput', () => {
  beforeEach(() => {
    window.localStorage.clear();
    processImageFileMock.mockReset();
    FakeRecognition.instances = [];
    // jsdom has no Web Speech API; make the absence explicit so the
    // voice button deterministically stays hidden.
    const scope = window as unknown as Record<string, unknown>;
    delete scope.SpeechRecognition;
    delete scope.webkitSpeechRecognition;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(window.navigator, 'geolocation');
  });

  it('renders labelled controls and hides voice input when unsupported', () => {
    renderSmartInput();
    expect(
      screen.getByRole('heading', { name: 'Smart Input', level: 2 }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Describe the problem')).toBeInTheDocument();
    expect(screen.getByLabelText('Attach a photo')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Analyze and get action plan' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Speak instead of typing' }),
    ).not.toBeInTheDocument();
  });

  it('prefills the textarea from an example chip', async () => {
    renderSmartInput();
    await userEvent.click(
      screen.getByRole('button', { name: 'Village flood' }),
    );
    const textarea = screen.getByLabelText(
      'Describe the problem',
    ) as HTMLTextAreaElement;
    expect(textarea.value).toContain('Flood water has entered our village');
  });

  it('shows a validation error and does not submit when empty', async () => {
    const onSubmit = renderSmartInput();
    await userEvent.click(
      screen.getByRole('button', { name: 'Analyze and get action plan' }),
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Describe the problem in text, or attach a photo, before analyzing.',
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits the trimmed text', async () => {
    const onSubmit = renderSmartInput();
    await userEvent.type(
      screen.getByLabelText('Describe the problem'),
      '  Fire in the market  ',
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Analyze and get action plan' }),
    );
    expect(onSubmit).toHaveBeenCalledWith({
      text: 'Fire in the market',
      image: undefined,
    });
  });

  it('rejects an unsupported image type', async () => {
    const user = userEvent.setup({ applyAccept: false });
    renderSmartInput();
    const gif = new File(['gif-bytes'], 'photo.gif', { type: 'image/gif' });
    await user.upload(screen.getByLabelText('Attach a photo'), gif);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'That file type is not supported. Attach a JPEG, PNG or WebP photo.',
    );
  });

  it('disables submit while submitting', () => {
    renderSmartInput(vi.fn(), true);
    expect(screen.getByRole('button', { name: 'Analyzing…' })).toBeDisabled();
  });

  it('shows the voice button when speech is supported and appends the transcript', async () => {
    vi.stubGlobal('SpeechRecognition', FakeRecognition);
    renderSmartInput();
    const textarea = screen.getByLabelText(
      'Describe the problem',
    ) as HTMLTextAreaElement;
    await userEvent.type(textarea, 'Flood in our village');

    const voiceButton = screen.getByRole('button', {
      name: 'Speak instead of typing',
    });
    expect(voiceButton).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(voiceButton);

    expect(FakeRecognition.instances).toHaveLength(1);
    const recognition = FakeRecognition.instances[0];
    expect(recognition.lang).toBe('en-IN');
    expect(recognition.start).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole('button', { name: 'Stop voice input' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('status')).toHaveTextContent(
      'Listening… speak now. Tap stop when you are done.',
    );

    recognition.emit('water is rising', false);
    expect(textarea.value).toBe('Flood in our village water is rising');

    recognition.emit('water is rising fast', true);
    expect(textarea.value).toBe('Flood in our village water is rising fast');

    recognition.emit('we need boats', false);
    expect(textarea.value).toBe(
      'Flood in our village water is rising fast we need boats',
    );
    recognition.emit('we need boats now', true);
    expect(textarea.value).toBe(
      'Flood in our village water is rising fast we need boats now',
    );

    await userEvent.click(
      screen.getByRole('button', { name: 'Stop voice input' }),
    );
    expect(recognition.stop).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole('button', { name: 'Speak instead of typing' }),
    ).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('starts voice input from an empty textarea', async () => {
    vi.stubGlobal('webkitSpeechRecognition', FakeRecognition);
    renderSmartInput();
    const textarea = screen.getByLabelText(
      'Describe the problem',
    ) as HTMLTextAreaElement;

    await userEvent.click(
      screen.getByRole('button', { name: 'Speak instead of typing' }),
    );
    FakeRecognition.instances[0].emit('  fire in the market  ', true);

    expect(textarea.value).toBe('fire in the market');
  });

  it('shows a voice error when recognition fails', async () => {
    vi.stubGlobal('SpeechRecognition', FakeRecognition);
    renderSmartInput();

    await userEvent.click(
      screen.getByRole('button', { name: 'Speak instead of typing' }),
    );
    const recognition = FakeRecognition.instances[0];
    act(() => {
      recognition.onerror?.({ error: 'not-allowed' });
    });

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Voice input stopped. Check microphone permission, or type instead.',
    );
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('previews a valid photo and removes it again', async () => {
    processImageFileMock.mockResolvedValue(processedImage);
    const user = userEvent.setup();
    renderSmartInput();
    const photo = new File(['photo-bytes'], 'flood.jpg', {
      type: 'image/jpeg',
    });

    await user.upload(screen.getByLabelText('Attach a photo'), photo);

    const preview = await screen.findByAltText('Preview of the attached photo');
    expect(preview).toHaveAttribute('src', processedImage.previewUrl);
    expect(processImageFileMock).toHaveBeenCalledWith(photo);

    await user.click(screen.getByRole('button', { name: 'Remove photo' }));
    expect(
      screen.queryByAltText('Preview of the attached photo'),
    ).not.toBeInTheDocument();
  });

  it('submits with only a photo attached', async () => {
    processImageFileMock.mockResolvedValue(processedImage);
    const user = userEvent.setup();
    const onSubmit = renderSmartInput();
    const photo = new File(['photo-bytes'], 'flood.png', {
      type: 'image/png',
    });

    await user.upload(screen.getByLabelText('Attach a photo'), photo);
    await screen.findByAltText('Preview of the attached photo');
    await user.click(
      screen.getByRole('button', { name: 'Analyze and get action plan' }),
    );

    expect(onSubmit).toHaveBeenCalledWith({ text: '', image: processedImage });
  });

  it('rejects a photo larger than 10 MB without processing it', async () => {
    const user = userEvent.setup();
    renderSmartInput();
    const photo = new File(['photo-bytes'], 'huge.jpg', {
      type: 'image/jpeg',
    });
    Object.defineProperty(photo, 'size', { value: 10 * 1024 * 1024 + 1 });

    await user.upload(screen.getByLabelText('Attach a photo'), photo);

    expect(screen.getByRole('alert')).toHaveTextContent(
      'That photo is larger than 10 MB. Attach a smaller photo.',
    );
    expect(processImageFileMock).not.toHaveBeenCalled();
    expect(
      screen.queryByAltText('Preview of the attached photo'),
    ).not.toBeInTheDocument();
  });

  it('shows an error when photo processing fails', async () => {
    processImageFileMock.mockRejectedValue(new Error('decode failed'));
    const user = userEvent.setup();
    renderSmartInput();
    const photo = new File(['photo-bytes'], 'broken.webp', {
      type: 'image/webp',
    });

    await user.upload(screen.getByLabelText('Attach a photo'), photo);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That photo could not be read. Try a different photo.',
    );
    expect(
      screen.queryByAltText('Preview of the attached photo'),
    ).not.toBeInTheDocument();
  });

  it('clears the validation error once the user starts typing', async () => {
    renderSmartInput();
    await userEvent.click(
      screen.getByRole('button', { name: 'Analyze and get action plan' }),
    );
    expect(screen.getByRole('alert')).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Describe the problem'), 'F');

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('offers examples across the statement categories in Hindi and English', async () => {
    renderSmartInput();
    const textarea = screen.getByLabelText(
      'Describe the problem',
    ) as HTMLTextAreaElement;
    const examples: [string, string][] = [
      ['Village flood', 'Flood water has entered'],
      ['Road accident (Hindi)', 'हाईवे पर'],
      ['Missing child', '8-year-old daughter'],
      ['Medical emergency (Hindi)', 'सीने में तेज दर्द'],
      ['Missing person', '68-year-old grandfather'],
      ['Food shortage (Hindi)', '60 परिवारों'],
    ];
    for (const [label, snippet] of examples) {
      await userEvent.click(screen.getByRole('button', { name: label }));
      expect(textarea.value).toContain(snippet);
    }
  });

  it('submits a manually entered location, trimmed', async () => {
    const onSubmit = renderSmartInput();
    await userEvent.type(
      screen.getByLabelText('Describe the problem'),
      'Water is rising near the school',
    );
    await userEvent.type(
      screen.getByLabelText('Location (optional)'),
      '  Near Government School, Rampur  ',
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Analyze and get action plan' }),
    );
    expect(onSubmit).toHaveBeenCalledWith({
      text: 'Water is rising near the school',
      location: 'Near Government School, Rampur',
      image: undefined,
    });
  });

  it('fills coordinates from browser geolocation on success', async () => {
    const getCurrentPosition = vi.fn((success: PositionCallback) => {
      success({
        coords: {
          latitude: 23.022505,
          longitude: 72.571362,
          accuracy: 24.6,
        },
        timestamp: Date.now(),
      } as GeolocationPosition);
    });
    stubGeolocation(getCurrentPosition);
    renderSmartInput();

    await userEvent.click(
      screen.getByRole('button', { name: 'Use my location' }),
    );

    expect(getCurrentPosition).toHaveBeenCalledWith(
      expect.any(Function),
      expect.any(Function),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
    expect(screen.getByLabelText('Location (optional)')).toHaveValue(
      'Coordinates: 23.022505, 72.571362 (accuracy about 25 m)',
    );
    expect(screen.getByRole('status')).toHaveTextContent(
      'Location added from your device. You can edit it.',
    );
  });

  it('handles geolocation denial and unavailability gracefully', async () => {
    let errorCode = 1;
    stubGeolocation((_success, error) => {
      error?.({
        code: errorCode,
        message: 'denied',
        PERMISSION_DENIED: 1,
        POSITION_UNAVAILABLE: 2,
        TIMEOUT: 3,
      } as GeolocationPositionError);
    });
    renderSmartInput();

    await userEvent.click(
      screen.getByRole('button', { name: 'Use my location' }),
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Location permission was denied. Type the location instead.',
    );

    errorCode = 2;
    await userEvent.click(
      screen.getByRole('button', { name: 'Use my location' }),
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Your location could not be found. Type the location instead.',
    );
    expect(screen.getByLabelText('Location (optional)')).toHaveValue('');
  });

  it('handles browsers without geolocation support', async () => {
    stubGeolocation(undefined);
    renderSmartInput();
    await userEvent.click(
      screen.getByRole('button', { name: 'Use my location' }),
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Location is not supported in this browser. Type it instead.',
    );
  });

  it('loads the flood example with a labelled sample image and focuses Analyze', async () => {
    processImageFileMock.mockResolvedValue(processedImage);
    stubSampleFetch(sampleOkResponse());
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    try {
      const { ref, onSubmit } = renderSmartInputWithRef();
      await act(async () => {
        await ref.current?.loadFloodExample();
      });

      const textarea = screen.getByLabelText(
        'Describe the problem',
      ) as HTMLTextAreaElement;
      expect(textarea.value).toBe(
        'Children are stuck near the school, roads are blocked and water levels are rising.',
      );
      const preview = screen.getByAltText(
        'Sample image of a flooded street, for illustration only, not a real incident',
      );
      expect(preview).toHaveAttribute('src', processedImage.previewUrl);
      expect(screen.getByText('Sample image')).toBeInTheDocument();
      const file = processImageFileMock.mock.calls[0][0] as File;
      expect(file.name).toBe('sample-flood.webp');
      expect(file.type).toBe('image/jpeg');

      const analyze = screen.getByRole('button', {
        name: 'Analyze and get action plan',
      });
      await waitFor(() => expect(analyze).toHaveFocus());
      expect(scrollIntoView).toHaveBeenCalledWith({
        behavior: 'smooth',
        block: 'center',
      });

      await userEvent.click(analyze);
      expect(onSubmit).toHaveBeenCalledWith({
        text: 'Children are stuck near the school, roads are blocked and water levels are rising.',
        image: processedImage,
      });
    } finally {
      Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
    }
  });

  it('keeps the flood text example when the sample image is missing', async () => {
    stubSampleFetch({ ok: false, status: 404 });
    const { ref, onSubmit } = renderSmartInputWithRef();

    await act(async () => {
      await ref.current?.loadFloodExample();
    });

    const textarea = screen.getByLabelText(
      'Describe the problem',
    ) as HTMLTextAreaElement;
    expect(textarea.value).toContain('Children are stuck near the school');
    expect(screen.queryByText('Sample image')).not.toBeInTheDocument();
    expect(
      screen.queryByAltText(/Sample image of a flooded street/),
    ).not.toBeInTheDocument();
    expect(processImageFileMock).not.toHaveBeenCalled();

    const analyze = screen.getByRole('button', {
      name: 'Analyze and get action plan',
    });
    await waitFor(() => expect(analyze).toHaveFocus());
    await userEvent.click(analyze);
    expect(onSubmit).toHaveBeenCalledWith({
      text: 'Children are stuck near the school, roads are blocked and water levels are rising.',
      image: undefined,
    });
  });

  it('keeps the flood text example when the sample fetch fails outright', async () => {
    stubSampleFetch(new Error('network down'));
    const { ref } = renderSmartInputWithRef();

    await act(async () => {
      await ref.current?.loadFloodExample();
    });

    expect(screen.getByLabelText('Describe the problem')).toHaveValue(
      'Children are stuck near the school, roads are blocked and water levels are rising.',
    );
    expect(screen.queryByText('Sample image')).not.toBeInTheDocument();
  });

  it('hides the sample preview if the image errors, and clears the caption on remove', async () => {
    processImageFileMock.mockResolvedValue(processedImage);
    stubSampleFetch(sampleOkResponse());
    const { ref } = renderSmartInputWithRef();

    await act(async () => {
      await ref.current?.loadFloodExample();
    });
    fireEvent.error(screen.getByAltText(/Sample image of a flooded street/));
    expect(
      screen.queryByAltText(/Sample image of a flooded street/),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Sample image')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Describe the problem')).toHaveValue(
      'Children are stuck near the school, roads are blocked and water levels are rising.',
    );

    await act(async () => {
      await ref.current?.loadFloodExample();
    });
    expect(screen.getByText('Sample image')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Remove photo' }));
    expect(screen.queryByText('Sample image')).not.toBeInTheDocument();
  });

  it('does not hide a user photo preview on image error', async () => {
    processImageFileMock.mockResolvedValue(processedImage);
    const user = userEvent.setup();
    renderSmartInput();
    await user.upload(
      screen.getByLabelText('Attach a photo'),
      new File(['photo-bytes'], 'flood.jpg', { type: 'image/jpeg' }),
    );
    const preview = await screen.findByAltText('Preview of the attached photo');
    fireEvent.error(preview);
    expect(
      screen.getByAltText('Preview of the attached photo'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Sample image')).not.toBeInTheDocument();
  });

  it('loads the flood example in Hindi when Hindi is selected', async () => {
    window.localStorage.setItem('lifebridge-lang', 'hi');
    processImageFileMock.mockResolvedValue(processedImage);
    stubSampleFetch(sampleOkResponse());
    const { ref } = renderSmartInputWithRef();

    await act(async () => {
      await ref.current?.loadFloodExample();
    });

    expect(screen.getByLabelText('समस्या का वर्णन करें')).toHaveValue(
      'बच्चे स्कूल के पास फँसे हैं, सड़कें बंद हैं और पानी का स्तर बढ़ रहा है।',
    );
    expect(screen.getByText('नमूना तस्वीर')).toBeInTheDocument();
    expect(
      screen.getByAltText(
        'बाढ़ग्रस्त सड़क की नमूना तस्वीर, केवल उदाहरण के लिए, वास्तविक घटना नहीं',
      ),
    ).toBeInTheDocument();
  });
});
