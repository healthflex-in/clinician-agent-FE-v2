import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useWebSocket } from './use-web-socket';

vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast }) }));
const toast = vi.fn();
const signedIn = async () => 'login-token';
const authenticated = (socket: any) => socket.receive({ type: 'authenticated' });

class FakeSocket {
  static CONNECTING = 0; static OPEN = 1; static CLOSING = 2; static CLOSED = 3;
  static instances: FakeSocket[] = [];
  readyState = 0;
  onopen: any; onclose: any; onerror: any; onmessage: any;
  sent: any[] = [];
  constructor(public url: string) { FakeSocket.instances.push(this); }
  send(data: string) { this.sent.push(JSON.parse(data)); }
  open() { this.readyState = 1; this.onopen?.({}); }
  close() { this.readyState = 3; this.onclose?.({}); }
  receive(data: any) { this.onmessage?.({ data: JSON.stringify(data) }); }
}

describe('socket request lifecycle', () => {
  beforeEach(() => {
    vi.useFakeTimers(); vi.stubGlobal('WebSocket', FakeSocket); FakeSocket.instances = [];
    localStorage.clear(); toast.mockClear();
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('says "Form Updated" only when the form changed, and "No changes" when it did not', async () => {
    const onFormData = vi.fn();
    const { result } = renderHook(() => useWebSocket({ url: 'ws://test/ws', getAuthToken: signedIn, onFormData }));
    await act(async () => { result.current.connect(); });
    const socket = FakeSocket.instances[0];
    act(() => socket.open()); act(() => authenticated(socket));
    const send = () => {
      act(() => { result.current.sendAudio('YQ==', { plan: {} }); });
      const requestId = socket.sent.at(-1).requestId;
      act(() => socket.receive({ requestId, payloadType: 'structured', formData: { plan: {} } }));
    };
    toast.mockClear(); onFormData.mockReturnValue(undefined); send();
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Form Updated' }));
    toast.mockClear(); onFormData.mockReturnValue('unchanged'); send();
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'No changes' }));
    expect(toast).not.toHaveBeenCalledWith(expect.objectContaining({ title: 'Form Updated' }));
    toast.mockClear(); onFormData.mockReturnValue(false); send();
    expect(toast).not.toHaveBeenCalled();
  });

  it('stays busy after transcription, delivers the form once, and ignores obsolete followups', async () => {
    const onFormData = vi.fn();
    const { result } = renderHook(() => useWebSocket({ url: 'ws://test/ws', getAuthToken: signedIn, onFormData }));
    await act(async () => { result.current.connect(); result.current.connect(); });
    expect(FakeSocket.instances).toHaveLength(1);
    const socket = FakeSocket.instances[0];
    act(() => socket.open()); act(() => authenticated(socket));
    act(() => { expect(result.current.sendAudio('YQ==', { advice: 'test' })).toBe(true); });
    const requestId = socket.sent.at(-1).requestId;
    act(() => socket.receive({ requestId, payloadType: 'transcription', transcription: 'squats' }));
    expect(result.current.isProcessing).toBe(true);
    act(() => { expect(result.current.sendAudio('YQ==', {})).toBe(false); });
    act(() => socket.receive({ requestId, payloadType: 'structured', formData: { plan: {} } }));
    expect(result.current.isProcessing).toBe(false);
    expect(onFormData).toHaveBeenCalledTimes(1);
    act(() => result.current.processTranscription('change', { plan: {} }));
    act(() => socket.receive({ requestId, suggestions: ['obsolete'] }));
    expect(result.current.suggestions).toBeNull();
    expect(result.current.isProcessing).toBe(true);
  });

  it('normalizes older form_data messages and does not reconnect after deliberate close', async () => {
    const onFormData = vi.fn();
    const { result, unmount } = renderHook(() => useWebSocket({ url: 'ws://test/ws', getAuthToken: signedIn, onFormData }));
    await act(async () => { result.current.connect(); });
    const socket = FakeSocket.instances[0];
    act(() => socket.open()); act(() => authenticated(socket));
    act(() => socket.receive({ form_data: { plan: {} } }));
    expect(onFormData).toHaveBeenCalledWith(expect.objectContaining({ payloadType: 'structured', formData: { plan: {} } }));
    act(() => socket.close());
    act(() => result.current.disconnect());
    await act(() => vi.advanceTimersByTimeAsync(20000));
    expect(FakeSocket.instances).toHaveLength(1);
    unmount();
  });

  it('completes empty-audio requests without waiting for a form', async () => {
    const { result } = renderHook(() => useWebSocket({ url: 'ws://test/ws', getAuthToken: signedIn }));
    await act(async () => { result.current.connect(); });
    const socket = FakeSocket.instances[0];
    act(() => socket.open()); act(() => authenticated(socket));
    act(() => result.current.sendAudio('YQ==', {}));
    act(() => socket.receive({ transcription: '', processingComplete: true }));
    expect(result.current.isProcessing).toBe(false);
  });
  it('starts a separate processing draft after reset without changing the appointment', async () => {
    localStorage.setItem('appointmentId', 'visit');
    const { result } = renderHook(() => useWebSocket({ url: 'ws://test/ws', getAuthToken: signedIn }));
    await act(async () => { result.current.connect(); });
    const first = FakeSocket.instances[0];
    act(() => first.open()); act(() => authenticated(first));
    act(() => result.current.processTranscription('Old note', { plan: {} }));
    const old = first.sent.at(-1);
    await act(async () => { result.current.disconnect(); result.current.resetProcessingSession(); result.current.connect(); });
    const next = FakeSocket.instances.at(-1)!;
    act(() => next.open()); act(() => authenticated(next));
    act(() => result.current.processTranscription('New note', { plan: {} }));
    expect(next.sent.at(-1).processingSessionId).not.toBe(old.processingSessionId);
    expect(next.sent.at(-1).AppointmentId).toBe('visit');
  });

  it('treats the end of a live recording as a request in flight, so the transcript is not sent a second time', async () => {
    const onFormData = vi.fn();
    const { result } = renderHook(() => useWebSocket({ url: 'ws://test/ws', getAuthToken: signedIn, onFormData }));
    await act(async () => { result.current.connect(); });
    const socket = FakeSocket.instances[0];
    act(() => socket.open()); act(() => authenticated(socket));
    act(() => { result.current.startAudioStream('s1'); });
    act(() => { expect(result.current.endAudioStream('s1', { formData: { plan: {} } })).toBe(true); });
    expect(socket.sent.at(-1)).toMatchObject({ payloadType: 'audio_stream', action: 'end' });
    expect(result.current.isProcessing).toBe(true);
    // The live path already maps the form on the server. A second request would run the AI again.
    const sentBefore = socket.sent.length;
    act(() => { expect(result.current.processTranscription('same words', { plan: {} })).toBe(false); });
    expect(socket.sent).toHaveLength(sentBefore);
    // Live replies carry no request id. The form ends the request.
    act(() => socket.receive({ payloadType: 'transcription', transcription: 'same words', processingComplete: false }));
    expect(result.current.isProcessing).toBe(true);
    act(() => socket.receive({ payloadType: 'structured', formData: { plan: { advice: 'walk' } } }));
    expect(result.current.isProcessing).toBe(false);
    expect(onFormData).toHaveBeenCalledTimes(1);
  });

  it('shows one "Form Updated" toast per form message', async () => {
    const { result } = renderHook(() => useWebSocket({ url: 'ws://test/ws', getAuthToken: signedIn, onFormData: () => true }));
    await act(async () => { result.current.connect(); });
    const socket = FakeSocket.instances[0];
    act(() => socket.open()); act(() => authenticated(socket));
    act(() => socket.receive({ payloadType: 'structured', formData: { plan: {} } }));
    expect(toast.mock.calls.filter(([t]) => t.title === 'Form Updated')).toHaveLength(1);
  });
});

describe('proving who is asking', () => {
  beforeEach(() => {
    vi.useFakeTimers(); vi.stubGlobal('WebSocket', FakeSocket); FakeSocket.instances = [];
    localStorage.clear(); toast.mockClear();
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  const connect = async (options: Record<string, unknown> = {}) => {
    const hook = renderHook(() => useWebSocket({ url: 'ws://test/ws', getAuthToken: signedIn, ...options }));
    await act(async () => { hook.result.current.connect(); });
    return hook;
  };

  it('sends the token as the very first message, and no shared key anywhere', async () => {
    const { result } = await connect();
    const socket = FakeSocket.instances[0];
    act(() => socket.open());
    expect(socket.sent).toEqual([{ payloadType: 'authentication', token: 'login-token' }]);
    act(() => socket.receive({ type: 'authenticated' }));
    act(() => { result.current.sendAudio('YQ==', { plan: {} }); });
    expect(JSON.stringify(socket.sent)).not.toContain('apiKey');
  });

  it('is not connected, and does not announce it, until the server has accepted the caller', async () => {
    const onOpen = vi.fn();
    const { result } = await connect({ onOpen });
    const socket = FakeSocket.instances[0];
    act(() => socket.open());
    expect(result.current.isConnected).toBe(false);
    expect(onOpen).not.toHaveBeenCalled();
    act(() => socket.receive({ type: 'authenticated' }));
    act(() => socket.receive({ type: 'authenticated' }));
    expect(result.current.isConnected).toBe(true);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('does not open a connection at all when there is nothing to prove who is asking', async () => {
    const onAuthFailed = vi.fn();
    const { result } = await connect({ getAuthToken: async () => null, onAuthFailed });
    expect(FakeSocket.instances).toHaveLength(0);
    expect(result.current.authFailed).toBe(true);
    expect(onAuthFailed).toHaveBeenCalledTimes(1);
  });

  it('treats a failure to look up the token like having none', async () => {
    const { result } = await connect({ getAuthToken: async () => { throw new Error('storage unavailable'); } });
    expect(FakeSocket.instances).toHaveLength(0);
    expect(result.current.authFailed).toBe(true);
  });

  it('stops, and says so, when the server refuses the token, instead of reconnecting', async () => {
    const onAuthFailed = vi.fn();
    const { result } = await connect({ onAuthFailed });
    const socket = FakeSocket.instances[0];
    act(() => socket.open());
    act(() => socket.receive({ type: 'auth_failed', error: 'Not authorized' }));
    expect(result.current.authFailed).toBe(true);
    expect(onAuthFailed).toHaveBeenCalledTimes(1);
    act(() => socket.onclose?.({ code: 4401 }));
    await act(() => vi.advanceTimersByTimeAsync(30000));
    expect(FakeSocket.instances).toHaveLength(1);
  });

  it.each([4401, 4403])('does not reconnect after the server closes with %s', async (code) => {
    const onAuthFailed = vi.fn();
    const { result } = await connect({ onAuthFailed });
    const socket = FakeSocket.instances[0];
    act(() => socket.open());
    act(() => socket.receive({ type: 'authenticated' }));
    act(() => socket.onclose?.({ code }));
    expect(result.current.authFailed).toBe(true);
    expect(onAuthFailed).toHaveBeenCalledTimes(1);
    await act(() => vi.advanceTimersByTimeAsync(30000));
    expect(FakeSocket.instances).toHaveLength(1);
  });

  it('still reconnects after an ordinary drop', async () => {
    await connect();
    const socket = FakeSocket.instances[0];
    act(() => socket.open());
    act(() => socket.receive({ type: 'authenticated' }));
    act(() => socket.onclose?.({ code: 1006 }));
    await act(() => vi.advanceTimersByTimeAsync(3000));
    expect(FakeSocket.instances.length).toBeGreaterThan(1);
  });

  it('opens one connection however many times connect is called while the token is being found', async () => {
    let release!: (token: string) => void;
    const slow = () => new Promise<string>((resolve) => { release = resolve; });
    const hook = renderHook(() => useWebSocket({ url: 'ws://test/ws', getAuthToken: slow }));
    await act(async () => { hook.result.current.connect(); hook.result.current.connect(); hook.result.current.connect(); });
    await act(async () => { release('login-token'); });
    expect(FakeSocket.instances).toHaveLength(1);
  });

  it('does not open a connection for a disconnect that happened while the token was being found', async () => {
    let release!: (token: string) => void;
    const slow = () => new Promise<string>((resolve) => { release = resolve; });
    const hook = renderHook(() => useWebSocket({ url: 'ws://test/ws', getAuthToken: slow }));
    await act(async () => { hook.result.current.connect(); });
    await act(async () => { hook.result.current.disconnect(); });
    await act(async () => { release('login-token'); });
    expect(FakeSocket.instances).toHaveLength(0);
  });

  it('a request sent after the connection is accepted is not delayed or changed', async () => {
    const onFormData = vi.fn();
    const { result } = await connect({ onFormData });
    const socket = FakeSocket.instances[0];
    act(() => socket.open());
    act(() => socket.receive({ type: 'authenticated' }));
    act(() => { expect(result.current.sendAudio('YQ==', { plan: {} })).toBe(true); });
    const requestId = socket.sent.at(-1).requestId;
    act(() => socket.receive({ requestId, payloadType: 'structured', formData: { plan: {} } }));
    expect(onFormData).toHaveBeenCalledTimes(1);
  });
});

