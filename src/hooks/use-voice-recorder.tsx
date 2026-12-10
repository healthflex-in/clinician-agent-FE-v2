import React from 'react';
import { useToast } from '@/hooks/use-toast';
import { useWebSocket } from '@/hooks/use-web-socket';
import { accessTokenFor } from '@/auth/proof';
import { isPlanPath, isTestPath } from '@/utils/form-renderer.utils';

export type RecordingMode = 'idle' | 'global' | 'section';

interface UseVoiceRecorderProps {
  formData: any;
  formKey: string;
  formRendererRef: React.RefObject<any>;
  microphonePermission: 'checking' | 'granted' | 'denied' | 'prompt';
  /** The visit this form is for. The proof of access shown to the server is the one for exactly this visit. */
  patientId?: string;
  appointmentId?: string;
}

// Same content, whatever order the keys came back in.
const stable = (value: any): any =>
  Array.isArray(value)
    ? value.map(stable)
    : value && typeof value === 'object'
      ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, stable(value[key])]))
      : value;
const sameForm = (a: unknown, b: unknown): boolean => JSON.stringify(stable(a)) === JSON.stringify(stable(b));

export const useVoiceRecorder = ({
  formKey,
  formData,
  formRendererRef,
  microphonePermission,
  patientId,
  appointmentId,
}: UseVoiceRecorderProps) => {
  const { toast } = useToast();
  const audioUploadEnabled = import.meta.env.VITE_ENABLE_AUDIO_UPLOAD === 'true';

  const [
    hasProcessedCurrentTranscription,
    setHasProcessedCurrentTranscription,
  ] = React.useState(false);

  // Core recording states
  const [transcriptText, setTranscriptText] = React.useState('');
  const [audioRecorderKey, setAudioRecorderKey] = React.useState(0);
  const [recordingMode, setRecordingMode] =
    React.useState<RecordingMode>('idle');
  const [activeSectionPath, setActiveSectionPath] = React.useState<
    string | null
  >(null);
  const [currentlyProcessingPath, setCurrentlyProcessingPath] = React.useState<
    string | null
  >(null);

  // ADD MISSING STATES
  const [globalRecordingState, setGlobalRecordingState] = React.useState(false);
  const [recordingStates, setRecordingStates] = React.useState<{
    [path: string]: boolean;
  }>({});

  const requestFormSnapshot = React.useRef<string | null>(null);
  const currentFormData = React.useRef(formData);
  currentFormData.current = formData;

  // Simple function to handle incoming form data
  const handleIncomingFormData = React.useCallback(
    (data: any) => {
      if (!data) return;

      // CHECK: Skip if response is empty or "Empty Response"
      if (data.payloadType === 'transcription') {
        const transcriptionText = data.transcription?.trim();
        if (
          !transcriptionText ||
          transcriptionText.toLowerCase() === 'empty response'
        ) {
          return;
        }
      }

      // CHECK: Skip if form data is empty or contains "Empty Response"
      if (data.formData) {
        const formDataStr = JSON.stringify(data.formData).toLowerCase();
        if (
          formDataStr.includes('empty response') ||
          Object.keys(data.formData).length === 0
        ) {
          return;
        }
      }

      try {
        // For structured payloads (complete form filling)
        if (data.payloadType === 'structured') {
          const current = formRendererRef.current?.getFormData?.() ?? currentFormData.current;
          const snapshot = requestFormSnapshot.current;
          requestFormSnapshot.current = null;
          if (snapshot !== null && snapshot !== JSON.stringify(current)) {
            setCurrentlyProcessingPath(null);
            setActiveSectionPath(null);
            setRecordingMode('idle');
            toast({ title: 'Form changed during processing', description: 'Your manual edits were kept. Process the instruction again to apply it to the current form.' });
            return false;
          }
          // Nothing the clinician said changed the form: say so instead of "updated".
          const unchanged = sameForm(current, data.formData);
          if (!unchanged) formRendererRef.current.updateFormWithLLMData(data);

          setTranscriptText('');
          setAudioRecorderKey((prev) => prev + 1);
          return unchanged ? 'unchanged' : undefined;
        }

        // For any other form data, just clear processing state
        setCurrentlyProcessingPath(null);
        setActiveSectionPath(null);

        toast({
          title: 'Form Updated',
          description: 'Field has been filled with transcription data',
        });
      } catch (error) {
        console.error('Error processing form data:', error);
        toast({
          variant: 'destructive',
          title: 'Processing Error',
          description: 'Failed to process form data',
        });
      }
    },
    [toast]
  );

  // WebSocket connection
  const {
    connect,
    disconnect,
    resetProcessingSession,
    suggestions,
    isConnected,
    isConnecting,
    isProcessing,
    authFailed,
    transcription,
    sendAudio,
    setSuggestions,
    setTranscription,
    processTranscription,
    startAudioStream,
    sendAudioChunk,
    endAudioStream,
  } = useWebSocket({
    url:
      import.meta.env.VITE_WS_URL ||
      import.meta.env.VITE_AGENT_WS_URL ||
      'wss://agent.stance.health/ws',
    getAuthToken: () => accessTokenFor(patientId, appointmentId),
    onFormData: handleIncomingFormData,
    onPartial: (text: string) => setTranscriptText(text),
    onOpen: () =>
      toast({ title: 'Connected', description: 'Ready to transcribe audio' }),
    onClose: () =>
      toast({
        title: 'Disconnected',
        description: 'WebSocket connection closed',
        variant: 'destructive',
      }),
    onError: () =>
      toast({
        title: 'Connection Error',
        description: 'Failed to connect to transcription service',
        variant: 'destructive',
      }),
  });

  // Upload testing does not require microphone permission, but it uses the
  // same authenticated WebSocket processing path as a live recording.
  // Depend on the decision, not on the permission state: with upload testing on, the socket opens
  // while the permission is still 'checking'. Re-running when it later becomes 'granted' closed
  // that socket and opened a second one, so "Connected" showed twice on every load.
  const shouldConnect = audioUploadEnabled || microphonePermission === 'granted';
  React.useEffect(() => {
    if (!shouldConnect) return;

    connect();
    return () => disconnect();
  }, [shouldConnect, connect, disconnect]);

  const resetSession = React.useCallback(() => {
    disconnect(); // Detach old socket callbacks before discarding any response.
    resetProcessingSession();
    requestFormSnapshot.current = null;
    setSuggestions([]);
    setTranscription('');
    setTranscriptText('');
    setHasProcessedCurrentTranscription(false);
    setRecordingMode('idle');
    setActiveSectionPath(null);
    setCurrentlyProcessingPath(null);
    setGlobalRecordingState(false);
    setRecordingStates({});
    setAudioRecorderKey(key => key + 1);
    if (microphonePermission === 'granted' || audioUploadEnabled) connect();
  }, [audioUploadEnabled, disconnect, connect, microphonePermission, setSuggestions, setTranscription, resetProcessingSession]);

  // SIMPLE TRANSCRIPTION ROUTING - This is the key fix
  React.useEffect(() => {
    if (!transcription) return;

    // CHECK: Skip if transcription is "Empty Response" or just whitespace
    const transcriptionText = transcription.trim();
    if (
      !transcriptionText ||
      transcriptionText.toLowerCase() === 'empty response'
    ) {
      return;
    }

    // For global mode, always show in global text box
    if (recordingMode === 'global') {
      setTranscriptText(transcription);
      setHasProcessedCurrentTranscription(false); // Reset processing flag for new transcription
      return;
    }

    // For section mode with specific path, try to update the field
    if (
      recordingMode === 'section' &&
      currentlyProcessingPath &&
      formRendererRef?.current
    ) {
      try {
        if (
          isPlanPath(currentlyProcessingPath, formKey) ||
          isTestPath(currentlyProcessingPath, formKey)
        ) {
          if (formRendererRef.current.updatePlanTranscription) {
            formRendererRef.current.updatePlanTranscription(
              currentlyProcessingPath,
              transcription
            );
            return;
          }
        } else {
          if (formRendererRef.current.updateSectionTranscription) {
            formRendererRef.current.updateSectionTranscription(
              currentlyProcessingPath,
              transcription
            );
            return;
          }
        }
      } catch (error) {
        console.error('Error updating field transcription:', error);
      }
    }

    // Fallback: show in global text box
    setTranscriptText(transcription);
    setHasProcessedCurrentTranscription(false); // Reset processing flag for new transcription
  }, [transcription, recordingMode, currentlyProcessingPath, formKey]);

  // GLOBAL AUDIO RECORDING
  const handleAudioEncoded = (base64Audio: string) => {
    if (!isConnected) {
      toast({
        title: 'Not connected',
        description: 'Attempting to reconnect...',
        variant: 'destructive',
      });
      connect();
      return;
    }

    setRecordingMode('global');
    setActiveSectionPath(null);
    setCurrentlyProcessingPath(null);
    setGlobalRecordingState(false);
    setHasProcessedCurrentTranscription(false); // Reset for new recording

    const context = {
      formKey,
      recordingType: 'global',
      isGlobalRecording: true,
      formData: formRendererRef.current?.getFormData?.() ?? currentFormData.current ?? {},
    };

    const sent = sendAudio(base64Audio, context);
    if (sent) requestFormSnapshot.current = JSON.stringify(
      formRendererRef.current?.getFormData?.() ?? currentFormData.current,
    );
    if (!sent) {
      toast({
        title: 'Failed to send audio',
        description: 'Connection issues detected',
        variant: 'destructive',
      });
      setRecordingMode('idle');
    }
  };

  // Recording start/stop handlers
  const handleRecordingStart = () => {
    setGlobalRecordingState(true);
    setHasProcessedCurrentTranscription(false); // Reset when starting new recording
  };

  const handleRecordingStop = () => {
    setGlobalRecordingState(false);
  };

  // LIVE AUDIO STREAM: chunks reach the server while the clinician speaks, so the
  // transcript is ready soon after they stop. Falls back to the upload path if off or unsupported.
  const liveStreamEnabled =
    import.meta.env.VITE_LIVE_AUDIO_STREAM !== 'false' &&
    typeof MediaRecorder !== 'undefined' &&
    MediaRecorder.isTypeSupported('audio/webm;codecs=opus');
  const liveStreamIdRef = React.useRef<string | null>(null);
  const liveStreamQueueRef = React.useRef<Promise<unknown>>(Promise.resolve());

  const blobToBase64 = (blob: Blob) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });

  const handleLiveStreamStart = () => {
    if (!liveStreamEnabled) return;
    if (!isConnected) {
      toast({
        title: 'Not connected',
        description: 'Recording will not be sent. Reconnecting, please record again.',
        variant: 'destructive',
      });
      connect();
      return;
    }
    const streamId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    liveStreamIdRef.current = streamId;
    liveStreamQueueRef.current = Promise.resolve();
    setRecordingMode('global');
    setActiveSectionPath(null);
    setCurrentlyProcessingPath(null);
    setTranscriptText('');
    setTranscription('');
    if (!startAudioStream(streamId)) liveStreamIdRef.current = null;
  };

  const handleLiveStreamChunk = (chunk: Blob) => {
    const streamId = liveStreamIdRef.current;
    if (!streamId) return;
    // Chunks are sent in recording order, one after another.
    liveStreamQueueRef.current = liveStreamQueueRef.current
      .then(() => blobToBase64(chunk))
      .then((base64) => {
        sendAudioChunk(streamId, base64);
      });
  };

  const handleLiveStreamEnd = () => {
    const streamId = liveStreamIdRef.current;
    liveStreamIdRef.current = null;
    if (!streamId) {
      toast({
        title: 'Recording not sent',
        description: 'The recording started while disconnected. Please record again.',
        variant: 'destructive',
      });
      return;
    }
    const formData = formRendererRef.current?.getFormData?.() ?? currentFormData.current ?? {};
    requestFormSnapshot.current = JSON.stringify(formData);
    liveStreamQueueRef.current = liveStreamQueueRef.current.then(() => {
      if (!endAudioStream(streamId, { formData })) {
        toast({
          title: 'Failed to send audio',
          description: 'Connection issues detected',
          variant: 'destructive',
        });
        setRecordingMode('idle');
      }
    });
  };

  // FIELD/SECTION AUDIO RECORDING
  const handleFieldAudioEncoded = (base64Audio: string, context: any) => {
    if (!isConnected) {
      toast({
        title: 'Not connected',
        description: 'Attempting to reconnect...',
        variant: 'destructive',
      });
      connect();
      return;
    }

    // Determine processing path
    const processingPath =
      context.sectionPath || context.planPath || context.testPath;
    if (!processingPath) {
      console.error('No processing path found in context:', context);
      return;
    }

    setRecordingStates((prev) => ({ ...prev, [processingPath]: false }));

    // Set processing state
    setRecordingMode('section');
    setCurrentlyProcessingPath(processingPath);
    if (context.sectionPath) {
      setActiveSectionPath(context.sectionPath);
    }

    // Clear global transcription
    if (transcriptText.trim()) {
      setTranscriptText('');
      setTranscription('');
    }

    const enhancedContext = {
      ...context,
      isGlobalRecording: false,
      recordingType: 'section',
      specificPath: processingPath,
    };

    const sent = sendAudio(base64Audio, enhancedContext);
    if (sent) requestFormSnapshot.current = JSON.stringify(
      formRendererRef.current?.getFormData?.() ?? currentFormData.current,
    );
    if (!sent) {
      toast({
        title: 'Failed to send audio',
        description: 'Connection issues detected',
        variant: 'destructive',
      });
      setCurrentlyProcessingPath(null);
      setActiveSectionPath(null);
      setRecordingMode('idle');
    }
  };

  // PROCESS GLOBAL TRANSCRIPTION
  const handleProcessTranscription = () => {
    if (!transcriptText.trim()) {
      toast({
        title: 'No transcription to process',
        description: 'Please record audio or enter text first',
        variant: 'destructive',
      });
      return;
    }

    // CHECK: Skip if transcription is "Empty Response"
    if (transcriptText.trim().toLowerCase() === 'empty response') {
      toast({
        title: 'Empty Response',
        description: 'No meaningful content to process',
        variant: 'destructive',
      });
      return;
    }

    if (!isConnected) {
      toast({
        title: 'Not connected',
        description: 'Please wait for connection',
        variant: 'destructive',
      });
      return;
    }

    setRecordingMode('global');
    setActiveSectionPath(null);
    setCurrentlyProcessingPath(null);
    setHasProcessedCurrentTranscription(true); // Mark as processed

    const context = {
      formKey,
      formData: formRendererRef.current?.getFormData?.() ?? currentFormData.current ?? {},
      isGlobalRecording: true,
      recordingType: 'global',
    };

    const sent = processTranscription(transcriptText, context);
    if (sent) requestFormSnapshot.current = JSON.stringify(
      formRendererRef.current?.getFormData?.() ?? currentFormData.current,
    );
    if (!sent) {
      toast({
        title: 'Failed to process transcription',
        description: 'Connection issues detected',
        variant: 'destructive',
      });
      setRecordingMode('idle');
      setHasProcessedCurrentTranscription(false); // Reset on failure
    }
  };

  // PROCESS FIELD TRANSCRIPTION
  const handleFieldTranscriptionProcess = (
    fieldTranscription: string,
    context: any
  ) => {
    if (!fieldTranscription.trim()) {
      toast({
        title: 'No transcription to process',
        description: 'Please record audio or enter text first',
        variant: 'destructive',
      });
      return;
    }

    // CHECK: Skip if transcription is "Empty Response"
    if (fieldTranscription.trim().toLowerCase() === 'empty response') {
      toast({
        variant: 'destructive',
        title: 'Empty Response',
        description: 'No meaningful content to process',
      });
      return;
    }

    if (!isConnected) {
      toast({
        title: 'Not connected',
        description: 'Attempting to reconnect...',
        variant: 'destructive',
      });
      connect();
      return;
    }

    // Determine processing path
    const processingPath =
      context.sectionPath || context.planPath || context.testPath;
    if (!processingPath) {
      console.error('No processing path found in context:', context);
      return;
    }

    // Set processing state
    setRecordingMode('section');
    setCurrentlyProcessingPath(processingPath);
    if (context.sectionPath) {
      setActiveSectionPath(context.sectionPath);
    }

    // Clear global transcription
    if (transcriptText.trim()) {
      setTranscriptText('');
      setTranscription('');
    }

    const enhancedContext = {
      ...context,
      isGlobalRecording: false,
      recordingType: 'section',
      specificPath: processingPath,
    };

    const sent = processTranscription(fieldTranscription, enhancedContext);
    if (sent) requestFormSnapshot.current = JSON.stringify(
      formRendererRef.current?.getFormData?.() ?? currentFormData.current,
    );
    if (!sent) {
      toast({
        title: 'Failed to process transcription',
        description: 'Connection issues detected',
        variant: 'destructive',
      });
      setCurrentlyProcessingPath(null);
      setActiveSectionPath(null);
      setRecordingMode('idle');
    }
  };

  // Handle global transcription text changes
  const handleGlobalTranscriptionChange = (text: string) => {
    // Don't update global transcription if we're processing a section
    if (
      currentlyProcessingPath ||
      (recordingMode === 'section' && activeSectionPath)
    ) {
      return;
    }

    setTranscription(text);
    setTranscriptText(text);
    setHasProcessedCurrentTranscription(false); // Reset when user manually changes text

    // Switch to global mode when user starts typing
    if (text.trim().length > 0 && recordingMode === 'idle') {
      setRecordingMode('global');
    }
  };

  // Auto-process handler - FIXED: Only process once per transcription
  const handleAutoProcess = () => {
    if (
      transcriptText.trim() &&
      isConnected &&
      !hasProcessedCurrentTranscription
    ) {
      handleProcessTranscription();
    } else if (hasProcessedCurrentTranscription) {
      console.log(
        'Skipping auto-process - already processed this transcription'
      );
    }
  };

  return {
    // States
    suggestions,
    isConnected,
    isConnecting,
    isProcessing,
    authFailed,
    recordingMode,
    transcription,
    transcriptText,
    recordingStates,
    audioRecorderKey,
    activeSectionPath,
    globalRecordingState,
    currentlyProcessingPath,

    // Actions
    handleAutoProcess,
    handleAudioEncoded,
    handleRecordingStop,
    handleRecordingStart,
    handleLiveStreamStart,
    handleLiveStreamChunk,
    handleLiveStreamEnd,
    liveStreamEnabled,
    handleFieldAudioEncoded,
    handleProcessTranscription,
    handleFieldTranscriptionProcess,
    handleGlobalTranscriptionChange,

    // Utilities
    resetSession,
    setSuggestions,
    setTranscription,
  };
};
