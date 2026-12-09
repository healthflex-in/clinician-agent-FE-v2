/** One serializer for manual and automatic report saves. */
import { toFrequency, toSessionType } from './recommendation-options';

const OMIT = new Set(['record', '__typename', '_id', 'createdAt', 'updatedAt']);

function clean(value: any, key = ''): any {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (Array.isArray(value)) return value.map(item => clean(item));
  if (typeof value === 'object') {
    return Object.fromEntries(Object.entries(value)
      .filter(([name, item]) => !OMIT.has(name) && item !== undefined)
      .map(([name, item]) => [name, clean(item, name)]));
  }
  if (typeof value === 'number' && !Number.isFinite(value)) throw new Error('Invalid numeric value');
  return key === 'load' && typeof value === 'number' ? String(value) : value;
}

const has = (object: any, name: string) => Object.prototype.hasOwnProperty.call(object ?? {}, name);
const text = (value: any): string => (value === null || value === undefined ? '' : String(value));
// The dashboard stores NPRS as one whole number from 0 to 10, so "7/10" is saved as "7".
const wholeNprs = (value: any): string => {
  const match = String(value ?? '').match(/^\s*(\d{1,2})(?!\d)/);
  return match && Number(match[1]) <= 10 ? String(Number(match[1])) : '';
};
const numberOrNull = (value: any): number | null => {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new Error('Recommendation numbers must be valid numbers');
  return parsed;
};
/** A goal's target date goes to the dashboard as a date (YYYY-MM-DD), never as text such as "1 month". */
const goalDate = (value: unknown): string => {
  const raw = text(value).trim();
  const date = /^\d{4}-\d{2}-\d{2}/.test(raw) ? raw.slice(0, 10) : '';
  return date && !Number.isNaN(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date ? date : '';
};
const goalRows = (rows: any): { goal: string; targetDate: string }[] =>
  (Array.isArray(rows) ? rows : []).map((row: any) => ({
    goal: text(row?.goal),
    targetDate: goalDate(row?.targetDate),
  }));

/**
 * One objective test of a First Assessment, in the dashboard's shape. A measurement stays text in
 * value / left / right. A Positive or Negative result goes in the dashboard's result fields
 * (positiveNegative / leftPositiveNegative / rightPositiveNegative), the same fields a follow-up uses and
 * the ones the dashboard form marks its buttons from. The word is not also kept as text: the dashboard
 * reads those boxes as numbers.
 */
function firstAssessmentTest(row: any) {
  const test: Record<string, any> = {
    testName: text(row?.testName),
    unitName: text(row?.unitName),
    value: text(row?.value),
    left: text(row?.left),
    right: text(row?.right),
    dataType: text(row?.dataType),
    comments: text(row?.comments),
    // The dashboard shows its test dropdown only when the row carries the catalogue _id.
    ...(text(row?.objectId) ? { objectId: text(row?.objectId) } : {}),
  };
  // One result for the whole test ("Positive/Negative"), or one per side ("B/L : Positive/ Negative").
  const single = /^positive\s*\/\s*negative$/i.test(test.dataType.trim());
  const resultFields: Record<string, string> = {
    value: 'positiveNegative', left: 'leftPositiveNegative', right: 'rightPositiveNegative',
  };
  if (single) {
    const result = resultOf(row?.value) ?? resultOf(row?.left) ?? resultOf(row?.right);
    if (result) test.positiveNegative = result;
  }
  for (const side of ['value', 'left', 'right']) {
    const result = resultOf(row?.[side]);
    if (!result) continue;
    if (!single) test[resultFields[side]] = result;
    test[side] = '';
  }
  // A box with nothing in it is left out, not sent as "": the dashboard reads a "" in a number box as NaN.
  for (const side of ['value', 'left', 'right']) if (test[side] === '') delete test[side];
  return test;
}

/**
 * First assessment payload: the dashboard field set (see schemas/form-schemas.ts).
 * Objective results (value, left, right) stay as text so Positive/Negative can be saved.
 */
function firstAssessmentPayload(data: any) {
  const result: Record<string, any> = {};

  if (has(data, 'clinicalDetails')) {
    result.clinicalDetails = {
      chiefComplaints: text(data.clinicalDetails?.chiefComplaints),
      clientHistory: text(data.clinicalDetails?.clientHistory),
      nprs: wholeNprs(data.clinicalDetails?.nprs),
    };
  }
  if (has(data, 'subjectiveAssessment')) {
    result.subjectiveAssessment = { assessment: text(data.subjectiveAssessment?.assessment) };
  }
  if (has(data, 'objectiveAssessment')) {
    const rows = Array.isArray(data.objectiveAssessment?.tests) ? data.objectiveAssessment.tests : [];
    result.objectiveAssessment = { tests: rows.map(firstAssessmentTest) };
  }
  if (has(data, 'patientGoals')) {
    result.patientGoals = {
      shortTermGoals: goalRows(data.patientGoals?.shortTermGoals),
      longTermGoals: goalRows(data.patientGoals?.longTermGoals),
    };
  }
  if (has(data, 'provisionalDiagnosis')) {
    result.provisionalDiagnosis = { diagnosis: text(data.provisionalDiagnosis?.diagnosis) };
  }
  if (has(data, 'recommendations')) {
    result.recommendations = (Array.isArray(data.recommendations) ? data.recommendations : []).map((row: any) => ({
      sessionType: toSessionType(row?.sessionType),
      frequency: toFrequency(row?.frequency),
      // The API stores the session count as a whole number.
      sessionCount: (() => {
        const count = numberOrNull(row?.sessionCount);
        return count === null ? null : Math.round(count);
      })(),
    }));
  }
  if (has(data, 'advice')) {
    result.advice = { advice: text(data.advice?.advice) };
  }
  if (has(data, 'doctorsNote')) {
    result.doctorsNote = text(data.doctorsNote);
  }
  return result;
}

const RESULTS: Record<string, 'POSITIVE' | 'NEGATIVE'> = { positive: 'POSITIVE', negative: 'NEGATIVE' };
const resultOf = (value: any): 'POSITIVE' | 'NEGATIVE' | null =>
  RESULTS[String(value ?? '').trim().toLowerCase()] ?? null;

/** A whole, non-negative number for the dashboard's Int fields (repetitions, duration, RPE). */
function wholeNumber(value: any, label: string, max = Infinity): number | null {
  if (value === '' || value === null || value === undefined) return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new Error(`${label} must be a valid number`);
  if (parsed < 0) throw new Error(`${label} cannot be negative`);
  if (parsed > max) throw new Error(`${label} must be at most ${max}`);
  return Math.round(parsed);
}

/** A measurement for the dashboard's Float fields; null when blank. */
function measured(value: any): number | null {
  if (value === '' || value === null || value === undefined) return null;
  if (typeof value === 'boolean') throw new Error('Invalid measurement');
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : NaN;
}

/**
 * One objective row in the dashboard's follow-up shape: value/left/right are numbers and a Positive or
 * Negative result goes in positiveNegative / leftPositiveNegative / rightPositiveNegative. Any other
 * text in a number box is kept in the comments, so one odd entry never blocks the save.
 */
function followUpTest(row: any) {
  const test: Record<string, any> = {
    ...(text(row?.objectId) ? { objectId: text(row.objectId) } : {}),
    testName: text(row?.testName),
    unitName: text(row?.unitName),
    dataType: text(row?.dataType),
  };
  const single = /^positive\s*\/\s*negative$/i.test(text(row?.dataType).trim());
  const notes: string[] = [];
  const resultFields: Record<string, string> = {
    value: 'positiveNegative', left: 'leftPositiveNegative', right: 'rightPositiveNegative',
  };
  if (single) {
    // One result for the whole test.
    const result = resultOf(row?.value) ?? resultOf(row?.left) ?? resultOf(row?.right);
    if (result) test.positiveNegative = result;
  }
  for (const side of ['value', 'left', 'right']) {
    const raw = row?.[side];
    const result = resultOf(raw);
    if (result) {
      if (!single) test[resultFields[side]] = result;
      continue;
    }
    const number = measured(raw);
    if (number === null) continue;
    if (Number.isNaN(number)) notes.push(`${side}: ${text(raw).trim()}`);
    else test[side] = number;
  }
  test.comments = [text(row?.comments).trim(), ...notes].filter(Boolean).join('; ');
  return test;
}

const hasContent = (test: Record<string, any>): boolean =>
  Object.entries(test).some(([key, value]) =>
    !['unitName', 'dataType', 'objectId'].includes(key) && value !== '' && value !== null && value !== undefined);

function followUpPlan(plan: any) {
  const rows = Array.isArray(plan?.plans) ? plan.plans : [];
  return {
    advice: text(plan?.advice),
    plans: rows.map((row: any) => ({
      exercise: text(row?.exercise),
      comments: text(row?.comments),
      // The form starts every exercise with blank sets; only sets with something in them are saved.
      set: (Array.isArray(row?.set) ? row.set : []).map((set: any) => ({
        repetitions: wholeNumber(set?.repetitions, 'Repetitions') ?? 0,
        load: text(set?.load),
        unit: text(set?.unit),
      })).filter((set: any) => set.repetitions || set.load.trim() || set.unit.trim()),
      duration: { value: wholeNumber(row?.duration?.value, 'Duration') ?? 0, unit: text(row?.duration?.unit) },
    })).filter((row: any) => row.exercise.trim() || row.comments.trim()),
  };
}

/**
 * Follow-up payload, in the exact shape the dashboard stores and reads (see schemas/form-schemas.ts):
 * plan { advice, plans[{ exercise, comments, set[{ repetitions, load, unit }], duration { value, unit } }] },
 * subjectiveAssessment, objectiveAssessment [{ tests }] and rpe { value }.
 */
function followUpPayload(data: any) {
  const result: Record<string, any> = {};
  if (has(data, 'plan')) result.plan = followUpPlan(data.plan);
  if (has(data, 'subjectiveAssessment')) {
    result.subjectiveAssessment = { assessment: text(data.subjectiveAssessment?.assessment) };
  }
  if (has(data, 'objectiveAssessment')) {
    const rows = Array.isArray(data.objectiveAssessment?.tests) ? data.objectiveAssessment.tests : [];
    result.objectiveAssessment = [{ tests: rows.map(followUpTest).filter(hasContent) }];
  }
  if (has(data, 'rpe')) {
    const value = wholeNumber(data.rpe?.value, 'RPE', 10);
    if (value !== null) result.rpe = { value };
  }
  return result;
}

export function buildReportPayload(formKey: string, form: any): any {
  if (!['assessment', 'firstAssessment'].includes(formKey)) {
    throw new Error('Unsupported form type');
  }
  if (!form || typeof form !== 'object' || Array.isArray(form)) throw new Error('Invalid form');
  const data = clean(form);
  if (formKey === 'firstAssessment') return { firstAssessment: firstAssessmentPayload(data) };
  return { assessment: followUpPayload(data) };
}

// One ordered queue per appointment; failures do not block subsequent saves.
const saves = new Map<string, Promise<unknown>>();
export async function queueReportSave<T>(appointmentId: string, save: () => Promise<T>): Promise<T> {
  const previous = saves.get(appointmentId) ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(save);
  saves.set(appointmentId, next);
  try { return await next; }
  finally { if (saves.get(appointmentId) === next) saves.delete(appointmentId); }
}
