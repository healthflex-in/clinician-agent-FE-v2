import React from 'react';
import { useParams } from 'react-router-dom';

import { useToast } from '@/hooks/use-toast';
import formSchemas from '@/schemas/form-schemas';
import { ThemeProvider } from '@/styles/theme-provider';
import { FormRendererRef } from '@/types/form-renderer.types';

// Phase 1: Permission Management
import { useMicrophonePermission } from '@/hooks';
import {
  MicrophonePermissionDialog,
  PermissionLoadingState,
} from '@/components/audio';

// Phase 2: Voice Recorder Management
import { useVoiceRecorder } from '@/hooks';
import { VoiceRecorderSection } from '@/components/audio';

// Phase 3: Form Management
import { useFormManagement } from '@/hooks';
import { FormSection } from '@/components/sections';
import { ProgressRibbon } from '@/components/forms/progress-ribbon';
import { NoteView } from '@/components/forms/note-view';
import { FormTitle, PageHeader } from '@/components/layout/page-header';
import { AUTO_SUBMIT_ENABLED, usesCardLayout } from '@/constants';
import { sectionProgress } from '@/utils/section-progress';
import { AccessEnded } from '@/auth/access-ended';
import { saveButtonState } from '@/utils/save-button';

// Import global styles
import '@/styles/globalStyles.css';

type FormPageParams = {
  formKey: string;
  patientId: string;
  appointmentId: string;
};

const FormPage = () => {
  const { toast } = useToast();
  const {
    formKey = 'assessment', // CHANGED: from 'physio' to 'assessment'
    patientId,
    appointmentId,
  } = useParams<FormPageParams>();

  const formRendererRef = React.useRef<FormRendererRef>(null);
  const pageTitle = formKey === 'firstAssessment' ? 'First Assessment' : formKey === 'assessment' ? 'Follow-up Assessment' : formKey;

  // Initialize schema based on formKey
  const schema =
    formSchemas[formKey as keyof typeof formSchemas] || formSchemas.assessment; // CHANGED: fallback from physio to assessment

  // PHASE 1: Permission Management
  const {
    permissionError,
    microphonePermission,
    showPermissionDialog,
    setShowPermissionDialog,
    handleRequestPermission,
  } = useMicrophonePermission();

  // PHASE 3: Form Management (before voice recorder since it depends on formData)
  const {
    formData,
    isSubmitting,
    reportId,
    patientName,
    isInitialLoadComplete, // ADDED: Get loading state from hook
    handleFormChange,
    handleFormSubmit,
    handleFormReset,
    resetVersion,
    setFormData,
  } = useFormManagement({
    formKey,
    patientId: patientId || '',
    appointmentId: appointmentId || '',
  });

  // PHASE 2: Voice Recorder Management - FIXED: Added formRendererRef
  const {
    // WebSocket states
    isConnected,
    suggestions,
    isConnecting,
    isProcessing,
    transcription,

    // Recording states
    recordingMode,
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
    authFailed,
  } = useVoiceRecorder({
    microphonePermission,
    formKey,
    formData,
    formRendererRef, // FIXED: Pass the ref
    patientId,
    appointmentId,
  });

  const saveState = saveButtonState({ isSubmitting, isProcessing });

  // Full reset: clear the renderer's internal reducer (what the fields actually
  // render from) AND the parent form state / localStorage. Clearing only the
  // parent state (handleFormReset) leaves the renderer's own state on screen.
  const handleFullReset = React.useCallback(() => {
    resetSession();
    if (formRendererRef.current) {
      formRendererRef.current.resetForm();
    }
    handleFormReset();
  }, [handleFormReset, resetSession]);

  // Form transcription clearing handlers
  const handleSectionTranscriptionClear = (sectionPath: string) => {
    if (formRendererRef.current) {
      formRendererRef.current.clearSectionTranscription(sectionPath);
    }
  };

  const handlePlanTranscriptionClear = (planPath: string) => {
    if (formRendererRef.current) {
      formRendererRef.current.clearPlanTranscription(planPath);
    }
  };

  // Validate form schema
  React.useEffect(() => {
    if (formKey && !(formKey in formSchemas)) {
      toast({
        title: 'Invalid Form',
        description: `Form type '${formKey}' does not exist`,
        variant: 'destructive',
      });
      console.error(`Invalid form key: ${formKey}`);
    }
  }, [formKey, toast]);

  // The server refused, or ended, this visit's access: say so, and keep what was typed.
  if (authFailed) return <AccessEnded />;

  // Show loading state while checking permissions
  if (microphonePermission === 'checking') {
    return (
      <ThemeProvider>
        <div className="min-h-screen bg-stance-steel flex items-center justify-center">
          <PermissionLoadingState />
        </div>
      </ThemeProvider>
    );
  }

  if (!isInitialLoadComplete) {
    return (
      <ThemeProvider>
        <div className="min-h-screen bg-stance-steel flex flex-col items-center justify-center">
          <div className="text-center space-y-4">
            <div className="animate-spin rounded-full h-8 w-8 border-2 border-stance-neon border-t-transparent mx-auto" />
            <p className="text-white/60 text-sm">Loading form data...</p>
            <p className="text-xs text-white/30">
              Fetching patient information and initializing report...
            </p>
          </div>
        </div>
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider>
      <div
        className="h-[100dvh] bg-stance-steel flex flex-col overflow-hidden"
        style={{ paddingTop: 'env(safe-area-inset-top)', paddingLeft: 'env(safe-area-inset-left)', paddingRight: 'env(safe-area-inset-right)' }}
      >
        {/* PHASE 1: Microphone Permission Dialog */}
        <MicrophonePermissionDialog
          open={showPermissionDialog}
          permissionError={permissionError}
          microphonePermission={microphonePermission}
          onRequestPermission={handleRequestPermission}
          onOpenChange={(open) => {
            if (!open && microphonePermission !== 'prompt') {
              setShowPermissionDialog(false);
            }
          }}
        />

        <PageHeader patientName={patientName} isConnected={isConnected} />

        {/* Panel: a straight edge under the bar, a soft gradient in its lower part, progress under the title */}
        <div className="stance-panel relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden">
          <FormTitle title={pageTitle} />
          {usesCardLayout(formKey) && <ProgressRibbon sections={sectionProgress(schema, formData, formKey)} />}

        <main className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="flex min-h-0 flex-1 flex-col">

            {/* Scrollable form area */}
            <div className="flex-1 min-h-0 overflow-y-auto
                            [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-stance-steel/20 [&::-webkit-scrollbar-thumb]:rounded-full">
              <div className="mx-auto max-w-3xl space-y-6 px-4 pb-6 pt-3 sm:px-5">
                {/* Version B: the note is what the clinician sees. The form stays mounted but hidden, so it
                    still receives the dictation and Save reads the same state as before. */}
                <NoteView
                  key={`${appointmentId}:${formKey}:${resetVersion}`}
                  formKey={formKey}
                  formData={formData}
                  onEdit={(path, value) => formRendererRef.current?.updateField(path, value)}
                />
                <div className="hidden" aria-hidden="true">
                <FormSection
                  key={`${appointmentId}:${formKey}:${resetVersion}`}
                  schema={schema}
                  formKey={formKey}
                  formData={formData}
                  patientName={patientName}
                  isConnected={isConnected}
                  isProcessing={isProcessing}
                  patientId={patientId || ''}
                  recordingMode={recordingMode}
                  transcription={transcription}
                  formRendererRef={formRendererRef}
                  recordingStates={recordingStates}
                  appointmentId={appointmentId || ''}
                  activeSectionPath={activeSectionPath}
                  currentlyProcessingPath={currentlyProcessingPath}
                  onFormChange={handleFormChange}
                  onRecordingStop={handleRecordingStop}
                  onRecordingStart={handleRecordingStart}
                  onAudioRecorded={handleFieldAudioEncoded}
                  onPlanTranscriptionClear={handlePlanTranscriptionClear}
                  onTranscriptionProcess={handleFieldTranscriptionProcess}
                  onSectionTranscriptionClear={handleSectionTranscriptionClear}
                  autoSubmitOnLLMUpdate={AUTO_SUBMIT_ENABLED}
                  autoSubmitDelay={3000}
                />
                </div>
              </div>
            </div>

            {/* Bottom dock — recorder + actions, always visible */}
            <div className="bg-transparent">
              <div className="max-w-3xl mx-auto">
                {/* Voice Recorder compact strip */}
                <div className="px-4 pt-1 pb-0">
                  <VoiceRecorderSection
                    isConnected={isConnected}
                    suggestions={suggestions}
                    isConnecting={isConnecting}
                    isProcessing={isProcessing}
                    recordingMode={recordingMode}
                    transcriptText={transcriptText}
                    audioRecorderKey={audioRecorderKey}
                    microphonePermission={microphonePermission}
                    globalRecordingState={globalRecordingState}
                    currentlyProcessingPath={currentlyProcessingPath}
                    setSuggestions={setSuggestions}
                    onAutoProcess={handleAutoProcess}
                    onAudioEncoded={handleAudioEncoded}
                    onRecordingStop={() => handleRecordingStop()}
                    onRecordingStart={() => {
                      handleRecordingStart();
                      handleLiveStreamStart();
                    }}
                    onStreamChunk={liveStreamEnabled ? handleLiveStreamChunk : undefined}
                    onStreamEnd={liveStreamEnabled ? handleLiveStreamEnd : undefined}
                    onProcessTranscription={handleProcessTranscription}
                    onShowPermissionDialog={() => setShowPermissionDialog(true)}
                    onGlobalTranscriptionChange={handleGlobalTranscriptionChange}
                  />
                </div>

                {/* Action buttons — right-aligned, with safe-area bottom padding */}
                <div className="px-4 pt-1 pb-2 flex items-center justify-end gap-3" style={{ paddingBottom: 'max(8px, env(safe-area-inset-bottom, 8px))' }}>
                  <button
                    onClick={handleFullReset}
                    className="flex items-center gap-1.5 text-sm text-stance-steel/40 hover:text-stance-steel/70 transition-colors px-3 py-2"
                  >
                    <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
                    Reset
                  </button>
                  <button
                    onClick={() => {
                      const currentFormData = formRendererRef.current?.getFormData();
                      formRendererRef.current?.cancelPendingAutoSubmit();
                      void handleFormSubmit(currentFormData);
                    }}
                    disabled={saveState.disabled}
                    className="flex items-center gap-2 h-10 px-6 bg-stance-steel text-white text-sm font-bold rounded-xl hover:bg-stance-steel/90 active:scale-[0.98] transition-all shadow-md ring-2 ring-stance-neon ring-offset-2 ring-offset-[#F5F8F5] disabled:opacity-50"
                  >
                    {saveState.label}
                    {!saveState.disabled && <span className="text-stance-neon">→</span>}
                  </button>
                </div>
              </div>
            </div>

          </div>
        </main>
        </div>
      </div>
    </ThemeProvider>
  );
};


export default FormPage;
