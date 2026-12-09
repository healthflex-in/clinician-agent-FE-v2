import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useVoiceRecorder } from './use-voice-recorder';

const mocks = vi.hoisted(() => ({
  options: null as any, toast: vi.fn(), connect: vi.fn(), disconnect: vi.fn(), resetProcessingSession: vi.fn(),
  sendAudio: vi.fn(() => true), processTranscription: vi.fn(() => true),
}));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: mocks.toast }) }));
vi.mock('@/hooks/use-web-socket', () => ({ useWebSocket: (options: any) => {
  mocks.options = options;
  return { ...mocks, isConnected: true, isConnecting: false, isProcessing: false,
    transcription: '', suggestions: null, setSuggestions: vi.fn(), setTranscription: vi.fn() };
} }));

describe('AI response versus manual edits', () => {
  beforeEach(() => vi.clearAllMocks());

  it('keeps manual edits made while a recording is being processed', () => {
    let current = { plan: { advice: 'original' } };
    const update = vi.fn();
    const ref = { current: { getFormData: () => current, updateFormWithLLMData: update } };
    const { result } = renderHook(() => useVoiceRecorder({
      formKey: 'assessment', formData: current, formRendererRef: ref, microphonePermission: 'granted',
    }));
    act(() => result.current.handleAudioEncoded('YQ=='));
    current = { plan: { advice: 'manual correction' } };
    act(() => mocks.options.onFormData({ payloadType: 'structured', formData: { plan: { advice: 'AI change' } } }));
    expect(update).not.toHaveBeenCalled();
    expect(current.plan.advice).toBe('manual correction');
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Form changed during processing' }));
  });

  it('applies the response when the form did not change', () => {
    const current = { plan: { advice: 'original' } };
    const update = vi.fn();
    const ref = { current: { getFormData: () => current, updateFormWithLLMData: update } };
    const { result } = renderHook(() => useVoiceRecorder({
      formKey: 'assessment', formData: current, formRendererRef: ref, microphonePermission: 'granted',
    }));
    act(() => result.current.handleAudioEncoded('YQ=='));
    const response = { payloadType: 'structured', formData: { plan: { advice: 'AI change' } } };
    act(() => mocks.options.onFormData(response));
    expect(update).toHaveBeenCalledExactlyOnceWith(response);
  });
});

describe('a recording that changes nothing', () => {
  beforeEach(() => vi.clearAllMocks());

  it('does not touch the form and reports that nothing changed, whatever order the keys come back in', () => {
    const current = { plan: { advice: 'original', plans: [] }, rpe: { value: 0 } };
    const update = vi.fn();
    const ref = { current: { getFormData: () => current, updateFormWithLLMData: update } };
    const { result } = renderHook(() => useVoiceRecorder({
      formKey: 'assessment', formData: current, formRendererRef: ref, microphonePermission: 'granted',
    }));
    act(() => result.current.handleAudioEncoded('YQ=='));
    let outcome: unknown;
    act(() => { outcome = mocks.options.onFormData({ payloadType: 'structured', formData: { rpe: { value: 0 }, plan: { plans: [], advice: 'original' } } }); });
    expect(outcome).toBe('unchanged');
    expect(update).not.toHaveBeenCalled();
  });

  it('still applies a response that changed something', () => {
    const current = { plan: { advice: 'original' } };
    const update = vi.fn();
    const ref = { current: { getFormData: () => current, updateFormWithLLMData: update } };
    const { result } = renderHook(() => useVoiceRecorder({
      formKey: 'assessment', formData: current, formRendererRef: ref, microphonePermission: 'granted',
    }));
    act(() => result.current.handleAudioEncoded('YQ=='));
    let outcome: unknown;
    act(() => { outcome = mocks.options.onFormData({ payloadType: 'structured', formData: { plan: { advice: 'AI change' } } }); });
    expect(outcome).toBeUndefined();
    expect(update).toHaveBeenCalledTimes(1);
  });
});

describe('socket connection on load', () => {
  type Permission = 'checking' | 'granted' | 'denied' | 'prompt';
  const render = (initial: Permission) => renderHook(
    ({ permission }: { permission: Permission }) => useVoiceRecorder({
      formKey: 'assessment', formData: {}, formRendererRef: { current: null }, microphonePermission: permission,
    }),
    { initialProps: { permission: initial } },
  );

  beforeEach(() => vi.clearAllMocks());
  afterEach(() => vi.unstubAllEnvs());

  it('connects once when the microphone check finishes, not before', () => {
    vi.stubEnv('VITE_ENABLE_AUDIO_UPLOAD', 'false'); // .env.local turns it on for developers
    const { rerender } = render('checking');
    expect(mocks.connect).not.toHaveBeenCalled();
    rerender({ permission: 'granted' });
    expect(mocks.connect).toHaveBeenCalledTimes(1);
    expect(mocks.disconnect).not.toHaveBeenCalled();
  });

  it('keeps the same socket when upload testing connects before the permission is known', () => {
    vi.stubEnv('VITE_ENABLE_AUDIO_UPLOAD', 'true');
    const { rerender } = render('checking');
    expect(mocks.connect).toHaveBeenCalledTimes(1);
    rerender({ permission: 'granted' });
    // Reconnecting here opened a second socket and showed "Connected" twice.
    expect(mocks.connect).toHaveBeenCalledTimes(1);
    expect(mocks.disconnect).not.toHaveBeenCalled();
  });
});
