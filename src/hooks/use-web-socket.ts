import React from 'react';
import { useToast } from '@/hooks/use-toast';
import { WebSocketMessage } from '@/types/form';

// Close codes the agent backend uses when it refuses a connection. Reconnecting cannot help after these.
const REFUSED_CODES = [4401, 4403];

interface WebSocketOptions {
  url: string;
  /** The token that proves who is asking (a dashboard handoff or the clinician's login), or null if there is none. */
  getAuthToken?: () => Promise<string | null>;
  /** The server refused or ended this connection's access. */
  onAuthFailed?: () => void;
  onOpen?: () => void;
  onClose?: () => void;
  onError?: (error: Event) => void;
  /** false: not applied (the form was edited meanwhile). 'unchanged': applied, but nothing in the form changed. */
  onFormData?: (formData: any) => void | boolean | 'unchanged';
  onPartial?: (text: string) => void;
}

export function useWebSocket(options: WebSocketOptions) {
  const { toast } = useToast();
  const callbacks = React.useRef(options);
  callbacks.current = options;
  const [formData, setFormData] = React.useState<any>(null);
  const [isConnected, setIsConnected] = React.useState(false);
  const [isConnecting, setIsConnecting] = React.useState(false);
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [authFailed, setAuthFailed] = React.useState(false);
  const [error, setError] = React.useState<Event | null>(null);
  const [transcription, setTranscription] = React.useState('');
  const [suggestions, setSuggestions] = React.useState<any>(null);
  const [recommendations, setRecommendations] = React.useState<any>(null);
  const wsRef = React.useRef<WebSocket | null>(null);
  const processingSession = React.useRef(crypto.randomUUID());
  const resetProcessingSession = React.useCallback(() => {
    processingSession.current = crypto.randomUUID();
    setFormData(null);
    setRecommendations(null);
  }, []);
  const intentionalClose = React.useRef(false);
  const authRefused = React.useRef(false);
  const authenticated = React.useRef(false);
  // Looking up the token is asynchronous: only the newest connect() may go on to open a socket.
  const connectGeneration = React.useRef(0);
  const connecting = React.useRef(false);
  const reconnectAttempts = React.useRef(0);
  const reconnectTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const heartbeatTimer = React.useRef<ReturnType<typeof setInterval> | null>(null);
  const requestTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastActivity = React.useRef(0);
  const sequence = React.useRef(0);
  const lastRequestId = React.useRef<string | null>(null);
  const pending = React.useRef<{ id: string; expectsForm: boolean } | null>(null);
  const connectRef = React.useRef<() => void>(() => {});

  const finishRequest = React.useCallback(() => {
    if (requestTimer.current !== null) clearTimeout(requestTimer.current);
    requestTimer.current = null;
    pending.current = null;
    setIsProcessing(false);
  }, []);

  const clearConnectionTimers = React.useCallback(() => {
    if (heartbeatTimer.current !== null) clearInterval(heartbeatTimer.current);
    if (reconnectTimer.current !== null) clearTimeout(reconnectTimer.current);
    heartbeatTimer.current = null;
    reconnectTimer.current = null;
  }, []);

  const disconnect = React.useCallback(() => {
    intentionalClose.current = true;
    connectGeneration.current += 1;
    connecting.current = false;
    clearConnectionTimers();
    finishRequest();
    lastRequestId.current = null;
    const socket = wsRef.current;
    wsRef.current = null;
    // Detached handlers prevent a deliberate close/unmount from reconnecting.
    if (socket) {
      socket.onopen = socket.onmessage = socket.onclose = socket.onerror = null;
      socket.close();
    }
    setIsConnected(false);
    setIsConnecting(false);
  }, [clearConnectionTimers, finishRequest]);

  const connect = React.useCallback(() => {
    if (wsRef.current && wsRef.current.readyState !== WebSocket.CLOSED) return;
    if (connecting.current) return;
    intentionalClose.current = false;
    clearConnectionTimers();
    setIsConnecting(true);
    connecting.current = true;
    const generation = ++connectGeneration.current;
    void (async () => {
    let token: string | null = null;
    try {
      token = (await callbacks.current.getAuthToken?.()) ?? null;
    } catch {
      token = null;
    }
    if (generation !== connectGeneration.current) return; // disconnected, or connected again, meanwhile
    connecting.current = false;
    // With nothing to prove who is asking, the server would only refuse: do not even try.
    if (!token) {
      authRefused.current = true;
      setAuthFailed(true);
      setIsConnecting(false);
      callbacks.current.onAuthFailed?.();
      return;
    }
    try {
      const socket = new WebSocket(options.url);
      wsRef.current = socket;
      authenticated.current = false;
      socket.onopen = () => {
        if (wsRef.current !== socket || intentionalClose.current) return;
        lastActivity.current = Date.now();
        // The first message proves who is asking; the server reads nothing else before it.
        socket.send(JSON.stringify({ payloadType: 'authentication', token }));
        heartbeatTimer.current = setInterval(() => {
          if (Date.now() - lastActivity.current > 90000) socket.close();
        }, 15000);
      };
      socket.onclose = (closeEvent) => {
        if (wsRef.current !== socket) return;
        wsRef.current = null;
        clearConnectionTimers();
        finishRequest();
        lastRequestId.current = null;
        setIsConnected(false);
        setIsConnecting(false);
        if (REFUSED_CODES.includes(closeEvent?.code)) {
          authRefused.current = true;
          setAuthFailed(true);
          callbacks.current.onAuthFailed?.();
          return;
        }
        if (!intentionalClose.current && !authRefused.current && reconnectAttempts.current < 20) {
          const delay = Math.min(1000 * Math.pow(1.5, ++reconnectAttempts.current), 10000);
          reconnectTimer.current = setTimeout(() => connectRef.current(), delay);
        } else callbacks.current.onClose?.();
      };
      socket.onerror = (event) => {
        if (wsRef.current !== socket) return;
        setError(event);
        callbacks.current.onError?.(event);
        socket.close();
      };
      socket.onmessage = (event) => {
        if (wsRef.current !== socket) return;
        lastActivity.current = Date.now();
        try {
          const data = JSON.parse(event.data);
          if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid response');
          if (data.type === 'server_ping') {
            socket.send(JSON.stringify({ type: 'server_pong', ping_number: data.ping_number }));
            return;
          }
          if (data.type === 'pong') return;
          if (data.type === 'authenticated') {
            // Only now is the connection usable: the server has accepted who is asking.
            const wasConnected = authenticated.current;
            authenticated.current = true;
            authRefused.current = false;
            setAuthFailed(false);
            setIsConnected(true);
            setIsConnecting(false);
            setError(null);
            reconnectAttempts.current = 0;
            if (!wasConnected) callbacks.current.onOpen?.();
            return;
          }
          if (data.type === 'auth_failed') {
            authRefused.current = true;
            setAuthFailed(true);
            finishRequest();
            callbacks.current.onAuthFailed?.();
            return;
          }
          // New servers echo IDs. Untagged responses remain supported during rollout.
          if (data.requestId && data.requestId !== lastRequestId.current) return;
          if (data.error) {
            finishRequest();
            toast({ title: 'Error from server', description: data.error, variant: 'destructive' });
            return;
          }
          if (data.partialTranscription !== undefined) {
            // Interim text while the clinician is still speaking; never a final transcript.
            callbacks.current.onPartial?.(data.partialTranscription);
            return;
          }
          if (data.transcription !== undefined) {
            setTranscription(data.transcription);
            if (!pending.current?.expectsForm || data.processingComplete) finishRequest();
          }
          const receivedForm = data.formData ?? data.form_data;
          if (receivedForm) {
            setFormData(receivedForm);
            setTranscription('');
            finishRequest();
            // Exactly one normalized callback, including for older snake-case responses.
            const applied = callbacks.current.onFormData?.({ ...data, payloadType: 'structured', formData: receivedForm });
            if (applied === 'unchanged') toast({ title: 'No changes', description: 'That recording did not change the form' });
            else if (applied !== false) toast({ title: 'Form Updated', description: 'Form data has been processed and updated' });
          }
          if (data.suggestions !== undefined) setSuggestions(data.suggestions);
          if (data.realTimeRecommendations !== undefined) setRecommendations(data.realTimeRecommendations);
        } catch {
          finishRequest();
          toast({ title: 'Processing Error', description: 'Failed to parse server response', variant: 'destructive' });
        }
      };
    } catch {
      setIsConnecting(false);
      toast({ title: 'Connection Error', description: 'Failed to connect to transcription service', variant: 'destructive' });
    }
    })();
  }, [options.url, clearConnectionTimers, finishRequest, toast]);
  connectRef.current = connect;

  React.useEffect(() => () => disconnect(), [disconnect, options.url]);

  // One request in flight at a time: sets the busy flag (the recorder and send button disable on it),
  // the id replies are matched on, and the timeout. Every way of sending a request goes through here.
  const beginRequest = React.useCallback((socket: WebSocket, expectsForm: boolean) => {
    if (requestTimer.current !== null) clearTimeout(requestTimer.current);
    const id = `${Date.now()}-${++sequence.current}`;
    pending.current = { id, expectsForm };
    lastRequestId.current = id;
    setIsProcessing(true);
    setSuggestions(null);
    setRecommendations(null);
    requestTimer.current = setTimeout(() => {
      finishRequest();
      lastRequestId.current = null;
      toast({ title: 'Processing timed out', description: 'Please reconnect and try again.', variant: 'destructive' });
      socket.close();
    }, 180000);
    return id;
  }, [finishRequest, toast]);

  const sendMessage = React.useCallback((message: WebSocketMessage) => {
    const socket = wsRef.current;
    if (socket?.readyState !== WebSocket.OPEN || pending.current) return false;
    const expectsForm = !!(message.formData || message.form_data) &&
      (!!message.text || message.mode !== 'transcribe_only');
    const id = beginRequest(socket, expectsForm);
    try {
      socket.send(JSON.stringify({ ...message, requestId: id }));
      return true;
    } catch {
      finishRequest();
      socket.close();
      return false;
    }
  }, [beginRequest, finishRequest]);

  const identity = () => ({
    userId: localStorage.getItem('userId') || '',
    AppointmentId: localStorage.getItem('appointmentId') || '',
    formKey: localStorage.getItem('formKey') || 'assessment',
    processingSessionId: processingSession.current,
  });
  const sendAudio = React.useCallback((base64Audio: string, currentFormData?: any) => {
    const context = identity();
    const form = currentFormData
      ? transformFormDataForAPI(currentFormData.formData || currentFormData, context.formKey)
      : undefined;
    return sendMessage({
      ...context,
      payloadType: 'audio',
      mode: form ? 'form_fill' : 'transcribe_only',
      audio: base64Audio.startsWith('data:') ? base64Audio : `data:audio/wav;base64,${base64Audio}`,
      formData: form,
    });
  }, [sendMessage]);
  // Live recording: streamed chunks bypass the one-request-at-a-time guard in sendMessage.
  const sendStreamMessage = React.useCallback((message: Record<string, unknown>) => {
    const socket = wsRef.current;
    if (socket?.readyState !== WebSocket.OPEN) return false;
    socket.send(JSON.stringify({ payloadType: 'audio_stream', ...message }));
    return true;
  }, []);
  const startAudioStream = React.useCallback((streamId: string) => (
    sendStreamMessage({ action: 'start', streamId, ...identity() })
  ), [sendStreamMessage]);
  const sendAudioChunk = React.useCallback((streamId: string, base64Chunk: string) => (
    sendStreamMessage({ action: 'chunk', streamId, audio: base64Chunk })
  ), [sendStreamMessage]);
  const endAudioStream = React.useCallback((streamId: string, currentFormData?: any) => {
    const context = identity();
    const form = currentFormData
      ? transformFormDataForAPI(currentFormData.formData || currentFormData, context.formKey)
      : undefined;
    const sent = sendStreamMessage({ action: 'end', streamId, formData: form });
    // The stop of a live recording is a request like any other. Without marking it, the send button and
    // the recorder stayed enabled while it was processed, and a second request ran the AI mapping again.
    const socket = wsRef.current;
    if (sent && socket) beginRequest(socket, !!form);
    return sent;
  }, [sendStreamMessage, beginRequest]);

  const processTranscription = React.useCallback((text: string, currentFormData?: any) => {
    if (!text.trim() || !currentFormData) return false;
    const context = identity();
    return sendMessage({
      ...context,
      payloadType: 'text',
      mode: 'form_fill',
      text,
      formData: transformFormDataForAPI(currentFormData.formData || currentFormData, context.formKey),
    });
  }, [sendMessage]);

  return {
    isConnected, isConnecting, isProcessing, authFailed, error, connect, disconnect,
    sendMessage, sendAudio, processTranscription, startAudioStream, sendAudioChunk, endAudioStream,
    transcription, formData,
    suggestions, recommendations, setTranscription, setSuggestions, setRecommendations, resetProcessingSession,
  };
}

// The form is sent exactly as the clinician sees it. The backend fills it in that same shape.
const transformFormDataForAPI = (formData: any, _formKey?: string) => formData || {};
