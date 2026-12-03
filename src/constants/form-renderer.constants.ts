export const FORM_SECTIONS = {
  firstAssessment: [
    'clinicalDetails',
    'subjectiveAssessment',
    'objectiveAssessment',
    'patientGoals',
    'provisionalDiagnosis',
    'recommendations',
    'advice',
    'doctorsNote',
  ],
  // Follow-up: the dashboard's section order. Advice is part of the plan.
  assessment: ['plan', 'objectiveAssessment', 'subjectiveAssessment', 'rpe'],
};

// Forms shown as collapsible cards with a progress track.
export const CARD_FORMS = ['firstAssessment', 'assessment'];
export const usesCardLayout = (formKey: string): boolean => CARD_FORMS.includes(formKey);

// Auto-processing delay in milliseconds
export const AUTO_PROCESS_DELAY = 5000;

// Processing queue retry delay
export const QUEUE_RETRY_DELAY = 100;

// Next queue processing delay after completion
export const NEXT_QUEUE_DELAY = 500;

// Display labels that match the dashboard's wording. Keys not listed fall back
// to the camelCase-to-words version of the field name.
export const SECTION_LABELS: Record<string, string> = {
  plan: 'Plans',
  rpe: 'RPE',
  clinicalDetails: 'Clinical Details',
  subjectiveAssessment: 'Subjective Assessment',
  objectiveAssessment: 'Objective Assessments',
  patientGoals: 'Patient Goals',
  provisionalDiagnosis: 'Provisional Diagnosis',
  recommendations: 'Recommendations',
  advice: 'Advice',
  doctorsNote: 'Clinical Notes',
};

export const FIELD_LABELS: Record<string, string> = {
  chiefComplaints: 'Chief Complaints',
  clientHistory: 'Clinical History',
  nprs: 'NPRS (0–10)',
  unitName: 'Unit',
  sessionCount: 'Sessions',
  dataType: 'Data Type',
  targetDate: 'Target Date',
  shortTermGoals: 'Short-Term Goals',
  longTermGoals: 'Long-Term Goals',
  doctorsNote: 'Clinical Notes',
};

// Grid layout for repeatable rows in the first-assessment form. Keys listed in
// wideKeys span all columns. Rows without an entry use the default stacked layout.
export const ARRAY_ITEM_LAYOUTS: Record<string, { container: string; wideKeys?: string[]; keyClasses?: Record<string, string> }> = {
  'objectiveAssessment.tests': {
    container: 'grid grid-cols-1 gap-3 sm:grid-cols-3',
    wideKeys: ['comments'],
  },
  'patientGoals.shortTermGoals': { container: 'grid grid-cols-1 gap-3 sm:grid-cols-[1fr_12rem]' },
  'patientGoals.longTermGoals': { container: 'grid grid-cols-1 gap-3 sm:grid-cols-[1fr_12rem]' },
  recommendations: {
    container: 'grid grid-cols-2 gap-3 sm:grid-cols-[2fr_1fr_1fr]',
    keyClasses: { sessionType: 'col-span-2 sm:col-span-1' },
  },
};

// Fields that take numbers and render as number inputs, even when blank (null).
export const NUMBER_FIELDS = ['frequency', 'sessionCount'];
