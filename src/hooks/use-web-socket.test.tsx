import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useWebSocket } from './use-web-socket';

vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast }) }));
const toast = vi.fn();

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

  it('says "Form Updated" only when the form changed, and "No changes" when it did not', () => {
    const onFormData = vi.fn();
    const { result } = renderHook(() => useWebSocket({ url: 'ws://test/ws', onFormData }));
    act(() => { result.current.connect(); });
    const socket = FakeSocket.instances[0];
    act(() => socket.open());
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

  it('stays busy after transcription, delivers the form once, and ignores obsolete followups', () => {
    const onFormData = vi.fn();
    const { result } = renderHook(() => useWebSocket({ url: 'ws://test/ws', onFormData }));
    act(() => { result.current.connect(); result.current.connect(); });
    expect(FakeSocket.instances).toHaveLength(1);
    const socket = FakeSocket.instances[0];
    act(() => socket.open());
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
    const { result, unmount } = renderHook(() => useWebSocket({ url: 'ws://test/ws', onFormData }));
    act(() => result.current.connect());
    const socket = FakeSocket.instances[0];
    act(() => socket.open());
    act(() => socket.receive({ form_data: { plan: {} } }));
    expect(onFormData).toHaveBeenCalledWith(expect.objectContaining({ payloadType: 'structured', formData: { plan: {} } }));
    act(() => socket.close());
    act(() => result.current.disconnect());
    await act(() => vi.advanceTimersByTimeAsync(20000));
    expect(FakeSocket.instances).toHaveLength(1);
    unmount();
  });

  it('completes empty-audio requests without waiting for a form', () => {
    const { result } = renderHook(() => useWebSocket({ url: 'ws://test/ws' }));
    act(() => result.current.connect());
    const socket = FakeSocket.instances[0];
    act(() => socket.open());
    act(() => result.current.sendAudio('YQ==', {}));
    act(() => socket.receive({ transcription: '', processingComplete: true }));
    expect(result.current.isProcessing).toBe(false);
  });
  it('starts a separate processing draft after reset without changing the appointment', () => {
    localStorage.setItem('appointmentId', 'visit');
    const { result } = renderHook(() => useWebSocket({ url: 'ws://test/ws' }));
    act(() => result.current.connect());
    const first = FakeSocket.instances[0];
    act(() => first.open());
    act(() => result.current.processTranscription('Old note', { plan: {} }));
    const old = first.sent.at(-1);
    act(() => { result.current.disconnect(); result.current.resetProcessingSession(); result.current.connect(); });
    const next = FakeSocket.instances.at(-1)!;
    act(() => next.open());
    act(() => result.current.processTranscription('New note', { plan: {} }));
    expect(next.sent.at(-1).processingSessionId).not.toBe(old.processingSessionId);
    expect(next.sent.at(-1).AppointmentId).toBe('visit');
  });

  it('treats the end of a live recording as a request in flight, so the transcript is not sent a second time', () => {
    const onFormData = vi.fn();
    const { result } = renderHook(() => useWebSocket({ url: 'ws://test/ws', onFormData }));
    act(() => result.current.connect());
    const socket = FakeSocket.instances[0];
    act(() => socket.open());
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

  it('shows one "Form Updated" toast per form message', () => {
    const { result } = renderHook(() => useWebSocket({ url: 'ws://test/ws', onFormData: () => true }));
    act(() => result.current.connect());
    const socket = FakeSocket.instances[0];
    act(() => socket.open());
    act(() => socket.receive({ payloadType: 'structured', formData: { plan: {} } }));
    expect(toast.mock.calls.filter(([t]) => t.title === 'Form Updated')).toHaveLength(1);
  });
});
