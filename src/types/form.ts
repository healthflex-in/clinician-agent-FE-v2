export type TestValue = {
  testName: string;
  unitName: string;
  comments: string;
  value: string | number;
  leftValue: string | number;
  rightValue: string | number;
};

export type ExercisePlan = {
  exercise: string;
  comments: string;
  set: {
    load: number;
    unit: string;
    repetitions: number;
  };
  duration: {
    value: number;
    unit: string;
  };
};

// First assessment (dashboard field set, see schemas/form-schemas.ts)
export type ClinicalDetail = {
  chiefComplaints: string;
  clientHistory: string;
  nprs: string;
};

export type SubjectiveAssessment = {
  assessment: string;
};

export type PatientGoalEntry = {
  goal: string;
  targetDate: string;
};

export type PatientGoals = {
  shortTermGoals: PatientGoalEntry[];
  longTermGoals: PatientGoalEntry[];
};

export type ProvisionalDiagnosis = {
  diagnosis: string;
};

export type Recommendation = {
  sessionType: string;
  /** DAILY, WEEKLY, MONTHLY or ONE_TIME, as the dashboard stores it. */
  frequency: string | null;
  sessionCount: number | null;
};

export type Advice = {
  advice: string;
};

export type SubjectiveInput = {
  inputs: string;
};

// Form data structures
export interface PhysioForm {
  record: string;
  tests: TestValue[];
}

export interface SncForm {
  advice: string;
  record: string;
  plans: ExercisePlan[];
}

export interface FirstAssessmentForm {
  clinicalDetails: ClinicalDetail;
  subjectiveAssessment: SubjectiveAssessment;
  objectiveAssessment: {
    tests: TestValue[];
  };
  patientGoals: PatientGoals;
  provisionalDiagnosis: ProvisionalDiagnosis;
  recommendations: Recommendation[];
  advice: Advice;
  doctorsNote: string;
}

export interface AssessmentForm {
  plan: {
    advice: string;
    record: string;
    plans: ExercisePlan[];
  };
  subjectiveAssessment: {
    assessment: string;
    record: string;
  };
  objectiveAssessment: {
    record: string;
    tests: TestValue[];
  };
  rpe: {
    value: number;
    record: string;
  };
}

// Combined form type for the agent report
export interface AgentReport {
  _id?: string;
  createdAt?: string;
  updatedAt?: string;
  version?: number;
  isActive?: boolean;
  isFilledCompletely?: boolean;
  snc?: SncForm | any;
  physio?: PhysioForm | TestValue[] | any;
  firstAssessment?: FirstAssessmentForm | any;
  assessment?: AssessmentForm | any;
  patient?: string;
  center?: string;
  appointment?: string;
}

// Server expected format for each form field
export interface ServerFormData {
  [key: string]: any;
}

// WebSocket message types
export interface WebSocketMessage {
  payloadType: 'audio' | 'text' | 'structured' | 'authentication';
  audio?: string;
  userId?: string;
  appointmentId?: string;
  formKey?: string;
  formIndex?: number;
  operation_mode?: string;
  text?: string;
  formData?: any;
  form_data?: any;
  apiKey?: string;
  [key: string]: any;
}

export interface ServerResponse {
  transcription?: string;
  form_data?: any;
  formData?: any;
  payloadType?: string;
  suggestions?: string;
  realTimeRecommendations?: string;
  error?: string;
  [key: string]: any;
}
