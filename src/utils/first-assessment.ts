import { toFrequency, toSessionType } from './recommendation-options';

/** Fields verified against the configured report API. */
export const FIRST_ASSESSMENT_FIELDS = `
  clinicalDetails { chiefComplaints clientHistory nprs }
  subjectiveAssessment { assessment }
  objectiveAssessment { tests { objectId testName unitName value left right positiveNegative leftPositiveNegative rightPositiveNegative dataType comments } }
  patientGoals { shortTermGoals { goal targetDate } longTermGoals { goal targetDate } }
  provisionalDiagnosis { diagnosis }
  recommendations { sessionType frequency sessionCount }
  advice { advice }
  doctorsNote
`;

const str = (value: any): string => (value === null || value === undefined ? '' : String(value));
const numberOrNull = (value: any): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

/**
 * Converts a first-assessment form, in either the dashboard shape or the older
 * API/records shape, into the dashboard shape defined in form-schemas.ts.
 * Dashboard-shape input passes through unchanged, so this is safe to apply twice.
 *
 * Display-only for now: the save payload is not changed by this function.
 */
/**
 * A saved First Assessment test as the clinician's row. The dashboard keeps a Positive/Negative result in
 * its result fields, so it becomes the word the clinician sees and says ("Negative") in value / left / right.
 * Nothing else is changed. The save leaves out a box with nothing in it, so a missing one is shown empty.
 */
function firstAssessmentTestToForm(test: any) {
  const { positiveNegative, leftPositiveNegative, rightPositiveNegative, ...rest } = test ?? {};
  return {
    ...rest,
    value: resultText(positiveNegative) || (rest.value ?? ''),
    left: resultText(leftPositiveNegative) || (rest.left ?? ''),
    right: resultText(rightPositiveNegative) || (rest.right ?? ''),
  };
}

export function toDashboardFirstAssessment(input: any) {
  const src = input ?? {};
  const cd = src.clinicalDetails ?? {};
  const objective = src.objectiveAssessment
    ?? (Array.isArray(src.objectiveAssessments) ? src.objectiveAssessments[0] : undefined)
    ?? { tests: [] };
  const subjectiveRaw = src.subjectiveAssessment;
  const subjectiveRows = Array.isArray(src.subjectiveAssessments) ? src.subjectiveAssessments : [];

  return {
    clinicalDetails: {
      chiefComplaints: str(cd.chiefComplaints ?? cd.chiefComplaint),
      clientHistory: str(cd.clientHistory ?? cd.clinicalHistory),
      nprs: cd.nprs === null || cd.nprs === undefined ? '' : str(cd.nprs),
    },
    subjectiveAssessment: {
      assessment: typeof subjectiveRaw === 'object' && subjectiveRaw && 'assessment' in subjectiveRaw
        ? str(subjectiveRaw.assessment)
        : subjectiveRows
            .map((row: any) => [row?.testName, row?.conclusion].filter(Boolean).join(': '))
            .filter(Boolean)
            .join('\n'),
    },
    objectiveAssessment: {
      // Results come back as words ("Negative"); everything else, the catalogue id included, is kept as saved.
      tests: Array.isArray(objective.tests) ? objective.tests.map(firstAssessmentTestToForm) : [],
    },
    patientGoals: {
      shortTermGoals: src.patientGoals?.shortTermGoals
        ?? (Array.isArray(src.subjectiveGoals)
          ? src.subjectiveGoals.map((g: any) => ({ goal: str(g?.goalDetails ?? g?.goal), targetDate: str(g?.targetDate) }))
          : []),
      longTermGoals: src.patientGoals?.longTermGoals
        ?? (Array.isArray(src.objectiveGoals)
          ? src.objectiveGoals.map((g: any) => ({ goal: str(g?.goalName ?? g?.goal), targetDate: str(g?.targetDate) }))
          : []),
    },
    provisionalDiagnosis: { diagnosis: str(src.provisionalDiagnosis?.diagnosis) },
    recommendations: (Array.isArray(src.recommendations)
      ? src.recommendations
      : Array.isArray(src.recommendation)
        ? src.recommendation
        : []
    ).map((r: any) => ({
      sessionType: toSessionType(r?.sessionType),
      frequency: toFrequency(r?.frequency ?? r?.sessionFrequency),
      sessionCount: numberOrNull(r?.sessionCount),
    })),
    advice: { advice: str(src.advice?.advice ?? src.patientAdvice?.adviceDetails) },
    doctorsNote: str(src.doctorsNote),
  };
}

export function firstAssessmentToForm(saved: any) {
  if (!saved) return null;
  const { objectiveAssessments, ...rest } = saved;
  if (Array.isArray(objectiveAssessments) && objectiveAssessments.length > 1) {
    throw new Error('Multiple objective assessment groups need a supported editor');
  }
  return {
    ...rest,
    objectiveAssessment: rest.objectiveAssessment ?? objectiveAssessments?.[0] ?? { tests: [] },
  };
}

/** Fields of a saved follow-up, as the dashboard API stores them (typed numbers and result fields). */
export const ASSESSMENT_FIELDS = `
  plan { advice record plans { exercise comments set { repetitions load unit } duration { value unit } } }
  subjectiveAssessment { assessment record }
  objectiveAssessment { record tests { objectId testName unitName dataType value left right positiveNegative leftPositiveNegative rightPositiveNegative comments } }
  rpe { value record }
`;

const RESULT_TEXT: Record<string, string> = { POSITIVE: 'Positive', NEGATIVE: 'Negative' };
const resultText = (value: any): string => RESULT_TEXT[String(value ?? '').toUpperCase()] ?? '';

/** A stored objective test as the clinician's row: results are text, like the first assessment. */
export function storedTestToForm(test: any) {
  return {
    ...(str(test?.objectId) ? { objectId: str(test.objectId) } : {}),
    testName: str(test?.testName),
    unitName: str(test?.unitName),
    value: resultText(test?.positiveNegative) || str(test?.value),
    dataType: str(test?.dataType),
    left: resultText(test?.leftPositiveNegative) || str(test?.left),
    right: resultText(test?.rightPositiveNegative) || str(test?.right),
    comments: str(test?.comments),
  };
}

export function assessmentToForm(saved: any) {
  if (!saved) return null;
  const groups = Array.isArray(saved.objectiveAssessment)
    ? saved.objectiveAssessment
    : saved.objectiveAssessment ? [saved.objectiveAssessment] : [];
  const tests = groups.flatMap((group: any) => (Array.isArray(group?.tests) ? group.tests : []));
  return {
    plan: {
      advice: saved.plan?.advice ?? '',
      plans: Array.isArray(saved.plan?.plans) ? saved.plan.plans.map((plan: any) => ({
        exercise: str(plan?.exercise),
        duration: { value: plan?.duration?.value ?? 0, unit: str(plan?.duration?.unit) },
        comments: str(plan?.comments),
        set: (Array.isArray(plan?.set) ? plan.set : plan?.set ? [plan.set] : []).map((set: any) => ({
          repetitions: set?.repetitions ?? 0, load: str(set?.load), unit: str(set?.unit),
        })),
      })) : [],
    },
    objectiveAssessment: { tests: tests.map(storedTestToForm) },
    subjectiveAssessment: { assessment: saved.subjectiveAssessment?.assessment ?? '' },
    rpe: { value: saved.rpe?.value ?? 0 },
  };
}

const meaningful = (value: any): boolean => {
  if (value === null || value === undefined || value === '' || value === 0 || value === false) return false;
  if (Array.isArray(value)) return value.some(meaningful);
  if (typeof value === 'object') return Object.entries(value)
    .filter(([key]) => key !== 'record' && key !== '__typename')
    .some(([, item]) => meaningful(item));
  return true;
};

/** Prefer an edited Agent draft; use Report.records only for a new blank draft. */
export function hasPersistedAgentChanges(report: any): boolean {
  if (!report?.assessment) return false;
  if (Number(report.version) > 1) return true;
  if (report.createdAt && report.updatedAt && String(report.createdAt) !== String(report.updatedAt)) return true;
  return meaningful(report.assessment);
}
