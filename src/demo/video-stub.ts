/**
 * Video stub: these appointments open blank so the Version A / B comparison can be recorded by dictating. Remove this file and its use in use-form-management after the video.
 */
const DEMO_APPOINTMENT_ID = '6a9e878c96c40c3ef2dd9a92';

// A follow-up that opens empty, whatever a draft or the saved report holds, so dictation starts clean.
const blankFollowUp = () => ({
  plan: { advice: '', plans: [] },
  objectiveAssessment: { tests: [] },
  subjectiveAssessment: { assessment: '' },
  rpe: { value: 0 },
});

// A first assessment that opens empty, whatever a draft or the saved report holds, so dictation starts clean.
const BLANK_FIRST_ASSESSMENT_ID = '6ad9acf58e2c214e39795b6d';
const blankFirstAssessment = () => ({
  clinicalDetails: { chiefComplaints: '', clientHistory: '', nprs: '' },
  subjectiveAssessment: { assessment: '' },
  objectiveAssessment: { tests: [] },
  patientGoals: { shortTermGoals: [], longTermGoals: [] },
  provisionalDiagnosis: { diagnosis: '' },
  recommendations: [],
  advice: { advice: '' },
  doctorsNote: '',
});

export function videoStub(appointmentId: string, formKey: string): any | null {
  if (appointmentId === DEMO_APPOINTMENT_ID && formKey === 'assessment') return blankFollowUp();
  if (appointmentId === BLANK_FIRST_ASSESSMENT_ID && formKey === 'firstAssessment') return blankFirstAssessment();
  return null;
}
