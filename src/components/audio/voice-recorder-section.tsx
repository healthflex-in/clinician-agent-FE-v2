import React from 'react';
import { ArrowRight, WifiOff, MicOff, Upload } from 'lucide-react';

import { SUGGESTIONS_ENABLED } from '@/constants';
import SuggestionBox from '@/components/ui/suggestion-box';
import AudioRecorder from '@/components/audio/audio-recorder';
import { useToast } from '@/hooks/use-toast';

type VoiceRecorderSectionProps = {
  suggestions: any;
  isConnected: boolean;
  isConnecting: boolean;
  isProcessing: boolean;
  transcriptText: string;
  audioRecorderKey: number;
  globalRecordingState: boolean;
  currentlyProcessingPath: string | null;
  recordingMode: 'idle' | 'global' | 'section';
  microphonePermission: 'checking' | 'granted' | 'denied' | 'prompt';
  onAutoProcess: () => void;
  onRecordingStop: () => void;
  onRecordingStart: () => void;
  onProcessTranscription: () => void;
  onShowPermissionDialog: () => void;
  setSuggestions: (suggestions: any) => void;
  onAudioEncoded: (base64Audio: string) => void;
  onStreamChunk?: (chunk: Blob) => void;
  onStreamEnd?: () => void;
  onGlobalTranscriptionChange: (text: string) => void;
}

export const VoiceRecorderSection: React.FC<VoiceRecorderSectionProps> = ({
  suggestions,
  isConnected,
  isConnecting,
  isProcessing,
  recordingMode,
  transcriptText,
  audioRecorderKey,
  microphonePermission,
  globalRecordingState,
  currentlyProcessingPath,
  onAutoProcess,
  setSuggestions,
  onAudioEncoded,
  onStreamChunk,
  onStreamEnd,
  onRecordingStop,
  onRecordingStart,
  onShowPermissionDialog,
  onProcessTranscription,
  onGlobalTranscriptionChange,
}) => {
  const { toast } = useToast();
  const audioUploadEnabled = import.meta.env.VITE_ENABLE_AUDIO_UPLOAD === 'true';
  const uploadInputRef = React.useRef<HTMLInputElement>(null);
  const isRecorderDisabled = microphonePermission !== 'granted' || !isConnected || isProcessing;
  const isProcessButtonDisabled =
    isProcessing ||
    !transcriptText.trim() ||
    !isConnected ||
    recordingMode === 'section' ||
    currentlyProcessingPath !== null ||
    (microphonePermission !== 'granted' && !audioUploadEnabled);

  const handleAudioUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const supportedExtension = /\.(mp3|wav|m4a|mp4|mpeg|ogg|webm)$/i.test(file.name);
    if (!file.type.startsWith('audio/') && !supportedExtension) {
      toast({ variant: 'destructive', title: 'Invalid audio file', description: 'Select an MP3, WAV, M4A, OGG or WebM audio file.' });
      return;
    }
    const maximumBytes = 20 * 1024 * 1024;
    if (file.size > maximumBytes) {
      toast({ variant: 'destructive', title: 'Audio file is too large', description: 'The maximum upload size is 20 MB.' });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') onAudioEncoded(reader.result);
    };
    reader.onerror = () => toast({ variant: 'destructive', title: 'Audio upload failed', description: 'The selected file could not be read.' });
    reader.readAsDataURL(file);
  };

  const statusColor = isConnected
    ? 'bg-stance-neon'
    : isConnecting
    ? 'bg-stance-neon/50 animate-pulse'
    : 'bg-red-400';

  const statusLabel = globalRecordingState
    ? 'Listening'
    : isConnected
    ? 'Live'
    : isConnecting
    ? 'Connecting'
    : 'Offline';

  return (
    <div className="space-y-2">
      {/* Subtle divider with a waveform mark */}
      <div className="flex items-center gap-3" aria-hidden="true">
        <div className="h-px flex-1 bg-gradient-to-r from-transparent to-stance-steel/15" />
        <svg className="h-4 w-4 text-stance-steel/40" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
          <path d="M2 7v2M5 5v6M8 3v10M11 5v6M14 7v2" />
        </svg>
        <div className="h-px flex-1 bg-gradient-to-l from-transparent to-stance-steel/15" />
      </div>

    <div className="space-y-2 rounded-2xl border border-stance-steel/10 bg-white p-3 shadow-sm">
      {/* Header row */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="text-sm font-semibold text-stance-steel">
            Voice Recorder
          </span>
          {microphonePermission === 'denied' && (
            <span className="text-[10px] text-red-400 font-medium">(mic off)</span>
          )}
        </div>
        <div className="flex items-center gap-1.5 rounded-full bg-stance-neon/25 px-2.5 py-1">
          <div className={`h-1.5 w-1.5 rounded-full ${globalRecordingState ? 'bg-red-400 animate-pulse' : statusColor}`} />
          <span className="text-[10px] font-semibold uppercase tracking-wider text-stance-steel/70">
            {statusLabel}
          </span>
        </div>
      </div>

      {/* Inline alerts */}
      {microphonePermission === 'denied' && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-3 py-2 text-xs text-red-700">
          <MicOff className="h-3.5 w-3.5 shrink-0 text-red-500" />
          Microphone disabled.{' '}
          <button className="underline font-medium" onClick={onShowPermissionDialog}>
            Try again
          </button>
        </div>
      )}
      {!isConnected && !isConnecting && microphonePermission === 'granted' && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-3 py-2 text-xs text-red-700">
          <WifiOff className="h-3.5 w-3.5 shrink-0 text-red-500" />
          Cannot connect to transcription service.
        </div>
      )}

      {SUGGESTIONS_ENABLED && suggestions && (
        <SuggestionBox suggestions={suggestions} onClose={() => setSuggestions(null)} />
      )}

      {/* Listening: animated bars and the words as they are recognised */}
      {globalRecordingState && (
        <div
          role="status"
          aria-live="polite"
          className="flex min-w-0 items-center gap-3 rounded-xl bg-stance-neon/15 px-3 py-2"
        >
          <div className="flex h-5 shrink-0 items-center gap-0.5" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((bar) => (
              <span
                key={bar}
                className="stance-listen-bar h-full w-1 rounded-full bg-stance-steel"
                style={{ animationDelay: `${bar * 0.12}s` }}
              />
            ))}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-stance-steel">Listening…</p>
            <p className="line-clamp-2 text-xs text-stance-steel/70">
              {transcriptText.trim() || 'Speak naturally. Words appear here as you talk.'}
            </p>
          </div>
        </div>
      )}

      {/* Compact horizontal recording strip */}
      <div className="flex items-center gap-2 rounded-full border border-stance-steel/10 bg-[#F7F9FC] py-1.5 pl-1.5 pr-1.5">
        {/* Mic button — neon circle; AudioRecorder's status text below the button is hidden */}
        <div className="shrink-0 flex h-9 w-9 items-center justify-center rounded-full bg-stance-neon [&>div>div:last-child]:hidden">
          <AudioRecorder
            key={audioRecorderKey}
            size="sm"
            label=""
            onAudioEncoded={onAudioEncoded}
            isProcessing={isProcessing}
            isDisabled={isRecorderDisabled}
            onRecordingStart={onRecordingStart}
            onRecordingStop={onRecordingStop}
            onStreamChunk={onStreamChunk}
            onStreamEnd={onStreamEnd}
          />
        </div>

        {audioUploadEnabled && (
          <>
            <input
              ref={uploadInputRef}
              type="file"
              accept="audio/*,.mp3,.wav,.m4a,.mp4,.mpeg,.ogg,.webm"
              className="hidden"
              onChange={handleAudioUpload}
            />
            <button
              type="button"
              onClick={() => uploadInputRef.current?.click()}
              disabled={!isConnected || isProcessing}
              title="Upload audio for testing"
              aria-label="Upload audio for testing"
              className="shrink-0 h-9 w-9 rounded-full flex items-center justify-center bg-white text-stance-steel/60 shadow-sm hover:bg-stance-steel/5 disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <Upload className="h-4 w-4" />
            </button>
          </>
        )}

        {/* Inline transcription textarea */}
        {recordingMode !== 'section' && (
          <textarea
            value={transcriptText}
            onChange={(e) => onGlobalTranscriptionChange(e.target.value)}
            placeholder={
              globalRecordingState
                ? 'Recording in progress...'
                : 'Speak or type to fill the form...'
            }
            disabled={globalRecordingState}
            rows={1}
            className="flex-1 resize-none bg-transparent border-none outline-none text-sm text-stance-steel/80 placeholder:text-stance-steel/35 min-h-0 leading-snug py-1.5 disabled:opacity-50"
          />
        )}

        {/* Process arrow button */}
        <button
          onClick={onProcessTranscription}
          disabled={isProcessButtonDisabled}
          title="Process transcription"
          className={`shrink-0 h-9 w-9 rounded-full flex items-center justify-center transition-all ${
            isProcessButtonDisabled
              ? 'bg-stance-steel/6 text-stance-steel/20 cursor-not-allowed'
              : 'bg-stance-steel text-stance-neon hover:bg-stance-steel/90 active:scale-95 shadow-sm'
          }`}
        >
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
    </div>
  );
};
